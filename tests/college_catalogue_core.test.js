'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const Core = require('../frontend/web/js/college_catalogue_core.js');

function loadRealSupabasePostgrestClient() {
  const code = fs.readFileSync(path.join(__dirname, '../frontend/web/js/supabase.js'), 'utf8');
  const sandbox = {
    console,
    URL,
    URLSearchParams,
    Headers,
    AbortController,
    TextEncoder,
    TextDecoder,
    setTimeout,
    clearTimeout,
    setInterval: () => 0,
    clearInterval: () => {},
    fetch: async () => ({ ok: true, status: 200, statusText: 'OK', headers: new Headers(), text: async () => '[]' }),
    window: undefined,
    self: undefined,
    globalThis: {}
  };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(code, sandbox);
  return sandbox.supabase.createClient('https://example.supabase.co', 'anon-key');
}

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem(k) { return map.has(k) ? map.get(k) : null; },
    setItem(k, v) { map.set(k, String(v)); },
    removeItem(k) { map.delete(k); },
    _dump() { return Object.fromEntries(map.entries()); }
  };
}

test('Regression: Delhi + Medical + MBBS + Government + name_asc produces valid JSONB cs filter in real supabase-js', () => {
  const client = loadRealSupabasePostgrestClient();
  let query = client
    .from('college_information')
    .select('id, college_name');

  query = Core.applyDirectoryFilters(query, {
    stateFilter: 'Delhi',
    typeFilter: 'Medical',
    courseFilter: 'MBBS',
    ownershipFilter: 'Government',
    sortBy: 'name_asc'
  }, { isAdmin: false });

  const urlStr = query.url.toString();
  assert.ok(!urlStr.includes('[object Object]'), 'URL must never contain [object Object]: ' + urlStr);
  assert.equal(query.url.searchParams.get('state'), 'eq.Delhi');
  assert.equal(query.url.searchParams.get('college_type'), 'eq.Medical');
  assert.equal(query.url.searchParams.get('ownership'), 'eq.Government');
  assert.equal(query.url.searchParams.get('courses_information'), 'cs.[{"name":"MBBS"}]');
  assert.equal(query.url.searchParams.get('order'), 'college_name.asc');
  assert.equal(query.url.searchParams.get('publication_status'), 'eq.published');
});

test('All Indian states, courses, and ownership types normalize and serialize cleanly', () => {
  const client = loadRealSupabasePostgrestClient();

  for (const state of Core.INDIAN_STATES) {
    const q = Core.applyDirectoryFilters(client.from('college_information').select('id'), { stateFilter: state });
    assert.equal(q.url.searchParams.get('state'), 'eq.' + state);
  }

  for (const course of Core.COURSE_OPTIONS) {
    const q = Core.applyDirectoryFilters(client.from('college_information').select('id'), { courseFilter: course });
    const urlStr = q.url.toString();
    assert.ok(!urlStr.includes('[object Object]'), `Course ${course} produced [object Object]`);
    if (course === 'MD/MS') {
      assert.ok(q.url.searchParams.get('or').includes('courses_information.cs.[{"name":"MD"}]'));
    } else {
      assert.equal(q.url.searchParams.get('courses_information'), `cs.${JSON.stringify([{ name: course }])}`);
    }
  }

  for (const ownership of Core.OWNERSHIP_OPTIONS) {
    const q = Core.applyDirectoryFilters(client.from('college_information').select('id'), { ownershipFilter: ownership });
    if (ownership === 'Central / AIIMS') {
      assert.equal(q.url.searchParams.get('ownership'), 'in.(Central / AIIMS,Central Government Autonomous Institute)');
    } else {
      assert.equal(q.url.searchParams.get('ownership'), 'eq.' + ownership);
    }
  }
});

test('Multi-value filters and special characters / Unicode in search work safely', () => {
  const client = loadRealSupabasePostgrestClient();
  const q = Core.applyDirectoryFilters(client.from('college_information').select('id'), {
    stateFilter: ['Delhi', 'Maharashtra'],
    search: '  Dr. RML (New Delhi) %_  आयुर्विज्ञान  '
  });

  assert.equal(q.url.searchParams.get('state'), 'in.(Delhi,Maharashtra)');
  const orParam = q.url.searchParams.get('or');
  assert.ok(orParam.includes('Dr. RML New Delhi आयुर्विज्ञान'));
});

test('Central / AIIMS state filter maps to ownership Central / AIIMS and Central Government Autonomous Institute', () => {
  const client = loadRealSupabasePostgrestClient();
  const q = Core.applyDirectoryFilters(client.from('college_information').select('id'), {
    stateFilter: 'central/aiims'
  });
  assert.equal(q.url.searchParams.get('ownership'), 'in.(Central / AIIMS,Central Government Autonomous Institute)');
  assert.equal(q.url.searchParams.get('state'), null);
});

test('Safe JSON helpers handle already-parsed objects, double-serialized strings, null, and malformed strings', () => {
  const obj = { total_seats: 132 };
  assert.equal(Core.safeJsonParse(obj, {}), obj);
  assert.deepEqual(Core.safeJsonParse(null, []), []);
  assert.deepEqual(Core.safeJsonParse(undefined, {}), {});
  assert.deepEqual(Core.safeJsonParse('', []), []);
  assert.deepEqual(Core.safeJsonParse('{bad json', { ok: false }), { ok: false });

  const doubleSerialized = JSON.stringify(JSON.stringify([{ name: 'MBBS' }]));
  assert.deepEqual(Core.normalizeJsonArray(doubleSerialized), [{ name: 'MBBS' }]);

  const normalizedRow = Core.normalizeCollegeRow({
    id: '1',
    courses_information: '[{"name":"MBBS"}]',
    seat_information: null,
    reviews_information: '{broken',
    ranking_information: { nirf: 1 }
  });
  assert.deepEqual(normalizedRow.courses_information, [{ name: 'MBBS' }]);
  assert.deepEqual(normalizedRow.seat_information, {});
  assert.deepEqual(normalizedRow.reviews_information, {});
  assert.deepEqual(normalizedRow.ranking_information, { nirf: 1 });
});

test('URL query parsing handles valid links, aliases, and malformed percent-encoding without throwing', () => {
  const parsed = Core.parseFiltersFromSearch('?state=delhi&stream=medical&course=mbbs&instituteType=govt&sort=name_asc&page=2');
  assert.deepEqual(parsed, {
    search: '',
    stateFilter: 'Delhi',
    typeFilter: 'Medical',
    courseFilter: 'MBBS',
    ownershipFilter: 'Government',
    sortBy: 'name_asc',
    viewMode: 'grid',
    page: 2
  });

  const malformed = Core.parseFiltersFromSearch('?q=AIIMS%E0%A4%A&state=InvalidState&page=-5');
  assert.equal(malformed.stateFilter, '');
  assert.equal(malformed.page, 1);
  assert.ok(malformed.search.startsWith('AIIMS'));
});

test('LocalStorage migrates legacy data, recovers from corruption, and preserves auth/unrelated keys', () => {
  const store = createMemoryStorage({
    'sb-rlqmdylbzapyepuwncwt-auth-token': '{"access_token":"secret"}',
    'referral_code': 'DC100',
    'ci_filters': JSON.stringify({ state: 'delhi', course: 'mbbs' })
  });

  const migrated = Core.readDirectoryFilterPreferences(store);
  assert.equal(migrated.stateFilter, 'Delhi');
  assert.equal(migrated.courseFilter, 'MBBS');
  assert.equal(store.getItem('ci_filters'), null);
  assert.equal(store.getItem('sb-rlqmdylbzapyepuwncwt-auth-token'), '{"access_token":"secret"}');
  assert.equal(store.getItem('referral_code'), 'DC100');

  const corruptedStore = createMemoryStorage({
    'sb-rlqmdylbzapyepuwncwt-auth-token': '{"access_token":"secret"}',
    [Core.FILTER_STORAGE_KEY]: '{not-valid-json'
  });
  const recovered = Core.readDirectoryFilterPreferences(corruptedStore);
  assert.equal(recovered, null);
  assert.equal(corruptedStore.getItem(Core.FILTER_STORAGE_KEY), null);
  assert.equal(corruptedStore.getItem('sb-rlqmdylbzapyepuwncwt-auth-token'), '{"access_token":"secret"}');
});

test('Error classification separates invalid_filter (non-retryable) from transient server/network/timeout errors', () => {
  const jsonErr = Core.classifyDirectoryError({ code: '22P02', message: 'invalid input syntax for type json' }, { httpStatus: 400 });
  assert.equal(jsonErr.category, 'invalid_filter');
  assert.equal(jsonErr.retryable, false);
  assert.ok(!jsonErr.message.includes('22P02'));

  const serverErr = Core.classifyDirectoryError({ message: 'Service Unavailable' }, { httpStatus: 503 });
  assert.equal(serverErr.category, 'server');
  assert.equal(serverErr.retryable, true);

  const timeoutErr = Core.classifyDirectoryError({ name: 'AbortError' }, { timedOut: true, reason: 'timeout' });
  assert.equal(timeoutErr.category, 'timeout');
  assert.equal(timeoutErr.retryable, true);

  const netErr = Core.classifyDirectoryError(new TypeError('Failed to fetch'), {});
  assert.equal(netErr.category, 'network');
  assert.equal(netErr.retryable, true);
});
