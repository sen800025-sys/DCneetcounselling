/**
 * Centralized College Catalogue Core:
 * - Filter normalization, validation, and URL query sync
 * - Safe JSON parsing/serialization (prevents PostgREST JSONB cs.{[object Object]} bugs)
 * - Versioned LocalStorage/SessionStorage schema with safe migration & recovery
 * - Error classification & structured developer monitoring
 *
 * Works in both Browser (window.CollegeCatalogueCore) and Node.js (module.exports).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.CollegeCatalogueCore = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var APP_BUILD_VERSION = '2026.12.11.2';
  var STORAGE_SCHEMA_VERSION = 1;
  var FILTER_STORAGE_KEY = 'ci_dir_filters_v1';
  var LEGACY_FILTER_KEYS = ['ci_filters', 'ci_dir_filters', 'college_filters'];
  var MAX_SEARCH_LENGTH = 120;
  var MAX_ERROR_LOGS = 50;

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
  var CENTRAL_AIIMS_OWNERSHIPS = ['Central / AIIMS', 'Central Government Autonomous Institute'];
  var SORT_OPTIONS = ['name_asc', 'name_desc', 'year_desc', 'year_asc', 'updated_desc'];
  var VIEW_MODES = ['grid', 'list'];

  var STATE_ALIASES = {
    'andaman and nicobar islands': 'Andaman & Nicobar Islands',
    'andaman & nicobar': 'Andaman & Nicobar Islands',
    'dadra and nagar haveli': 'Dadra & Nagar Haveli',
    'jammu and kashmir': 'Jammu & Kashmir',
    'nct of delhi': 'Delhi',
    'new delhi': 'Delhi',
    'orissa': 'Odisha',
    'pondicherry': 'Puducherry',
    'central / aiims': 'Central / AIIMS',
    'central/aiims': 'Central / AIIMS',
    'central': 'Central / AIIMS',
    'aiims': 'Central / AIIMS'
  };

  var OWNERSHIP_ALIASES = {
    'govt': 'Government',
    'gov': 'Government',
    'public': 'Government',
    'central': 'Central / AIIMS',
    'aiims': 'Central / AIIMS',
    'central / aiims': 'Central / AIIMS',
    'central/aiims': 'Central / AIIMS'
  };

  var COURSE_ALIASES = {
    'md': 'MD/MS',
    'ms': 'MD/MS',
    'md / ms': 'MD/MS',
    'bvsc & ah': 'BVSc',
    'b.v.sc': 'BVSc'
  };

  function buildCanonicalMap(list, aliases) {
    var map = Object.create(null);
    for (var i = 0; i < list.length; i++) {
      map[list[i].toLowerCase()] = list[i];
    }
    if (aliases) {
      var keys = Object.keys(aliases);
      for (var j = 0; j < keys.length; j++) {
        map[keys[j].toLowerCase()] = aliases[keys[j]];
      }
    }
    return map;
  }

  var STATE_MAP = buildCanonicalMap(INDIAN_STATES, STATE_ALIASES);
  var TYPE_MAP = buildCanonicalMap(COLLEGE_TYPES);
  var COURSE_MAP = buildCanonicalMap(COURSE_OPTIONS, COURSE_ALIASES);
  var OWNERSHIP_MAP = buildCanonicalMap(OWNERSHIP_OPTIONS, OWNERSHIP_ALIASES);
  var SORT_MAP = buildCanonicalMap(SORT_OPTIONS);
  var VIEW_MAP = buildCanonicalMap(VIEW_MODES);

  function safeJsonParse(value, fallback) {
    if (value === null || value === undefined || value === '') {
      return fallback;
    }
    if (typeof value === 'object') {
      return value;
    }
    if (typeof value !== 'string') {
      return fallback;
    }
    var trimmed = value.trim();
    if (!trimmed) return fallback;
    try {
      return JSON.parse(trimmed);
    } catch (e) {
      return fallback;
    }
  }

  function safeJsonStringify(value, fallback) {
    if (value === null || value === undefined) {
      return fallback !== undefined ? fallback : 'null';
    }
    if (typeof value === 'string') {
      var parsed = safeJsonParse(value, null);
      if (parsed !== null && typeof parsed === 'object') {
        try {
          return JSON.stringify(parsed);
        } catch (e) {
          return fallback !== undefined ? fallback : 'null';
        }
      }
    }
    try {
      return JSON.stringify(value);
    } catch (e) {
      return fallback !== undefined ? fallback : 'null';
    }
  }

  function normalizeJsonArray(value) {
    var current = value;
    for (var depth = 0; depth < 2 && typeof current === 'string'; depth++) {
      var parsed = safeJsonParse(current, null);
      if (parsed === null) break;
      current = parsed;
    }
    if (Array.isArray(current)) return current;
    if (current && typeof current === 'object') {
      if (Array.isArray(current.rows)) return current.rows;
      if (Array.isArray(current.items)) return current.items;
    }
    return [];
  }

  function normalizeJsonObject(value) {
    var current = value;
    for (var depth = 0; depth < 2 && typeof current === 'string'; depth++) {
      var parsed = safeJsonParse(current, null);
      if (parsed === null) break;
      current = parsed;
    }
    if (current && typeof current === 'object' && !Array.isArray(current)) {
      return current;
    }
    return {};
  }

  function normalizeCollegeRow(row) {
    if (!row || typeof row !== 'object') return row;
    return Object.assign({}, row, {
      courses_information: normalizeJsonArray(row.courses_information),
      seat_information: normalizeJsonObject(row.seat_information),
      reviews_information: normalizeJsonObject(row.reviews_information),
      ranking_information: normalizeJsonObject(row.ranking_information)
    });
  }

  function safeDecodeURIComponent(str) {
    if (typeof str !== 'string') return '';
    var plusFixed = str.replace(/\+/g, ' ');
    try {
      return decodeURIComponent(plusFixed);
    } catch (e) {
      // Fallback for malformed percent-encoding: decode valid sequences only
      return plusFixed.replace(/%[0-9A-Fa-f]{2}/g, function (seq) {
        try {
          return decodeURIComponent(seq);
        } catch (err) {
          return seq;
        }
      });
    }
  }

  function normalizeSingleOrMulti(raw, canonicalMap) {
    if (raw === null || raw === undefined) return '';
    var items = Array.isArray(raw) ? raw : String(raw).split(',');
    var matched = [];
    for (var i = 0; i < items.length; i++) {
      var cleaned = String(items[i] || '').replace(/\s+/g, ' ').trim();
      if (!cleaned) continue;
      var canonical = canonicalMap[cleaned.toLowerCase()];
      if (canonical && matched.indexOf(canonical) === -1) {
        matched.push(canonical);
      }
    }
    if (matched.length === 0) return '';
    return matched.length === 1 ? matched[0] : matched;
  }

  function normalizeSearchText(raw) {
    if (raw === null || raw === undefined) return '';
    return String(raw)
      .replace(/[\u0000-\u001F\u007F]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, MAX_SEARCH_LENGTH);
  }

  function normalizePage(raw) {
    var num = parseInt(String(raw || '1'), 10);
    if (!isFinite(num) || num < 1) return 1;
    return Math.min(num, 1000);
  }

  function getDefaultFilterState() {
    return {
      search: '',
      stateFilter: '',
      typeFilter: '',
      courseFilter: '',
      ownershipFilter: '',
      sortBy: 'name_asc',
      viewMode: 'grid',
      page: 1
    };
  }

  function normalizeFilterState(raw) {
    var src = raw && typeof raw === 'object' ? raw : {};
    var sortKey = String(src.sortBy !== undefined ? src.sortBy : (src.sort || '')).trim().toLowerCase();
    var viewKey = String(src.viewMode !== undefined ? src.viewMode : (src.view || '')).trim().toLowerCase();

    return {
      search: normalizeSearchText(src.search !== undefined ? src.search : (src.q || '')),
      stateFilter: normalizeSingleOrMulti(src.stateFilter !== undefined ? src.stateFilter : src.state, STATE_MAP),
      typeFilter: normalizeSingleOrMulti(
        src.typeFilter !== undefined ? src.typeFilter : (src.type !== undefined ? src.type : src.stream),
        TYPE_MAP
      ),
      courseFilter: normalizeSingleOrMulti(src.courseFilter !== undefined ? src.courseFilter : src.course, COURSE_MAP),
      ownershipFilter: normalizeSingleOrMulti(
        src.ownershipFilter !== undefined ? src.ownershipFilter : (src.ownership !== undefined ? src.ownership : src.instituteType),
        OWNERSHIP_MAP
      ),
      sortBy: SORT_MAP[sortKey] || 'name_asc',
      viewMode: VIEW_MAP[viewKey] || 'grid',
      page: normalizePage(src.page)
    };
  }

  function parseFiltersFromSearch(searchString) {
    var str = typeof searchString === 'string' ? searchString : '';
    if (str.charAt(0) === '?') str = str.slice(1);
    if (!str) return null;

    var raw = {};
    var hasKnownParam = false;
    var pairs = str.split('&');
    for (var i = 0; i < pairs.length; i++) {
      var part = pairs[i];
      if (!part) continue;
      var eqIdx = part.indexOf('=');
      var k = safeDecodeURIComponent(eqIdx === -1 ? part : part.slice(0, eqIdx)).trim();
      var v = eqIdx === -1 ? '' : safeDecodeURIComponent(part.slice(eqIdx + 1));
      if (!k) continue;
      var kl = k.toLowerCase();
      if (kl === 'q' || kl === 'search') {
        raw.search = v;
        hasKnownParam = true;
      } else if (kl === 'state') {
        raw.stateFilter = raw.stateFilter ? [].concat(raw.stateFilter, v) : v;
        hasKnownParam = true;
      } else if (kl === 'type' || kl === 'stream') {
        raw.typeFilter = raw.typeFilter ? [].concat(raw.typeFilter, v) : v;
        hasKnownParam = true;
      } else if (kl === 'course') {
        raw.courseFilter = raw.courseFilter ? [].concat(raw.courseFilter, v) : v;
        hasKnownParam = true;
      } else if (kl === 'ownership' || kl === 'institutetype' || kl === 'institute_type') {
        raw.ownershipFilter = raw.ownershipFilter ? [].concat(raw.ownershipFilter, v) : v;
        hasKnownParam = true;
      } else if (kl === 'sort') {
        raw.sortBy = v;
        hasKnownParam = true;
      } else if (kl === 'view') {
        raw.viewMode = v;
        hasKnownParam = true;
      } else if (kl === 'page') {
        raw.page = v;
        hasKnownParam = true;
      }
    }
    return hasKnownParam ? normalizeFilterState(raw) : null;
  }

  function serializeFiltersToQuery(state) {
    var norm = normalizeFilterState(state);
    var parts = [];
    function add(key, val) {
      if (!val) return;
      var text = Array.isArray(val) ? val.join(',') : String(val);
      if (text) parts.push(encodeURIComponent(key) + '=' + encodeURIComponent(text));
    }
    add('q', norm.search);
    add('state', norm.stateFilter);
    add('type', norm.typeFilter);
    add('course', norm.courseFilter);
    add('ownership', norm.ownershipFilter);
    if (norm.sortBy && norm.sortBy !== 'name_asc') add('sort', norm.sortBy);
    if (norm.viewMode && norm.viewMode !== 'grid') add('view', norm.viewMode);
    if (norm.page > 1) add('page', String(norm.page));
    return parts.join('&');
  }

  function sanitizeSearchTermForIlike(term) {
    var norm = normalizeSearchText(term);
    if (!norm) return '';
    return norm.replace(/[%_\\,()]/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function expandCourseCandidates(courseFilter) {
    var list = Array.isArray(courseFilter) ? courseFilter : (courseFilter ? [courseFilter] : []);
    var expanded = [];
    for (var i = 0; i < list.length; i++) {
      var c = list[i];
      if (!c) continue;
      if (c === 'MD/MS') {
        ['MD/MS', 'MD', 'MS'].forEach(function (sub) {
          if (expanded.indexOf(sub) === -1) expanded.push(sub);
        });
      } else if (expanded.indexOf(c) === -1) {
        expanded.push(c);
      }
    }
    return expanded;
  }

  /**
   * Builds PostgREST-safe JSONB containment filters for `courses_information`.
   * CRITICAL: @supabase/supabase-js treats JS Arrays passed to .contains() as Postgres text[]
   * ({[object Object]}), causing "invalid input syntax for type json".
   * Passing JSON.stringify([{ name }]) ensures supabase-js sends `cs.[{"name":"MBBS"}]`.
   */
  function applyCourseFilter(query, courseFilter) {
    var candidates = expandCourseCandidates(courseFilter);
    if (!candidates.length) return query;
    if (candidates.length === 1) {
      return query.contains('courses_information', JSON.stringify([{ name: candidates[0] }]));
    }
    var orClauses = candidates.map(function (c) {
      return 'courses_information.cs.' + JSON.stringify([{ name: c }]);
    });
    return query.or(orClauses.join(','));
  }

  function applyScalarOrMultiFilter(query, column, value) {
    if (!value || (Array.isArray(value) && !value.length)) return query;
    if (Array.isArray(value)) {
      return query.in(column, value);
    }
    return query.eq(column, value);
  }

  function applyDirectoryFilters(query, rawState, options) {
    var opts = options || {};
    var state = normalizeFilterState(rawState);

    if (!opts.isAdmin) {
      query = query.eq('publication_status', 'published');
    }

    var safeTerm = sanitizeSearchTermForIlike(state.search);
    if (safeTerm) {
      query = query.or(
        'college_name.ilike.%' + safeTerm + '%,short_name.ilike.%' + safeTerm + '%,city.ilike.%' + safeTerm + '%,state.ilike.%' + safeTerm + '%'
      );
    }

    if (Array.isArray(state.stateFilter)) {
      var hasCentral = state.stateFilter.indexOf('Central / AIIMS') !== -1;
      var otherStates = state.stateFilter.filter(function (s) { return s !== 'Central / AIIMS'; });
      if (hasCentral && otherStates.length) {
        query = query.or('ownership.in.("Central / AIIMS","Central Government Autonomous Institute"),state.in.(' + otherStates.join(',') + ')');
      } else if (hasCentral) {
        query = query.in('ownership', CENTRAL_AIIMS_OWNERSHIPS);
      } else {
        query = applyScalarOrMultiFilter(query, 'state', otherStates);
      }
    } else if (state.stateFilter === 'Central / AIIMS') {
      query = query.in('ownership', CENTRAL_AIIMS_OWNERSHIPS);
    } else {
      query = applyScalarOrMultiFilter(query, 'state', state.stateFilter);
    }
    query = applyScalarOrMultiFilter(query, 'college_type', state.typeFilter);
    if (state.ownershipFilter === 'Central / AIIMS') {
      query = query.in('ownership', CENTRAL_AIIMS_OWNERSHIPS);
    } else if (Array.isArray(state.ownershipFilter) && state.ownershipFilter.indexOf('Central / AIIMS') !== -1) {
      var expandedOwnerships = state.ownershipFilter.slice();
      if (expandedOwnerships.indexOf('Central Government Autonomous Institute') === -1) {
        expandedOwnerships.push('Central Government Autonomous Institute');
      }
      query = query.in('ownership', expandedOwnerships);
    } else {
      query = applyScalarOrMultiFilter(query, 'ownership', state.ownershipFilter);
    }
    query = applyCourseFilter(query, state.courseFilter);

    switch (state.sortBy) {
      case 'name_desc':
        query = query.order('college_name', { ascending: false });
        break;
      case 'year_desc':
        query = query.order('establishment_year', { ascending: false, nullsFirst: false });
        break;
      case 'year_asc':
        query = query.order('establishment_year', { ascending: true, nullsFirst: false });
        break;
      case 'updated_desc':
        query = query.order('updated_at', { ascending: false });
        break;
      default:
        query = query.order('college_name', { ascending: true });
        break;
    }

    return query;
  }

  // ─── Safe Versioned Browser Storage ──────────────────────────────────────────
  function getSafeStorage(kind) {
    try {
      var store = typeof window !== 'undefined' ? window[kind] : null;
      if (!store) return null;
      var probe = '__ci_probe__';
      store.setItem(probe, '1');
      store.removeItem(probe);
      return store;
    } catch (e) {
      return null;
    }
  }

  function safeStorageRemove(store, key) {
    if (!store) return;
    try {
      store.removeItem(key);
    } catch (e) {
      // Ignore storage errors
    }
  }

  function readDirectoryFilterPreferences(customStorage) {
    var store = customStorage || getSafeStorage('localStorage');
    if (!store) return null;

    var raw = null;
    try {
      raw = store.getItem(FILTER_STORAGE_KEY);
    } catch (e) {
      return null;
    }

    // Attempt safe migration from legacy filter keys without touching auth/unrelated keys
    if (!raw) {
      for (var i = 0; i < LEGACY_FILTER_KEYS.length; i++) {
        try {
          var legacyRaw = store.getItem(LEGACY_FILTER_KEYS[i]);
          if (legacyRaw) {
            var legacyParsed = safeJsonParse(legacyRaw, null);
            safeStorageRemove(store, LEGACY_FILTER_KEYS[i]);
            if (legacyParsed && typeof legacyParsed === 'object' && !Array.isArray(legacyParsed)) {
              var migrated = normalizeFilterState(legacyParsed);
              writeDirectoryFilterPreferences(migrated, store);
              return migrated;
            }
          }
        } catch (e) {
          // Ignore legacy read error
        }
      }
      return null;
    }

    var parsed = safeJsonParse(raw, null);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      safeStorageRemove(store, FILTER_STORAGE_KEY);
      return null;
    }

    // Versioned schema check & migration
    if (parsed.version !== STORAGE_SCHEMA_VERSION || !parsed.filters || typeof parsed.filters !== 'object') {
      if (parsed.stateFilter !== undefined || parsed.courseFilter !== undefined || parsed.state !== undefined) {
        var upgraded = normalizeFilterState(parsed);
        writeDirectoryFilterPreferences(upgraded, store);
        return upgraded;
      }
      safeStorageRemove(store, FILTER_STORAGE_KEY);
      return null;
    }

    return normalizeFilterState(parsed.filters);
  }

  function writeDirectoryFilterPreferences(state, customStorage) {
    var store = customStorage || getSafeStorage('localStorage');
    if (!store) return false;
    var norm = normalizeFilterState(state);
    var payload = {
      version: STORAGE_SCHEMA_VERSION,
      build: APP_BUILD_VERSION,
      updatedAt: Date.now(),
      filters: {
        search: norm.search,
        stateFilter: norm.stateFilter,
        typeFilter: norm.typeFilter,
        courseFilter: norm.courseFilter,
        ownershipFilter: norm.ownershipFilter,
        sortBy: norm.sortBy,
        viewMode: norm.viewMode
      }
    };
    try {
      store.setItem(FILTER_STORAGE_KEY, JSON.stringify(payload));
      return true;
    } catch (e) {
      return false;
    }
  }

  // ─── Error Classification & Structured Monitoring ────────────────────────────
  function classifyDirectoryError(err, context) {
    var ctx = context || {};
    var msg = err && err.message ? String(err.message) : '';
    var code = err && err.code ? String(err.code) : '';
    var status = typeof ctx.httpStatus === 'number'
      ? ctx.httpStatus
      : (err && typeof err.status === 'number' ? err.status : 0);

    if (ctx.timedOut || (err && err.name === 'AbortError' && ctx.reason === 'timeout')) {
      return {
        category: 'timeout',
        title: 'Request timed out',
        message: 'The server took too long to respond. Please check your connection and try again.',
        retryable: true,
        httpStatus: status || 408,
        dbErrorCode: code
      };
    }

    var isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
    if (isOffline || /failed to fetch|networkerror|load failed|network request failed/i.test(msg)) {
      return {
        category: 'network',
        title: 'Network unavailable',
        message: 'You appear to be offline or have an unstable connection. Please check your internet and retry.',
        retryable: true,
        httpStatus: status || 0,
        dbErrorCode: code
      };
    }

    if (
      code === '22P02' ||
      code === '42703' ||
      code === 'PGRST100' ||
      code === 'PGRST102' ||
      (status >= 400 && status < 500 && status !== 408 && status !== 429) ||
      /invalid input syntax|malformed|bad request/i.test(msg)
    ) {
      return {
        category: 'invalid_filter',
        title: 'Invalid filter request',
        message: 'One or more selected filters could not be processed. Try resetting filters or adjusting your selection.',
        retryable: false,
        httpStatus: status || 400,
        dbErrorCode: code
      };
    }

    if (status === 429 || status >= 500 || code === '57014' || /service unavailable|gateway|timeout/i.test(msg)) {
      return {
        category: 'server',
        title: 'Server temporarily unavailable',
        message: 'Our college database is experiencing high load right now. Please try again in a moment.',
        retryable: true,
        httpStatus: status || 503,
        dbErrorCode: code
      };
    }

    return {
      category: 'unknown',
      title: 'Unexpected loading failure',
      message: 'We could not load the college directory right now. Please try again.',
      retryable: false,
      httpStatus: status || 0,
      dbErrorCode: code
    };
  }

  function detectClientContext() {
    var ua = typeof navigator !== 'undefined' && navigator.userAgent ? navigator.userAgent : '';
    var deviceCategory = 'desktop';
    if (/ipad|tablet|playbook|silk/i.test(ua) || (/android/i.test(ua) && !/mobile/i.test(ua))) {
      deviceCategory = 'tablet';
    } else if (/mobi|android|iphone|ipod|blackberry|iemobile|opera mini/i.test(ua)) {
      deviceCategory = 'mobile';
    }

    var browser = 'Unknown';
    var m;
    if ((m = ua.match(/SamsungBrowser\/([\d.]+)/i))) browser = 'Samsung Internet ' + m[1];
    else if ((m = ua.match(/EdgA?\/([\d.]+)/i))) browser = 'Edge ' + m[1];
    else if ((m = ua.match(/FxiOS\/([\d.]+)|Firefox\/([\d.]+)/i))) browser = 'Firefox ' + (m[1] || m[2]);
    else if ((m = ua.match(/Instagram/i))) browser = 'Instagram In-App';
    else if ((m = ua.match(/WhatsApp/i))) browser = 'WhatsApp In-App';
    else if ((m = ua.match(/CriOS\/([\d.]+)|Chrome\/([\d.]+)/i))) browser = 'Chrome ' + (m[1] || m[2]);
    else if ((m = ua.match(/Version\/([\d.]+).*Safari/i))) browser = 'Safari ' + m[1];

    return { browser: browser, deviceCategory: deviceCategory };
  }

  function generateCorrelationId() {
    return 'ci-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  }

  function logStructuredError(classified, meta) {
    var ctx = detectClientContext();
    var m = meta || {};
    var entry = {
      correlationId: m.correlationId || generateCorrelationId(),
      browser: ctx.browser,
      deviceCategory: ctx.deviceCategory,
      appBuildVersion: APP_BUILD_VERSION,
      normalizedFilters: normalizeFilterState(m.filters || {}),
      endpoint: m.endpoint || '/rest/v1/college_information',
      httpStatus: classified.httpStatus || 0,
      dbErrorCode: classified.dbErrorCode || null,
      errorCategory: classified.category,
      timestamp: new Date().toISOString(),
      durationMs: typeof m.durationMs === 'number' ? m.durationMs : 0
    };

    if (typeof window !== 'undefined') {
      window.__DC_ERROR_LOGS__ = window.__DC_ERROR_LOGS__ || [];
      window.__DC_ERROR_LOGS__.push(entry);
      if (window.__DC_ERROR_LOGS__.length > MAX_ERROR_LOGS) {
        window.__DC_ERROR_LOGS__.shift();
      }
    }

    if (typeof console !== 'undefined' && console.error) {
      console.error('[CollegeCatalogueError]', entry);
    }
    return entry;
  }

  return {
    APP_BUILD_VERSION: APP_BUILD_VERSION,
    STORAGE_SCHEMA_VERSION: STORAGE_SCHEMA_VERSION,
    FILTER_STORAGE_KEY: FILTER_STORAGE_KEY,
    INDIAN_STATES: INDIAN_STATES,
    COLLEGE_TYPES: COLLEGE_TYPES,
    COURSE_OPTIONS: COURSE_OPTIONS,
    OWNERSHIP_OPTIONS: OWNERSHIP_OPTIONS,
    SORT_OPTIONS: SORT_OPTIONS,
    VIEW_MODES: VIEW_MODES,
    safeJsonParse: safeJsonParse,
    safeJsonStringify: safeJsonStringify,
    normalizeJsonArray: normalizeJsonArray,
    normalizeJsonObject: normalizeJsonObject,
    normalizeCollegeRow: normalizeCollegeRow,
    safeDecodeURIComponent: safeDecodeURIComponent,
    normalizeFilterState: normalizeFilterState,
    getDefaultFilterState: getDefaultFilterState,
    parseFiltersFromSearch: parseFiltersFromSearch,
    serializeFiltersToQuery: serializeFiltersToQuery,
    sanitizeSearchTermForIlike: sanitizeSearchTermForIlike,
    expandCourseCandidates: expandCourseCandidates,
    applyCourseFilter: applyCourseFilter,
    applyDirectoryFilters: applyDirectoryFilters,
    readDirectoryFilterPreferences: readDirectoryFilterPreferences,
    writeDirectoryFilterPreferences: writeDirectoryFilterPreferences,
    classifyDirectoryError: classifyDirectoryError,
    detectClientContext: detectClientContext,
    generateCorrelationId: generateCorrelationId,
    logStructuredError: logStructuredError
  };
});
