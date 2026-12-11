import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium, devices } = require(process.env.PLAYWRIGHT_PATH || 'playwright');

const WEB_ROOT = path.resolve('frontend/web');

const MOCK_COLLEGES = [
  {
    id: '1',
    college_id: 1,
    college_name: 'All India Institute of Medical Sciences, New Delhi',
    short_name: 'AIIMS New Delhi',
    slug: 'aiims-new-delhi',
    college_type: 'Medical',
    ownership: 'Central / AIIMS',
    establishment_year: 1956,
    city: 'New Delhi',
    state: 'Delhi',
    college_image: '',
    mbbs_annual_intake: 132,
    courses_information: [{ name: 'MBBS' }, { name: 'MD' }, { name: 'MS' }],
    seat_information: { total_seats: 132 },
    reviews_information: { average_rating: 4.9, total_reviews: 120 },
    ranking_information: { nirf_rank: 1 },
    publication_status: 'published',
    verification_status: 'verified',
    updated_at: '2026-12-10T00:00:00Z'
  },
  {
    id: '2',
    college_id: 2,
    college_name: 'Maulana Azad Medical College, New Delhi',
    short_name: 'MAMC',
    slug: 'maulana-azad-medical-college-new-delhi',
    college_type: 'Medical',
    ownership: 'Government',
    establishment_year: 1958,
    city: 'New Delhi',
    state: 'Delhi',
    college_image: '',
    mbbs_annual_intake: 250,
    courses_information: [{ name: 'MBBS' }, { name: 'MD' }],
    seat_information: { total_seats: 250 },
    reviews_information: { average_rating: 4.8, total_reviews: 95 },
    ranking_information: { nirf_rank: 17 },
    publication_status: 'published',
    verification_status: 'verified',
    updated_at: '2026-12-10T00:00:00Z'
  },
  {
    id: '3',
    college_id: 3,
    college_name: 'Vardhman Mahavir Medical College & Safdarjung Hospital',
    short_name: 'VMMC & SJH',
    slug: 'vmmc-safdarjung-new-delhi',
    college_type: 'Medical',
    ownership: 'Government',
    establishment_year: 2001,
    city: 'New Delhi',
    state: 'Delhi',
    college_image: '',
    mbbs_annual_intake: 170,
    courses_information: [{ name: 'MBBS' }, { name: 'MD' }],
    seat_information: { total_seats: 170 },
    reviews_information: { average_rating: 4.7, total_reviews: 80 },
    ranking_information: { nirf_rank: 22 },
    publication_status: 'published',
    verification_status: 'verified',
    updated_at: '2026-12-10T00:00:00Z'
  },
  {
    id: '4',
    college_id: 4,
    college_name: 'Maulana Azad Institute of Dental Sciences, New Delhi',
    short_name: 'MAIDS',
    slug: 'maids-new-delhi',
    college_type: 'Dental',
    ownership: 'Government',
    establishment_year: 2003,
    city: 'New Delhi',
    state: 'Delhi',
    college_image: '',
    mbbs_annual_intake: 50,
    courses_information: [{ name: 'BDS' }, { name: 'MDS' }],
    seat_information: { total_seats: 50 },
    reviews_information: {},
    ranking_information: {},
    publication_status: 'published',
    verification_status: 'verified',
    updated_at: '2026-12-10T00:00:00Z'
  },
  {
    id: '5',
    college_id: 5,
    college_name: 'B. J. Medical College, Ahmedabad',
    short_name: 'BJMC Ahmedabad',
    slug: 'bjmc-ahmedabad',
    college_type: 'Medical',
    ownership: 'Government',
    establishment_year: 1946,
    city: 'Ahmedabad',
    state: 'Gujarat',
    college_image: '',
    mbbs_annual_intake: 250,
    courses_information: [{ name: 'MBBS' }],
    seat_information: { total_seats: 250 },
    reviews_information: {},
    ranking_information: {},
    publication_status: 'published',
    verification_status: 'verified',
    updated_at: '2026-12-10T00:00:00Z'
  },
  {
    id: '6',
    college_id: 6,
    college_name: "St. John's Medical College — Bengaluru & Research (Áyurveda/Special)",
    short_name: "St. John's",
    slug: 'st-johns-bengaluru',
    college_type: 'AYUSH',
    ownership: 'Private',
    establishment_year: 1963,
    city: 'Bengaluru',
    state: 'Karnataka',
    college_image: '',
    mbbs_annual_intake: 150,
    courses_information: [{ name: 'BAMS' }, { name: 'BHMS' }],
    seat_information: { total_seats: 150 },
    reviews_information: {},
    ranking_information: {},
    publication_status: 'published',
    verification_status: 'verified',
    updated_at: '2026-12-10T00:00:00Z'
  }
];

function startStaticServer() {
  const mime = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.webp': 'image/webp'
  };
  const server = http.createServer((req, res) => {
    const cleanPath = (req.url || '/').split('?')[0];
    let filePath = path.join(WEB_ROOT, cleanPath === '/' ? 'index.html' : cleanPath);
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = path.join(WEB_ROOT, 'index.html');
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': mime[ext] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

function filterMockColleges(url) {
  const sp = url.searchParams;
  const stateEq = sp.get('state')?.replace(/^eq\./, '') || '';
  const typeEq = sp.get('college_type')?.replace(/^eq\./, '') || '';
  const ownEq = sp.get('ownership')?.replace(/^eq\./, '') || '';
  const csCourse = sp.get('courses_information') || '';
  const orRaw = sp.get('or') || '';
  const orderRaw = sp.get('order') || 'college_name.asc';

  if (csCourse.includes('[object Object]')) {
    return { error: { code: '22P02', message: 'invalid input syntax for type json' }, status: 400 };
  }

  let rows = MOCK_COLLEGES.slice();
  if (stateEq) rows = rows.filter((c) => c.state === stateEq);
  if (typeEq) rows = rows.filter((c) => c.college_type === typeEq);
  if (ownEq) rows = rows.filter((c) => c.ownership === ownEq);
  if (csCourse) {
    const parsed = JSON.parse(csCourse.replace(/^cs\./, ''));
    const targetName = parsed[0]?.name;
    rows = rows.filter((c) => c.courses_information.some((x) => x.name === targetName));
  }
  if (orRaw && orRaw.includes('ilike')) {
    const m = orRaw.match(/ilike\.%([^%]+)%/);
    if (m) {
      const term = m[1].toLowerCase();
      rows = rows.filter((c) =>
        [c.college_name, c.short_name, c.city, c.state].some((v) => String(v || '').toLowerCase().includes(term))
      );
    }
  }
  if (orderRaw === 'college_name.desc') {
    rows.sort((a, b) => b.college_name.localeCompare(a.college_name));
  } else {
    rows.sort((a, b) => a.college_name.localeCompare(b.college_name));
  }
  return { rows, status: 200 };
}

async function setupSupabaseRoutes(page, modeRef) {
  await page.route('https://rlqmdylbzapyepuwncwt.supabase.co/**', async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.includes('/rest/v1/college_information')) {
      modeRef.requests.push(url.toString());
      assert.ok(!url.toString().includes('[object Object]'), 'Request URL contained [object Object]: ' + url.toString());

      if (modeRef.mode === 'network_error') {
        await route.abort('failed');
        return;
      }
      if (modeRef.mode === 'server_503') {
        await route.fulfill({
          status: 503,
          contentType: 'application/json',
          body: JSON.stringify({ message: 'Service Unavailable' })
        });
        return;
      }
      if (modeRef.mode === 'slow') {
        await new Promise((r) => setTimeout(r, 400));
      }

      const result = filterMockColleges(url);
      if (result.error) {
        await route.fulfill({ status: result.status, contentType: 'application/json', body: JSON.stringify(result.error) });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: { 'content-range': `0-${Math.max(0, result.rows.length - 1)}/${result.rows.length}` },
        body: JSON.stringify(result.rows)
      });
      return;
    }
    if (url.pathname.includes('/auth/v1/')) {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ user: null, session: null }) });
      return;
    }
    await route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
}

async function run() {
  const server = await startStaticServer();
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'chrome' });

  try {
    // 1. Mobile viewport test: Pixel 5 (393x851) - Direct URL + Delhi+Medical+MBBS+Government + refresh + corrupted localStorage
    const mobileCtx = await browser.newContext({ ...devices['Pixel 5'] });
    const mobilePage = await mobileCtx.newPage();
    const modeRef = { mode: 'ok', requests: [] };
    await setupSupabaseRoutes(mobilePage, modeRef);

    await mobilePage.addInitScript(() => {
      localStorage.setItem('ci_dir_filters_v1', '{corrupted_json');
      localStorage.setItem('referral_code', 'DC100');
    });

    await mobilePage.goto(`${baseUrl}/colleges?state=Delhi&type=Medical&course=MBBS&ownership=Government&sort=name_asc`, { waitUntil: 'domcontentloaded' });
    await mobilePage.waitForSelector('.ci-card');

    const titles = await mobilePage.locator('.ci-card-name').allTextContents();
    assert.deepEqual(titles, [
      'Maulana Azad Medical College, New Delhi',
      'Vardhman Mahavir Medical College & Safdarjung Hospital'
    ]);
    assert.equal(await mobilePage.evaluate(() => localStorage.getItem('referral_code')), 'DC100');

    // Refresh preserves filters & results
    await mobilePage.reload({ waitUntil: 'domcontentloaded' });
    await mobilePage.waitForSelector('.ci-card');
    assert.equal(await mobilePage.locator('#ciCourseFilter').inputValue(), 'MBBS');

    // Network interruption & retry recovery
    modeRef.mode = 'network_error';
    await mobilePage.selectOption('#ciStateFilter', 'Gujarat');
    await mobilePage.waitForSelector('#ciRetryBtn');
    const errText = await mobilePage.locator('#ciDirectoryBody .ci-state-title').textContent();
    assert.ok(!errText.includes('invalid input syntax'), 'Must not expose raw DB errors');

    modeRef.mode = 'ok';
    await mobilePage.click('#ciRetryBtn');
    await mobilePage.waitForSelector('.ci-card');
    const gujaratTitles = await mobilePage.locator('.ci-card-name').allTextContents();
    assert.deepEqual(gujaratTitles, ['B. J. Medical College, Ahmedabad']);
    await mobileCtx.close();

    // 2. Desktop test: Rapid filter changes, list/grid sorting, empty results, special chars, reset
    const deskCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const deskPage = await deskCtx.newPage();
    const deskMode = { mode: 'slow', requests: [] };
    await setupSupabaseRoutes(deskPage, deskMode);

    await deskPage.goto(`${baseUrl}/colleges`, { waitUntil: 'domcontentloaded' });
    await deskPage.waitForSelector('#ciStateFilter');

    // Rapid filter changes
    await deskPage.selectOption('#ciStateFilter', 'Delhi');
    await deskPage.selectOption('#ciCourseFilter', 'BDS');
    await deskPage.selectOption('#ciTypeFilter', 'Dental');
    deskMode.mode = 'ok';
    await deskPage.waitForSelector('.ci-card');
    assert.deepEqual(await deskPage.locator('.ci-card-name').allTextContents(), ['Maulana Azad Institute of Dental Sciences, New Delhi']);

    // List view & Z-A sorting
    await deskPage.click('.ci-view-btn[data-view="list"]');
    assert.ok(await deskPage.locator('.ci-grid.list-view').isVisible());
    await deskPage.click('#ciResetFiltersBtn');
    await deskPage.waitForSelector('.ci-card');
    await deskPage.selectOption('#ciSortSelect', 'name_desc');
    await deskPage.waitForFunction(() => {
      const first = document.querySelector('.ci-card-name')?.textContent || '';
      return first.startsWith('Vardhman');
    });

    // Special characters in search
    await deskPage.fill('#ciSearchInput', "St. John's");
    await deskPage.waitForFunction(() => {
      const cards = document.querySelectorAll('.ci-card-name');
      return cards.length === 1 && cards[0].textContent.includes("St. John's");
    });

    // Empty database results
    await deskPage.selectOption('#ciStateFilter', 'Sikkim');
    await deskPage.waitForSelector('#ciEmptyResetBtn');
    assert.equal(await deskPage.locator('#ciDirectoryBody .ci-state-title').textContent(), 'No matching colleges found');

    await deskCtx.close();
    console.log('Playwright E2E tests passed: mobile + desktop scenarios verified.');
  } finally {
    await browser.close();
    server.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
