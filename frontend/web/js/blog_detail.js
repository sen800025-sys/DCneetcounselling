/**
 * DC NEET Counselling - Editorial Blog Article Detail Controller
 * Handles article fetching, semantic DOM enhancement, intelligent TOC,
 * contextual counselling sidebar, reading progress, bookmarks, and SEO schema.
 */
(function () {
  const WHATSAPP_URL = 'https://chat.whatsapp.com/C6FfV9MqTHd8mU0CliYW2T?s=cl&p=a&ilr=4';
  const TELEGRAM_URL = 'https://t.me/DCNEETCOUNSELLING2025';
  const BOOKMARK_KEY = 'dc_bookmarked_blogs';

  let currentSlug = null;
  let currentArticleData = null;
  let tocObserver = null;
  let progressRafPending = false;
  let toastTimer = null;

  // ─── Utilities ──────────────────────────────────────────────────────────────
  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function normalizeText(str) {
    return String(str || '')
      .toLowerCase()
      .replace(/[\u2013\u2014\-:|/]+/g, ' ')
      .replace(/[^a-z0-9\s]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function formatDate(iso, longMonth) {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: longMonth ? 'long' : 'short',
      year: 'numeric'
    });
  }

  function shouldShowUpdated(pubIso, updIso) {
    if (!updIso) return false;
    const u = new Date(updIso);
    if (isNaN(u.getTime())) return false;
    if (!pubIso) return true;
    const p = new Date(pubIso);
    if (isNaN(p.getTime())) return true;
    return p.toDateString() !== u.toDateString() && u.getTime() > p.getTime();
  }

  function estimateReadTime(data) {
    if (data && data.read_time && String(data.read_time).trim()) {
      const rt = String(data.read_time).trim();
      return /read$/i.test(rt) ? rt : rt + ' read';
    }
    const tmp = document.createElement('div');
    tmp.innerHTML = (data && data.content) || '';
    const words = (tmp.textContent || '').trim().split(/\s+/).filter(Boolean).length;
    const mins = Math.max(1, Math.round(words / 220));
    return mins + ' min read';
  }

  function optimizeImgUrl(url, width) {
    if (!url || typeof url !== 'string') return '';
    if (url.includes('/storage/v1/object/public/')) {
      const sep = url.includes('?') ? '&' : '?';
      return url.replace('/storage/v1/object/public/', '/storage/v1/render/image/public/') + sep + 'format=webp&quality=82&width=' + width;
    }
    return url;
  }

  function showToast(msg) {
    const el = document.getElementById('bdToast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('is-shown');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.remove('is-shown');
    }, 2400);
  }

  function getVisibleHeaderBottom() {
    const header = document.getElementById('header-container');
    if (!header) return 0;
    const rect = header.getBoundingClientRect();
    return Math.max(0, Math.round(rect.bottom));
  }

  function syncHeaderCssVar() {
    const section = document.getElementById('section-blog-detail');
    const bottom = getVisibleHeaderBottom();
    if (section) {
      section.style.setProperty('--bd-header-offset', bottom + 'px');
    }
    const track = document.getElementById('bdReadingProgress');
    if (track) {
      track.style.top = bottom + 'px';
    }
  }

  // ─── Bookmarks ──────────────────────────────────────────────────────────────
  function getBookmarks() {
    try {
      const raw = localStorage.getItem(BOOKMARK_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function isBookmarked(slug) {
    return Boolean(slug) && getBookmarks().includes(slug);
  }

  function updateBookmarkButtons(slug) {
    const saved = isBookmarked(slug);
    ['bdBookmarkBtn', 'bdFooterBookmarkBtn'].forEach(function (id) {
      const btn = document.getElementById(id);
      if (!btn) return;
      btn.setAttribute('aria-pressed', saved ? 'true' : 'false');
      btn.classList.toggle('is-bookmarked', saved);
      const icon = btn.querySelector('i');
      if (icon) {
        icon.className = saved ? 'fa-solid fa-bookmark' : 'fa-regular fa-bookmark';
      }
      const label = btn.querySelector('.bd-bookmark-label');
      if (label) {
        label.textContent = saved ? 'Saved' : 'Save';
      }
    });
  }

  function toggleBookmark() {
    if (!currentSlug) return;
    const list = getBookmarks();
    const idx = list.indexOf(currentSlug);
    if (idx === -1) {
      list.push(currentSlug);
      showToast('Article saved to bookmarks');
    } else {
      list.splice(idx, 1);
      showToast('Removed from bookmarks');
    }
    try {
      localStorage.setItem(BOOKMARK_KEY, JSON.stringify(list));
    } catch (e) { }
    updateBookmarkButtons(currentSlug);
  }

  // ─── Reading Progress Bar ───────────────────────────────────────────────────
  function updateReadingProgress() {
    progressRafPending = false;
    const track = document.getElementById('bdReadingProgress');
    const fill = document.getElementById('bdReadingProgressFill');
    const section = document.getElementById('section-blog-detail');
    const article = document.getElementById('blogDetailContent');
    if (!track || !fill || !section || section.style.display === 'none' || !article || article.style.display === 'none') {
      if (track) track.classList.remove('is-visible');
      return;
    }

    syncHeaderCssVar();
    track.classList.add('is-visible');

    const bodyEl = document.getElementById('bd-html') || article;
    const rect = bodyEl.getBoundingClientRect();
    const headerBottom = getVisibleHeaderBottom();
    const totalScrollable = Math.max(1, bodyEl.offsetHeight - (window.innerHeight - headerBottom) * 0.65);
    const passed = headerBottom - rect.top + 40;
    const pct = Math.max(0, Math.min(100, (passed / totalScrollable) * 100));
    fill.style.width = pct.toFixed(1) + '%';
  }

  function onScrollProgress() {
    if (progressRafPending) return;
    progressRafPending = true;
    requestAnimationFrame(updateReadingProgress);
  }

  // ─── SEO & Structured Data ──────────────────────────────────────────────────
  function injectSeoMetadata(data, slug, faqItems) {
    const title = data.meta_title || data.title || 'DC NEET Counselling Blog';
    document.title = title;

    let metaDesc = document.querySelector('meta[name="description"]');
    if (!metaDesc) {
      metaDesc = document.createElement('meta');
      metaDesc.name = 'description';
      document.head.appendChild(metaDesc);
    }
    metaDesc.content = data.meta_description || data.short_description || '';

    let metaKeywords = document.querySelector('meta[name="keywords"]');
    if (!metaKeywords) {
      metaKeywords = document.createElement('meta');
      metaKeywords.name = 'keywords';
      document.head.appendChild(metaKeywords);
    }
    let kws = [];
    if (data.primary_keyword) kws.push(data.primary_keyword);
    if (Array.isArray(data.tags) && data.tags.length) kws = kws.concat(data.tags);
    else if (data.keywords) kws.push(data.keywords);
    if (kws.length > 0) metaKeywords.content = kws.join(', ');

    const canonicalUrl = 'https://dcneetcounselling.com/blog/' + slug;
    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = canonicalUrl;

    function setSeoMeta(selector, attr, key, content) {
      if (!content) return;
      let el = document.head.querySelector(selector);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    }

    const seoDesc = data.meta_description || data.short_description || '';
    const seoImg = data.image_url || data.thumbnail_url || 'https://dcneetcounselling.com/assets/logo.webp';
    setSeoMeta('meta[name="robots"]', 'name', 'robots', 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1');
    setSeoMeta('meta[property="og:type"]', 'property', 'og:type', 'article');
    setSeoMeta('meta[property="og:title"]', 'property', 'og:title', title);
    setSeoMeta('meta[property="og:description"]', 'property', 'og:description', seoDesc);
    setSeoMeta('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);
    setSeoMeta('meta[property="og:image"]', 'property', 'og:image', seoImg);
    setSeoMeta('meta[name="twitter:title"]', 'name', 'twitter:title', title);
    setSeoMeta('meta[name="twitter:description"]', 'name', 'twitter:description', seoDesc);
    setSeoMeta('meta[name="twitter:image"]', 'name', 'twitter:image', seoImg);

    const oldSchema = document.getElementById('blog-schema');
    if (oldSchema) oldSchema.remove();

    const graph = [
      {
        '@type': 'Article',
        'headline': data.title,
        'description': data.meta_description || data.short_description || '',
        'image': data.image_url || data.thumbnail_url || 'https://dcneetcounselling.com/assets/logo.webp',
        'mainEntityOfPage': canonicalUrl,
        'author': {
          '@type': (!data.author || String(data.author).trim().toLowerCase() === 'admin') ? 'Organization' : 'Person',
          'name': (!data.author || String(data.author).trim().toLowerCase() === 'admin') ? 'DC NEET Counselling' : data.author
        },
        'publisher': {
          '@type': 'Organization',
          'name': 'DC NEET Counselling',
          'logo': {
            '@type': 'ImageObject',
            'url': 'https://dcneetcounselling.com/assets/logo.webp'
          }
        },
        'datePublished': data.published_at || data.created_at || new Date().toISOString(),
        'dateModified': data.updated_at || data.published_at || data.created_at || new Date().toISOString()
      },
      {
        '@type': 'BreadcrumbList',
        'itemListElement': [
          { '@type': 'ListItem', 'position': 1, 'name': 'Home', 'item': 'https://dcneetcounselling.com/' },
          { '@type': 'ListItem', 'position': 2, 'name': 'Blog', 'item': 'https://dcneetcounselling.com/blog' },
          { '@type': 'ListItem', 'position': 3, 'name': data.title, 'item': canonicalUrl }
        ]
      }
    ];

    if (data.faq_schema && Array.isArray(data.faq_schema.mainEntity) && data.faq_schema.mainEntity.length > 0) {
      graph.push({
        '@type': 'FAQPage',
        'mainEntity': data.faq_schema.mainEntity
      });
    } else if (faqItems && faqItems.length > 0) {
      graph.push({
        '@type': 'FAQPage',
        'mainEntity': faqItems.map(function (item) {
          return {
            '@type': 'Question',
            'name': item.question,
            'acceptedAnswer': {
              '@type': 'Answer',
              'text': item.answer
            }
          };
        })
      });
    }

    const scriptSchema = document.createElement('script');
    scriptSchema.id = 'blog-schema';
    scriptSchema.type = 'application/ld+json';
    scriptSchema.text = JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': graph
    });
    document.head.appendChild(scriptSchema);
  }

  // ─── Reusable Component Enhancements (Strictly From Existing Article Data) ─
  function buildCommunityCardHtml() {
    return (
      '<aside class="bd-community-card" aria-label="Counselling Community">' +
        '<div class="bd-community-copy">' +
          '<div class="bd-community-kicker">Official Student Community</div>' +
          '<h3 class="bd-community-title">Get Live NEET Counselling Alerts &amp; Seat Matrix PDFs</h3>' +
          '<p class="bd-community-desc">Receive verified MCC &amp; state quota schedule updates, cutoffs, and round-wise guidance.</p>' +
        '</div>' +
        '<div class="bd-community-actions">' +
          '<a href="' + WHATSAPP_URL + '" target="_blank" rel="noopener noreferrer" class="bd-community-btn bd-community-btn--wa">' +
            '<i class="fa-brands fa-whatsapp" aria-hidden="true"></i> Join WhatsApp' +
          '</a>' +
          '<a href="' + TELEGRAM_URL + '" target="_blank" rel="noopener noreferrer" class="bd-community-btn bd-community-btn--tg">' +
            '<i class="fa-brands fa-telegram" aria-hidden="true"></i> Join Telegram' +
          '</a>' +
        '</div>' +
      '</aside>'
    );
  }

  function enhanceTables(rootEl) {
    rootEl.querySelectorAll('table').forEach(function (table) {
      if (table.closest('.bd-table-card')) return;

      // Clean legacy inline table borders/margins
      table.removeAttribute('border');
      table.style.marginBottom = '0';

      // Ensure thead exists if first row has th elements
      if (!table.querySelector('thead')) {
        const firstRow = table.querySelector('tr');
        if (firstRow && firstRow.querySelectorAll('th').length > 0) {
          const thead = document.createElement('thead');
          let tbody = table.querySelector('tbody');
          const rows = Array.from(table.querySelectorAll('tr'));
          thead.appendChild(firstRow);
          if (!tbody) {
            tbody = document.createElement('tbody');
            rows.slice(1).forEach(function (r) { tbody.appendChild(r); });
            table.appendChild(thead);
            table.appendChild(tbody);
          } else {
            table.insertBefore(thead, table.firstChild);
          }
        }
      }

      const card = document.createElement('div');
      card.className = 'bd-table-card';

      const wrapper = document.createElement('div');
      wrapper.className = 'table-responsive-wrapper';

      table.parentNode.insertBefore(card, table);
      wrapper.appendChild(table);
      card.appendChild(wrapper);

      const tbody = table.querySelector('tbody') || table;
      const dataRows = Array.from(tbody.querySelectorAll('tr')).filter(function (tr) {
        return tr.querySelectorAll('td').length > 0;
      });

      if (dataRows.length >= 5) {
        const toolbar = document.createElement('div');
        toolbar.className = 'bd-table-toolbar';

        const searchWrap = document.createElement('div');
        searchWrap.className = 'bd-table-search-wrap';
        searchWrap.innerHTML = '<i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>';

        const searchInput = document.createElement('input');
        searchInput.type = 'search';
        searchInput.className = 'bd-table-search';
        searchInput.placeholder = 'Filter table rows...';
        searchInput.setAttribute('aria-label', 'Filter table rows');
        searchWrap.appendChild(searchInput);

        const countEl = document.createElement('span');
        countEl.className = 'bd-table-count';
        countEl.textContent = dataRows.length + ' rows';

        toolbar.appendChild(searchWrap);
        toolbar.appendChild(countEl);
        card.insertBefore(toolbar, wrapper);

        searchInput.addEventListener('input', function () {
          const q = searchInput.value.trim().toLowerCase();
          let visible = 0;
          dataRows.forEach(function (tr) {
            const match = !q || tr.textContent.toLowerCase().includes(q);
            tr.style.display = match ? '' : 'none';
            if (match) visible++;
          });
          countEl.textContent = visible + ' of ' + dataRows.length + ' rows';
        });

        // Click-to-sort on header cells
        const headers = Array.from(table.querySelectorAll('thead th'));
        headers.forEach(function (th, colIdx) {
          th.classList.add('bd-sortable');
          th.setAttribute('tabindex', '0');
          th.setAttribute('aria-sort', 'none');
          const sortIcon = document.createElement('i');
          sortIcon.className = 'fa-solid fa-sort bd-sort-icon';
          sortIcon.setAttribute('aria-hidden', 'true');
          th.appendChild(sortIcon);

          function doSort() {
            const asc = th.getAttribute('aria-sort') !== 'ascending';
            headers.forEach(function (other) {
              other.setAttribute('aria-sort', 'none');
              const ic = other.querySelector('.bd-sort-icon');
              if (ic) ic.className = 'fa-solid fa-sort bd-sort-icon';
            });
            th.setAttribute('aria-sort', asc ? 'ascending' : 'descending');
            sortIcon.className = asc ? 'fa-solid fa-sort-up bd-sort-icon' : 'fa-solid fa-sort-down bd-sort-icon';

            const sorted = dataRows.slice().sort(function (a, b) {
              const aText = (a.children[colIdx] ? a.children[colIdx].textContent : '').trim();
              const bText = (b.children[colIdx] ? b.children[colIdx].textContent : '').trim();
              const aNum = parseFloat(aText.replace(/[^0-9.-]/g, ''));
              const bNum = parseFloat(bText.replace(/[^0-9.-]/g, ''));
              const bothNumeric = !isNaN(aNum) && !isNaN(bNum) && /\d/.test(aText) && /\d/.test(bText);
              const cmp = bothNumeric
                ? aNum - bNum
                : aText.localeCompare(bText, undefined, { numeric: true, sensitivity: 'base' });
              return asc ? cmp : -cmp;
            });
            sorted.forEach(function (tr) { tbody.appendChild(tr); });
          }

          th.addEventListener('click', doSort);
          th.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              doSort();
            }
          });
        });
      }
    });
  }

  function enhanceDownloads(rootEl) {
    const links = Array.from(rootEl.querySelectorAll('a'));
    links.forEach(function (a) {
      if (a.closest('.bd-community-card') || a.classList.contains('bd-download-btn')) return;
      const href = a.getAttribute('href') || '';
      const onclick = a.getAttribute('onclick') || '';
      const styleAttr = (a.getAttribute('style') || '').toLowerCase();
      const isDownloadLink =
        onclick.includes('handleBlogDownload') ||
        (styleAttr.includes('background') && (href.includes('drive.google.com') || /\.pdf(\?|$)/i.test(href) || /download/i.test(a.textContent)));

      if (!isDownloadLink) return;

      const rawLabel = a.textContent.trim() || 'Download Official PDF';
      const cleanTitle = rawLabel.replace(/^[\u{1F300}-\u{1FAFF}\u2600-\u27BF\s]+/gu, '').trim() || rawLabel;
      a.removeAttribute('style');
      a.className = 'bd-download-btn';
      a.setAttribute('aria-label', cleanTitle);

      const parent = a.parentElement;
      const onlyChildLink = parent && (parent.tagName === 'DIV' || parent.tagName === 'P') && parent.children.length === 1 && !parent.textContent.replace(a.textContent, '').trim();
      if (onlyChildLink) {
        a.innerHTML = '<i class="fa-solid fa-file-arrow-down" aria-hidden="true"></i> <span>Download PDF</span>';
        const card = document.createElement('div');
        card.className = 'bd-download-card';
        const info = document.createElement('div');
        info.className = 'bd-download-info';
        info.innerHTML =
          '<div class="bd-download-icon"><i class="fa-solid fa-file-pdf" aria-hidden="true"></i></div>' +
          '<div>' +
            '<p class="bd-download-title">' + escapeHtml(cleanTitle) + '</p>' +
            '<p class="bd-download-sub">Official counselling document / reference PDF</p>' +
          '</div>';
        card.appendChild(info);
        parent.parentNode.replaceChild(card, parent);
        card.appendChild(a);
      } else {
        a.style.whiteSpace = 'normal';
        a.innerHTML = '<i class="fa-solid fa-file-arrow-down" aria-hidden="true"></i> <span>' + escapeHtml(cleanTitle) + '</span>';
      }
    });
  }

  function enhanceFaqs(rootEl) {
    const faqItems = [];
    const headings = Array.from(rootEl.querySelectorAll('h2'));
    headings.forEach(function (h2) {
      if (!/frequently asked questions|\bfaq\b/i.test(h2.textContent)) return;

      const collectedNodes = [];
      let cursor = h2.nextElementSibling;
      while (cursor && cursor.tagName !== 'H2' && !cursor.classList.contains('bd-community-card') && !cursor.classList.contains('youtube-section')) {
        collectedNodes.push(cursor);
        cursor = cursor.nextElementSibling;
      }

      const qas = [];
      let currentQ = null;
      collectedNodes.forEach(function (node) {
        if (node.tagName === 'H3' || node.tagName === 'H4') {
          if (currentQ && currentQ.answerNodes.length > 0) qas.push(currentQ);
          currentQ = { headingNode: node, question: node.textContent.trim(), answerNodes: [] };
        } else if (currentQ) {
          currentQ.answerNodes.push(node);
        }
      });
      if (currentQ && currentQ.answerNodes.length > 0) qas.push(currentQ);

      if (qas.length === 0) return;

      const faqList = document.createElement('div');
      faqList.className = 'bd-faq-list';

      qas.forEach(function (qa, idx) {
        const details = document.createElement('details');
        details.className = 'bd-faq-item';
        if (idx === 0) details.open = true;

        const summary = document.createElement('summary');
        summary.className = 'bd-faq-q';
        summary.innerHTML = '<span>' + escapeHtml(qa.question) + '</span><i class="fa-solid fa-chevron-down" aria-hidden="true"></i>';

        const ansWrap = document.createElement('div');
        ansWrap.className = 'bd-faq-a';
        let ansText = '';
        qa.answerNodes.forEach(function (n) {
          ansText += (n.textContent || '').trim() + ' ';
          ansWrap.appendChild(n);
        });

        qa.headingNode.remove();
        details.appendChild(summary);
        details.appendChild(ansWrap);
        faqList.appendChild(details);

        faqItems.push({ question: qa.question, answer: ansText.trim() });
      });

      h2.insertAdjacentElement('afterend', faqList);
    });
    return faqItems;
  }

  function enhanceCalloutsAndTimelines(rootEl) {
    // Style internal/related resources sections cleanly
    rootEl.querySelectorAll('h2').forEach(function (h2) {
      const txt = h2.textContent.trim().toLowerCase();
      if (/^(internal resources|related resources|useful resources)/.test(txt)) {
        const box = document.createElement('div');
        box.className = 'bd-resources-box';
        const nodes = [];
        let cur = h2.nextElementSibling;
        while (cur && cur.tagName !== 'H2') {
          nodes.push(cur);
          cur = cur.nextElementSibling;
        }
        if (nodes.length > 0) {
          h2.insertAdjacentElement('afterend', box);
          nodes.forEach(function (n) { box.appendChild(n); });
        }
      } else if (/timeline|schedule|step[- ]by[- ]step|counselling process/.test(txt)) {
        const nextEl = h2.nextElementSibling;
        if (nextEl && (nextEl.tagName === 'OL' || nextEl.tagName === 'UL')) {
          nextEl.classList.add('bd-timeline');
        }
      }
    });

    // Style paragraphs with explicit semantic prefixes (non-destructive)
    rootEl.querySelectorAll('p').forEach(function (p) {
      if (p.closest('.bd-faq-a, .bd-box-takeaway, .bd-box-alert, .bd-box-tip, blockquote')) return;
      const txt = p.textContent.trim();
      if (/^key takeaway[s]?:/i.test(txt)) {
        p.classList.add('bd-box-takeaway');
      } else if (/^(important|warning|note):/i.test(txt)) {
        p.classList.add('bd-box-alert');
      } else if (/^(expert tip|pro tip|counselling tip):/i.test(txt)) {
        p.classList.add('bd-box-tip');
      }
    });
  }

  function applyAutoInlineLinks(rootEl, currentPostSlug) {
    let allCache = null;
    try {
      const raw = sessionStorage.getItem('dc_blogs_cache');
      if (raw) allCache = JSON.parse(raw);
    } catch (e) { }
    if (!Array.isArray(allCache) || allCache.length === 0) return;

    const candidates = allCache.filter(function (p) {
      return p.slug && p.slug !== currentPostSlug && p.primary_keyword && p.primary_keyword.length > 4;
    });
    if (candidates.length === 0) return;

    const linkedSlugs = new Set();
    const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT, null);
    const textNodes = [];
    let node;
    while ((node = walker.nextNode())) {
      if (!node.nodeValue || !node.nodeValue.trim()) continue;
      const parent = node.parentElement;
      if (!parent || parent.closest('a, h1, h2, h3, h4, h5, script, style, button, summary, th, .bd-community-card, .bd-download-card')) {
        continue;
      }
      textNodes.push(node);
    }

    textNodes.forEach(function (tNode) {
      let text = tNode.nodeValue;
      for (let i = 0; i < candidates.length; i++) {
        const p = candidates[i];
        if (linkedSlugs.has(p.slug)) continue;
        const escaped = p.primary_keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const re = new RegExp('\\b(' + escaped + ')\\b', 'i');
        const match = text.match(re);
        if (match && typeof match.index === 'number') {
          const before = document.createTextNode(text.slice(0, match.index));
          const link = document.createElement('a');
          link.href = '#blog/' + p.slug;
          link.textContent = match[1];
          link.onclick = function (e) {
            e.preventDefault();
            window.navigate('blog/' + p.slug);
          };
          const after = document.createTextNode(text.slice(match.index + match[1].length));
          const frag = document.createDocumentFragment();
          frag.appendChild(before);
          frag.appendChild(link);
          frag.appendChild(after);
          tNode.parentNode.replaceChild(frag, tNode);
          linkedSlugs.add(p.slug);
          break;
        }
      }
    });
  }

  // ─── Intelligent Table of Contents ──────────────────────────────────────────
  function buildToc(rootEl) {
    const items = [];
    const usedIds = new Set();

    rootEl.querySelectorAll('h2, h3').forEach(function (heading, idx) {
      if (heading.closest('.youtube-section, .bd-community-card, .bd-faq-item')) return;
      const cleanText = heading.textContent.trim().replace(/^[\u27A4\u25B6•\-]\s*/, '');
      if (!cleanText) return;

      let id = heading.getAttribute('id');
      if (!id || usedIds.has(id) || (document.getElementById(id) && document.getElementById(id) !== heading)) {
        const base = 'section-' + (cleanText.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || idx);
        id = base;
        let counter = 1;
        while (usedIds.has(id) || (document.getElementById(id) && document.getElementById(id) !== heading) || (rootEl.querySelector('#' + CSS.escape(id)) && rootEl.querySelector('#' + CSS.escape(id)) !== heading)) {
          id = base + '-' + counter++;
        }
        heading.setAttribute('id', id);
      }
      usedIds.add(id);

      items.push({
        id: id,
        text: cleanText,
        level: heading.tagName.toLowerCase() === 'h2' ? 2 : 3
      });
    });

    let html = '';
    if (items.length > 0) {
      html = '<ul class="toc-list">';
      items.forEach(function (item) {
        html += '<li class="toc-item toc-level-' + item.level + '">' +
          '<a href="#' + escapeHtml(item.id) + '" class="toc-link" data-target="' + escapeHtml(item.id) + '">' + escapeHtml(item.text) + '</a>' +
          '</li>';
      });
      html += '</ul>';
    }

    const layoutEl = document.getElementById('bdLayout');
    const desktopToc = document.getElementById('bdTocDesktop');
    const mobileTocWrap = document.getElementById('bd-toc-mobile');
    const mobileTocContent = document.getElementById('bd-toc-mobile-content');
    const mobileCount = document.getElementById('bdTocMobileCount');

    if (items.length > 0) {
      if (layoutEl) layoutEl.classList.remove('bd-layout--no-toc');
      if (desktopToc) desktopToc.innerHTML = html;
      if (mobileTocContent) mobileTocContent.innerHTML = html;
      if (mobileCount) mobileCount.textContent = String(items.length);
      if (mobileTocWrap) mobileTocWrap.style.display = '';
    } else {
      if (layoutEl) layoutEl.classList.add('bd-layout--no-toc');
      if (desktopToc) desktopToc.innerHTML = '';
      if (mobileTocContent) mobileTocContent.innerHTML = '';
      if (mobileTocWrap) mobileTocWrap.style.display = 'none';
    }

    setupTocBehavior(items);
  }

  function setupTocBehavior(items) {
    if (tocObserver) {
      tocObserver.disconnect();
      tocObserver = null;
    }
    if (!items || items.length === 0) return;

    function setActiveLink(id) {
      document.querySelectorAll('#section-blog-detail .toc-link').forEach(function (link) {
        link.classList.toggle('active', link.getAttribute('data-target') === id);
      });
    }

    setActiveLink(items[0].id);

    const targets = items.map(function (it) {
      const root = document.getElementById('bd-html');
      return (root && root.querySelector('#' + CSS.escape(it.id))) || document.getElementById(it.id);
    }).filter(Boolean);

    if ('IntersectionObserver' in window && targets.length > 0) {
      tocObserver = new IntersectionObserver(function (entries) {
        const visible = entries.filter(function (e) { return e.isIntersecting; });
        if (visible.length > 0) {
          visible.sort(function (a, b) {
            return a.boundingClientRect.top - b.boundingClientRect.top;
          });
          setActiveLink(visible[0].target.id);
        }
      }, {
        root: null,
        rootMargin: '-28px 0px -65% 0px',
        threshold: 0
      });

      targets.forEach(function (el) { tocObserver.observe(el); });
    }

    const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.querySelectorAll('#section-blog-detail .toc-link').forEach(function (link) {
      link.addEventListener('click', function (e) {
        e.preventDefault();
        const targetId = link.getAttribute('data-target');
        const root = document.getElementById('bd-html');
        const targetEl = (root && root.querySelector('#' + CSS.escape(targetId))) || document.getElementById(targetId);
        if (!targetEl) return;

        // Collapse mobile TOC if open before measuring target position
        const mobileToggle = document.querySelector('#section-blog-detail .bd-toc-mobile-toggle');
        const mobileContent = document.getElementById('bd-toc-mobile-content');
        if (mobileToggle && mobileContent && mobileContent.classList.contains('open')) {
          mobileToggle.classList.remove('open');
          mobileContent.classList.remove('open');
          mobileToggle.setAttribute('aria-expanded', 'false');
        }

        requestAnimationFrame(function () {
          const targetTop = targetEl.getBoundingClientRect().top + window.scrollY;
          const header = document.getElementById('header-container');
          const headerH = header ? header.offsetHeight : 80;
          const offset = targetTop <= headerH + 40 ? headerH + 20 : 24;
          window.scrollTo({
            top: Math.max(0, targetTop - offset),
            behavior: reducedMotion ? 'auto' : 'smooth'
          });
          setActiveLink(targetId);
        });
      });
    });
  }

  // ─── Contextual Sidebar & Related / Latest Articles ─────────────────────────
  function updateContextualSidebar(data) {
    const contextText = [
      data.category,
      data.title,
      data.primary_keyword,
      Array.isArray(data.tags) ? data.tags.join(' ') : ''
    ].join(' ').toLowerCase();

    let mode = 'counselling';
    if (/cut[- ]?off|rank|score|marks|predictor/.test(contextText)) {
      mode = 'predictor';
    } else if (/college|esic|aiims|bams|bds|fees|bond|preference|choice/.test(contextText)) {
      mode = 'colleges';
    } else if (/ebook|guide|roadmap|strategy|preparation|document|gap certificate/.test(contextText)) {
      mode = 'ebooks';
    }

    const kickerEl = document.getElementById('bdSideBrandKicker');
    const titleEl = document.getElementById('bdSideBrandTitle');
    const descEl = document.getElementById('bdSideBrandDesc');
    const btnEl = document.getElementById('bdSideBrandBtn');

    if (kickerEl && titleEl && descEl && btnEl) {
      if (mode === 'predictor') {
        kickerEl.textContent = 'Cutoff & Rank Tool';
        titleEl.textContent = 'Check Your Realistic MBBS & AYUSH Chances';
        descEl.textContent = 'Use your NEET score or rank to estimate All India & State Quota college options.';
        btnEl.textContent = 'Open College Predictor →';
        btnEl.onclick = function () { window.navigate('predictor'); };
      } else if (mode === 'colleges') {
        kickerEl.textContent = 'College & Choice Tools';
        titleEl.textContent = 'Compare Colleges & Build Your Preference List';
        descEl.textContent = 'Verify fees, bonds, seat matrix, and generate an ordered counselling preference list.';
        btnEl.textContent = 'Open Preference Maker →';
        btnEl.onclick = function () { window.navigate('preference-maker'); };
      } else if (mode === 'ebooks') {
        kickerEl.textContent = 'Counselling Toolkit';
        titleEl.textContent = 'Complete NEET Counselling eBooks & Cutoffs';
        descEl.textContent = 'Structured round-wise rules, bond details, and choice-filling checklists in one place.';
        btnEl.textContent = 'Explore eBooks →';
        btnEl.onclick = function () { window.navigate('ebooks'); };
      } else {
        kickerEl.textContent = '1-to-1 Expert Mentorship';
        titleEl.textContent = 'Personal Guidance for NEET Counselling';
        descEl.textContent = 'Avoid choice-filling mistakes with personalized mentor review for AIQ & State rounds.';
        btnEl.textContent = 'Book Personal Counselling →';
        btnEl.onclick = function () { window.navigate('counselling'); };
      }
    }

    // Highlight matching tool in sidebar tools card
    const toolMap = {
      predictor: ['predictor', 'preference-maker'],
      colleges: ['colleges', 'preference-maker'],
      ebooks: ['ebooks', 'counselling'],
      counselling: ['counselling', 'predictor']
    };
    const activeTools = toolMap[mode] || [];
    document.querySelectorAll('#section-blog-detail .bd-tool-link').forEach(function (el) {
      el.classList.toggle('is-highlighted', activeTools.includes(el.getAttribute('data-tool')));
    });
  }

  async function renderRelatedAndLatest(data, slug) {
    let allPosts = null;
    try {
      const raw = sessionStorage.getItem('dc_blogs_cache');
      if (raw) allPosts = JSON.parse(raw);
    } catch (e) { }

    let related = [];
    let latest = [];

    if (Array.isArray(allPosts) && allPosts.length > 0) {
      const others = allPosts.filter(function (p) { return p.slug !== slug; });
      const scored = others.map(function (p) {
        let score = 0;
        if (Array.isArray(data.tags) && Array.isArray(p.tags)) {
          score += p.tags.filter(function (t) { return data.tags.includes(t); }).length * 2;
        }
        if (data.primary_keyword && p.primary_keyword === data.primary_keyword) score += 3;
        if (data.category && p.category === data.category) score += 1;
        return Object.assign({}, p, { score: score });
      });
      scored.sort(function (a, b) { return b.score - a.score; });
      related = scored.slice(0, 3);
      latest = others.slice(0, 5);
    } else if (window.supabaseClient) {
      try {
        const relRes = await window.supabaseClient
          .from('blog_posts')
          .select('id, title, slug, image_url, category, created_at, published_at, tags, primary_keyword')
          .eq('is_published', true)
          .neq('slug', slug)
          .order('created_at', { ascending: false })
          .limit(6);
        if (relRes.data) {
          latest = relRes.data.slice(0, 5);
          related = relRes.data.slice(0, 3);
        }
      } catch (e) { }
    }

    // Related Articles Grid (Article Footer)
    const relSection = document.getElementById('bdRelatedSection');
    const relGrid = document.getElementById('bdRelatedGrid');
    if (relSection && relGrid) {
      if (related.length > 0) {
        relGrid.innerHTML = '';
        related.forEach(function (r) {
          const optImg = optimizeImgUrl(r.image_url, 480);
          const dateStr = formatDate(r.published_at || r.created_at, false);
          const thumbHtml = r.image_url
            ? '<div class="bd-related-thumb"><img src="' + escapeHtml(optImg) + '" alt="' + escapeHtml(r.title) + '" loading="lazy" decoding="async" onerror="if(this.src!==\'' + escapeHtml(r.image_url) + '\'){this.src=\'' + escapeHtml(r.image_url) + '\';}"></div>'
            : '<div class="bd-related-thumb"><i class="fa-solid fa-newspaper" style="font-size:24px;color:#9E97B3;" aria-hidden="true"></i></div>';

          const card = document.createElement('a');
          card.href = '#blog/' + r.slug;
          card.className = 'bd-related-card';
          card.onclick = function (e) {
            e.preventDefault();
            window.navigate('blog/' + r.slug);
          };
          card.innerHTML =
            thumbHtml +
            '<div class="bd-related-card-body">' +
              '<span class="bd-related-card-cat">' + escapeHtml(r.category || 'Counselling') + '</span>' +
              '<div class="bd-related-card-title">' + escapeHtml(r.title) + '</div>' +
              (dateStr ? '<div class="bd-related-card-date">' + escapeHtml(dateStr) + '</div>' : '') +
            '</div>';
          relGrid.appendChild(card);
        });
        relSection.style.display = 'block';
      } else {
        relSection.style.display = 'none';
      }
    }

    // Sidebar Latest Articles
    const latestContainer = document.getElementById('bdLatestArticles');
    if (latestContainer) {
      if (latest.length > 0) {
        latestContainer.innerHTML = '';
        latest.forEach(function (item) {
          const dateStr = formatDate(item.published_at || item.created_at, false);
          const optImg = optimizeImgUrl(item.image_url, 160);
          const thumbHtml = item.image_url
            ? '<div class="bd-latest-thumb"><img src="' + escapeHtml(optImg) + '" alt="' + escapeHtml(item.title) + '" loading="lazy" decoding="async" onerror="if(this.src!==\'' + escapeHtml(item.image_url) + '\'){this.src=\'' + escapeHtml(item.image_url) + '\';}"></div>'
            : '<div class="bd-latest-thumb"><i class="fa-regular fa-file-lines" aria-hidden="true"></i></div>';

          const a = document.createElement('a');
          a.href = '#blog/' + item.slug;
          a.className = 'bd-latest-item';
          a.onclick = function (e) {
            e.preventDefault();
            window.navigate('blog/' + item.slug);
          };
          a.innerHTML =
            thumbHtml +
            '<div class="bd-latest-info">' +
              '<div class="bd-latest-title">' + escapeHtml(item.title) + '</div>' +
              (dateStr ? '<div class="bd-latest-date">' + escapeHtml(dateStr) + '</div>' : '') +
            '</div>';
          latestContainer.appendChild(a);
        });
      } else {
        latestContainer.innerHTML = '<p style="color:#6E6884;font-size:13.5px;margin:0;">No recent articles available.</p>';
      }
    }
  }

  // ─── Main Article Loader ────────────────────────────────────────────────────
  async function waitForSupabase(timeoutMs) {
    if (window.supabaseClient) return true;
    const limit = timeoutMs || 6000;
    return new Promise(function (resolve) {
      let elapsed = 0;
      const timer = setInterval(function () {
        if (window.supabaseClient || elapsed >= limit) {
          clearInterval(timer);
          resolve(Boolean(window.supabaseClient));
        }
        elapsed += 50;
      }, 50);
    });
  }

  async function loadBlogArticle(slug) {
    currentSlug = slug;
    currentArticleData = null;

    const loadingEl = document.getElementById('blogDetailLoading');
    const contentEl = document.getElementById('blogDetailContent');
    const errorEl = document.getElementById('blogDetailError');
    const latestContainer = document.getElementById('bdLatestArticles');

    if (errorEl) errorEl.style.display = 'none';
    if (contentEl) contentEl.style.display = 'none';
    if (loadingEl) loadingEl.style.display = 'block';

    if (latestContainer) {
      latestContainer.innerHTML =
        '<div style="display:flex;flex-direction:column;gap:12px;">' +
          '<div style="display:flex;gap:10px;align-items:center;"><div class="bd-skeleton" style="width:64px;height:48px;"></div><div style="flex:1"><div class="bd-skeleton" style="height:14px;width:90%;margin-bottom:6px;"></div><div class="bd-skeleton" style="height:11px;width:50%;"></div></div></div>'.repeat(3) +
        '</div>';
    }

    if (window.NProgress) {
      NProgress.configure({ showSpinner: false });
      NProgress.start();
    }

    try {
      const ready = await waitForSupabase(6000);
      if (!ready || !window.supabaseClient) {
        throw new Error('Supabase client unavailable');
      }

      const res = await window.supabaseClient
        .from('blog_posts')
        .select('*')
        .eq('slug', slug)
        .single();

      if (res.error || !res.data) {
        throw new Error('Article not found');
      }

      const data = res.data;
      currentArticleData = data;

      // Header & Breadcrumbs
      const catText = data.category || 'Counselling Guide';
      const titleText = data.title || 'Untitled Article';
      const rawAuthor = (data.author || '').trim();
      const hasNamedAuthor = Boolean(rawAuthor) && rawAuthor.toLowerCase() !== 'admin';
      const authorText = hasNamedAuthor ? rawAuthor : '';
      const pubDateIso = data.published_at || data.created_at;
      const pubDateText = formatDate(pubDateIso, false) || 'Recent';
      const showUpd = shouldShowUpdated(pubDateIso, data.updated_at);
      const updDateText = showUpd ? formatDate(data.updated_at, false) : '';

      const catEl = document.getElementById('bd-category');
      const bcCatEl = document.getElementById('bdBreadcrumbCat');
      const titleEl = document.getElementById('bd-title');
      const dekEl = document.getElementById('bd-dek');
      const authorEl = document.getElementById('bd-author');
      const avatarEl = document.getElementById('bd-author-avatar');
      const dateEl = document.getElementById('bd-date');
      const updWrapEl = document.getElementById('bd-updated-wrap');
      const updEl = document.getElementById('bd-updated');
      const readTimeEl = document.getElementById('bd-readtime');

      if (catEl) catEl.textContent = catText;
      if (bcCatEl) bcCatEl.textContent = catText;
      if (titleEl) titleEl.textContent = titleText;

      if (dekEl) {
        const desc = (data.short_description || '').trim();
        if (desc && normalizeText(desc) !== normalizeText(titleText)) {
          dekEl.textContent = desc;
          dekEl.style.display = 'block';
        } else {
          dekEl.textContent = '';
          dekEl.style.display = 'none';
        }
      }

      if (authorEl) {
        authorEl.textContent = authorText;
        authorEl.style.display = hasNamedAuthor ? 'block' : 'none';
      }
      if (avatarEl) {
        avatarEl.textContent = hasNamedAuthor ? authorText.charAt(0).toUpperCase() : '';
        avatarEl.style.display = hasNamedAuthor ? 'flex' : 'none';
      }
      if (dateEl) dateEl.textContent = pubDateText;
      if (updWrapEl && updEl) {
        if (showUpd && updDateText) {
          updEl.textContent = updDateText;
          updWrapEl.style.display = 'inline-flex';
        } else {
          updWrapEl.style.display = 'none';
        }
      }
      if (readTimeEl) readTimeEl.textContent = estimateReadTime(data);

      updateBookmarkButtons(slug);

      // Featured Image
      const coverFrame = document.getElementById('bd-cover-frame');
      const coverImg = document.getElementById('bd-image');
      const rawHeroUrl = data.image_url || data.thumbnail_url || '';
      if (coverFrame && coverImg && rawHeroUrl) {
        const optHeroUrl = optimizeImgUrl(rawHeroUrl, 1100);
        const existingPreload = document.getElementById('blog-hero-preload');
        if (existingPreload) existingPreload.remove();
        const preload = document.createElement('link');
        preload.id = 'blog-hero-preload';
        preload.rel = 'preload';
        preload.as = 'image';
        preload.href = optHeroUrl;
        preload.setAttribute('fetchpriority', 'high');
        document.head.appendChild(preload);

        coverFrame.style.display = 'block';
        coverImg.style.display = 'block';
        coverImg.setAttribute('alt', data.primary_keyword || titleText);
        coverImg.setAttribute('fetchpriority', 'high');
        coverImg.setAttribute('loading', 'eager');
        coverImg.setAttribute('decoding', 'async');
        coverImg.onerror = function () {
          if (this.src !== rawHeroUrl) {
            this.src = rawHeroUrl;
          } else {
            coverFrame.style.display = 'none';
          }
        };
        coverImg.src = optHeroUrl;
      } else if (coverFrame) {
        coverFrame.style.display = 'none';
      }

      // Prepare Article Body DOM
      let contentHtml = (data.content || '').replace(/\\n/g, ' ');
      const tempDiv = document.createElement('div');
      tempDiv.innerHTML = contentHtml;

      // Remove duplicate H1 only when it matches main article title; demote any other H1 to H2
      const normMainTitle = normalizeText(titleText);
      const bodyH1s = Array.from(tempDiv.querySelectorAll('h1'));
      bodyH1s.forEach(function (h1, idx) {
        if (idx === 0 && normalizeText(h1.textContent) === normMainTitle) {
          h1.remove();
        } else {
          const h2 = document.createElement('h2');
          while (h1.firstChild) h2.appendChild(h1.firstChild);
          Array.from(h1.attributes).forEach(function (attr) { h2.setAttribute(attr.name, attr.value); });
          h1.parentNode.replaceChild(h2, h1);
        }
      });

      // Inject clean Community Card after 2nd paragraph if not already present
      if (!contentHtml.includes('https://chat.whatsapp.com/C6FfV9MqTHd8mU0CliYW2T')) {
        const topParas = Array.from(tempDiv.querySelectorAll('p'));
        const communityNodeWrap = document.createElement('div');
        communityNodeWrap.innerHTML = buildCommunityCardHtml();
        const communityNode = communityNodeWrap.firstElementChild;
        if (topParas.length >= 2 && topParas[1].parentNode) {
          topParas[1].insertAdjacentElement('afterend', communityNode);
        } else {
          tempDiv.appendChild(communityNode);
        }
      }

      // Inject YouTube embed after 3rd paragraph if present
      if (data.youtube_url) {
        const ytMatch = data.youtube_url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([^&?/]+)/);
        const ytId = ytMatch ? ytMatch[1] : null;
        if (ytId) {
          const ytWrap = document.createElement('div');
          ytWrap.className = 'youtube-section';
          ytWrap.innerHTML =
            '<h3><i class="fa-brands fa-youtube" style="color:#DC2626;" aria-hidden="true"></i> Watch Related Video</h3>' +
            '<div class="video-wrapper">' +
              '<iframe src="https://www.youtube.com/embed/' + escapeHtml(ytId) + '" title="' + escapeHtml(titleText) + '" allowfullscreen loading="lazy"></iframe>' +
            '</div>';
          const paras = Array.from(tempDiv.querySelectorAll('p'));
          if (paras.length >= 3 && paras[2].parentNode) {
            paras[2].insertAdjacentElement('afterend', ytWrap);
          } else {
            tempDiv.appendChild(ytWrap);
          }
        }
      }

      // Optimize inline images inside body
      tempDiv.querySelectorAll('img').forEach(function (imgTag, i) {
        imgTag.setAttribute('loading', 'lazy');
        imgTag.setAttribute('decoding', 'async');
        if (!imgTag.getAttribute('alt') || !imgTag.getAttribute('alt').trim()) {
          imgTag.setAttribute('alt', (data.primary_keyword || titleText) + ' - Figure ' + (i + 1));
        }
        const origSrc = imgTag.getAttribute('src');
        if (origSrc && origSrc.includes('/storage/v1/object/public/')) {
          imgTag.setAttribute('src', optimizeImgUrl(origSrc, 860));
          imgTag.setAttribute('onerror', "if(this.src!=='" + origSrc.replace(/'/g, "\\'") + "'){this.src='" + origSrc.replace(/'/g, "\\'") + "';}");
        }
      });

      // Enhance reusable components from existing content
      enhanceDownloads(tempDiv);
      enhanceTables(tempDiv);
      const faqItems = enhanceFaqs(tempDiv);
      enhanceCalloutsAndTimelines(tempDiv);
      applyAutoInlineLinks(tempDiv, slug);

      // Render into #bd-html
      const bdHtmlEl = document.getElementById('bd-html');
      if (bdHtmlEl) {
        bdHtmlEl.innerHTML = '';
        while (tempDiv.firstChild) {
          bdHtmlEl.appendChild(tempDiv.firstChild);
        }
      }

      // Build TOC & SEO & Contextual Sidebar
      buildToc(bdHtmlEl);
      injectSeoMetadata(data, slug, faqItems);
      updateContextualSidebar(data);

      // Reveal article
      if (loadingEl) loadingEl.style.display = 'none';
      if (contentEl) contentEl.style.display = 'block';

      requestAnimationFrame(updateReadingProgress);

      // Load Related & Latest Articles
      renderRelatedAndLatest(data, slug);
    } catch (err) {
      console.error('Blog detail load error:', err);
      if (loadingEl) loadingEl.style.display = 'none';
      if (contentEl) contentEl.style.display = 'none';
      if (errorEl) errorEl.style.display = 'block';
    } finally {
      if (window.NProgress) NProgress.done();
    }
  }

  // ─── Event Wiring & Navigation Integration ──────────────────────────────────
  document.addEventListener('DOMContentLoaded', function () {
    syncHeaderCssVar();

    // Mobile TOC toggle
    document.body.addEventListener('click', function (e) {
      const toggleBtn = e.target.closest('#section-blog-detail .bd-toc-mobile-toggle');
      if (!toggleBtn) return;
      const content = document.getElementById('bd-toc-mobile-content');
      if (!content) return;
      toggleBtn.classList.toggle('open');
      content.classList.toggle('open');
      toggleBtn.setAttribute('aria-expanded', toggleBtn.classList.contains('open') ? 'true' : 'false');
    });

    // Share & Copy & Bookmark handlers
    function copyArticleUrl() {
      const url = window.location.href;
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(url).then(function () {
          showToast('Article link copied to clipboard');
        }).catch(function () {
          fallbackCopy(url);
        });
      } else {
        fallbackCopy(url);
      }
    }

    function fallbackCopy(text) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      try {
        document.execCommand('copy');
        showToast('Article link copied to clipboard');
      } catch (e) { }
      document.body.removeChild(ta);
    }

    const headerShareBtn = document.getElementById('bdHeaderShareBtn');
    if (headerShareBtn) {
      headerShareBtn.addEventListener('click', function () {
        const title = (document.getElementById('bd-title') || {}).textContent || document.title;
        if (navigator.share) {
          navigator.share({ title: title, url: window.location.href }).catch(function () { });
        } else {
          copyArticleUrl();
        }
      });
    }

    ['bdBookmarkBtn', 'bdFooterBookmarkBtn'].forEach(function (id) {
      const btn = document.getElementById(id);
      if (btn) btn.addEventListener('click', toggleBookmark);
    });

    const shareWA = document.getElementById('bdShareWA');
    if (shareWA) shareWA.addEventListener('click', function () {
      window.open('https://wa.me/?text=' + encodeURIComponent(document.title + ' ' + window.location.href), '_blank', 'noopener');
    });
    const shareTW = document.getElementById('bdShareTW');
    if (shareTW) shareTW.addEventListener('click', function () {
      const t = (document.getElementById('bd-title') || {}).textContent || document.title;
      window.open('https://twitter.com/intent/tweet?url=' + encodeURIComponent(window.location.href) + '&text=' + encodeURIComponent(t), '_blank', 'noopener');
    });
    const shareFB = document.getElementById('bdShareFB');
    if (shareFB) shareFB.addEventListener('click', function () {
      window.open('https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(window.location.href), '_blank', 'noopener');
    });
    const shareLI = document.getElementById('bdShareLI');
    if (shareLI) shareLI.addEventListener('click', function () {
      window.open('https://www.linkedin.com/sharing/share-offsite/?url=' + encodeURIComponent(window.location.href), '_blank', 'noopener');
    });
    const shareReddit = document.getElementById('bdShareReddit');
    if (shareReddit) shareReddit.addEventListener('click', function () {
      const t = (document.getElementById('bd-title') || {}).textContent || document.title;
      window.open('https://reddit.com/submit?url=' + encodeURIComponent(window.location.href) + '&title=' + encodeURIComponent(t), '_blank', 'noopener');
    });
    const shareCopy = document.getElementById('bdShareCopy');
    if (shareCopy) shareCopy.addEventListener('click', copyArticleUrl);

    window.addEventListener('scroll', onScrollProgress, { passive: true });
    window.addEventListener('resize', syncHeaderCssVar, { passive: true });

    // Wrap window.navigate cleanly
    const oldNav = window.navigate;
    window.navigate = async function (route, isPopState) {
      if (typeof route !== 'string' || !route.startsWith('blog/')) {
        const track = document.getElementById('bdReadingProgress');
        if (track) track.classList.remove('is-visible');
        if (tocObserver) {
          tocObserver.disconnect();
          tocObserver = null;
        }
        if (oldNav) oldNav(route, isPopState);
        return;
      }

      const extractedSlug = route.slice('blog/'.length).split('?')[0].replace(/\/+$/, '');
      if (!extractedSlug) {
        if (oldNav) oldNav(route, isPopState);
        return;
      }

      window.currentBlogSlug = extractedSlug;
      if (oldNav) oldNav(route, isPopState);
      await loadBlogArticle(extractedSlug);
    };

    // Trigger load if landed directly on #blog/<slug> or /blog/<slug>
    const cleanPath = window.location.pathname.replace(/^\/|\/$/g, '');
    if (window.location.hash.startsWith('#blog/')) {
      const initialSlug = window.location.hash.slice('#blog/'.length).split('?')[0].replace(/\/+$/, '');
      if (initialSlug) {
        window.currentBlogSlug = initialSlug;
        window.navigate('blog/' + initialSlug, true);
      }
    } else if (!window.location.hash && cleanPath.startsWith('blog/')) {
      const pathSlug = cleanPath.slice('blog/'.length).split('?')[0].replace(/\/+$/, '');
      if (pathSlug) {
        window.currentBlogSlug = pathSlug;
        window.navigate('blog/' + pathSlug, true);
      }
    }
  });
})();
