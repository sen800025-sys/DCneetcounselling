const fs = require('fs');
const vm = require('vm');

const elements = {};
function makeEl(id) {
  return {
    id,
    innerHTML: '',
    textContent: '',
    value: '',
    style: {},
    classList: { add() {}, remove() {}, toggle() {} },
    addEventListener() {},
    querySelectorAll() { return []; },
    querySelector() { return null; },
    closest() { return null; },
    setAttribute() {},
    getAttribute() { return ''; },
    appendChild() {}
  };
}
elements['section-colleges'] = makeEl('section-colleges');
elements['college-content'] = makeEl('college-content');

const sandbox = {
  window: {
    sanitizeHTML: (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'),
    navigate: () => {},
    location: { hash: '#colleges' },
    scrollTo: () => {},
    supabaseClient: {
      auth: { getSession: async () => ({ data: { session: null } }) },
      from: () => ({
        select: () => ({
          eq() { return this; },
          contains() { return this; },
          or() { return this; },
          order() { return this; },
          range: async () => ({ data: [], error: null, count: 0 }),
          maybeSingle: async () => ({ data: null, error: null })
        })
      })
    }
  },
  document: {
    getElementById: (id) => {
      if (id === 'ciDirectoryBody' && !elements.ciDirectoryBody) {
        elements.ciDirectoryBody = makeEl('ciDirectoryBody');
      }
      return elements[id] || null;
    },
    querySelectorAll: () => [],
    createElement: () => makeEl('dyn'),
    body: { appendChild() {}, style: {}, classList: { add() {}, remove() {} } }
  },
  console,
  setTimeout,
  clearTimeout,
  alert: () => {},
  URL,
  Date,
  Math,
  Number,
  String,
  Array,
  Object,
  JSON
};
sandbox.window.window = sandbox.window;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync('frontend/web/js/college_components.js', 'utf8'), sandbox);
vm.runInContext(fs.readFileSync('frontend/web/js/college.js', 'utf8'), sandbox);

const cc = sandbox.window.CollegeComponents;
const emptyChecks = {
  courseTable: cc.renderCourseTable(null).includes('ci-empty-section'),
  seatMatrix: cc.renderSeatMatrixTable({}).includes('ci-empty-section'),
  feeTable: cc.renderFeeTable(null).includes('ci-empty-section'),
  cutoffTable: cc.renderCutoffTable([]).includes('ci-empty-section'),
  rankingCards: cc.renderRankingCards({}, []).includes('ci-empty-section'),
  hospitalCards: cc.renderHospitalCards({}).includes('ci-empty-section'),
  hostelCards: cc.renderHostelCards({}, []).includes('ci-empty-section'),
  bondStipend: cc.renderBondStipendCards({}, {}).includes('ci-empty-section'),
  gallery: cc.renderGallerySection([]).includes('ci-empty-section'),
  reviews: cc.renderReviewRatings({}).includes('ci-empty-section'),
  faqs: cc.renderFaqAccordion([]).includes('ci-empty-section'),
  sources: cc.renderSourceVerificationLabels([], 'unverified', null).includes('Verification Status: Unverified'),
  xssEscaped: !cc.renderCourseTable([{ name: '<script>alert(1)</script>' }]).includes('<script>')
};

(async () => {
  sandbox.window.loadCollegeDirectory();
  await new Promise((r) => setTimeout(r, 50));
  const dirHtml = elements['section-colleges'].innerHTML;
  const dirBodyHtml = elements.ciDirectoryBody ? elements.ciDirectoryBody.innerHTML : '';

  await sandbox.window.loadCollegeData('missing-slug');
  const notFoundHtml = elements['college-content'].innerHTML;

  sandbox.window.supabaseClient.from = () => ({
    select: () => ({
      eq() { return this; },
      maybeSingle: async () => ({
        data: {
          id: '00000000-0000-0000-0000-000000000001',
          college_name: 'Structure Verification College',
          slug: 'structure-verification-college',
          recognition: [],
          courses_information: [],
          seat_information: {},
          fees_information: {},
          admission_information: {},
          cutoff_information: [],
          hospital_information: {},
          hostel_information: {},
          campus_facilities: [],
          bond_information: {},
          stipend_information: {},
          ranking_information: {},
          infrastructure_information: {},
          faculty_information: {},
          gallery_information: [],
          reviews_information: {},
          scholarship_information: [],
          faq_information: [],
          source_information: [],
          verification_status: 'unverified',
          publication_status: 'published'
        },
        error: null
      })
    })
  });
  await sandbox.window.loadCollegeData('structure-verification-college');
  const profileHtml = elements['college-content'].innerHTML;
  const sectionCount = (profileHtml.match(/class="ci-section-card"/g) || []).length;

  console.log(JSON.stringify({
    emptyChecks,
    dirHasTitle: dirHtml.includes('College Information'),
    dirHasFilters: dirHtml.includes('ciStateFilter') && dirHtml.includes('ciTypeFilter') && dirHtml.includes('ciCourseFilter') && dirHtml.includes('ciOwnershipFilter'),
    dirAdminBtnHiddenForGuest: dirHtml.includes('id="ciAdminHeaderActions" style="display:none;"'),
    dirHasEmptyState: dirBodyHtml.includes('No College Records Added Yet'),
    notFoundHandled: notFoundHtml.includes('College Profile Not Found'),
    profileSectionCount: sectionCount,
    profileHasQuickStatsFallback: profileHtml.includes('Total Seats') && profileHtml.includes('--'),
    profileHasStickyNav: profileHtml.includes('ci-sticky-nav')
  }, null, 2));
})();
