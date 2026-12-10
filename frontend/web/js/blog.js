/**
 * DC NEET Counselling - Editorial Blog Hub Controller (#section-blog)
 */
(function () {
  const POSTS_PER_PAGE = 9;

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function optimizeImg(url, width) {
    if (!url || typeof url !== 'string') return '';
    if (url.includes('/storage/v1/object/public/')) {
      const sep = url.includes('?') ? '&' : '?';
      return url.replace('/storage/v1/object/public/', '/storage/v1/render/image/public/') + sep + 'format=webp&quality=82&width=' + width;
    }
    return url;
  }

  function formatDate(iso, longMonth) {
    if (!iso) return 'Recent';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return 'Recent';
    return d.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: longMonth ? 'long' : 'short',
      year: 'numeric'
    });
  }

  function formatReadTime(item) {
    if (item && item.read_time && String(item.read_time).trim()) {
      const rt = String(item.read_time).trim();
      return /read$/i.test(rt) ? rt : rt + ' read';
    }
    return '';
  }

  function matchesCategory(item, activeCategory) {
    if (activeCategory === 'All') return true;
    const cat = String(item.category || '').toLowerCase().trim();
    const title = String(item.title || '').toLowerCase();
    const tags = Array.isArray(item.tags) ? item.tags.join(' ').toLowerCase() : '';
    const pk = String(item.primary_keyword || '').toLowerCase();
    const text = cat + ' ' + title + ' ' + tags + ' ' + pk;

    if (activeCategory === 'Counselling Guide') {
      return cat === 'counselling guide' || cat === 'neet ug counselling';
    }
    if (activeCategory === 'Cutoffs & Colleges') {
      return /\b(cut[- ]?off|rank|college|colleges|esic|aiims|bams|bds|bvsc|seat|fee|fees|bond|domicile|state quota|round|closing)\b/i.test(text);
    }
    if (activeCategory === 'Tips & Strategy') {
      return cat === 'strategy' || /\b(strategy|preparation|study plan|mistakes|drop year|tips)\b/i.test(text);
    }
    if (activeCategory === 'NEET Updates') {
      return cat.includes('update') || cat.includes('news') || cat.includes('answer key') || /\b(schedule|answer key|reneet|result|announcement|latest)\b/i.test(text);
    }
    return cat === activeCategory.toLowerCase();
  }

  function renderSkeletons(grid) {
    if (!grid) return;
    const card =
      '<div class="blog-skel-card">' +
        '<div class="blog-skel-bar" style="aspect-ratio:16/9;width:100%;border-radius:0;margin-bottom:16px;"></div>' +
        '<div style="padding:0 18px;">' +
          '<div class="blog-skel-bar" style="height:18px;width:96px;border-radius:999px;margin-bottom:12px;"></div>' +
          '<div class="blog-skel-bar" style="height:20px;width:92%;margin-bottom:8px;"></div>' +
          '<div class="blog-skel-bar" style="height:20px;width:72%;margin-bottom:14px;"></div>' +
          '<div class="blog-skel-bar" style="height:14px;width:100%;margin-bottom:6px;"></div>' +
          '<div class="blog-skel-bar" style="height:14px;width:80%;"></div>' +
        '</div>' +
      '</div>';
    grid.innerHTML = '<div class="blog-loading-box">' + card.repeat(6) + '</div>';
  }

  document.addEventListener('DOMContentLoaded', function () {
    let allBlogData = [];
    let searchTerm = '';
    let activeCategory = 'All';
    let visibleCount = POSTS_PER_PAGE;
    let isFetching = false;

    const gridEl = document.getElementById('blogGrid2');
    const featuredEl = document.getElementById('blogFeaturedCard');
    const emptyEl = document.getElementById('blogEmptyState2');
    const loadMoreBtn = document.getElementById('blogLoadMore');
    const countBadgeEl = document.getElementById('blogTotalCount');
    const searchInput = document.getElementById('blogSearchInput2');
    const searchClear = document.getElementById('blogSearchClear');

    function getFilteredBlogs() {
      const baseList = allBlogData.filter(function (item) {
        return matchesCategory(item, activeCategory);
      });

      const q = searchTerm.trim();
      if (!q) return baseList;

      if (window.Fuse) {
        const fuse = new window.Fuse(baseList, {
          keys: [
            { name: 'title', weight: 3 },
            { name: 'primary_keyword', weight: 3 },
            { name: 'tags', weight: 2 },
            { name: 'secondary_keywords', weight: 2 },
            { name: 'category', weight: 1.5 },
            { name: 'short_description', weight: 1 }
          ],
          threshold: 0.38,
          ignoreLocation: true
        });
        return fuse.search(q).map(function (r) { return r.item; });
      }

      const st = q.toLowerCase();
      return baseList.filter(function (item) {
        const combined = [
          item.title,
          item.category,
          item.short_description,
          item.primary_keyword
        ]
          .concat(Array.isArray(item.secondary_keywords) ? item.secondary_keywords : [])
          .concat(Array.isArray(item.tags) ? item.tags : [])
          .join(' ')
          .toLowerCase();
        return combined.includes(st);
      });
    }

    function renderFeatured(showFeatured) {
      if (!featuredEl) return;
      if (!showFeatured || !allBlogData || allBlogData.length === 0) {
        featuredEl.style.display = 'none';
        featuredEl.innerHTML = '';
        return;
      }

      const feat = allBlogData[0];
      const dateStr = formatDate(feat.published_at || feat.created_at, true);
      const readStr = formatReadTime(feat);
      const optImg = optimizeImg(feat.image_url, 960);

      const mediaHtml = feat.image_url
        ? '<div class="blog-featured-media"><img src="' + escapeHtml(optImg) + '" alt="' + escapeHtml(feat.title) + '" loading="eager" decoding="async" data-fallback="' + escapeHtml(feat.image_url) + '"></div>'
        : '<div class="blog-featured-media"><i class="fa-solid fa-newspaper" style="font-size:40px;color:#9E97B3;" aria-hidden="true"></i></div>';

      featuredEl.innerHTML =
        '<a href="#blog/' + escapeHtml(feat.slug || '') + '" class="blog-featured-card">' +
          mediaHtml +
          '<div class="blog-featured-body">' +
            '<div class="blog-featured-badges">' +
              '<span class="blog-badge-featured"><i class="fa-solid fa-star" aria-hidden="true"></i> Featured Guide</span>' +
              '<span class="blog-badge-cat">' + escapeHtml(feat.category || 'Counselling Guide') + '</span>' +
            '</div>' +
            '<h2 class="blog-featured-title">' + escapeHtml(feat.title || 'Untitled') + '</h2>' +
            '<p class="blog-featured-desc">' + escapeHtml(feat.short_description || '') + '</p>' +
            '<div class="blog-featured-footer">' +
              '<span><i class="fa-regular fa-calendar" aria-hidden="true"></i> ' + escapeHtml(dateStr) + (readStr ? ' &nbsp;&bull;&nbsp; <i class="fa-regular fa-clock" aria-hidden="true"></i> ' + escapeHtml(readStr) : '') + '</span>' +
              '<span class="blog-read-more-link">Read Article <i class="fa-solid fa-arrow-right" aria-hidden="true"></i></span>' +
            '</div>' +
          '</div>' +
        '</a>';

      const cardLink = featuredEl.querySelector('a');
      if (cardLink) {
        cardLink.addEventListener('click', function (e) {
          e.preventDefault();
          window.navigate('blog/' + (feat.slug || ''));
        });
      }
      const imgEl = featuredEl.querySelector('img[data-fallback]');
      if (imgEl) {
        imgEl.addEventListener('error', function () {
          const fb = this.getAttribute('data-fallback');
          if (fb && this.src !== fb) this.src = fb;
        });
      }
      featuredEl.style.display = 'block';
    }

    function renderBlogs() {
      if (!gridEl) return;

      const isDefaultView = activeCategory === 'All' && !searchTerm.trim();
      renderFeatured(isDefaultView);

      if (countBadgeEl) {
        countBadgeEl.textContent = 'Verified Guides & Updates';
      }

      const filteredAll = getFilteredBlogs();
      // Exclude the featured #1 article from grid when it is already shown in the Featured banner
      const gridPool = isDefaultView && filteredAll.length > 1
        ? filteredAll.slice(1)
        : filteredAll;

      gridEl.innerHTML = '';

      if (filteredAll.length === 0) {
        if (emptyEl) emptyEl.style.display = 'block';
        if (loadMoreBtn) loadMoreBtn.style.display = 'none';
        return;
      }
      if (emptyEl) emptyEl.style.display = 'none';

      const toShow = gridPool.slice(0, visibleCount);
      toShow.forEach(function (item) {
        const dateStr = formatDate(item.published_at || item.created_at, false);
        const readStr = formatReadTime(item);
        const optImg = optimizeImg(item.image_url, 600);

        const thumbHtml = item.image_url
          ? '<div class="blog-card-thumb"><img src="' + escapeHtml(optImg) + '" alt="' + escapeHtml(item.title || 'Article') + '" loading="lazy" decoding="async" data-fallback="' + escapeHtml(item.image_url) + '"></div>'
          : '<div class="blog-card-thumb"><i class="fa-solid fa-newspaper" style="font-size:28px;color:#9E97B3;" aria-hidden="true"></i></div>';

        const card = document.createElement('a');
        card.href = '#blog/' + (item.slug || '');
        card.className = 'blog-card';
        card.addEventListener('click', function (e) {
          e.preventDefault();
          window.navigate('blog/' + (item.slug || ''));
        });

        card.innerHTML =
          thumbHtml +
          '<div class="blog-content">' +
            '<span class="blog-badge-cat">' + escapeHtml(item.category || 'Updates') + '</span>' +
            '<h3 class="blog-title">' + escapeHtml(item.title || 'Untitled') + '</h3>' +
            '<p class="blog-desc">' + escapeHtml(item.short_description || '') + '</p>' +
            '<div class="blog-card-meta">' +
              '<span><i class="fa-regular fa-calendar" aria-hidden="true"></i> ' + escapeHtml(dateStr) + (readStr ? ' &bull; ' + escapeHtml(readStr) : '') + '</span>' +
              '<span class="blog-read-more-link">Read <i class="fa-solid fa-chevron-right" style="font-size:11px;" aria-hidden="true"></i></span>' +
            '</div>' +
          '</div>';

        const imgEl = card.querySelector('img[data-fallback]');
        if (imgEl) {
          imgEl.addEventListener('error', function () {
            const fb = this.getAttribute('data-fallback');
            if (fb && this.src !== fb) this.src = fb;
          });
        }

        gridEl.appendChild(card);
      });

      if (loadMoreBtn) {
        const remaining = gridPool.length - visibleCount;
        if (remaining > 0) {
          loadMoreBtn.textContent = 'Load More Articles';
          loadMoreBtn.style.display = 'block';
        } else {
          loadMoreBtn.style.display = 'none';
        }
      }
    }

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

    async function fetchBlogs() {
      if (isFetching) return;
      isFetching = true;
      if (gridEl && (!allBlogData || allBlogData.length === 0)) {
        renderSkeletons(gridEl);
      }
      try {
        const ready = await waitForSupabase(6000);
        if (!ready || !window.supabaseClient) {
          throw new Error('Supabase client not initialized');
        }
        const { data, error } = await window.supabaseClient
          .from('blog_posts')
          .select('id, title, slug, image_url, category, created_at, published_at, read_time, short_description, primary_keyword, secondary_keywords, tags')
          .eq('is_published', true)
          .order('created_at', { ascending: false });

        if (error) throw error;
        allBlogData = data || [];
        try { sessionStorage.setItem('dc_blogs_cache', JSON.stringify(allBlogData)); } catch (e) { }
        renderBlogs();
      } catch (err) {
        console.error('Blog fetch error:', err);
        if (gridEl && (!allBlogData || allBlogData.length === 0)) {
          gridEl.innerHTML =
            '<div class="blog-empty">' +
              '<h3>Unable to load articles</h3>' +
              '<p>' + escapeHtml(err.message || 'Please check your connection and try again.') + '</p>' +
              '<button type="button" id="blogRetryBtn" class="blog-load-more" style="margin-top:0;">Retry</button>' +
            '</div>';
          const retry = document.getElementById('blogRetryBtn');
          if (retry) retry.addEventListener('click', fetchBlogs);
        }
      } finally {
        isFetching = false;
      }
    }

    // Load cached immediately if available, then refresh from Supabase
    try {
      const cached = sessionStorage.getItem('dc_blogs_cache');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          allBlogData = parsed;
          renderBlogs();
        }
      }
    } catch (e) { }

    // Filter pills
    document.querySelectorAll('#section-blog .filter-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        document.querySelectorAll('#section-blog .filter-btn').forEach(function (b) { b.classList.remove('active'); });
        btn.classList.add('active');
        activeCategory = btn.getAttribute('data-cat') || 'All';
        visibleCount = POSTS_PER_PAGE;
        renderBlogs();
      });
    });

    // Search input + clear button
    if (searchInput) {
      searchInput.addEventListener('input', function (e) {
        searchTerm = e.target.value || '';
        if (searchClear) searchClear.style.display = searchTerm ? 'flex' : 'none';
        visibleCount = POSTS_PER_PAGE;
        renderBlogs();
      });
    }
    if (searchClear) {
      searchClear.addEventListener('click', function () {
        if (searchInput) searchInput.value = '';
        searchTerm = '';
        searchClear.style.display = 'none';
        visibleCount = POSTS_PER_PAGE;
        renderBlogs();
      });
    }

    const resetBtn = document.getElementById('blogResetFiltersBtn');
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        if (searchInput) searchInput.value = '';
        searchTerm = '';
        if (searchClear) searchClear.style.display = 'none';
        activeCategory = 'All';
        document.querySelectorAll('#section-blog .filter-btn').forEach(function (b) {
          b.classList.toggle('active', b.getAttribute('data-cat') === 'All');
        });
        visibleCount = POSTS_PER_PAGE;
        renderBlogs();
      });
    }

    if (loadMoreBtn) {
      loadMoreBtn.addEventListener('click', function () {
        visibleCount += POSTS_PER_PAGE;
        renderBlogs();
      });
    }

    fetchBlogs();

    const oldNav = window.navigate;
    window.navigate = function (route, isPopState) {
      if (route === 'blog' && allBlogData.length === 0) fetchBlogs();
      if (oldNav) oldNav(route, isPopState);
    };
  });
})();
