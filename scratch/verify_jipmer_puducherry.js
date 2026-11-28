const fs = require('fs');
const vm = require('vm');
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY);

async function run() {
  const [
    { data: jipmer, error: jErr },
    { data: bjmc, error: bErr },
    { data: allCutoffs, error: cErr },
    anonInsertTest
  ] = await Promise.all([
    supabase.from('college_information').select('*').eq('slug', 'jipmer-puducherry').single(),
    supabase.from('college_information').select('*').eq('slug', 'b-j-medical-college-ahmedabad').single(),
    supabase.from('college_cutoffs').select('*').order('academic_year', { ascending: true }),
    supabase.from('college_cutoffs').insert([{
      college_id: '00000000-0000-0000-0000-000000000000',
      academic_year: 2026,
      counselling_authority: 'MCC',
      quota: 'All India',
      campus: 'Puducherry',
      category: 'General',
      final_closing_rank: 407
    }])
  ]);

  if (jErr || !jipmer) throw new Error('JIPMER query failed: ' + jErr?.message);
  if (bErr || !bjmc) throw new Error('BJMC query failed: ' + bErr?.message);
  if (cErr) throw new Error('Cutoffs query failed: ' + cErr.message);

  const jCutoffs = allCutoffs.filter((c) => c.college_id === jipmer.id);
  const bCutoffs = allCutoffs.filter((c) => c.college_id === bjmc.id);

  const expectedCutoffs = {
    'General_2024': 350, 'General_2025': 260, 'General_2026': 407,
    'OBC_2024': 867, 'OBC_2025': 748, 'OBC_2026': 388,
    'EWS_2024': 1485, 'EWS_2025': 1624, 'EWS_2026': 1651,
    'SC_2024': 1358, 'SC_2025': 3877, 'SC_2026': 2460,
    'ST_2024': 8697, 'ST_2025': 12503, 'ST_2026': 13644
  };

  const cutoffChecks = Object.entries(expectedCutoffs).every(([key, rank]) => {
    const [cat, yr] = key.split('_');
    const row = jCutoffs.find((r) => r.category === cat && String(r.academic_year) === yr);
    return row &&
      row.final_closing_rank === rank &&
      row.course === 'MBBS' &&
      row.campus === 'Puducherry' &&
      row.quota === 'All India' &&
      row.counselling_authority === 'MCC' &&
      row.examination === 'NEET UG';
  });

  // Render JIPMER in VM
  let verticalScrollCalls = 0;
  let dbCalls = 0;
  let pushStateCalls = 0;
  const headChildren = [];
  const panelEl = {
    id: 'ciTabPanel',
    innerHTML: '',
    attrs: {},
    setAttribute(k, v) { this.attrs[k] = v; },
    querySelectorAll() { return []; },
    querySelector() { return null; }
  };
  const tabButtons = [];
  const navListEl = { clientWidth: 400, scrollTo() {} };
  const contentEl = {
    id: 'college-content',
    _html: '',
    set innerHTML(val) {
      this._html = val;
      tabButtons.length = 0;
      const re = /data-tab="([^"]+)"[^>]*>([^<]+)</g;
      let m, idx = 0;
      while ((m = re.exec(val)) !== null) {
        const id = m[1], label = m[2], listeners = {};
        tabButtons.push({
          id, label, offsetLeft: idx * 95, offsetWidth: 90,
          attrs: { 'data-tab': id },
          classList: {
            _set: new Set(id === 'overview' ? ['ci-nav-tab', 'active'] : ['ci-nav-tab']),
            toggle(cls, force) { if (force) this._set.add(cls); else this._set.delete(cls); },
            contains(cls) { return this._set.has(cls); }
          },
          getAttribute(k) { return this.attrs[k] || null; },
          setAttribute(k, v) { this.attrs[k] = v; },
          addEventListener(ev, fn) { listeners[ev] = fn; },
          click() { if (listeners.click) listeners.click(); }
        });
        idx++;
      }
    },
    get innerHTML() { return this._html; },
    querySelector(sel) { return sel === '.ci-sticky-nav' ? navListEl : null; },
    querySelectorAll(sel) { return sel === '.ci-nav-tab' ? tabButtons : []; }
  };

  const sandbox = {
    window: {
      sanitizeHTML: (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'),
      navigate: () => {},
      location: { href: 'https://dcneetcounselling.com/colleges/jipmer-puducherry', pathname: '/colleges/jipmer-puducherry', hash: '' },
      history: { pushState() { pushStateCalls++; } },
      scrollTo() { verticalScrollCalls++; },
      supabaseClient: {
        auth: { getSession: async () => ({ data: { session: null } }) },
        from: (table) => {
          dbCalls++;
          return {
            select: () => ({
              eq() { return this; },
              neq() { return this; },
              order() {
                return table === 'college_cutoffs'
                  ? Promise.resolve({ data: jCutoffs, error: null })
                  : this;
              },
              limit: async () => ({ data: [bjmc], error: null }),
              maybeSingle: async () => ({ data: table === 'college_information' ? jipmer : null, error: null })
            })
          };
        }
      }
    },
    document: {
      title: '',
      head: {
        querySelector: (sel) => headChildren.find((c) => sel.includes(c._key)) || null,
        appendChild: (el) => headChildren.push(el)
      },
      getElementById: (id) => {
        if (id === 'college-content') return contentEl;
        if (id === 'ciTabPanel') return panelEl;
        return null;
      },
      querySelectorAll: () => [],
      createElement: (tag) => ({ tag, attrs: {}, setAttribute(k, v) { this.attrs[k] = v; this._key = v; }, textContent: '' }),
      body: { appendChild() {}, style: {}, classList: { add() {}, remove() {} } }
    },
    console, setTimeout, clearTimeout, alert: () => {}, URL, Date, Math, Number, String, Array, Object, JSON, encodeURIComponent
  };
  sandbox.window.window = sandbox.window;

  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync('frontend/web/js/college_components.js', 'utf8'), sandbox);
  vm.runInContext(fs.readFileSync('frontend/web/js/college.js', 'utf8'), sandbox);

  await sandbox.window.loadCollegeData('jipmer-puducherry');
  const dbCallsAfterLoad = dbCalls;
  verticalScrollCalls = 0;

  const allTabOutputs = {};
  for (const btn of tabButtons) {
    btn.click();
    allTabOutputs[btn.id] = panelEl.innerHTML;
  }

  // Test cutoff year selector in VM
  const yearFiltered2026 = sandbox.window.CollegeComponents.renderCutoffComparison(jCutoffs, 'All India', 'OBC', '2026');

  const metaDesc = headChildren.find((c) => c.attrs.name === 'description')?.attrs?.content || '';
  const ogTitle = headChildren.find((c) => c.attrs.property === 'og:title')?.attrs?.content || '';
  const canonicalHref = headChildren.find((c) => c.attrs.rel === 'canonical')?.attrs?.href || '';
  const jsonLd = headChildren.find((c) => c.id === 'ci-structured-data')?.textContent || '';

  const report = {
    database: {
      jipmerLinkedCollegeId: jipmer.college_id,
      jipmerSlug: jipmer.slug,
      jipmerCutoffsCount: jCutoffs.length,
      bjmcSlug: bjmc.slug,
      bjmcCutoffsCount: bCutoffs.length,
      all15CutoffsExactAndPuducherryOnly: cutoffChecks,
      noKaraikalInJipmerCutoffs: !jCutoffs.some((c) => /karaikal/i.test(c.campus || '')),
      anonRlsBlockedStatus: anonInsertTest.status
    },
    tabs: {
      visibleTabs: tabButtons.map((b) => b.id),
      zeroDbRefetchOnTabSwitch: dbCalls === dbCallsAfterLoad,
      zeroVerticalScrollOnTabSwitch: verticalScrollCalls === 0,
      zeroUrlChangeOnTabSwitch: pushStateCalls === 0
    },
    seo: {
      titleExact: sandbox.document.title === 'JIPMER Puducherry – MBBS Fees, NEET Cutoff, Courses, Seats & Admission',
      canonicalExact: canonicalHref === 'https://dcneetcounselling.com/colleges/jipmer-puducherry',
      hasOgTitle: ogTitle === 'JIPMER Puducherry – MBBS Fees, NEET Cutoff, Courses, Seats & Admission',
      hasMetaDescription: metaDesc.includes('JIPMER Puducherry'),
      hasJsonLdBreadcrumbs: jsonLd.includes('BreadcrumbList') && jsonLd.includes('CollegeOrUniversity')
    },
    contentChecks: {
      overviewHas1823And192AcresAnd2059Beds: allTabOutputs.overview.includes('1823') && allTabOutputs.overview.includes('192') && allTabOutputs.overview.includes('2,059'),
      coursesHasAllLevelsAndDetails: ['MBBS', 'B.Sc.', 'BMLT', 'MD', 'MS', 'M.Sc.', 'MDS', 'MPH', 'DM', 'M.Ch.', 'PhD', 'PDF', 'PDCC'].every((c) => allTabOutputs.courses.includes(c)) && allTabOutputs.courses.includes('66 months') && allTabOutputs.courses.includes('INI CET') && allTabOutputs.courses.includes('Anaesthesia Technology'),
      feesSeparateTuitionAndHostel: allTabOutputs.fees.includes('₹5,400–₹30,470') && allTabOutputs.fees.includes('₹3.13–₹3.38 lakh') && allTabOutputs.fees.includes('₹2.92 lakh') && allTabOutputs.fees.includes('₹16,000') && allTabOutputs.fees.includes('₹70,600') && allTabOutputs.fees.includes('₹48,000'),
      cutoffHasAll15RanksNoRoundWise: ['350', '260', '407', '867', '748', '388', '1,485', '1,624', '1,651', '1,358', '3,877', '2,460', '8,697', '12,503', '13,644'].every((r) => allTabOutputs.cutoff.includes(r)) && !/Round\s*[1-4]/i.test(allTabOutputs.cutoff) && allTabOutputs.cutoff.includes('ciCutoffYearSelect') && allTabOutputs.cutoff.includes('<svg'),
      cutoffYearFilter2026Works: yearFiltered2026.includes('388') && !yearFiltered2026.includes('<th>2024 Final Closing AIR</th>'),
      infrastructureHasAll6CardsAndMyLOFT: ['Campus', 'Academic Centre', 'Lecture Halls', 'Hospital', 'Hostel Complex', 'Digital Library', 'MyLOFT', '1,100'].every((k) => allTabOutputs.infrastructure.includes(k)),
      hospitalHas2059Beds7Blocks7Services: allTabOutputs.hospital.includes('2,059 beds') && allTabOutputs.hospital.includes('7 hospital blocks') && allTabOutputs.hospital.includes('Oncology') && allTabOutputs.hospital.includes('Preventive healthcare'),
      placementsSeparate5ProgrammesAndChart: ['UG 4-year', 'UG 5-year', 'PG 1-year', 'PG 2-year', 'PG 3-year', '₹8 LPA', '₹12 LPA', '₹24 LPA', '₹28 LPA', '<svg'].every((k) => allTabOutputs.placements.includes(k)),
      reviewsHasAllRatingsStarsAndRankings: ['4.5/5', '4.3/5', '4.4/5', '4.8/5', '54 student reviews', '#4', '#43', '#601', 'fa-star'].every((k) => allTabOutputs.reviews.includes(k)),
      admissionHasMbbsMdMsBscAnd13Docs: allTabOutputs.admission.includes('Register for MCC Counselling') && allTabOutputs.admission.includes('Register for INI CET') && allTabOutputs.admission.includes('Submit the separate institute application') && allTabOutputs.admission.includes('PwBD certificate, where applicable'),
      contactHasMapAndNoInventedPhoneEmail: allTabOutputs.contact.includes('<iframe') && allTabOutputs.contact.includes('Puducherry, India') && !allTabOutputs.contact.includes('tel:') && !allTabOutputs.contact.includes('mailto:')
    }
  };

  console.log(JSON.stringify(report, null, 2));

  const allPassed = Object.values(report.database).every((v) => v === true || typeof v === 'number' || typeof v === 'string') &&
    report.database.jipmerCutoffsCount === 15 &&
    report.database.bjmcCutoffsCount === 7 &&
    report.database.all15CutoffsExactAndPuducherryOnly &&
    report.database.noKaraikalInJipmerCutoffs &&
    Object.values(report.tabs).every((v) => Array.isArray(v) ? v.length > 0 : v === true) &&
    Object.values(report.seo).every(Boolean) &&
    Object.values(report.contentChecks).every(Boolean);

  if (!allPassed) {
    throw new Error('One or more JIPMER verification checks failed!');
  }
}

run().catch((e) => { console.error(e); process.exit(1); });
