/**
 * College Information Directory & Profile Controller
 * Connects to Supabase `public.college_information` and `public.college_reviews`.
 * Reusable for Government, Private, Deemed, Dental, AYUSH, and Veterinary colleges.
 */

(function () {
  'use strict';

  var PAGE_SIZE = 12;
  var SITE_ORIGIN = 'https://dcneetcounselling.com';
  var DC_WHATSAPP_BASE = 'https://wa.me/918000258339';

  var INDIAN_STATES = [
    'Andaman & Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar',
    'Chandigarh', 'Chhattisgarh', 'Dadra & Nagar Haveli', 'Delhi', 'Goa', 'Gujarat',
    'Haryana', 'Himachal Pradesh', 'Jammu & Kashmir', 'Jharkhand', 'Karnataka', 'Kerala',
    'Ladakh', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram',
    'Nagaland', 'Odisha', 'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu',
    'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal'
  ];

  var COLLEGE_TYPES = ['Medical', 'Dental', 'AYUSH', 'Veterinary'];
  var COURSE_OPTIONS = ['MBBS', 'BDS', 'BAMS', 'BHMS', 'BUMS', 'BVSc', 'MD/MS', 'MDS'];
  var OWNERSHIP_OPTIONS = ['Government', 'Private', 'Deemed', 'Central / AIIMS', 'Trust'];

  var PLACEHOLDER_SVG =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='800' height='450' viewBox='0 0 800 450'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0%25' y1='0%25' x2='100%25' y2='100%25'%3E%3Cstop offset='0%25' stop-color='%23FAF5FF'/%3E%3Cstop offset='100%25' stop-color='%23FEF3C7'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='800' height='450' fill='url(%23g)'/%3E%3Ccircle cx='400' cy='195' r='44' fill='%23E9D5FF'/%3E%3Cpath d='M380 210h40v-24l-20-12-20 12v24zm8-16h8v10h-8v-10zm16 0h8v10h-8v-10z' fill='%23581C87'/%3E%3Ctext x='50%25' y='282' dominant-baseline='middle' text-anchor='middle' font-family='Poppins,sans-serif' font-size='18' font-weight='600' fill='%23581C87'%3ECollege Image Pending%3C/text%3E%3C/svg%3E";

  var dirState = {
    initialized: false,
    colleges: [],
    totalCount: 0,
    page: 1,
    viewMode: 'grid',
    sortBy: 'name_asc',
    search: '',
    stateFilter: '',
    typeFilter: '',
    courseFilter: '',
    ownershipFilter: '',
    loading: false,
    error: null,
    isAdmin: false,
    adminChecked: false,
    adminUserId: null,
    searchDebounce: null
  };

  var profileState = {
    college: null,
    cutoffs: [],
    related: [],
    reviews: [],
    reviewRating: 5,
    reviewSubmitting: false,
    reviewMessage: null,
    tabs: [],
    activeTab: 'overview',
    selectedQuota: 'All India Quota (15%)',
    selectedCutoffCat: 'All',
    selectedCutoffYear: 'All',
    selectedGalleryCat: 'All'
  };

  window.collegeDataCache = window.collegeDataCache || {};
  var dirCache = {};
  var DIR_CACHE_TTL_MS = 5 * 60 * 1000;
  var PROFILE_CACHE_TTL_MS = 10 * 60 * 1000;

  var activeDirFetchToken = 0;
  var activeProfileLoadToken = 0;
  var activeDirAbortController = null;
  var inFlightDirKey = null;
  var DIR_REQUEST_TIMEOUT_MS = 15000;
  var MAX_TRANSIENT_RETRIES = 2;

  function Core() {
    return window.CollegeCatalogueCore || null;
  }

  function readProfileSessionCache(slug) {
    try {
      var raw = sessionStorage.getItem('ci_profile_v1_' + slug);
      if (!raw) return null;
      var core = Core();
      var parsed = core ? core.safeJsonParse(raw, null) : JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || !parsed.data || typeof parsed.ts !== 'number') {
        sessionStorage.removeItem('ci_profile_v1_' + slug);
        return null;
      }
      if (Date.now() - parsed.ts > PROFILE_CACHE_TTL_MS) return null;
      return core ? core.normalizeCollegeRow(parsed.data) : parsed.data;
    } catch (e) {
      try { sessionStorage.removeItem('ci_profile_v1_' + slug); } catch (ignore) {}
      return null;
    }
  }

  function writeProfileSessionCache(slug, college) {
    try {
      var core = Core();
      var buildVer = core ? core.APP_BUILD_VERSION : '2026.12.11.2';
      sessionStorage.setItem('ci_profile_v1_' + slug, JSON.stringify({
        version: 1,
        build: buildVer,
        ts: Date.now(),
        data: college
      }));
    } catch (e) {
      // Ignore storage quota errors
    }
  }

  function formatFilterCachePart(val) {
    return Array.isArray(val) ? val.join(',') : String(val || '');
  }

  function buildDirCacheKey(isAdmin) {
    var core = Core();
    var buildVer = core ? core.APP_BUILD_VERSION : '2026.12.11.2';
    return [
      buildVer,
      dirState.page,
      dirState.sortBy,
      (dirState.search || '').trim().toLowerCase(),
      formatFilterCachePart(dirState.stateFilter),
      formatFilterCachePart(dirState.typeFilter),
      formatFilterCachePart(dirState.courseFilter),
      formatFilterCachePart(dirState.ownershipFilter),
      isAdmin ? '1' : '0'
    ].join('|');
  }

  function syncUrlWithFilters() {
    var core = Core();
    if (!core || !window.history || !window.history.replaceState) return;
    try {
      var path = window.location.pathname || '';
      if (path !== '/colleges' && window.location.hash !== '#colleges') return;
      var qs = core.serializeFiltersToQuery(dirState);
      var base = path === '/colleges' ? '/colleges' : (window.location.pathname + '#colleges');
      var nextUrl = qs ? (base + '?' + qs) : base;
      if ((window.location.pathname + window.location.search + window.location.hash) !== nextUrl) {
        window.history.replaceState(null, '', nextUrl);
      }
    } catch (e) {
      // Ignore history API errors on restricted webviews
    }
  }

  function syncControlsToDirState() {
    var map = {
      ciSearchInput: dirState.search || '',
      ciStateFilter: Array.isArray(dirState.stateFilter) ? (dirState.stateFilter[0] || '') : (dirState.stateFilter || ''),
      ciTypeFilter: Array.isArray(dirState.typeFilter) ? (dirState.typeFilter[0] || '') : (dirState.typeFilter || ''),
      ciCourseFilter: Array.isArray(dirState.courseFilter) ? (dirState.courseFilter[0] || '') : (dirState.courseFilter || ''),
      ciOwnershipFilter: Array.isArray(dirState.ownershipFilter) ? (dirState.ownershipFilter[0] || '') : (dirState.ownershipFilter || ''),
      ciSortSelect: dirState.sortBy || 'name_asc'
    };
    Object.keys(map).forEach(function (id) {
      var el = document.getElementById(id);
      if (el && el.value !== map[id]) el.value = map[id];
    });
    document.querySelectorAll('#section-colleges .ci-view-btn').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-view') === dirState.viewMode);
    });
  }

  function persistDirectoryFilters() {
    var core = Core();
    if (core) core.writeDirectoryFilterPreferences(dirState);
    syncUrlWithFilters();
  }

  function waitForDependencies(timeoutMs) {
    var limit = timeoutMs || 5000;
    if (window.supabaseClient && window.CollegeComponents) {
      return Promise.resolve(true);
    }
    return new Promise(function (resolve) {
      var elapsed = 0;
      var step = 50;
      var timer = setInterval(function () {
        if (window.supabaseClient && window.CollegeComponents) {
          clearInterval(timer);
          resolve(true);
          return;
        }
        elapsed += step;
        if (elapsed >= limit) {
          clearInterval(timer);
          resolve(Boolean(window.supabaseClient && window.CollegeComponents));
        }
      }, step);
    });
  }

  function C() {
    return window.CollegeComponents;
  }

  function esc(val) {
    return C() ? C().esc(val) : String(val || '');
  }

  function safeUrl(url) {
    return C() ? C().safeUrl(url) : '';
  }

  function hasData(val) {
    if (val === null || val === undefined || val === '') return false;
    if (Array.isArray(val)) return val.length > 0;
    if (typeof val === 'object') return Object.keys(val).length > 0;
    return true;
  }

  // ─── SEO & Metadata Management ───────────────────────────────────────────────
  function updateSeoMetadata(col) {
    if (!col || !document || !document.head) return;

    var defaultTitle =
      col.college_name + (col.city ? ' ' + col.city : '') + ' – Fees, NEET Cutoff, Seats & Admission';
    var title = col.seo_title || defaultTitle;
    var description =
      col.meta_description ||
      ('Explore ' + col.college_name + (col.city ? ' ' + col.city : '') +
        ' including fees, NEET UG final closing ranks, seat information, courses, admission, hostel, infrastructure and hospital details.');
    var canonicalUrl = SITE_ORIGIN + '/colleges/' + col.slug;

    document.title = title;

    function setMeta(selector, attr, key, content) {
      var el = document.head.querySelector(selector);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    }

    setMeta('meta[name="robots"]', 'name', 'robots', 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1');
    setMeta('meta[name="description"]', 'name', 'description', description);
    setMeta('meta[property="og:title"]', 'property', 'og:title', title);
    setMeta('meta[property="og:description"]', 'property', 'og:description', description);
    setMeta('meta[property="og:type"]', 'property', 'og:type', 'website');
    setMeta('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);
    setMeta('meta[name="twitter:title"]', 'name', 'twitter:title', title);
    setMeta('meta[name="twitter:description"]', 'name', 'twitter:description', description);
    if (safeUrl(col.college_image)) {
      setMeta('meta[property="og:image"]', 'property', 'og:image', safeUrl(col.college_image));
      setMeta('meta[name="twitter:image"]', 'name', 'twitter:image', safeUrl(col.college_image));
    }

    var canonical = document.head.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', canonicalUrl);

    // Structured data JSON-LD (CollegeOrUniversity + BreadcrumbList)
    var ldEl = document.getElementById('ci-structured-data');
    if (!ldEl) {
      ldEl = document.createElement('script');
      ldEl.id = 'ci-structured-data';
      ldEl.type = 'application/ld+json';
      document.head.appendChild(ldEl);
    }
    var jsonLd = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'CollegeOrUniversity',
          name: col.college_name,
          alternateName: col.short_name || undefined,
          url: canonicalUrl,
          foundingDate: col.establishment_year ? String(col.establishment_year) : undefined,
          address: {
            '@type': 'PostalAddress',
            streetAddress: col.address || undefined,
            addressLocality: col.city || undefined,
            addressRegion: col.state || undefined,
            addressCountry: col.country || 'India'
          },
          telephone: col.contact_number || undefined,
          email: col.email || undefined
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_ORIGIN + '/' },
            { '@type': 'ListItem', position: 2, name: 'College Information', item: SITE_ORIGIN + '/colleges' },
            { '@type': 'ListItem', position: 3, name: col.college_name, item: canonicalUrl }
          ]
        }
      ]
    };
    ldEl.textContent = JSON.stringify(jsonLd);
  }

  // ─── Admin Role Verification ─────────────────────────────────────────────────
  async function checkAdminStatus(force) {
    if (!window.supabaseClient) return false;
    try {
      if (window.authReadyPromise) {
        await window.authReadyPromise;
      }
      var sessionRes = await window.supabaseClient.auth.getSession();
      var user = sessionRes && sessionRes.data && sessionRes.data.session ? sessionRes.data.session.user : null;

      if (!user) {
        dirState.isAdmin = false;
        dirState.adminChecked = true;
        dirState.adminUserId = null;
        return false;
      }

      if (!force && dirState.adminChecked && dirState.adminUserId === user.id) {
        return dirState.isAdmin;
      }

      var { data, error } = await window.supabaseClient
        .from('users')
        .select('role')
        .eq('id', user.id)
        .maybeSingle();

      dirState.isAdmin = !error && data && data.role === 'admin';
      dirState.adminChecked = true;
      dirState.adminUserId = user.id;
      return dirState.isAdmin;
    } catch (err) {
      console.warn('[CollegeInfo] Admin check failed:', err);
      dirState.isAdmin = false;
      dirState.adminChecked = true;
      return false;
    }
  }

  // ─── Lightbox ────────────────────────────────────────────────────────────────
  window.openGalleryLightbox = function (src) {
    var cleanSrc = safeUrl(src);
    if (!cleanSrc) return;
    var lightbox = document.getElementById('college-gallery-lightbox');
    if (!lightbox) {
      lightbox = document.createElement('div');
      lightbox.id = 'college-gallery-lightbox';
      lightbox.style.cssText = 'display:none;position:fixed;inset:0;background:rgba(15,23,42,0.9);z-index:1000005;justify-content:center;align-items:center;cursor:zoom-out;padding:24px;';
      lightbox.onclick = window.closeGalleryLightbox;

      var closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.setAttribute('aria-label', 'Close image preview');
      closeBtn.style.cssText = 'position:absolute;top:18px;right:24px;color:#fff;background:rgba(255,255,255,0.15);border:none;width:42px;height:42px;border-radius:50%;font-size:24px;cursor:pointer;display:flex;align-items:center;justify-content:center;';
      closeBtn.innerHTML = '&times;';
      lightbox.appendChild(closeBtn);

      var img = document.createElement('img');
      img.id = 'college-gallery-lightbox-img';
      img.style.cssText = 'max-width:92%;max-height:88vh;object-fit:contain;border-radius:12px;box-shadow:0 25px 50px rgba(0,0,0,0.5);';
      img.onclick = function (e) { e.stopPropagation(); };
      lightbox.appendChild(img);

      document.body.appendChild(lightbox);
    }
    var imgEl = document.getElementById('college-gallery-lightbox-img');
    imgEl.src = cleanSrc;
    lightbox.style.display = 'flex';
    document.body.style.overflow = 'hidden';
  };

  window.closeGalleryLightbox = function () {
    var lightbox = document.getElementById('college-gallery-lightbox');
    if (lightbox) {
      lightbox.style.display = 'none';
      document.body.style.overflow = '';
    }
  };

  // ─── Directory Page ──────────────────────────────────────────────────────────
  function buildDirectoryShell() {
    var container = document.getElementById('section-colleges');
    if (!container) return;

    container.innerHTML =
      '<div class="ci-container">' +
      '  <div class="ci-hero-card">' +
      '    <div class="ci-hero-top">' +
      '      <div>' +
      '        <div class="ci-badge-pill"><i class="fa-solid fa-building-columns"></i> Central Medical College Database</div>' +
      '        <h1 class="ci-page-title">College Information</h1>' +
      '        <p class="ci-page-subtitle">Explore complete information about medical and healthcare colleges.</p>' +
      '      </div>' +
      '      <div class="ci-admin-actions" id="ciAdminHeaderActions" style="display:none;">' +
      '        <button type="button" class="ci-btn-primary" id="ciAddCollegeBtn">' +
      '          <i class="fa-solid fa-plus"></i> Add College' +
      '        </button>' +
      '      </div>' +
      '    </div>' +
      '    <div class="ci-filter-bar">' +
      '      <div class="ci-input-wrap">' +
      '        <i class="fa-solid fa-magnifying-glass"></i>' +
      '        <input type="text" id="ciSearchInput" class="ci-input" placeholder="Search college by name, city or state..." value="' + esc(dirState.search) + '" />' +
      '      </div>' +
      '      <select id="ciStateFilter" class="ci-select" aria-label="Filter by State">' +
      '        <option value="">All States</option>' +
      INDIAN_STATES.map(function (st) {
        return '<option value="' + esc(st) + '"' + (dirState.stateFilter === st ? ' selected' : '') + '>' + esc(st) + '</option>';
      }).join('') +
      '      </select>' +
      '      <select id="ciTypeFilter" class="ci-select" aria-label="Filter by College Type">' +
      '        <option value="">All College Types</option>' +
      COLLEGE_TYPES.map(function (t) {
        return '<option value="' + esc(t) + '"' + (dirState.typeFilter === t ? ' selected' : '') + '>' + esc(t) + '</option>';
      }).join('') +
      '      </select>' +
      '      <select id="ciCourseFilter" class="ci-select" aria-label="Filter by Course">' +
      '        <option value="">All Courses</option>' +
      COURSE_OPTIONS.map(function (c) {
        return '<option value="' + esc(c) + '"' + (dirState.courseFilter === c ? ' selected' : '') + '>' + esc(c) + '</option>';
      }).join('') +
      '      </select>' +
      '      <select id="ciOwnershipFilter" class="ci-select" aria-label="Filter by Ownership">' +
      '        <option value="">All Ownerships</option>' +
      OWNERSHIP_OPTIONS.map(function (o) {
        return '<option value="' + esc(o) + '"' + (dirState.ownershipFilter === o ? ' selected' : '') + '>' + esc(o) + '</option>';
      }).join('') +
      '      </select>' +
      '      <button type="button" id="ciResetFiltersBtn" class="ci-btn-outline" title="Reset all filters">' +
      '        <i class="fa-solid fa-rotate-left"></i> Reset' +
      '      </button>' +
      '    </div>' +
      '  </div>' +
      '  <div class="ci-toolbar">' +
      '    <div class="ci-results-meta" id="ciResultsMeta">Loading colleges...</div>' +
      '    <div class="ci-toolbar-controls">' +
      '      <select id="ciSortSelect" class="ci-select" style="width:auto;min-width:190px;height:38px;" aria-label="Sort colleges">' +
      '        <option value="name_asc"' + (dirState.sortBy === 'name_asc' ? ' selected' : '') + '>Sort: Name (A - Z)</option>' +
      '        <option value="name_desc"' + (dirState.sortBy === 'name_desc' ? ' selected' : '') + '>Sort: Name (Z - A)</option>' +
      '        <option value="year_desc"' + (dirState.sortBy === 'year_desc' ? ' selected' : '') + '>Sort: Newest Established</option>' +
      '        <option value="year_asc"' + (dirState.sortBy === 'year_asc' ? ' selected' : '') + '>Sort: Oldest Established</option>' +
      '        <option value="updated_desc"' + (dirState.sortBy === 'updated_desc' ? ' selected' : '') + '>Sort: Recently Updated</option>' +
      '      </select>' +
      '      <div class="ci-view-toggle" role="group" aria-label="View layout toggle">' +
      '        <button type="button" class="ci-view-btn' + (dirState.viewMode === 'grid' ? ' active' : '') + '" data-view="grid"><i class="fa-solid fa-grip"></i> Grid</button>' +
      '        <button type="button" class="ci-view-btn' + (dirState.viewMode === 'list' ? ' active' : '') + '" data-view="list"><i class="fa-solid fa-list"></i> List</button>' +
      '      </div>' +
      '    </div>' +
      '  </div>' +
      '  <div id="ciDirectoryBody"></div>' +
      '  <div id="ciPaginationBar" class="ci-pagination"></div>' +
      '</div>';

    bindDirectoryEvents();
    dirState.initialized = true;
  }

  function bindDirectoryEvents() {
    var searchInput = document.getElementById('ciSearchInput');
    var stateFilter = document.getElementById('ciStateFilter');
    var typeFilter = document.getElementById('ciTypeFilter');
    var courseFilter = document.getElementById('ciCourseFilter');
    var ownershipFilter = document.getElementById('ciOwnershipFilter');
    var sortSelect = document.getElementById('ciSortSelect');
    var resetBtn = document.getElementById('ciResetFiltersBtn');
    var addBtn = document.getElementById('ciAddCollegeBtn');

    if (searchInput) {
      searchInput.addEventListener('input', function (e) {
        var core = Core();
        dirState.search = core ? core.normalizeFilterState({ search: e.target.value }).search : e.target.value;
        dirState.page = 1;
        clearTimeout(dirState.searchDebounce);
        dirState.searchDebounce = setTimeout(function () {
          persistDirectoryFilters();
          fetchDirectoryColleges();
        }, 280);
      });
    }

    [
      [stateFilter, 'stateFilter'],
      [typeFilter, 'typeFilter'],
      [courseFilter, 'courseFilter'],
      [ownershipFilter, 'ownershipFilter']
    ].forEach(function (pair) {
      if (pair[0]) {
        pair[0].addEventListener('change', function (e) {
          var core = Core();
          var patch = {};
          patch[pair[1]] = e.target.value;
          dirState[pair[1]] = core ? core.normalizeFilterState(patch)[pair[1]] : e.target.value;
          dirState.page = 1;
          persistDirectoryFilters();
          fetchDirectoryColleges();
        });
      }
    });

    if (sortSelect) {
      sortSelect.addEventListener('change', function (e) {
        var core = Core();
        dirState.sortBy = core ? core.normalizeFilterState({ sortBy: e.target.value }).sortBy : e.target.value;
        dirState.page = 1;
        persistDirectoryFilters();
        fetchDirectoryColleges();
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        dirState.search = '';
        dirState.stateFilter = '';
        dirState.typeFilter = '';
        dirState.courseFilter = '';
        dirState.ownershipFilter = '';
        dirState.sortBy = 'name_asc';
        dirState.page = 1;
        syncControlsToDirState();
        persistDirectoryFilters();
        fetchDirectoryColleges();
      });
    }

    document.querySelectorAll('#section-colleges .ci-view-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        dirState.viewMode = btn.getAttribute('data-view') === 'list' ? 'list' : 'grid';
        document.querySelectorAll('#section-colleges .ci-view-btn').forEach(function (b) {
          b.classList.toggle('active', b === btn);
        });
        persistDirectoryFilters();
        renderDirectoryResults();
      });
    });

    if (addBtn) {
      addBtn.addEventListener('click', function () {
        openAdminCollegeModal(null);
      });
    }
  }

  async function executeDirectoryQueryWithRetry(isAdmin, fetchToken) {
    var core = Core();
    var attempt = 0;
    var lastErr = null;
    var lastStatus = 0;

    while (attempt <= MAX_TRANSIENT_RETRIES) {
      if (fetchToken !== activeDirFetchToken) {
        var staleErr = new Error('Request superseded');
        staleErr.name = 'AbortError';
        throw staleErr;
      }

      var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      activeDirAbortController = controller;
      var timedOut = false;
      var timeoutId = controller
        ? setTimeout(function () {
          timedOut = true;
          try { controller.abort(); } catch (ignore) {}
        }, DIR_REQUEST_TIMEOUT_MS)
        : null;

      try {
        var query = window.supabaseClient
          .from('college_information')
          .select(
            'id, college_id, college_name, short_name, slug, college_type, ownership, establishment_year, city, state, college_image, mbbs_annual_intake, courses_information, seat_information, reviews_information, ranking_information, publication_status, verification_status, updated_at',
            { count: 'exact' }
          );

        if (core) {
          query = core.applyDirectoryFilters(query, dirState, { isAdmin: isAdmin });
        } else {
          if (!isAdmin) query = query.eq('publication_status', 'published');
          if (dirState.stateFilter) query = query.eq('state', dirState.stateFilter);
          if (dirState.typeFilter) query = query.eq('college_type', dirState.typeFilter);
          if (dirState.ownershipFilter) query = query.eq('ownership', dirState.ownershipFilter);
          if (dirState.courseFilter) query = query.contains('courses_information', JSON.stringify([{ name: dirState.courseFilter }]));
          query = query.order('college_name', { ascending: true });
        }

        var from = (dirState.page - 1) * PAGE_SIZE;
        var to = from + PAGE_SIZE - 1;
        query = query.range(from, to);
        if (controller && typeof query.abortSignal === 'function') {
          query = query.abortSignal(controller.signal);
        }

        var res = await query;
        if (timeoutId) clearTimeout(timeoutId);
        lastStatus = typeof res.status === 'number' ? res.status : 0;

        if (res.error) {
          var qErr = res.error;
          qErr.status = lastStatus;
          throw qErr;
        }
        return res;
      } catch (err) {
        if (timeoutId) clearTimeout(timeoutId);
        lastErr = err;

        if (fetchToken !== activeDirFetchToken) {
          throw err;
        }

        var classified = core
          ? core.classifyDirectoryError(err, { httpStatus: lastStatus, timedOut: timedOut, reason: timedOut ? 'timeout' : 'abort' })
          : { category: timedOut ? 'timeout' : 'unknown', retryable: timedOut };

        if (!classified.retryable || attempt >= MAX_TRANSIENT_RETRIES) {
          err._classified = classified;
          throw err;
        }

        var backoffMs = 600 * Math.pow(2, attempt);
        attempt += 1;
        await new Promise(function (resolve) { setTimeout(resolve, backoffMs); });
      }
    }
    throw lastErr || new Error('Directory query failed');
  }

  async function fetchDirectoryColleges() {
    var bodyEl = document.getElementById('ciDirectoryBody');
    var metaEl = document.getElementById('ciResultsMeta');
    var pageEl = document.getElementById('ciPaginationBar');
    if (!bodyEl) return;

    var core = Core();
    if (core) {
      var normalized = core.normalizeFilterState(dirState);
      dirState.search = normalized.search;
      dirState.stateFilter = normalized.stateFilter;
      dirState.typeFilter = normalized.typeFilter;
      dirState.courseFilter = normalized.courseFilter;
      dirState.ownershipFilter = normalized.ownershipFilter;
      dirState.sortBy = normalized.sortBy;
      dirState.viewMode = normalized.viewMode;
      dirState.page = normalized.page;
    }

    var cacheKey = buildDirCacheKey(dirState.isAdmin);
    var cachedDir = dirCache[cacheKey];
    if (cachedDir && (Date.now() - cachedDir.ts < DIR_CACHE_TTL_MS)) {
      dirState.colleges = cachedDir.colleges;
      dirState.totalCount = cachedDir.totalCount;
      dirState.error = null;
      dirState.loading = false;
      renderDirectoryResults();
      return;
    }

    if (inFlightDirKey === cacheKey && dirState.loading) {
      return;
    }

    if (activeDirAbortController) {
      try { activeDirAbortController.abort(); } catch (ignore) {}
      activeDirAbortController = null;
    }

    var fetchToken = ++activeDirFetchToken;
    var startTime = Date.now();
    inFlightDirKey = cacheKey;
    dirState.loading = true;
    dirState.error = null;
    if (metaEl) metaEl.textContent = 'Loading colleges...';
    if (pageEl) pageEl.innerHTML = '';
    bodyEl.innerHTML =
      '<div class="ci-skeleton-grid">' +
      '<div class="ci-skeleton-card"></div><div class="ci-skeleton-card"></div><div class="ci-skeleton-card"></div>' +
      '</div>';

    var ready = await waitForDependencies(5000);
    if (fetchToken !== activeDirFetchToken) return;

    if (!ready || !window.supabaseClient) {
      inFlightDirKey = null;
      dirState.loading = false;
      var offlineErr = {
        category: (typeof navigator !== 'undefined' && navigator.onLine === false) ? 'network' : 'server',
        title: (typeof navigator !== 'undefined' && navigator.onLine === false) ? 'Network unavailable' : 'Service initializing',
        message: 'Unable to connect to the college database right now. Please try again.',
        retryable: true,
        correlationId: core ? core.generateCorrelationId() : 'ci-init'
      };
      dirState.error = offlineErr;
      renderDirectoryResults();
      return;
    }

    try {
      // Do not block public directory listing on auth/admin check
      var isAdmin = Boolean(dirState.isAdmin);
      if (!dirState.adminChecked) {
        checkAdminStatus().then(function (resolvedAdmin) {
          var adminBox = document.getElementById('ciAdminHeaderActions');
          if (adminBox) adminBox.style.display = resolvedAdmin ? 'flex' : 'none';
          if (resolvedAdmin && !isAdmin) {
            dirCache = {};
            fetchDirectoryColleges();
          }
        });
      } else {
        var adminBox = document.getElementById('ciAdminHeaderActions');
        if (adminBox) adminBox.style.display = isAdmin ? 'flex' : 'none';
      }

      var res = await executeDirectoryQueryWithRetry(isAdmin, fetchToken);
      if (fetchToken !== activeDirFetchToken) return;

      var rows = Array.isArray(res.data) ? res.data : [];
      var totalCount = typeof res.count === 'number' ? res.count : rows.length;

      // Safe pagination: clamp out-of-range page and re-fetch once
      var maxPage = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
      if (totalCount > 0 && dirState.page > maxPage) {
        dirState.page = maxPage;
        persistDirectoryFilters();
        inFlightDirKey = null;
        fetchDirectoryColleges();
        return;
      }

      dirState.colleges = core ? rows.map(core.normalizeCollegeRow) : rows;
      dirState.totalCount = totalCount;
      dirCache[buildDirCacheKey(isAdmin)] = {
        ts: Date.now(),
        colleges: dirState.colleges,
        totalCount: dirState.totalCount
      };
    } catch (err) {
      if (fetchToken !== activeDirFetchToken) return;
      var classified = (err && err._classified) || (core
        ? core.classifyDirectoryError(err, { httpStatus: err && err.status ? err.status : 0 })
        : {
          category: 'unknown',
          title: 'Unexpected loading failure',
          message: 'We could not load the college directory right now. Please try again.',
          retryable: true,
          httpStatus: 0,
          dbErrorCode: err && err.code ? err.code : ''
        });
      var logged = core
        ? core.logStructuredError(classified, {
          filters: dirState,
          endpoint: '/rest/v1/college_information',
          durationMs: Date.now() - startTime
        })
        : { correlationId: 'ci-err' };
      dirState.error = {
        category: classified.category,
        title: classified.title,
        message: classified.message,
        retryable: classified.retryable,
        correlationId: logged.correlationId
      };
      dirState.colleges = [];
      dirState.totalCount = 0;
    } finally {
      if (fetchToken === activeDirFetchToken) {
        inFlightDirKey = null;
        activeDirAbortController = null;
        dirState.loading = false;
        renderDirectoryResults();
      }
    }
  }

  function extractCourseNames(coursesInfo) {
    var rows = C().asArray(coursesInfo);
    return rows
      .map(function (c) {
        return typeof c === 'string' ? c : (c.name || c.course || c.title || '');
      })
      .filter(Boolean);
  }

  function extractSeatCount(col) {
    if (col.mbbs_annual_intake) return Number(col.mbbs_annual_intake).toLocaleString('en-IN');
    var seatInfo = col.seat_information;
    if (!seatInfo) return '--';
    if (seatInfo.total_seats !== undefined && seatInfo.total_seats !== null && seatInfo.total_seats !== '') {
      return Number(seatInfo.total_seats).toLocaleString('en-IN');
    }
    var rows = C().asArray(seatInfo);
    if (!rows.length) return '--';
    var sum = rows.reduce(function (acc, r) { return acc + (Number(r.seats || r.count) || 0); }, 0);
    return sum > 0 ? sum.toLocaleString('en-IN') : '--';
  }

  function renderDirectoryCard(col) {
    var imgSrc = safeUrl(col.college_image) || PLACEHOLDER_SVG;
    var ownership = col.ownership || 'Not specified';
    var isGovt = /govt|government|central|aiims/i.test(ownership);
    var courses = extractCourseNames(col.courses_information);
    var seatCount = extractSeatCount(col);
    var rating = col.reviews_information && col.reviews_information.average_rating
      ? col.reviews_information.average_rating
      : null;

    var locationParts = [col.city, col.state].filter(Boolean);
    var locationText = locationParts.length ? locationParts.join(', ') : '--';

    var adminActionsHtml = dirState.isAdmin
      ? '<div style="display:flex;gap:6px;">' +
        '  <button type="button" class="ci-btn-outline ci-card-edit-btn" data-id="' + esc(col.id) + '" title="Edit College" style="padding:8px 10px;"><i class="fa-solid fa-pen"></i></button>' +
        '  <button type="button" class="ci-btn-danger ci-card-del-btn" data-id="' + esc(col.id) + '" data-name="' + esc(col.college_name) + '" title="Delete College" style="padding:8px 10px;"><i class="fa-solid fa-trash"></i></button>' +
        '</div>'
      : '';

    return (
      '<article class="ci-card">' +
      '  <div class="ci-card-media">' +
      '    <img src="' + esc(imgSrc) + '" alt="' + esc(col.college_name) + (col.city ? ', ' + esc(col.city) : '') + '" loading="lazy" onerror="this.onerror=null;this.src=\'' + PLACEHOLDER_SVG + '\';" />' +
      '    <div class="ci-card-badges">' +
      '      <span class="ci-pill ' + (isGovt ? 'ci-pill-govt' : 'ci-pill-private') + '">' + esc(ownership) + '</span>' +
      (col.college_type ? '<span class="ci-pill ci-pill-yellow">' + esc(col.college_type) + '</span>' : '') +
      '    </div>' +
      '  </div>' +
      '  <div class="ci-card-body">' +
      '    <div class="ci-card-title-row">' +
      '      <h3 class="ci-card-name">' + esc(col.college_name) + '</h3>' +
      (col.short_name ? '<span class="ci-card-short">' + esc(col.short_name) + '</span>' : '') +
      '    </div>' +
      '    <div class="ci-card-location"><i class="fa-solid fa-location-dot" style="color:#7B2FF7;"></i> ' + esc(locationText) + '</div>' +
      '    <div class="ci-card-courses">' +
      (courses.length
        ? courses.slice(0, 4).map(function (c) { return '<span class="ci-course-chip">' + esc(c) + '</span>'; }).join('')
        : '<span class="ci-course-chip" style="color:#64748B;">Courses --</span>') +
      '    </div>' +
      '    <div class="ci-card-stats">' +
      '      <div><div class="ci-card-stat-label">Est. Year</div><div class="ci-card-stat-val">' + (col.establishment_year ? esc(col.establishment_year) : '--') + '</div></div>' +
      '      <div><div class="ci-card-stat-label">MBBS Seats</div><div class="ci-card-stat-val">' + esc(seatCount) + '</div></div>' +
      '      <div><div class="ci-card-stat-label">Rating</div><div class="ci-card-stat-val">' + (rating ? '★ ' + esc(rating) : '--') + '</div></div>' +
      '    </div>' +
      '    <div class="ci-card-footer">' +
      '      <button type="button" class="ci-btn-primary ci-view-details-btn" data-slug="' + esc(col.slug) + '" style="flex:1;">' +
      '        View Details <i class="fa-solid fa-arrow-right"></i>' +
      '      </button>' +
      adminActionsHtml +
      '    </div>' +
      '  </div>' +
      '</article>'
    );
  }

  function renderDirectoryResults() {
    var bodyEl = document.getElementById('ciDirectoryBody');
    var metaEl = document.getElementById('ciResultsMeta');
    var pageEl = document.getElementById('ciPaginationBar');
    if (!bodyEl) return;

    if (dirState.error) {
      var errObj = typeof dirState.error === 'object'
        ? dirState.error
        : { category: 'unknown', title: 'Unable to load colleges', message: String(dirState.error) };
      if (metaEl) metaEl.textContent = errObj.title || 'Unable to load colleges';
      bodyEl.innerHTML =
        '<div class="ci-state-box" data-error-category="' + esc(errObj.category || 'unknown') + '">' +
        '  <div class="ci-state-icon" style="background:#FEE2E2;color:#DC2626;"><i class="fa-solid fa-triangle-exclamation"></i></div>' +
        '  <h2 class="ci-state-title">' + esc(errObj.title || 'Unable to load colleges') + '</h2>' +
        '  <p class="ci-state-desc">' + esc(errObj.message || 'We could not load the college directory right now. Please try again.') + '</p>' +
        '  <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">' +
        '    <button type="button" class="ci-btn-primary" id="ciRetryBtn"><i class="fa-solid fa-rotate-right"></i> Retry</button>' +
        (errObj.category === 'invalid_filter'
          ? '    <button type="button" class="ci-btn-outline" id="ciErrorResetBtn"><i class="fa-solid fa-rotate-left"></i> Reset Filters</button>'
          : '') +
        '  </div>' +
        '</div>';
      var retryBtn = document.getElementById('ciRetryBtn');
      if (retryBtn) retryBtn.addEventListener('click', fetchDirectoryColleges);
      var errResetBtn = document.getElementById('ciErrorResetBtn');
      if (errResetBtn) errResetBtn.addEventListener('click', function () {
        var r = document.getElementById('ciResetFiltersBtn');
        if (r) r.click();
      });
      return;
    }

    var hasActiveFilters = Boolean(
      dirState.search.trim() || dirState.stateFilter || dirState.typeFilter || dirState.courseFilter || dirState.ownershipFilter
    );

    if (metaEl) {
      metaEl.textContent = dirState.totalCount === 1 ? '1 college found' : dirState.totalCount + ' colleges found';
    }

    if (!dirState.colleges.length) {
      bodyEl.innerHTML =
        '<div class="ci-state-box">' +
        '  <div class="ci-state-icon"><i class="fa-solid fa-building-columns"></i></div>' +
        '  <h2 class="ci-state-title">' + (hasActiveFilters ? 'No matching colleges found' : 'No College Records Added Yet') + '</h2>' +
        '  <p class="ci-state-desc">' +
        (hasActiveFilters
          ? 'Try clearing or adjusting your search query and filters to see available colleges.'
          : 'The College Information directory is ready and connected. Published colleges will appear here once added by an administrator.') +
        '  </p>' +
        (hasActiveFilters
          ? '<button type="button" class="ci-btn-outline" id="ciEmptyResetBtn"><i class="fa-solid fa-rotate-left"></i> Clear Filters</button>'
          : (dirState.isAdmin
            ? '<button type="button" class="ci-btn-primary" id="ciEmptyAddBtn"><i class="fa-solid fa-plus"></i> Add First College</button>'
            : '')) +
        '</div>';

      var emptyReset = document.getElementById('ciEmptyResetBtn');
      if (emptyReset) emptyReset.addEventListener('click', function () {
        var r = document.getElementById('ciResetFiltersBtn');
        if (r) r.click();
      });
      var emptyAdd = document.getElementById('ciEmptyAddBtn');
      if (emptyAdd) emptyAdd.addEventListener('click', function () { openAdminCollegeModal(null); });
      if (pageEl) pageEl.innerHTML = '';
      return;
    }

    bodyEl.innerHTML =
      '<div class="ci-grid' + (dirState.viewMode === 'list' ? ' list-view' : '') + '">' +
      dirState.colleges.map(renderDirectoryCard).join('') +
      '</div>';

    bodyEl.querySelectorAll('.ci-view-details-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var slug = btn.getAttribute('data-slug');
        if (slug) window.navigate('college/' + slug);
      });
    });

    bodyEl.querySelectorAll('.ci-card-edit-btn').forEach(function (btn) {
      btn.addEventListener('click', function () { openAdminCollegeModal(btn.getAttribute('data-id')); });
    });

    bodyEl.querySelectorAll('.ci-card-del-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        deleteCollegeRecord(btn.getAttribute('data-id'), btn.getAttribute('data-name'));
      });
    });

    renderPagination();
  }

  function renderPagination() {
    var pageEl = document.getElementById('ciPaginationBar');
    if (!pageEl) return;
    var totalPages = Math.ceil(dirState.totalCount / PAGE_SIZE);
    if (totalPages <= 1) {
      pageEl.innerHTML = '';
      return;
    }

    var buttons = [];
    buttons.push('<button type="button" class="ci-page-btn" data-page="' + (dirState.page - 1) + '"' + (dirState.page <= 1 ? ' disabled' : '') + '>Prev</button>');
    for (var p = 1; p <= totalPages; p++) {
      if (p === 1 || p === totalPages || Math.abs(p - dirState.page) <= 1) {
        buttons.push('<button type="button" class="ci-page-btn' + (p === dirState.page ? ' active' : '') + '" data-page="' + p + '">' + p + '</button>');
      } else if (Math.abs(p - dirState.page) === 2) {
        buttons.push('<span style="color:#64748B;padding:0 4px;">...</span>');
      }
    }
    buttons.push('<button type="button" class="ci-page-btn" data-page="' + (dirState.page + 1) + '"' + (dirState.page >= totalPages ? ' disabled' : '') + '>Next</button>');

    pageEl.innerHTML = buttons.join('');
    pageEl.querySelectorAll('.ci-page-btn[data-page]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var next = Number(btn.getAttribute('data-page'));
        if (next >= 1 && next <= totalPages && next !== dirState.page) {
          dirState.page = next;
          fetchDirectoryColleges();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      });
    });
  }

  window.loadCollegeDirectory = function () {
    var core = Core();
    if (core) {
      var urlFilters = core.parseFiltersFromSearch(window.location.search);
      var storedFilters = !urlFilters ? core.readDirectoryFilterPreferences() : null;
      var resolved = urlFilters || storedFilters;
      if (resolved) {
        dirState.search = resolved.search;
        dirState.stateFilter = resolved.stateFilter;
        dirState.typeFilter = resolved.typeFilter;
        dirState.courseFilter = resolved.courseFilter;
        dirState.ownershipFilter = resolved.ownershipFilter;
        dirState.sortBy = resolved.sortBy;
        dirState.viewMode = resolved.viewMode;
        dirState.page = resolved.page;
      }
    }
    if (!dirState.initialized) {
      buildDirectoryShell();
    } else {
      syncControlsToDirState();
    }
    fetchDirectoryColleges();
  };

  // ─── Individual College Profile Page ─────────────────────────────────────────
  window.loadCollegeData = async function (slug) {
    var container = document.getElementById('college-content');
    if (!container) return;

    if (!slug) {
      renderProfileError('No college specified.');
      return;
    }

    var loadToken = ++activeProfileLoadToken;

    function applyCollegeProfile(college) {
      profileState.college = college;
      profileState.cutoffs = Array.isArray(college.cutoff_information) ? college.cutoff_information : [];
      profileState.related = [];
      profileState.reviews = [];
      profileState.reviewRating = 5;
      profileState.reviewSubmitting = false;
      profileState.reviewMessage = null;
      profileState.activeTab = 'overview';
      profileState.selectedQuota = 'All India Quota (15%)';
      profileState.selectedCutoffCat = 'All';
      profileState.selectedCutoffYear = 'All';
      profileState.selectedGalleryCat = 'All';

      window.collegeDataCache[slug] = college;
      writeProfileSessionCache(slug, college);
      updateSeoMetadata(college);
      renderCollegeProfilePage(college, profileState.cutoffs, []);

      // Load related colleges and reviews in background without blocking initial render
      Promise.all([
        window.supabaseClient
          .from('college_information')
          .select('id, college_name, short_name, slug, city, state, ownership, college_type, college_image, establishment_year')
          .eq('publication_status', 'published')
          .neq('id', college.id)
          .limit(3),
        window.supabaseClient
          .from('college_reviews')
          .select('*')
          .eq('college_id', college.id)
          .eq('status', 'published')
          .order('created_at', { ascending: false })
      ]).then(function (results) {
        if (loadToken !== activeProfileLoadToken) return;
        var relatedRes = results[0];
        var reviewsRes = results[1];
        profileState.related = (relatedRes && relatedRes.data) ? relatedRes.data : [];
        profileState.reviews = (reviewsRes && !reviewsRes.error && Array.isArray(reviewsRes.data)) ? reviewsRes.data : [];

        var relWrap = document.getElementById('ciRelatedSection');
        if (relWrap && profileState.related.length) {
          relWrap.innerHTML =
            '<section class="ci-section-card" style="margin-top:20px;">' +
            '  <div class="ci-section-head"><h2 class="ci-section-title"><span class="ci-section-icon"><i class="fa-solid fa-building-columns"></i></span>Related Colleges</h2></div>' +
            renderRelatedColleges(profileState.related) +
            '</section>';
        }
        if (profileState.activeTab === 'reviews') {
          renderActiveTabPanel();
        }
      }).catch(function () { /* non-blocking */ });

      if (!dirState.adminChecked) {
        checkAdminStatus().then(function (resolvedAdmin) {
          if (resolvedAdmin && loadToken === activeProfileLoadToken && !document.getElementById('ciProfileEditBtn')) {
            renderCollegeProfilePage(college, profileState.cutoffs, profileState.related);
          }
        });
      }
    }

    // Instant render from memory or sessionStorage cache if available
    var cachedCollege = window.collegeDataCache[slug] || readProfileSessionCache(slug);
    if (cachedCollege && window.CollegeComponents && window.supabaseClient) {
      applyCollegeProfile(cachedCollege);
      return;
    }

    container.innerHTML =
      '<div class="ci-container"><div class="ci-skeleton-grid">' +
      '<div class="ci-skeleton-card"></div><div class="ci-skeleton-card"></div><div class="ci-skeleton-card"></div>' +
      '</div></div>';

    var ready = await waitForDependencies(5000);
    if (loadToken !== activeProfileLoadToken) return;

    if (!ready || !window.supabaseClient) {
      renderProfileError('Database client is not ready. Please refresh the page.');
      return;
    }

    try {
      var { data: college, error } = await window.supabaseClient
        .from('college_information')
        .select('*')
        .eq('slug', slug)
        .maybeSingle();

      if (loadToken !== activeProfileLoadToken) return;
      if (error) throw error;

      if (!college) {
        container.innerHTML =
          '<div class="ci-container"><div class="ci-state-box">' +
          '  <div class="ci-state-icon"><i class="fa-solid fa-building-circle-xmark"></i></div>' +
          '  <h2 class="ci-state-title">College Profile Not Found</h2>' +
          '  <p class="ci-state-desc">This college record may not be published yet or the URL slug is invalid.</p>' +
          '  <button type="button" class="ci-btn-primary" onclick="window.navigate(\'colleges\')"><i class="fa-solid fa-arrow-left"></i> Back to College Information</button>' +
          '</div></div>';
        return;
      }

      applyCollegeProfile(college);
    } catch (err) {
      console.error('[CollegeInfo] Profile load error:', err);
      renderProfileError(err.message || 'Failed to load college profile.');
    }
  };

  function renderProfileError(msg) {
    var container = document.getElementById('college-content');
    if (!container) return;
    container.innerHTML =
      '<div class="ci-container"><div class="ci-state-box">' +
      '  <div class="ci-state-icon" style="background:#FEE2E2;color:#DC2626;"><i class="fa-solid fa-triangle-exclamation"></i></div>' +
      '  <h2 class="ci-state-title">Unable to Load Profile</h2>' +
      '  <p class="ci-state-desc">' + esc(msg) + '</p>' +
      '  <button type="button" class="ci-btn-primary" onclick="window.navigate(\'colleges\')">Back to Directory</button>' +
      '</div></div>';
  }

  function renderProfileSectionCard(secId, title, icon, innerHtml, collapsible) {
    return (
      '<section id="' + esc(secId) + '" class="ci-section-card">' +
      '  <div class="ci-section-head">' +
      '    <h2 class="ci-section-title"><span class="ci-section-icon"><i class="fa-solid ' + esc(icon) + '"></i></span>' + esc(title) + '</h2>' +
      (collapsible ? '<button type="button" class="ci-collapse-btn" aria-expanded="true">Collapse</button>' : '') +
      '  </div>' +
      '  <div class="ci-section-body">' + innerHtml + '</div>' +
      '</section>'
    );
  }

  function renderContactSection(col) {
    var cInfo = col.contact_information || {};
    var phone = cInfo.phone || col.contact_number || '';
    var genEmail = cInfo.general_email || col.email || '';
    var admEmail = cInfo.admission_email || '';
    var websiteUrl = safeUrl(cInfo.website || col.official_website);
    var websiteLabel = (cInfo.website || col.official_website || '').replace(/^https?:\/\//i, '').replace(/\/$/, '');
    var hasDirectContact = Boolean(phone || genEmail || admEmail || websiteUrl);
    var fullAddress = cInfo.address || [col.address, col.city, col.state, col.pincode, col.country].filter(Boolean).join(', ');
    var mapsUrl = safeUrl(cInfo.maps_url) ||
      (fullAddress ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(col.college_name + ' ' + fullAddress) : '');
    var embedMapUrl = safeUrl(cInfo.embed_map_url);
    var waMsg = encodeURIComponent('Hi DC NEET Counselling, I want guidance regarding ' + col.college_name + (col.city ? ', ' + col.city : '') + '.');
    var waUrl = (safeUrl(cInfo.counselling_whatsapp_url) || DC_WHATSAPP_BASE) + '?text=' + waMsg;

    var leftCardHtml = hasDirectContact
      ? '  <div class="ci-subcard">' +
        '    <div class="ci-subcard-title">Phone & Emails</div>' +
        '    <div style="display:flex;flex-direction:column;gap:8px;font-size:14px;color:#0F172A;">' +
        (phone ? '      <div><strong>Phone:</strong> <a href="tel:' + esc(phone) + '" style="color:#581C87;font-weight:700;">' + esc(phone) + '</a></div>' : '') +
        (genEmail ? '      <div><strong>General Email:</strong> <a href="mailto:' + esc(genEmail) + '" style="color:#581C87;">' + esc(genEmail) + '</a></div>' : '') +
        (admEmail ? '      <div><strong>Admission Email:</strong> <a href="mailto:' + esc(admEmail) + '" style="color:#581C87;">' + esc(admEmail) + '</a></div>' : '') +
        (websiteUrl ? '      <div><strong>Official Website:</strong> <a href="' + esc(websiteUrl) + '" target="_blank" rel="noopener noreferrer" style="color:#581C87;font-weight:600;">' + esc(websiteLabel) + '</a></div>' : '') +
        '    </div>' +
        '  </div>'
      : '  <div class="ci-subcard">' +
        '    <div class="ci-subcard-title">Institution Details</div>' +
        '    <div style="font-size:15px;font-weight:700;color:#3B0764;margin-bottom:6px;">' + esc(col.college_name) + '</div>' +
        (col.short_name ? '<div style="font-size:13px;color:#581C87;font-weight:600;margin-bottom:8px;">' + esc(col.short_name) + '</div>' : '') +
        '    <div style="font-size:13.5px;color:#475569;line-height:1.55;"><strong>Location:</strong> ' + esc(fullAddress || '--') + '</div>' +
        '  </div>';

    var rightCardHtml =
      '  <div class="ci-subcard">' +
      '    <div class="ci-subcard-title">Campus Address & Directions</div>' +
      '    <div style="font-size:14px;color:#0F172A;line-height:1.55;margin-bottom:12px;">' + esc(fullAddress || '--') + '</div>' +
      '    <div style="display:flex;flex-wrap:wrap;gap:8px;">' +
      (mapsUrl ? '<a href="' + esc(mapsUrl) + '" target="_blank" rel="noopener noreferrer" class="ci-btn-outline"><i class="fa-solid fa-map-location-dot"></i> Open in Google Maps</a>' : '') +
      '      <a href="' + esc(waUrl) + '" target="_blank" rel="noopener noreferrer" class="ci-btn-whatsapp"><i class="fa-brands fa-whatsapp"></i> DC NEET Counselling Enquiry</a>' +
      '    </div>' +
      '  </div>';

    var mapEmbedHtml = embedMapUrl
      ? '<div class="ci-map-wrap" style="margin-top:16px;">' +
        '  <iframe title="' + esc(col.college_name) + ' Location Map" src="' + esc(embedMapUrl) + '" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe>' +
        '</div>'
      : '';

    return '<div class="ci-info-grid-2">' + leftCardHtml + rightCardHtml + '</div>' + mapEmbedHtml;
  }

  function renderRelatedColleges(related) {
    if (!related || !related.length) return '';
    return (
      '<div class="ci-grid" style="margin-top:4px;">' +
      related.map(renderDirectoryCard).join('') +
      '</div>'
    );
  }

  function renderPublicReviewsTab(col) {
    var reviews = Array.isArray(profileState.reviews) ? profileState.reviews : [];
    var total = reviews.length;
    var sum = reviews.reduce(function (acc, r) { return acc + (Number(r.rating) || 0); }, 0);
    var avg = total ? (sum / total).toFixed(1) : null;
    var selectedRating = Number(profileState.reviewRating) || 5;

    function starsHtml(val) {
      var out = '';
      for (var i = 1; i <= 5; i++) {
        out += '<i class="' + (i <= Math.round(val) ? 'fa-solid' : 'fa-regular') + ' fa-star" style="color:#F59E0B;"></i>';
      }
      return out;
    }

    var summaryHtml =
      '<div class="ci-subcard" style="margin-bottom:18px;background:#FAF5FF !important;border-color:#E9D5FF;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;">' +
      '  <div style="display:flex;align-items:center;gap:14px;">' +
      '    <div style="font-size:32px;font-weight:800;color:#581C87;">' + (avg ? esc(avg) : '0.0') + '<span style="font-size:16px;color:#64748B;">/5</span></div>' +
      '    <div>' +
      '      <div style="display:flex;gap:3px;font-size:15px;">' + starsHtml(avg || 0) + '</div>' +
      '      <div style="font-size:13px;color:#475569;margin-top:3px;">' + (total ? 'Based on ' + total + ' public ' + (total === 1 ? 'review' : 'reviews') : 'No public reviews yet — be the first to share your experience!') + '</div>' +
      '    </div>' +
      '  </div>' +
      '</div>';

    var msgHtml = '';
    if (profileState.reviewMessage) {
      var isErr = profileState.reviewMessage.type === 'error';
      msgHtml =
        '<div style="margin-bottom:14px;padding:10px 14px;border-radius:10px;font-size:13.5px;font-weight:600;' +
        (isErr ? 'background:#FEF2F2;color:#991B1B;border:1px solid #FECACA;' : 'background:#ECFDF5;color:#065F46;border:1px solid #A7F3D0;') + '">' +
        esc(profileState.reviewMessage.text) +
        '</div>';
    }

    var starButtonsHtml = '';
    for (var s = 1; s <= 5; s++) {
      var activeStar = s <= selectedRating;
      starButtonsHtml +=
        '<button type="button" class="ci-review-star-btn" data-rating="' + s + '" aria-label="Rate ' + s + ' out of 5" ' +
        'style="background:transparent;border:none;cursor:pointer;font-size:22px;padding:2px 4px;color:' + (activeStar ? '#F59E0B' : '#CBD5E1') + ';">' +
        '<i class="' + (activeStar ? 'fa-solid' : 'fa-regular') + ' fa-star"></i>' +
        '</button>';
    }

    var formHtml =
      '<div class="ci-subcard" style="margin-bottom:20px;">' +
      '  <h3 class="ci-course-group-title" style="margin-top:0;margin-bottom:12px;">Write a Public Review</h3>' +
      msgHtml +
      '  <form id="ciPublicReviewForm" style="display:flex;flex-direction:column;gap:12px;">' +
      '    <div class="ci-info-grid-2">' +
      '      <div>' +
      '        <label for="ciReviewName" style="display:block;font-size:12.5px;font-weight:600;color:#475569;margin-bottom:5px;">Your Name *</label>' +
      '        <input type="text" id="ciReviewName" class="ci-input" placeholder="Enter your name" minlength="2" maxlength="80" required />' +
      '      </div>' +
      '      <div>' +
      '        <label for="ciReviewRole" style="display:block;font-size:12.5px;font-weight:600;color:#475569;margin-bottom:5px;">Who are you? (Optional)</label>' +
      '        <select id="ciReviewRole" class="ci-select">' +
      '          <option value="MBBS Student">MBBS Student</option>' +
      '          <option value="Intern / Alumni">Intern / Alumni</option>' +
      '          <option value="PG Resident">PG Resident</option>' +
      '          <option value="Parent">Parent</option>' +
      '          <option value="NEET Aspirant">NEET Aspirant</option>' +
      '          <option value="Visitor">Visitor</option>' +
      '        </select>' +
      '      </div>' +
      '    </div>' +
      '    <div>' +
      '      <div style="font-size:12.5px;font-weight:600;color:#475569;margin-bottom:4px;">Your Rating *</div>' +
      '      <div id="ciReviewStarPicker" style="display:inline-flex;align-items:center;gap:2px;">' + starButtonsHtml + '</div>' +
      '    </div>' +
      '    <div>' +
      '      <label for="ciReviewTitle" style="display:block;font-size:12.5px;font-weight:600;color:#475569;margin-bottom:5px;">Review Title (Optional)</label>' +
      '      <input type="text" id="ciReviewTitle" class="ci-input" placeholder="e.g. Great clinical exposure and faculty" maxlength="120" />' +
      '    </div>' +
      '    <div>' +
      '      <label for="ciReviewComment" style="display:block;font-size:12.5px;font-weight:600;color:#475569;margin-bottom:5px;">Your Review *</label>' +
      '      <textarea id="ciReviewComment" class="ci-input" rows="4" style="height:auto;padding:10px 12px;" placeholder="Share your honest experience about academics, hospital, hostel, campus..." minlength="5" maxlength="2000" required></textarea>' +
      '    </div>' +
      '    <div>' +
      '      <button type="submit" class="ci-btn-primary" ' + (profileState.reviewSubmitting ? 'disabled' : '') + '>' +
      '        <i class="fa-solid fa-paper-plane"></i> ' + (profileState.reviewSubmitting ? 'Submitting...' : 'Post Public Review') +
      '      </button>' +
      '    </div>' +
      '  </form>' +
      '</div>';

    var listHtml = '';
    if (total) {
      listHtml =
        '<h3 class="ci-course-group-title" style="margin-bottom:12px;">All Public Reviews (' + total + ')</h3>' +
        '<div style="display:flex;flex-direction:column;gap:12px;">' +
        reviews.map(function (r) {
          var dateStr = r.created_at ? new Date(r.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
          return (
            '<div class="ci-subcard">' +
            '  <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:8px;margin-bottom:6px;">' +
            '    <div>' +
            '      <strong style="font-size:14.5px;color:#0F172A;">' + esc(r.reviewer_name || 'Anonymous') + '</strong>' +
            (r.reviewer_role ? ' <span class="ci-pill ci-pill-purple" style="margin-left:6px;font-size:11px;padding:2px 8px;">' + esc(r.reviewer_role) + '</span>' : '') +
            '    </div>' +
            '    <div style="display:flex;align-items:center;gap:8px;">' +
            '      <span style="display:inline-flex;gap:2px;font-size:13px;">' + starsHtml(r.rating || 5) + '</span>' +
            (dateStr ? '<span style="font-size:12px;color:#64748B;">' + esc(dateStr) + '</span>' : '') +
            '    </div>' +
            '  </div>' +
            (r.title ? '<div style="font-size:14px;font-weight:700;color:#3B0764;margin-bottom:4px;">' + esc(r.title) + '</div>' : '') +
            '  <div style="font-size:13.5px;color:#334155;line-height:1.6;white-space:pre-line;">' + esc(r.comment) + '</div>' +
            '</div>'
          );
        }).join('') +
        '</div>';
    }

    return summaryHtml + formHtml + listHtml;
  }

  function renderOverviewTab(col) {
    var locationText = [col.city, col.state, col.country].filter(Boolean).join(', ');
    var recList = Array.isArray(col.recognition) ? col.recognition : [];
    var recText = recList.map(function (r) { return typeof r === 'string' ? r : (r.name || r.body || ''); }).filter(Boolean).join(', ');
    var intakeVal = col.mbbs_annual_intake || (col.seat_information && col.seat_information.total_seats) || null;
    var nirfRank = col.ranking_information && col.ranking_information.nirf_rank ? '#' + col.ranking_information.nirf_rank : null;
    var nirfOverall = col.ranking_information && col.ranking_information.nirf_overall_rank ? '#' + col.ranking_information.nirf_overall_rank : null;
    var campusItem = col.infrastructure_information && Array.isArray(col.infrastructure_information.items)
      ? col.infrastructure_information.items.find(function (it) { return /^campus$/i.test(it.name || ''); })
      : null;
    var campusArea = campusItem && campusItem.metric ? campusItem.metric : null;
    var hospitalBeds = col.hospital_information && col.hospital_information.bed_count ? col.hospital_information.bed_count : null;
    var avgRating = col.reviews_information && col.reviews_information.average_rating ? col.reviews_information.average_rating : null;
    var totalReviews = col.reviews_information && col.reviews_information.total_reviews ? col.reviews_information.total_reviews : null;

    var seatInfo = col.seat_information || {};
    var bondInfo = col.bond_information || {};
    var hostelInfo = col.hostel_information || {};
    var nirfInstId = col.ranking_information && col.ranking_information.institution_id ? col.ranking_information.institution_id : null;
    var officialWebsite = col.official_website ? col.official_website.replace(/^https?:\/\//i, '').replace(/\/$/, '') : null;

    var highlights = [
      col.establishment_year ? { label: 'Established Year', val: String(col.establishment_year) } : null,
      (col.ownership || col.college_type) ? { label: 'College Type', val: recList.some(function (r) { return /public/i.test(String(r)); }) ? 'Public / Government Institute' : [col.ownership, col.college_type].filter(Boolean).join(' ') } : null,
      col.affiliated_university ? { label: 'University', val: col.affiliated_university } : null,
      recText && !/public/i.test(recText) ? { label: 'Recognition', val: recText } : null,
      seatInfo.nmc_college_code ? { label: 'NMC College Code', val: seatInfo.nmc_college_code } : null,
      seatInfo.mcc_institute_code ? { label: 'MCC Institute Code', val: seatInfo.mcc_institute_code } : null,
      seatInfo.gujarat_counselling_code ? { label: 'Counselling Code', val: seatInfo.gujarat_counselling_code } : null,
      intakeVal ? { label: 'Annual MBBS Intake', val: seatInfo.mbbs_intake || (intakeVal + ' Seats') } : null,
      { label: 'MBBS Duration', val: col.mbbs_duration || '5.5 Years (4.5 + 1 Yr Internship)' },
      col.admission_exam ? { label: 'Entrance Examination', val: col.admission_exam } : null,
      seatInfo.nri_seats ? { label: 'NRI Seats', val: seatInfo.nri_seats } : null,
      campusArea ? { label: 'Campus Area', val: campusArea } : null,
      hospitalBeds ? { label: 'Hospital Beds', val: hospitalBeds } : null,
      nirfRank ? { label: 'NIRF Medical Ranking', val: nirfRank + (col.ranking_information.nirf_year ? ' (' + col.ranking_information.nirf_year + ')' : '') + (nirfInstId ? ' • ID: ' + nirfInstId : '') } : null,
      nirfOverall ? { label: 'NIRF Overall Ranking', val: nirfOverall + (col.ranking_information.nirf_overall_year ? ' (' + col.ranking_information.nirf_overall_year + ')' : '') } : null,
      bondInfo.mbbs_service_bond ? { label: 'MBBS Service Bond', val: [bondInfo.mbbs_service_bond, bondInfo.security_mode, bondInfo.applicable_quotas].filter(Boolean).join('. ') } : null,
      hostelInfo.available ? { label: 'Hostel Facilities', val: hostelInfo.available } : null,
      officialWebsite ? { label: 'Official Website', val: officialWebsite } : null,
      avgRating ? { label: 'Student Rating', val: avgRating + '/5' + (totalReviews ? ' (' + totalReviews + ' reviews)' : '') } : null
    ].filter(Boolean);

    return (
      (col.description
        ? '<div style="margin-bottom:18px;"><p style="margin:0;color:#334155;font-size:15px;line-height:1.78;white-space:pre-line;">' + esc(col.description) + '</p></div>'
        : '') +
      (highlights.length
        ? '<div class="ci-overview-highlights">' +
          highlights.map(function (h) {
            return '<div class="ci-subcard"><div class="ci-subcard-title">' + esc(h.label) + '</div><div class="ci-subcard-val" style="font-size:14.5px;">' + esc(h.val) + '</div></div>';
          }).join('') +
          '</div>'
        : '') +
      (locationText
        ? '<div class="ci-subcard"><div class="ci-subcard-title">Location</div><div class="ci-subcard-val" style="font-size:14.5px;">' + esc(col.address || locationText) + '</div></div>'
        : '')
    );
  }

  function buildTabDefinitions(col, cutoffs) {
    var tabs = [];

    // 1. Overview
    tabs.push({
      id: 'overview',
      nav: 'Overview',
      title: 'College Overview & Quick Highlights',
      icon: 'fa-circle-info',
      render: function () { return renderOverviewTab(col); }
    });

    // 2. Courses
    var coursesHtml = C().renderCoursesAndSpecializations(col.courses_information, col.specializations);
    if (coursesHtml) {
      tabs.push({
        id: 'courses',
        nav: 'Courses',
        title: 'Courses & Specializations',
        icon: 'fa-book-medical',
        render: function () { return coursesHtml; }
      });
    }

    // 3. Fees
    var feesHtml = C().renderFeeTable(col.fees_information);
    if (feesHtml) {
      tabs.push({
        id: 'fees',
        nav: 'Fees',
        title: 'Fee Structure',
        icon: 'fa-indian-rupee-sign',
        render: function () { return feesHtml; }
      });
    }

    // 4. Cutoff
    var cutoffSource = (cutoffs && cutoffs.length) ? cutoffs : col.cutoff_information;
    var cutoffHtml = C().renderCutoffComparison(
      cutoffSource,
      profileState.selectedQuota,
      profileState.selectedCutoffCat,
      profileState.selectedCutoffYear
    );
    if (cutoffHtml) {
      tabs.push({
        id: 'cutoff',
        nav: 'Cutoff',
        title: 'NEET UG Final Cutoff (Final Closing AIR)',
        icon: 'fa-chart-line',
        render: function () {
          return C().renderCutoffComparison(
            (cutoffs && cutoffs.length) ? cutoffs : col.cutoff_information,
            profileState.selectedQuota,
            profileState.selectedCutoffCat,
            profileState.selectedCutoffYear
          );
        }
      });
    }

    // 5. Seats
    var seatsHtml = C().renderSeatMatrixTable(col.seat_information);
    if (seatsHtml) {
      tabs.push({
        id: 'seats',
        nav: 'Seats',
        title: 'Seat Information',
        icon: 'fa-chair',
        render: function () { return seatsHtml; }
      });
    }

    // 6. Admission
    var admissionHtml = C().renderAdmissionProcess(col.admission_information, col.eligibility);
    if (admissionHtml) {
      tabs.push({
        id: 'admission',
        nav: 'Admission',
        title: 'Admission Process, Eligibility & Documents',
        icon: 'fa-clipboard-check',
        render: function () { return admissionHtml; }
      });
    }

    // 8. Hospital
    var hospitalHtml = C().renderHospitalCards(col.hospital_information);
    if (hospitalHtml) {
      tabs.push({
        id: 'hospital',
        nav: 'Hospital',
        title: 'Associated Hospital & Clinical Exposure',
        icon: 'fa-hospital',
        render: function () { return hospitalHtml; }
      });
    }

    // 10. Public Reviews
    tabs.push({
      id: 'reviews',
      nav: 'Reviews',
      title: 'Public Reviews',
      icon: 'fa-star',
      render: function () { return renderPublicReviewsTab(col); }
    });

    // 15. FAQs
    var faqHtml = C().renderFaqAccordion(col.faq_information);
    if (faqHtml) {
      tabs.push({
        id: 'faqs',
        nav: 'FAQs',
        title: 'Frequently Asked Questions',
        icon: 'fa-circle-question',
        render: function () { return faqHtml; }
      });
    }

    // 16. Contact
    if (hasData(col.contact_information) || col.contact_number || col.email || col.address) {
      tabs.push({
        id: 'contact',
        nav: 'Contact',
        title: 'Contact Information & Counselling Enquiry',
        icon: 'fa-phone',
        render: function () { return renderContactSection(col); }
      });
    }

    return tabs;
  }

  function renderActiveTabPanel() {
    var panelEl = document.getElementById('ciTabPanel');
    var col = profileState.college;
    if (!panelEl || !col) return;

    var tabDef = profileState.tabs.find(function (t) { return t.id === profileState.activeTab; }) || profileState.tabs[0];
    if (!tabDef) return;

    panelEl.setAttribute('aria-labelledby', 'ci-tab-btn-' + tabDef.id);
    panelEl.innerHTML =
      '<div class="ci-tab-panel-fade">' +
      '  <div class="ci-section-head">' +
      '    <h2 class="ci-section-title"><span class="ci-section-icon"><i class="fa-solid ' + esc(tabDef.icon) + '"></i></span>' + esc(tabDef.title) + '</h2>' +
      '  </div>' +
      '  <div class="ci-section-body">' + tabDef.render() + '</div>' +
      '</div>';

    bindTabPanelControls(col, tabDef.id);
  }

  function bindTabPanelControls(col, tabId) {
    var panelEl = document.getElementById('ciTabPanel');
    if (!panelEl) return;

    if (tabId === 'cutoff') {
      panelEl.querySelectorAll('.ci-quota-tab').forEach(function (btn) {
        btn.addEventListener('click', function () {
          profileState.selectedQuota = btn.getAttribute('data-quota');
          renderActiveTabPanel();
        });
      });
      var yearSel = panelEl.querySelector('#ciCutoffYearSelect');
      if (yearSel) {
        yearSel.addEventListener('change', function (e) {
          profileState.selectedCutoffYear = e.target.value;
          renderActiveTabPanel();
        });
      }
      var catSel = panelEl.querySelector('#ciCutoffCatSelect');
      if (catSel) {
        catSel.addEventListener('change', function (e) {
          profileState.selectedCutoffCat = e.target.value;
          renderActiveTabPanel();
        });
      }
    }

    if (tabId === 'gallery') {
      panelEl.querySelectorAll('.ci-gallery-tab').forEach(function (btn) {
        btn.addEventListener('click', function () {
          profileState.selectedGalleryCat = btn.getAttribute('data-gallery-cat');
          renderActiveTabPanel();
        });
      });
      panelEl.querySelectorAll('.ci-gallery-item[data-lightbox-src]').forEach(function (item) {
        item.addEventListener('click', function () {
          window.openGalleryLightbox(item.getAttribute('data-lightbox-src'));
        });
      });
    }

    if (tabId === 'reviews') {
      panelEl.querySelectorAll('.ci-review-star-btn').forEach(function (btn) {
        btn.addEventListener('click', function () {
          profileState.reviewRating = Number(btn.getAttribute('data-rating')) || 5;
          panelEl.querySelectorAll('.ci-review-star-btn').forEach(function (b) {
            var val = Number(b.getAttribute('data-rating')) || 0;
            var active = val <= profileState.reviewRating;
            b.style.color = active ? '#F59E0B' : '#CBD5E1';
            var icon = b.querySelector('i');
            if (icon) icon.className = (active ? 'fa-solid' : 'fa-regular') + ' fa-star';
          });
        });
      });

      var revForm = panelEl.querySelector('#ciPublicReviewForm');
      if (revForm) {
        revForm.addEventListener('submit', async function (e) {
          e.preventDefault();
          if (profileState.reviewSubmitting || !window.supabaseClient) return;

          var nameVal = (panelEl.querySelector('#ciReviewName').value || '').trim();
          var roleVal = (panelEl.querySelector('#ciReviewRole').value || '').trim();
          var titleVal = (panelEl.querySelector('#ciReviewTitle').value || '').trim();
          var commentVal = (panelEl.querySelector('#ciReviewComment').value || '').trim();
          var ratingVal = Number(profileState.reviewRating) || 5;

          if (nameVal.length < 2 || commentVal.length < 5) {
            profileState.reviewMessage = { type: 'error', text: 'Please enter your name (min 2 chars) and a review (min 5 chars).' };
            renderActiveTabPanel();
            return;
          }

          profileState.reviewSubmitting = true;
          profileState.reviewMessage = null;
          renderActiveTabPanel();

          try {
            var payload = {
              college_id: col.id,
              reviewer_name: nameVal,
              reviewer_role: roleVal || null,
              rating: ratingVal,
              title: titleVal || null,
              comment: commentVal,
              status: 'published'
            };

            var { data: inserted, error: insertErr } = await window.supabaseClient
              .from('college_reviews')
              .insert([payload])
              .select('*')
              .single();

            if (insertErr) throw insertErr;

            profileState.reviews = [inserted || Object.assign({ created_at: new Date().toISOString() }, payload)].concat(profileState.reviews || []);
            profileState.reviewRating = 5;
            profileState.reviewMessage = { type: 'success', text: 'Thank you! Your public review has been posted.' };
          } catch (err) {
            console.error('[CollegeInfo] Public review submit error:', err);
            profileState.reviewMessage = { type: 'error', text: err.message || 'Unable to submit review right now. Please try again.' };
          } finally {
            profileState.reviewSubmitting = false;
            renderActiveTabPanel();
          }
        });
      }
    }

    if (tabId === 'faqs') {
      panelEl.querySelectorAll('.ci-faq-q').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var item = btn.closest('.ci-faq-item');
          if (item) item.classList.toggle('open');
        });
      });
    }
  }

  function renderCollegeProfilePage(col, cutoffs, related) {
    var container = document.getElementById('college-content');
    if (!container) return;

    var imgSrc = safeUrl(col.college_image) || PLACEHOLDER_SVG;
    var locationText = [col.city, col.state].filter(Boolean).join(', ') || '--';
    var recList = Array.isArray(col.recognition) ? col.recognition : [];
    var recText = recList.length ? recList.map(function (r) { return typeof r === 'string' ? r : (r.name || r.body || ''); }).filter(Boolean).join(', ') : '--';
    var intakeVal = col.mbbs_annual_intake || (col.seat_information && col.seat_information.total_seats) || null;
    var nirfRank = col.ranking_information && col.ranking_information.nirf_rank ? '#' + col.ranking_information.nirf_rank : '--';
    var nirfYear = col.ranking_information && col.ranking_information.nirf_year ? col.ranking_information.nirf_year : '';
    var hospitalBeds = col.hospital_information && col.hospital_information.bed_count ? col.hospital_information.bed_count : null;
    var campusItem = col.infrastructure_information && Array.isArray(col.infrastructure_information.items)
      ? col.infrastructure_information.items.find(function (it) { return /^campus$/i.test(it.name || ''); })
      : null;
    var campusArea = campusItem && campusItem.metric ? campusItem.metric : null;
    var avgRating = col.reviews_information && col.reviews_information.average_rating ? col.reviews_information.average_rating : null;
    var totalReviews = col.reviews_information && col.reviews_information.total_reviews ? col.reviews_information.total_reviews : null;

    var waMsg = encodeURIComponent('Hi DC NEET Counselling, I need counselling guidance for ' + col.college_name + '.');
    var waUrl = DC_WHATSAPP_BASE + '?text=' + waMsg;

    profileState.tabs = buildTabDefinitions(col, cutoffs);
    if (!profileState.tabs.some(function (t) { return t.id === profileState.activeTab; })) {
      profileState.activeTab = profileState.tabs[0] ? profileState.tabs[0].id : 'overview';
    }

    var ownershipLabel = (col.ownership && col.college_type)
      ? col.ownership + ' ' + col.college_type + ' College'
      : (col.ownership || col.college_type || 'Medical College');

    var relatedHtml = '<div id="ciRelatedSection">' +
      ((related && related.length)
        ? '<section class="ci-section-card" style="margin-top:20px;">' +
          '  <div class="ci-section-head"><h2 class="ci-section-title"><span class="ci-section-icon"><i class="fa-solid fa-building-columns"></i></span>Related Colleges</h2></div>' +
          renderRelatedColleges(related) +
          '</section>'
        : '') +
      '</div>';

    var metaThirdItem = col.affiliated_university
      ? '<div class="ci-meta-item"><div class="ci-meta-icon"><i class="fa-solid fa-university"></i></div><div><div class="ci-meta-label">University</div><div class="ci-meta-value">' + C().formatVal(col.affiliated_university) + '</div></div></div>'
      : (campusArea
        ? '<div class="ci-meta-item"><div class="ci-meta-icon"><i class="fa-solid fa-map"></i></div><div><div class="ci-meta-label">Campus Area</div><div class="ci-meta-value">' + esc(campusArea) + '</div></div></div>'
        : '<div class="ci-meta-item"><div class="ci-meta-icon"><i class="fa-solid fa-university"></i></div><div><div class="ci-meta-label">University</div><div class="ci-meta-value">--</div></div></div>');

    var firstQuickStat = intakeVal
      ? '<div class="ci-quick-stat"><div class="ci-quick-stat-icon"><i class="fa-solid fa-chair"></i></div><div><div class="ci-quick-stat-label">MBBS Annual Intake</div><div class="ci-quick-stat-value">' + esc(intakeVal) + '</div></div></div>'
      : '<div class="ci-quick-stat"><div class="ci-quick-stat-icon"><i class="fa-solid fa-hospital"></i></div><div><div class="ci-quick-stat-label">Hospital Capacity</div><div class="ci-quick-stat-value" style="font-size:15px;">' + esc(hospitalBeds || '--') + '</div></div></div>';

    var html =
      '<div class="ci-container">' +
      '  <div class="ci-breadcrumb">' +
      '    <nav class="ci-breadcrumbs" aria-label="Breadcrumb">' +
      '      <a href="javascript:void(0)" onclick="window.navigate(\'home\');">Home</a>' +
      '      <span>/</span>' +
      '      <a href="javascript:void(0)" onclick="window.navigate(\'colleges\');">College Information</a>' +
      '      <span>/</span>' +
      '      <span style="color:#0F172A;font-weight:600;">' + esc(col.college_name) + '</span>' +
      '    </nav>' +
      (dirState.isAdmin
        ? '<button type="button" class="ci-btn-outline" id="ciProfileEditBtn"><i class="fa-solid fa-pen"></i> Edit College Profile</button>'
        : '') +
      '  </div>' +
      '  <div class="ci-profile-header">' +
      '    <div class="ci-profile-header-grid">' +
      '      <div class="ci-profile-image-wrap">' +
      '        <img src="' + esc(imgSrc) + '" alt="' + esc(col.college_name) + ', ' + esc(locationText) + ' campus view" onerror="this.onerror=null;this.src=\'' + PLACEHOLDER_SVG + '\';" />' +
      '      </div>' +
      '      <div class="ci-profile-header-body">' +
      '        <div class="ci-profile-badges">' +
      '          <span class="ci-pill ci-pill-govt"><i class="fa-solid fa-landmark"></i> ' + esc(ownershipLabel) + '</span>' +
      (col.short_name ? '<span class="ci-pill ci-pill-purple">' + esc(col.short_name) + '</span>' : '') +
      (avgRating ? '<span class="ci-pill ci-pill-yellow"><i class="fa-solid fa-star"></i> ' + esc(avgRating) + '/5' + (totalReviews ? ' (' + esc(totalReviews) + ' Reviews)' : '') + '</span>' : '') +
      '        </div>' +
      '        <h1 class="ci-profile-title">' + esc(col.college_name) + (col.city ? ', ' + esc(col.city) : '') + '</h1>' +
      (col.description ? '<p class="ci-hero-overview-snippet">' + esc(col.description) + '</p>' : '') +
      '        <div class="ci-profile-meta-grid">' +
      '          <div class="ci-meta-item"><div class="ci-meta-icon"><i class="fa-solid fa-location-dot"></i></div><div><div class="ci-meta-label">Location</div><div class="ci-meta-value">' + esc(locationText) + '</div></div></div>' +
      '          <div class="ci-meta-item"><div class="ci-meta-icon"><i class="fa-solid fa-calendar-days"></i></div><div><div class="ci-meta-label">Established Year</div><div class="ci-meta-value">' + (col.establishment_year ? esc(col.establishment_year) : '--') + '</div></div></div>' +
      metaThirdItem +
      '          <div class="ci-meta-item"><div class="ci-meta-icon"><i class="fa-solid fa-certificate"></i></div><div><div class="ci-meta-label">Recognition</div><div class="ci-meta-value">' + esc(recText) + '</div></div></div>' +
      '        </div>' +
      '        <div class="ci-hero-actions">' +
      '          <a href="' + esc(waUrl) + '" target="_blank" rel="noopener noreferrer" class="ci-btn-whatsapp"><i class="fa-brands fa-whatsapp"></i> Counselling Enquiry</a>' +
      '          <button type="button" id="ciShareProfileBtn" class="ci-btn-outline"><i class="fa-solid fa-share-nodes"></i> Share Profile</button>' +
      '        </div>' +
      '      </div>' +
      '    </div>' +
      '  </div>' +
      '  <div class="ci-quick-stats">' +
      firstQuickStat +
      '    <div class="ci-quick-stat accent"><div class="ci-quick-stat-icon"><i class="fa-solid fa-ranking-star"></i></div><div><div class="ci-quick-stat-label">NIRF Medical ' + (nirfYear ? '(' + esc(nirfYear) + ')' : '') + '</div><div class="ci-quick-stat-value">' + esc(nirfRank) + '</div></div></div>' +
      '    <div class="ci-quick-stat"><div class="ci-quick-stat-icon"><i class="fa-solid fa-clock"></i></div><div><div class="ci-quick-stat-label">MBBS Duration</div><div class="ci-quick-stat-value" style="font-size:13.5px;">5.5 Years (4.5 + 1 Yr Internship)</div></div></div>' +
      '    <div class="ci-quick-stat accent"><div class="ci-quick-stat-icon"><i class="fa-solid fa-file-pen"></i></div><div><div class="ci-quick-stat-label">Admission Exam</div><div class="ci-quick-stat-value">' + C().formatVal(col.admission_exam) + '</div></div></div>' +
      '  </div>' +
      '  <div class="ci-sticky-nav-wrap">' +
      '    <nav class="ci-sticky-nav" role="tablist" aria-label="College Profile Sections">' +
      profileState.tabs.map(function (t) {
        var isActive = t.id === profileState.activeTab;
        return (
          '<button type="button" id="ci-tab-btn-' + esc(t.id) + '" role="tab" aria-selected="' + (isActive ? 'true' : 'false') + '" aria-controls="ciTabPanel" class="ci-nav-tab' + (isActive ? ' active' : '') + '" data-tab="' + esc(t.id) + '">' +
          esc(t.nav) +
          '</button>'
        );
      }).join('') +
      '    </nav>' +
      '  </div>' +
      '  <div id="ciTabPanel" class="ci-tab-panel" role="tabpanel" tabindex="0"></div>' +
      relatedHtml +
      '</div>';

    container.innerHTML = html;
    renderActiveTabPanel();
    bindProfileInteractions(col);
  }

  function bindProfileInteractions(col) {
    var container = document.getElementById('college-content');
    if (!container) return;

    var navList = container.querySelector('.ci-sticky-nav');
    var navTabs = container.querySelectorAll('.ci-nav-tab');

    // True Tab Switching: updates ONLY #ciTabPanel without scrolling vertically or changing URL
    navTabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        var nextTab = tab.getAttribute('data-tab');
        if (!nextTab || nextTab === profileState.activeTab) return;

        profileState.activeTab = nextTab;

        navTabs.forEach(function (t) {
          var active = t === tab;
          t.classList.toggle('active', active);
          t.setAttribute('aria-selected', active ? 'true' : 'false');
        });

        // Keep active tab horizontally centered inside .ci-sticky-nav WITHOUT altering vertical page scroll
        if (navList && typeof navList.scrollTo === 'function') {
          var targetLeft = tab.offsetLeft - (navList.clientWidth - tab.offsetWidth) / 2;
          navList.scrollTo({ left: Math.max(0, targetLeft), behavior: 'smooth' });
        }

        renderActiveTabPanel();
      });
    });

    // Share Profile button
    var shareBtn = document.getElementById('ciShareProfileBtn');
    if (shareBtn) {
      shareBtn.addEventListener('click', async function () {
        var shareUrl = window.location.href;
        if (navigator.share) {
          try {
            await navigator.share({ title: col.college_name, url: shareUrl });
            return;
          } catch (e) { /* user cancelled */ }
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(shareUrl);
          shareBtn.innerHTML = '<i class="fa-solid fa-check"></i> Link Copied';
          setTimeout(function () {
            shareBtn.innerHTML = '<i class="fa-solid fa-share-nodes"></i> Share Profile';
          }, 2000);
        }
      });
    }

    // Related college card clicks
    container.querySelectorAll('.ci-view-details-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var slug = btn.getAttribute('data-slug');
        if (slug) window.navigate('college/' + slug);
      });
    });

    // Admin edit button
    var editBtn = document.getElementById('ciProfileEditBtn');
    if (editBtn) {
      editBtn.addEventListener('click', function () { openAdminCollegeModal(col.id); });
    }
  }

  // ─── Admin Modal (Quick Add/Edit) ────────────────────────────────────────────
  function slugify(text) {
    return String(text || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  }

  async function openAdminCollegeModal(collegeId) {
    var isAdmin = await checkAdminStatus(true);
    if (!isAdmin) {
      alert('Admin privileges are required to manage college records.');
      return;
    }

    var existing = null;
    if (collegeId) {
      var { data } = await window.supabaseClient.from('college_information').select('*').eq('id', collegeId).maybeSingle();
      existing = data || null;
    }

    var oldModal = document.getElementById('ciAdminModalBackdrop');
    if (oldModal) oldModal.remove();

    var backdrop = document.createElement('div');
    backdrop.id = 'ciAdminModalBackdrop';
    backdrop.className = 'ci-modal-backdrop';
    backdrop.innerHTML =
      '<div class="ci-modal" role="dialog" aria-modal="true" aria-labelledby="ciModalTitle">' +
      '  <div class="ci-modal-header">' +
      '    <h2 id="ciModalTitle" style="margin:0;font-size:18px;font-weight:700;color:#3B0764;">' + (existing ? 'Edit College Record' : 'Add New College') + '</h2>' +
      '    <button type="button" id="ciModalCloseBtn" style="border:none;background:none;font-size:22px;cursor:pointer;color:#64748B;">&times;</button>' +
      '  </div>' +
      '  <form id="ciAdminCollegeForm" class="ci-modal-body">' +
      '    <div class="ci-form-grid">' +
      '      <div class="ci-form-group full"><label>College Name *</label><input type="text" id="f_college_name" class="ci-input ci-input-plain" required value="' + esc(existing ? existing.college_name : '') + '" /></div>' +
      '      <div class="ci-form-group"><label>Short Name</label><input type="text" id="f_short_name" class="ci-input ci-input-plain" value="' + esc(existing ? existing.short_name : '') + '" /></div>' +
      '      <div class="ci-form-group"><label>Slug *</label><input type="text" id="f_slug" class="ci-input ci-input-plain" required value="' + esc(existing ? existing.slug : '') + '" /></div>' +
      '      <div class="ci-form-group"><label>College Type</label><select id="f_college_type" class="ci-select"><option value="">Select</option>' +
      COLLEGE_TYPES.map(function (t) { return '<option value="' + t + '"' + (existing && existing.college_type === t ? ' selected' : '') + '>' + t + '</option>'; }).join('') +
      '      </select></div>' +
      '      <div class="ci-form-group"><label>Ownership</label><select id="f_ownership" class="ci-select"><option value="">Select</option>' +
      OWNERSHIP_OPTIONS.map(function (o) { return '<option value="' + o + '"' + (existing && existing.ownership === o ? ' selected' : '') + '>' + o + '</option>'; }).join('') +
      '      </select></div>' +
      '      <div class="ci-form-group"><label>Establishment Year</label><input type="number" id="f_establishment_year" class="ci-input ci-input-plain" value="' + esc(existing && existing.establishment_year ? existing.establishment_year : '') + '" /></div>' +
      '      <div class="ci-form-group"><label>MBBS Annual Intake</label><input type="number" id="f_mbbs_annual_intake" class="ci-input ci-input-plain" value="' + esc(existing && existing.mbbs_annual_intake ? existing.mbbs_annual_intake : '') + '" /></div>' +
      '      <div class="ci-form-group"><label>Affiliated University</label><input type="text" id="f_affiliated_university" class="ci-input ci-input-plain" value="' + esc(existing ? existing.affiliated_university : '') + '" /></div>' +
      '      <div class="ci-form-group"><label>City</label><input type="text" id="f_city" class="ci-input ci-input-plain" value="' + esc(existing ? existing.city : '') + '" /></div>' +
      '      <div class="ci-form-group"><label>State</label><select id="f_state" class="ci-select"><option value="">Select State</option>' +
      INDIAN_STATES.map(function (st) { return '<option value="' + esc(st) + '"' + (existing && existing.state === st ? ' selected' : '') + '>' + esc(st) + '</option>'; }).join('') +
      '      </select></div>' +
      '      <div class="ci-form-group"><label>Publication Status</label><select id="f_publication_status" class="ci-select">' +
      '        <option value="draft"' + (!existing || existing.publication_status === 'draft' ? ' selected' : '') + '>Draft</option>' +
      '        <option value="published"' + (existing && existing.publication_status === 'published' ? ' selected' : '') + '>Published</option>' +
      '        <option value="archived"' + (existing && existing.publication_status === 'archived' ? ' selected' : '') + '>Archived</option>' +
      '      </select></div>' +
      '      <div class="ci-form-group"><label>Verification Status</label><select id="f_verification_status" class="ci-select">' +
      '        <option value="unverified"' + (!existing || existing.verification_status === 'unverified' ? ' selected' : '') + '>Unverified</option>' +
      '        <option value="pending_review"' + (existing && existing.verification_status === 'pending_review' ? ' selected' : '') + '>Pending Verification</option>' +
      '        <option value="verified"' + (existing && existing.verification_status === 'verified' ? ' selected' : '') + '>Verified</option>' +
      '      </select></div>' +
      '      <div class="ci-form-group full"><label>College Image URL (or upload)</label><div style="display:flex;gap:8px;"><input type="text" id="f_college_image" class="ci-input ci-input-plain" style="flex:1;" value="' + esc(existing ? existing.college_image : '') + '" /><input type="file" id="f_college_image_file" accept="image/*" style="max-width:200px;font-size:12px;" /></div></div>' +
      '      <div class="ci-form-group full"><label>Overview</label><textarea id="f_description" class="ci-textarea">' + esc(existing ? existing.description : '') + '</textarea></div>' +
      '    </div>' +
      '  </form>' +
      '  <div class="ci-modal-footer">' +
      '    <button type="button" class="ci-btn-outline" id="ciModalCancelBtn">Cancel</button>' +
      '    <button type="submit" form="ciAdminCollegeForm" class="ci-btn-primary" id="ciModalSaveBtn"><i class="fa-solid fa-floppy-disk"></i> Save College</button>' +
      '  </div>' +
      '</div>';

    document.body.appendChild(backdrop);

    var nameInp = document.getElementById('f_college_name');
    var slugInp = document.getElementById('f_slug');
    if (nameInp && slugInp && !existing) {
      nameInp.addEventListener('input', function () { slugInp.value = slugify(nameInp.value); });
    }

    var fileInp = document.getElementById('f_college_image_file');
    if (fileInp) {
      fileInp.addEventListener('change', async function () {
        var file = fileInp.files[0];
        var slugVal = slugify(slugInp.value || nameInp.value);
        if (!file || !slugVal) return;
        if (window.CollegeMediaUpload) {
          var res = await window.CollegeMediaUpload.uploadHeroImage(slugVal, file, { skipDbUpdate: true });
          if (res.error) alert('Upload error: ' + res.error);
          else if (res.publicUrl) document.getElementById('f_college_image').value = res.publicUrl;
        }
      });
    }

    function closeModal() { backdrop.remove(); }
    document.getElementById('ciModalCloseBtn').addEventListener('click', closeModal);
    document.getElementById('ciModalCancelBtn').addEventListener('click', closeModal);

    document.getElementById('ciAdminCollegeForm').addEventListener('submit', async function (e) {
      e.preventDefault();
      var saveBtn = document.getElementById('ciModalSaveBtn');
      saveBtn.disabled = true;
      saveBtn.textContent = 'Saving...';

      var yr = document.getElementById('f_establishment_year').value;
      var intake = document.getElementById('f_mbbs_annual_intake').value;
      var payload = {
        college_name: document.getElementById('f_college_name').value.trim(),
        short_name: document.getElementById('f_short_name').value.trim() || null,
        slug: slugify(document.getElementById('f_slug').value),
        college_type: document.getElementById('f_college_type').value || null,
        ownership: document.getElementById('f_ownership').value || null,
        establishment_year: yr ? parseInt(yr, 10) : null,
        mbbs_annual_intake: intake ? parseInt(intake, 10) : null,
        affiliated_university: document.getElementById('f_affiliated_university').value.trim() || null,
        city: document.getElementById('f_city').value.trim() || null,
        state: document.getElementById('f_state').value || null,
        publication_status: document.getElementById('f_publication_status').value,
        verification_status: document.getElementById('f_verification_status').value,
        college_image: document.getElementById('f_college_image').value.trim() || null,
        description: document.getElementById('f_description').value.trim() || null
      };

      try {
        var opError;
        if (existing && existing.id) {
          opError = (await window.supabaseClient.from('college_information').update(payload).eq('id', existing.id)).error;
        } else {
          opError = (await window.supabaseClient.from('college_information').insert([payload])).error;
        }
        if (opError) throw opError;
        delete window.collegeDataCache[payload.slug];
        closeModal();
        if (window.location.hash.startsWith('#college/') || window.location.pathname.startsWith('/colleges/')) {
          window.loadCollegeData(payload.slug);
        } else {
          fetchDirectoryColleges();
        }
      } catch (err) {
        alert('Error saving college: ' + (err.message || 'Unknown error'));
        saveBtn.disabled = false;
        saveBtn.innerHTML = '<i class="fa-solid fa-floppy-disk"></i> Save College';
      }
    });
  }

  async function deleteCollegeRecord(id, name) {
    var isAdmin = await checkAdminStatus(true);
    if (!isAdmin) return;
    if (!window.confirm('Delete "' + (name || 'this college') + '" permanently?')) return;
    var { error } = await window.supabaseClient.from('college_information').delete().eq('id', id);
    if (error) { alert('Delete failed: ' + error.message); return; }
    fetchDirectoryColleges();
  }

  // Fallback bootstrap if router already activated a college section before this deferred script ran
  (function bootstrapVisibleCollegeSection() {
    var colSection = document.getElementById('section-colleges');
    var detailSection = document.getElementById('section-college-detail');
    if (detailSection && detailSection.style.display === 'block' && !activeProfileLoadToken) {
      var hashSlug = window.location.hash.startsWith('#college/') ? window.location.hash.split('/')[1] : '';
      var pathClean = window.location.pathname.replace(/^\/|\/$/g, '');
      var pathSlug = pathClean.startsWith('colleges/') ? pathClean.split('/')[1] : '';
      var targetSlug = window.currentCollegeSlug || hashSlug || pathSlug;
      if (targetSlug) window.loadCollegeData(targetSlug);
    } else if (colSection && colSection.style.display === 'block' && !activeDirFetchToken) {
      window.loadCollegeDirectory();
    }
  })();
})();
