/**
 * Homepage Smart College Search Bar
 * Uses existing Supabase `public.college_information` data and existing `window.navigate('college/' + slug)` route.
 */
(function () {
  'use strict';

  var cachedColleges = null;
  var fetchPromise = null;
  var activeIndex = -1;
  var debounceTimer = null;
  var HSS_CACHE_KEY = 'hss_colleges_v1';
  var HSS_CACHE_TTL_MS = 10 * 60 * 1000;
  var HSS_REFRESH_AFTER_MS = 2 * 60 * 1000;

  function esc(val) {
    if (val === null || val === undefined) return '';
    return String(val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeUrl(url) {
    if (!url || typeof url !== 'string') return '';
    var trimmed = url.trim();
    return /^(https?:\/\/|data:image\/)/i.test(trimmed) ? trimmed : '';
  }

  function extractCourses(coursesInfo) {
    if (!coursesInfo) return [];
    if (window.CollegeCatalogueCore && window.CollegeCatalogueCore.normalizeJsonArray) {
      coursesInfo = window.CollegeCatalogueCore.normalizeJsonArray(coursesInfo);
    } else if (typeof coursesInfo === 'string') {
      try { coursesInfo = JSON.parse(coursesInfo); } catch (e) { return []; }
    }
    var list = Array.isArray(coursesInfo)
      ? coursesInfo
      : (Array.isArray(coursesInfo.rows) ? coursesInfo.rows : (Array.isArray(coursesInfo.items) ? coursesInfo.items : []));
    var names = [];
    list.forEach(function (c) {
      if (typeof c === 'string') {
        if (c.trim()) names.push(c.trim());
      } else if (c && typeof c === 'object') {
        var n = c.name || c.course || c.title || '';
        if (n && names.indexOf(n) === -1) names.push(String(n).trim());
        if (c.degree_type && names.indexOf(c.degree_type) === -1) names.push(String(c.degree_type).trim());
      }
    });
    return names;
  }

  function buildSearchRecord(row) {
    var courses = extractCourses(row.courses_information);
    var feeText = '';
    if (row.fees_information) {
      if (typeof row.fees_information === 'string') feeText = row.fees_information;
      else if (row.fees_information.mbbs_summary) feeText = row.fees_information.mbbs_summary;
    }

    var searchable = [
      row.college_name || '',
      row.short_name || '',
      row.city || '',
      row.state || '',
      row.college_type || '',
      row.ownership || '',
      courses.join(' '),
      feeText
    ].join(' ').toLowerCase();

    return {
      id: row.id,
      slug: row.slug,
      college_name: row.college_name || '',
      short_name: row.short_name || '',
      city: row.city || '',
      state: row.state || '',
      college_type: row.college_type || '',
      ownership: row.ownership || '',
      college_image: row.college_image || '',
      courses: courses,
      searchable: searchable
    };
  }

  function readSessionCache() {
    try {
      var raw = sessionStorage.getItem(HSS_CACHE_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.data) || !parsed.ts) return null;
      if (Date.now() - parsed.ts > HSS_CACHE_TTL_MS) return null;
      return parsed;
    } catch (e) {
      return null;
    }
  }

  function writeSessionCache(records) {
    try {
      sessionStorage.setItem(HSS_CACHE_KEY, JSON.stringify({ ts: Date.now(), data: records }));
    } catch (e) {
      // Ignore storage quota errors
    }
  }

  function waitForSupabase(timeoutMs) {
    if (window.supabaseClient) return Promise.resolve(true);
    var limit = timeoutMs || 3000;
    return new Promise(function (resolve) {
      var elapsed = 0;
      var timer = setInterval(function () {
        if (window.supabaseClient) {
          clearInterval(timer);
          resolve(true);
          return;
        }
        elapsed += 40;
        if (elapsed >= limit) {
          clearInterval(timer);
          resolve(Boolean(window.supabaseClient));
        }
      }, 40);
    });
  }

  async function fetchCollegesFromNetwork() {
    if (fetchPromise) return fetchPromise;
    fetchPromise = (async function () {
      var ready = await waitForSupabase(3000);
      if (!ready || !window.supabaseClient) return cachedColleges || [];
      try {
        var res = await window.supabaseClient
          .from('college_information')
          .select('id, college_name, short_name, slug, college_type, ownership, city, state, college_image, courses_information, fees_information')
          .eq('publication_status', 'published')
          .order('college_name', { ascending: true });

        if (res.error) {
          console.warn('[HomeSmartSearch] Supabase query error:', res.error.message);
          return cachedColleges || [];
        }
        cachedColleges = (res.data || []).map(buildSearchRecord);
        writeSessionCache(cachedColleges);
        return cachedColleges;
      } catch (err) {
        console.warn('[HomeSmartSearch] Failed to load colleges:', err);
        return cachedColleges || [];
      } finally {
        fetchPromise = null;
      }
    })();
    return fetchPromise;
  }

  async function loadColleges() {
    if (cachedColleges) return cachedColleges;
    var cached = readSessionCache();
    if (cached && cached.data.length) {
      cachedColleges = cached.data;
      if (Date.now() - cached.ts > HSS_REFRESH_AFTER_MS) {
        fetchCollegesFromNetwork();
      }
      return cachedColleges;
    }
    return fetchCollegesFromNetwork();
  }

  function highlightMatch(text, query) {
    var safe = esc(text);
    var q = (query || '').trim();
    if (!q) return safe;
    var escapedQ = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    try {
      return safe.replace(new RegExp('(' + escapedQ + ')', 'ig'), '<mark>$1</mark>');
    } catch (e) {
      return safe;
    }
  }

  function filterColleges(list, rawQuery) {
    var q = (rawQuery || '').trim().toLowerCase();
    if (!q) return list.slice(0, 6);

    var terms = q.split(/\s+/).filter(Boolean);
    var scored = [];

    list.forEach(function (item) {
      var allMatch = terms.every(function (t) {
        return item.searchable.indexOf(t) !== -1;
      });
      if (!allMatch) return;

      var score = 0;
      var nameLower = item.college_name.toLowerCase();
      var shortLower = item.short_name.toLowerCase();
      var cityLower = item.city.toLowerCase();
      var stateLower = item.state.toLowerCase();

      if (shortLower === q || nameLower === q) score += 100;
      else if (shortLower.indexOf(q) === 0 || nameLower.indexOf(q) === 0) score += 60;
      else if (nameLower.indexOf(q) !== -1 || shortLower.indexOf(q) !== -1) score += 40;
      if (cityLower.indexOf(q) !== -1 || stateLower.indexOf(q) !== -1) score += 25;
      if (item.courses.some(function (c) { return c.toLowerCase().indexOf(q) !== -1; })) score += 20;

      scored.push({ item: item, score: score });
    });

    scored.sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      return a.item.college_name.localeCompare(b.item.college_name);
    });

    return scored.slice(0, 8).map(function (s) { return s.item; });
  }

  function renderDropdown(dropdown, results, query) {
    activeIndex = -1;

    if (!results.length) {
      dropdown.innerHTML =
        '<div class="hss-empty-state">' +
        '  <div class="hss-empty-title">No matching colleges found for "' + esc(query) + '"</div>' +
        '  <div class="hss-empty-sub">Try searching by college name, course (MBBS, BDS, BAMS), city, or state.</div>' +
        '  <button type="button" class="hss-browse-all-btn" id="hssBrowseAllBtn">' +
        '    <i class="fa-solid fa-building-columns"></i> Browse All Colleges' +
        '  </button>' +
        '</div>';
      dropdown.classList.add('open');

      var browseBtn = document.getElementById('hssBrowseAllBtn');
      if (browseBtn) {
        browseBtn.addEventListener('click', function () {
          dropdown.classList.remove('open');
          if (typeof window.navigate === 'function') window.navigate('colleges');
        });
      }
      return;
    }

    var headerLabel = (query || '').trim()
      ? 'Matching Colleges (' + results.length + ')'
      : 'Featured Colleges';

    var html =
      '<div class="hss-dropdown-header">' +
      '  <span>' + esc(headerLabel) + '</span>' +
      '  <span>Click to view details</span>' +
      '</div>';

    html += results.map(function (col, idx) {
      var imgUrl = safeUrl(col.college_image);
      var thumbHtml = imgUrl
        ? '<img class="hss-result-thumb" src="' + esc(imgUrl) + '" alt="' + esc(col.college_name) + '" loading="lazy" />'
        : '<div class="hss-result-icon"><i class="fa-solid fa-building-columns"></i></div>';

      var location = [col.city, col.state].filter(Boolean).join(', ');
      var displayName = col.short_name && col.short_name !== col.college_name
        ? col.college_name + ' (' + col.short_name + ')'
        : col.college_name;

      var courseBadges = col.courses.slice(0, 3).map(function (c) {
        return '<span class="hss-result-badge">' + esc(c) + '</span>';
      }).join('');

      var ownershipBadge = col.ownership
        ? '<span class="hss-result-badge yellow">' + esc(col.ownership) + '</span>'
        : '';

      return (
        '<div class="hss-result-item" role="option" data-index="' + idx + '" data-slug="' + esc(col.slug) + '">' +
        thumbHtml +
        '  <div class="hss-result-body">' +
        '    <div class="hss-result-name">' + highlightMatch(displayName, query) + '</div>' +
        '    <div class="hss-result-meta">' +
        (location ? '<span><i class="fa-solid fa-location-dot" style="color:#7C3AED;margin-right:3px;"></i>' + highlightMatch(location, query) + '</span>' : '') +
        ownershipBadge +
        courseBadges +
        '    </div>' +
        '  </div>' +
        '  <i class="fa-solid fa-arrow-right hss-result-arrow"></i>' +
        '</div>'
      );
    }).join('');

    dropdown.innerHTML = html;
    dropdown.classList.add('open');
  }

  function openCollege(slug, dropdown) {
    if (!slug) return;
    if (dropdown) dropdown.classList.remove('open');
    if (typeof window.navigate === 'function') {
      window.navigate('college/' + slug);
    } else {
      window.location.hash = '#/college/' + encodeURIComponent(slug);
    }
  }

  function initHomeSmartSearch() {
    var input = document.getElementById('hssSearchInput');
    var clearBtn = document.getElementById('hssClearBtn');
    var form = document.getElementById('hssSearchForm');
    var dropdown = document.getElementById('hssDropdown');
    var pills = document.querySelectorAll('#home-smart-search-section .hss-popular-pill');

    if (!input || !dropdown || !form) return;

    function updateClearBtn() {
      if (!clearBtn) return;
      if (input.value.trim().length > 0) clearBtn.classList.add('visible');
      else clearBtn.classList.remove('visible');
    }

    async function runSearch(showWhenEmpty) {
      var q = input.value;
      updateClearBtn();
      if (!q.trim() && !showWhenEmpty) {
        dropdown.classList.remove('open');
        return;
      }

      if (!cachedColleges) {
        dropdown.innerHTML =
          '<div class="hss-empty-state" style="padding:18px;">' +
          '  <div class="hss-empty-sub" style="margin:0;"><i class="fa-solid fa-circle-notch fa-spin" style="color:#6D28D9;margin-right:6px;"></i> Searching colleges...</div>' +
          '</div>';
        dropdown.classList.add('open');
      }

      var list = await loadColleges();
      var results = filterColleges(list, q);
      renderDropdown(dropdown, results, q);
    }

    input.addEventListener('focus', function () {
      if (input.value.trim().length > 0) {
        runSearch(true);
      } else {
        loadColleges();
      }
    });

    input.addEventListener('input', function () {
      updateClearBtn();
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(function () {
        runSearch(false);
      }, 160);
    });

    input.addEventListener('keydown', function (e) {
      var items = dropdown.querySelectorAll('.hss-result-item');
      if (e.key === 'ArrowDown' && items.length) {
        e.preventDefault();
        activeIndex = Math.min(activeIndex + 1, items.length - 1);
      } else if (e.key === 'ArrowUp' && items.length) {
        e.preventDefault();
        activeIndex = Math.max(activeIndex - 1, 0);
      } else if (e.key === 'Escape') {
        dropdown.classList.remove('open');
        input.blur();
        return;
      } else if (e.key === 'Enter' && activeIndex >= 0 && items[activeIndex]) {
        e.preventDefault();
        openCollege(items[activeIndex].getAttribute('data-slug'), dropdown);
        return;
      } else {
        return;
      }

      items.forEach(function (el, idx) {
        el.classList.toggle('active', idx === activeIndex);
      });
      if (items[activeIndex]) {
        items[activeIndex].scrollIntoView({ block: 'nearest' });
      }
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var items = dropdown.querySelectorAll('.hss-result-item');
      if (dropdown.classList.contains('open') && activeIndex >= 0 && items[activeIndex]) {
        openCollege(items[activeIndex].getAttribute('data-slug'), dropdown);
      } else {
        runSearch(true);
      }
    });

    if (clearBtn) {
      clearBtn.addEventListener('click', function () {
        input.value = '';
        updateClearBtn();
        dropdown.classList.remove('open');
        input.focus();
      });
    }

    dropdown.addEventListener('click', function (e) {
      var item = e.target.closest('.hss-result-item');
      if (!item) return;
      openCollege(item.getAttribute('data-slug'), dropdown);
    });

    pills.forEach(function (pill) {
      pill.addEventListener('click', function () {
        var term = pill.getAttribute('data-query') || pill.textContent.trim();
        input.value = term;
        input.focus();
        runSearch(true);
      });
    });

    document.addEventListener('click', function (e) {
      var wrap = document.querySelector('#home-smart-search-section .hss-search-wrap');
      if (wrap && !wrap.contains(e.target)) {
        dropdown.classList.remove('open');
      }
    });

    // Pre-warm search index when browser is idle so first tap is instant
    if (typeof window.requestIdleCallback === 'function') {
      window.requestIdleCallback(function () { loadColleges(); }, { timeout: 1500 });
    } else {
      setTimeout(function () { loadColleges(); }, 700);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initHomeSmartSearch);
  } else {
    initHomeSmartSearch();
  }
})();
