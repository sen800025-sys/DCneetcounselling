const fs = require('fs');
const vm = require('vm');
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY);

const BANNED_PATTERNS = [
  /pending\s*verification/i,
  /\breported\b/i,
  /data\s*awaited/i,
  /\bverify\b/i,
  /\bunverified\b/i,
  /verification\s*required/i,
  /source\s*data/i,
  /information\s*not\s*confirmed/i,
  /conflicting/i,
  /5\.06/i,
  /round\s*[1-4]/i
];

async function run() {
  const [{ data: bjmc, error: bjErr }, { data: cutoffs, error: cuErr }] = await Promise.all([
    supabase.from('college_information').select('*').eq('slug', 'b-j-medical-college-ahmedabad').single(),
    supabase.from('college_cutoffs').select('*').order('academic_year', { ascending: true })
  ]);

  if (bjErr || !bjmc) throw new Error('BJMC query failed: ' + bjErr?.message);
  if (cuErr) throw new Error('Cutoffs query failed: ' + cuErr.message);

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
          classList: { _set: new Set(), toggle(cls, force) { if (force) this._set.add(cls); else this._set.delete(cls); } },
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
      location: { href: 'http://localhost:61224/colleges/b-j-medical-college-ahmedabad', pathname: '/colleges/b-j-medical-college-ahmedabad', hash: '' },
      scrollTo() {},
      supabaseClient: {
        auth: { getSession: async () => ({ data: { session: null } }) },
        from: (table) => ({
          select: () => ({
            eq() { return this; },
            neq() { return this; },
            order() {
              return table === 'college_cutoffs'
                ? Promise.resolve({ data: cutoffs.filter((c) => c.college_id === bjmc.id), error: null })
                : this;
            },
            limit: async () => ({ data: [], error: null }),
            maybeSingle: async () => ({ data: table === 'college_information' ? bjmc : null, error: null })
          })
        })
      }
    },
    document: {
      title: '',
      head: { querySelector: () => null, appendChild() {} },
      getElementById: (id) => (id === 'college-content' ? contentEl : id === 'ciTabPanel' ? panelEl : null),
      querySelectorAll: () => [],
      createElement: () => ({ attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, textContent: '' }),
      body: { appendChild() {}, style: {}, classList: { add() {}, remove() {} } }
    },
    console, setTimeout, clearTimeout, alert: () => {}, URL, Date, Math, Number, String, Array, Object, JSON, encodeURIComponent
  };
  sandbox.window.window = sandbox.window;

  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync('frontend/web/js/college_components.js', 'utf8'), sandbox);
  vm.runInContext(fs.readFileSync('frontend/web/js/college.js', 'utf8'), sandbox);

  await sandbox.window.loadCollegeData('b-j-medical-college-ahmedabad');

  const allTabOutputs = {};
  const bannedHits = [];

  // Check hero + shell
  BANNED_PATTERNS.forEach((re) => {
    if (re.test(contentEl.innerHTML)) bannedHits.push({ location: 'hero_shell', pattern: re.toString() });
  });

  // Visit every rendered tab
  for (const btn of tabButtons) {
    btn.click();
    const html = panelEl.innerHTML;
    allTabOutputs[btn.id] = html;
    BANNED_PATTERNS.forEach((re) => {
      if (re.test(html)) bannedHits.push({ location: btn.id, pattern: re.toString() });
    });
  }

  console.log(JSON.stringify({
    cutoffsDbCount: cutoffs.filter((c) => c.college_id === bjmc.id).length,
    visibleTabs: tabButtons.map((b) => b.id),
    galleryHiddenWhenEmpty: !tabButtons.some((b) => b.id === 'gallery'),
    bannedHits,
    checks: {
      mbbsSpecs: bjmc.mbbs_duration === '5.5 Years' && bjmc.admission_exam === 'NEET' && bjmc.mbbs_annual_intake === 250,
      feesClean: allTabOutputs.fees.includes('₹1,12,500') && allTabOutputs.fees.includes('₹1.13 lakh') && allTabOutputs.fees.includes('₹6,000 per year') && allTabOutputs.fees.includes('₹5,000 (refundable)') && allTabOutputs.fees.includes('₹90,000') && allTabOutputs.fees.includes('₹1,20,000'),
      cutoffsClean: allTabOutputs.cutoff.includes('704') && allTabOutputs.cutoff.includes('889') && allTabOutputs.cutoff.includes('12,234') && allTabOutputs.cutoff.includes('16,367') && allTabOutputs.cutoff.includes('73,018') && allTabOutputs.cutoff.includes('3,714') && allTabOutputs.cutoff.includes('2,601'),
      infraClean: allTabOutputs.infrastructure.includes('digital instruments, projectors, and digital boards') && allTabOutputs.infrastructure.includes('beds, tables, chairs, and wardrobes')
    }
  }, null, 2));
}

run().catch((e) => { console.error(e); process.exit(1); });
