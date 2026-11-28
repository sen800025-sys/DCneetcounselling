const fs = require('fs');
const vm = require('vm');
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY);

function makeEl(id) {
  return {
    id,
    innerHTML: '',
    textContent: '',
    value: '',
    style: {},
    attrs: {},
    classList: { add() {}, remove() {}, toggle() { return false; } },
    addEventListener() {},
    querySelectorAll() { return []; },
    querySelector() { return null; },
    closest() { return null; },
    setAttribute(k, v) { this.attrs[k] = v; },
    getAttribute(k) { return this.attrs[k] || ''; },
    appendChild() {}
  };
}

async function run() {
  // 1. Fetch live BJMC + cutoffs + RLS write block + preference_maker check
  const [{ data: bjmc, error: bjErr }, { data: cutoffs, error: cuErr }, insTest, { count: prefCount }] = await Promise.all([
    supabase.from('college_information').select('*').eq('slug', 'b-j-medical-college-ahmedabad').single(),
    supabase.from('college_cutoffs').select('*').order('academic_year', { ascending: true }),
    supabase.from('college_cutoffs').insert([{ college_id: '00000000-0000-0000-0000-000000000000', academic_year: 2026, counselling_authority: 'MCC AIQ', quota: 'All India Quota (15%)', category: 'General' }]),
    supabase.from('college_preferences').select('id', { count: 'exact', head: true })
  ]);

  if (bjErr || !bjmc) throw new Error('Failed to load BJMC from DB: ' + bjErr?.message);
  if (cuErr) throw new Error('Failed to load cutoffs from DB: ' + cuErr.message);

  // 2. Render live BJMC data through college_components.js & college.js in VM
  const headChildren = [];
  const elements = {
    'section-colleges': makeEl('section-colleges'),
    'college-content': makeEl('college-content')
  };

  const sandbox = {
    window: {
      sanitizeHTML: (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'),
      navigate: () => {},
      location: { href: 'http://localhost:5500/colleges/b-j-medical-college-ahmedabad', pathname: '/colleges/b-j-medical-college-ahmedabad', hash: '' },
      scrollTo: () => {},
      supabaseClient: {
        auth: { getSession: async () => ({ data: { session: null } }) },
        from: (table) => ({
          select: () => ({
            eq() { return this; },
            neq() { return this; },
            or() { return this; },
            contains() { return this; },
            order() { return this; },
            limit: async () => ({ data: [], error: null }),
            range: async () => ({ data: [bjmc], error: null, count: 1 }),
            maybeSingle: async () => ({ data: table === 'college_information' ? bjmc : null, error: null })
          })
        })
      }
    },
    document: {
      title: '',
      head: {
        querySelector: (sel) => headChildren.find((c) => sel.includes(c._key)) || null,
        appendChild: (el) => headChildren.push(el)
      },
      getElementById: (id) => {
        if (!elements[id] && (id === 'ciDirectoryBody' || id === 'ci-structured-data')) {
          elements[id] = makeEl(id);
        }
        return elements[id] || null;
      },
      querySelectorAll: () => [],
      createElement: (tag) => ({ tag, attrs: {}, setAttribute(k, v) { this.attrs[k] = v; this._key = v; }, textContent: '' }),
      body: { appendChild() {}, style: {}, classList: { add() {}, remove() {} } }
    },
    console, setTimeout, clearTimeout, alert: () => {}, URL, Date, Math, Number, String, Array, Object, JSON, encodeURIComponent
  };
  // Override supabaseClient.from to also return cutoffs array for college_cutoffs
  sandbox.window.supabaseClient.from = (table) => ({
    select: () => ({
      eq() { return this; },
      neq() { return this; },
      or() { return this; },
      contains() { return this; },
      order() {
        return table === 'college_cutoffs'
          ? Promise.resolve({ data: cutoffs.filter((c) => c.college_id === bjmc.id), error: null })
          : this;
      },
      limit: async () => ({ data: [], error: null }),
      range: async () => ({ data: [bjmc], error: null, count: 1 }),
      maybeSingle: async () => ({ data: table === 'college_information' ? bjmc : null, error: null })
    })
  });
  sandbox.window.window = sandbox.window;

  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync('frontend/web/js/college_components.js', 'utf8'), sandbox);
  vm.runInContext(fs.readFileSync('frontend/web/js/college.js', 'utf8'), sandbox);

  await sandbox.window.loadCollegeData('b-j-medical-college-ahmedabad');
  const html = elements['college-content'].innerHTML;
  const bjmcTitle = sandbox.document.title;
  const bjmcJsonLd = elements['ci-structured-data']?.textContent || '';

  // Also test reusable dynamic hiding on a minimal college
  const minimalCollege = {
    id: '00000000-0000-0000-0000-000000000099',
    college_name: 'Minimal Test Dental College',
    slug: 'minimal-test-dental',
    college_type: 'Dental',
    ownership: 'Private',
    publication_status: 'published',
    verification_status: 'unverified'
  };
  sandbox.window.supabaseClient.from = (table) => ({
    select: () => ({
      eq() { return this; },
      neq() { return this; },
      order() { return table === 'college_cutoffs' ? Promise.resolve({ data: [], error: null }) : this; },
      limit: async () => ({ data: [], error: null }),
      maybeSingle: async () => ({ data: table === 'college_information' ? minimalCollege : null, error: null })
    })
  });
  await sandbox.window.loadCollegeData('minimal-test-dental');
  const minimalHtml = elements['college-content'].innerHTML;

  console.log(JSON.stringify({
    db: {
      bjmcSlug: bjmc.slug,
      bjmcLinkedPrefId: bjmc.college_id,
      bjmcCutoffsCount: cutoffs.length,
      rlsCutoffInsertBlockedStatus: insTest.status,
      preferenceMakerCollegesCount: prefCount
    },
    bjmcRenderChecks: {
      hasNameAnd1871: html.includes('B. J. Medical College') && html.includes('1871'),
      hasIntake250AndNirf54: html.includes('250') && html.includes('#54'),
      hasConflictingFeePendingNotice: html.includes('Conflicting') && html.includes('Pending Verification'),
      hasCutoff2024_2025_2026: html.includes('704') && html.includes('889') && html.includes('2601') && html.includes('73,018'),
      noRoundWiseCutoffLeak: !/Round\s*[1-4]/i.test(html),
      hasCutoffSvgChart: html.includes('<svg') && html.includes('Historical Final Closing AIR Trend'),
      hasPlacements12And13Lpa: html.includes('₹12 LPA') && html.includes('₹13 LPA'),
      hasStudentRatings: html.includes('4.84/5') && html.includes('4.90/5') && html.includes('Student Feedback Ratings'),
      hasHospitalCivil: html.includes('Civil Hospital, Ahmedabad'),
      hasContactPhoneAndEmails: html.includes('tel:07922681024') && html.includes('ms.health.ahmedabad.civil@gmail.com') && html.includes('bjmc.pgdirector@gmail.com'),
      hasWhatsAppAndShare: html.includes('https://wa.me/919694673555') && html.includes('ciShareProfileBtn'),
      hasSeoTitle: bjmcTitle === 'B. J. Medical College Ahmedabad – MBBS Fees, NEET Cutoff, Seats & Admission',
      hasJsonLd: bjmcJsonLd.includes('CollegeOrUniversity') && bjmcJsonLd.includes('BreadcrumbList')
    },
    reusableSectionHiding: {
      minimalHasHero: minimalHtml.includes('Minimal Test Dental College'),
      minimalHidesPlacementsAndHospital: !minimalHtml.includes('sec-placements') && !minimalHtml.includes('sec-hospital') && !minimalHtml.includes('sec-cutoff')
    }
  }, null, 2));
}

run().catch((e) => { console.error(e); process.exit(1); });
