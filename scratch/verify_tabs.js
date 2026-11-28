const fs = require('fs');
const vm = require('vm');
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY);

async function run() {
  const [{ data: bjmc }, { data: cutoffs }] = await Promise.all([
    supabase.from('college_information').select('*').eq('slug', 'b-j-medical-college-ahmedabad').single(),
    supabase.from('college_cutoffs').select('*').order('academic_year', { ascending: true })
  ]);

  let dbCalls = 0;
  let verticalScrollCalls = 0;
  let horizontalNavScrollCalls = 0;
  let pushStateCalls = 0;

  const panelEl = {
    id: 'ciTabPanel',
    innerHTML: '',
    attrs: {},
    setAttribute(k, v) { this.attrs[k] = v; },
    querySelectorAll() { return []; },
    querySelector() { return null; }
  };

  const tabButtons = [];
  const navListEl = {
    clientWidth: 360,
    scrollTo(opts) {
      if (opts && typeof opts.left === 'number') horizontalNavScrollCalls++;
    }
  };

  const contentEl = {
    id: 'college-content',
    _html: '',
    set innerHTML(val) {
      this._html = val;
      // Extract data-tab values from rendered nav buttons
      tabButtons.length = 0;
      const re = /data-tab="([^"]+)"[^>]*>([^<]+)</g;
      let m;
      let idx = 0;
      while ((m = re.exec(val)) !== null) {
        const id = m[1];
        const label = m[2];
        const listeners = {};
        tabButtons.push({
          id,
          label,
          offsetLeft: idx * 95,
          offsetWidth: 90,
          attrs: { 'data-tab': id, 'aria-selected': id === 'overview' ? 'true' : 'false' },
          classList: {
            _set: new Set(id === 'overview' ? ['ci-nav-tab', 'active'] : ['ci-nav-tab']),
            toggle(cls, force) {
              if (force) this._set.add(cls); else this._set.delete(cls);
            },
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
    querySelector(sel) {
      if (sel === '.ci-sticky-nav') return navListEl;
      return null;
    },
    querySelectorAll(sel) {
      if (sel === '.ci-nav-tab') return tabButtons;
      return [];
    }
  };

  const sandbox = {
    window: {
      sanitizeHTML: (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'),
      navigate: () => {},
      location: { href: 'http://localhost:61224/colleges/b-j-medical-college-ahmedabad', pathname: '/colleges/b-j-medical-college-ahmedabad', hash: '' },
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
                  ? Promise.resolve({ data: cutoffs.filter((c) => c.college_id === bjmc.id), error: null })
                  : this;
              },
              limit: async () => ({ data: [], error: null }),
              maybeSingle: async () => ({ data: table === 'college_information' ? bjmc : null, error: null })
            })
          };
        }
      }
    },
    document: {
      title: '',
      head: { querySelector: () => null, appendChild() {} },
      getElementById: (id) => {
        if (id === 'college-content') return contentEl;
        if (id === 'ciTabPanel') return panelEl;
        return null;
      },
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
  const dbCallsAfterLoad = dbCalls;
  verticalScrollCalls = 0; // reset after initial page load

  const initialTabs = tabButtons.map((b) => b.label);

  function clickTab(id) {
    const btn = tabButtons.find((b) => b.id === id);
    if (!btn) throw new Error('Tab not found: ' + id);
    btn.click();
    return {
      activeButtonCount: tabButtons.filter((b) => b.classList.contains('active')).length,
      activeId: tabButtons.find((b) => b.classList.contains('active'))?.id,
      panelTextLen: panelEl.innerHTML.length,
      panelSnippet: panelEl.innerHTML
    };
  }

  // Critical Test Sequence: Gallery -> Overview -> Cutoff -> Fees -> Infrastructure
  const resGallery = clickTab('gallery');
  const resOverview = clickTab('overview');
  const resCutoff = clickTab('cutoff');
  const resFees = clickTab('fees');
  const resInfra = clickTab('infrastructure');

  console.log(JSON.stringify({
    tabCount: initialTabs.length,
    tabOrder: initialTabs,
    noContinuousStackInShell: !contentEl.innerHTML.includes('ci-sections-stack'),
    singlePanelContainerPresent: contentEl.innerHTML.includes('id="ciTabPanel"'),
    zeroDbRefetchOnTabSwitch: dbCalls === dbCallsAfterLoad,
    zeroVerticalScrollOnTabSwitch: verticalScrollCalls === 0,
    zeroUrlChangeOnTabSwitch: pushStateCalls === 0,
    horizontalNavScrollCount: horizontalNavScrollCalls,
    sequenceChecks: {
      galleryOnly: resGallery.activeId === 'gallery' && resGallery.activeButtonCount === 1 && resGallery.panelSnippet.includes('College Gallery') && !resGallery.panelSnippet.includes('Fee Structure'),
      overviewOnly: resOverview.activeId === 'overview' && resOverview.activeButtonCount === 1 && resOverview.panelSnippet.includes('College Overview') && !resOverview.panelSnippet.includes('College Gallery'),
      cutoffOnly: resCutoff.activeId === 'cutoff' && resCutoff.activeButtonCount === 1 && resCutoff.panelSnippet.includes('Final Closing AIR') && !resCutoff.panelSnippet.includes('College Overview'),
      feesOnly: resFees.activeId === 'fees' && resFees.activeButtonCount === 1 && resFees.panelSnippet.includes('Fee Structure') && !resFees.panelSnippet.includes('Final Closing AIR'),
      infraOnly: resInfra.activeId === 'infrastructure' && resInfra.activeButtonCount === 1 && resInfra.panelSnippet.includes('Campus, Hostels') && !resInfra.panelSnippet.includes('Fee Structure')
    }
  }, null, 2));
}

run().catch((e) => { console.error(e); process.exit(1); });
