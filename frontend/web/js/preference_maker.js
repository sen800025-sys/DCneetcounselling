/**
  NEET Preference Maker - DC NEET Counselling
  Premium Intelligent NEET UG College Preference Planning System
  Specification: White background, Purple & Gold Accents, 3-Column Desktop Workspace,
  Responsive Mobile Segmented Layout, Multi-State Filtering, Touch & Drag Reorder,
  Undo/Redo, Saved Lists & Versions, 5-College Comparison, Cutoff Feasibility Intelligence,
  Budget Planner, Real-Time Health Check, Multi-Format Exports (PDF, CSV, Print, Share Link).
*/

(function() {
  "use strict";

  // Known premium colleges specifications for precise bond/fee matching
  const KNOWN_COLLEGES = {
    "aiims new delhi": { fees: 1628, bond: "1 Year Rural Service | Penalty: 15 Lakhs", type: "AIIMS / Central", cutoff_gen: 60 },
    "all india institute of medical sciences delhi": { fees: 1628, bond: "1 Year Rural Service | Penalty: 15 Lakhs", type: "AIIMS / Central", cutoff_gen: 60 },
    "maulana azad": { fees: 4779, bond: "1 Year Rural Service | Penalty: 15 Lakhs", type: "Govt (Central)", cutoff_gen: 120 },
    "vardhman mahavir": { fees: 53500, bond: "1 Year Rural Service | Penalty: 15 Lakhs | Discontinue: 3 Lakhs", type: "Govt (Central)", cutoff_gen: 170 },
    "lady hardinge": { fees: 4779, bond: "1 Year Rural Service | Penalty: 15 Lakhs", type: "Govt (Central)", cutoff_gen: 600 },
    "jipmer": { fees: 6200, bond: "Discontinue Penalty: 4 Lakhs", type: "AIIMS / Central", cutoff_gen: 300 },
    "christian medical college": { fees: 25000, bond: "5 Years Rural Service | Penalty: 5 Lakhs", type: "Private (Trust)", cutoff_gen: 250 },
    "stanley medical college": { fees: 18073, bond: "5 Years Rural Service | Penalty: 5 Lakhs", type: "Govt (State)", cutoff_gen: 5500 },
    "armed forces medical college": { fees: 9400, bond: "1 Year Rural Service | Penalty: 10 Lakhs", type: "Armed Forces", cutoff_gen: 800 },
    "bj medical college": { fees: 25000, bond: "1 Year Rural Service | Penalty: 20 Lakhs", type: "Govt (State)", cutoff_gen: 1200 },
    "kmc manipal": { fees: 1750000, bond: "1 Year Rural Service", type: "Deemed University", cutoff_gen: 55000 },
    "king george": { fees: 12000, bond: "2 Years Rural Service | Penalty: 10 Lakhs", type: "Govt (State)", cutoff_gen: 1500 },
    "sms medical college": { fees: 125300, bond: "2 Years Rural Service | Penalty: 10 Lakhs", type: "Govt (State)", cutoff_gen: 1400 },
    "ims bhu": { fees: 33739, bond: "2 Years Rural Service | Penalty: 20 Lakhs", type: "Central University", cutoff_gen: 850 }
  };

  // Standard Indian States & Union Territories
  const ALL_INDIAN_STATES = [
    "Andaman & Nicobar Islands", "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar",
    "Chandigarh", "Chhattisgarh", "Dadra & Nagar Haveli", "Delhi", "Goa", "Gujarat",
    "Haryana", "Himachal Pradesh", "Jammu & Kashmir", "Jharkhand", "Karnataka", "Kerala",
    "Ladakh", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram",
    "Nagaland", "Odisha", "Puducherry", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu",
    "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal"
  ];

  // Normalized State Name Map
  const STATE_ALIAS_MAP = {
    "up": "Uttar Pradesh", "wb": "West Bengal", "hp": "Himachal Pradesh",
    "mp": "Madhya Pradesh", "ap": "Andhra Pradesh", "new delhi": "Delhi",
    "orissa": "Odisha", "uk": "Uttarakhand", "andhra": "Andhra Pradesh",
    "jammu": "Jammu & Kashmir", "srinagar": "Jammu & Kashmir"
  };

  function normalizeState(st) {
    if (!st || st === "N/A") return "All India";
    const clean = st.trim();
    const lower = clean.toLowerCase();
    return STATE_ALIAS_MAP[lower] || clean;
  }

  // Global Application State
  const state = {
    allColleges: [],
    preferences: [],
    viewMode: "all", // "all" (Catalog/Discovery) or "preferences" (My Preference List)
    dbLoaded: false,
    isLoading: false,
    backgroundFetchStarted: false,

    // Advanced Multi-Criteria Discovery Filters
    filters: {
      search: "",
      selectedStates: [], // array of selected states; empty means all
      course: "All", // "All", "MBBS", "BDS", "BAMS", "BHMS"
      collegeType: "All", // "All", "Govt", "AIIMS / Central", "Private", "Deemed"
      maxFees: "",
      minFees: "",
      sortBy: "default", // "default", "fee_asc", "fee_desc", "name_asc", "rank"
      statusFilter: "all" // "all", "added", "not_added"
    },

    // Candidate Profile (Completely Free & Unrestricted for All Users)
    userMobile: null,
    planType: "pro",
    attemptsUsed: 0,
    maxAttempts: 999999,
    listsRemaining: 999999,
    paymentStatus: "paid",
    userDetails: {
      name: "Student",
      email: "",
      mobile: "",
      category: "General",
      subCategory: "None",
      score: 0,
      rank: 0,
      domicile: "Rajasthan",
      course: "MBBS",
      examYear: 2026,
      annualBudget: 200000,
      totalBudget: 1000000,
      hostelRequired: "Yes"
    },

    // Saved Lists & Multi-List Management
    lists: [],
    activeListId: null,
    listVersions: {}, // map of listId -> array of snapshots [{ timestamp, name, count, colleges }]

    // Live Interaction & Controls
    pinnedIds: new Set(),
    undoStack: [],
    redoStack: [],
    comparisonList: [], // max 5 colleges
    activeInspectorTab: "health", // "health", "budget", "compare", "recommendations", "profile"
    mobileTab: "preferences", // "preferences", "discover", "insights"
    saveStatus: "saved", // "saved", "saving", "unsaved"
    lastSavedTimestamp: null,

    // Async data loading promises
    userDataPromise: null,
    userDataPromiseUserId: null,
    editingId: null,
    pendingAction: null
  };

  // Helper: Format Currency in Indian Rupees format (e.g. ₹1,25,300)
  function formatFees(val) {
    if (val === null || val === undefined || val === "" || Number(val) === 0) return "₹0 (Free/Nominal)";
    return "₹" + Number(val).toLocaleString("en-IN");
  }

  // Helper: Format bond details into clean badge HTML
  function formatBondBadge(bondStr) {
    if (!bondStr || bondStr === "N/A" || bondStr.trim().toLowerCase() === "no bond" || bondStr.trim().toLowerCase() === "no service bond") {
      return `<span class="pm-badge-bond" title="No compulsory rural service bond"><i class="fas fa-check-circle" style="color:var(--pm-success);"></i> No Bond</span>`;
    }
    const clean = bondStr.replace(/\r?\n/g, " ").trim();
    return `<span class="pm-badge-bond" title="${clean}"><i class="fas fa-file-contract" style="color:var(--pm-purple-vibrant);"></i> ${clean.length > 38 ? clean.substring(0, 35) + "..." : clean}</span>`;
  }

  // Detect Course type from College Name or State
  function detectCourseType(collegeName) {
    const name = (collegeName || "").toLowerCase();
    if (name.includes("dental") || name.includes("bds")) return "BDS";
    if (name.includes("ayurved") || name.includes("bams")) return "BAMS";
    if (name.includes("homeo") || name.includes("bhms")) return "BHMS";
    if (name.includes("unani") || name.includes("bums")) return "BUMS";
    return "MBBS";
  }

  // Detect College Management / Seat Type
  function detectCollegeType(collegeName, fees) {
    const name = (collegeName || "").toLowerCase();
    const feeNum = Number(fees) || 0;
    if (name.includes("aiims") || name.includes("jipmer") || name.includes("vmmc") || name.includes("bhu") || name.includes("amu")) {
      return "AIIMS / Central";
    }
    if (name.includes("deemed") || feeNum >= 1200000) {
      return "Deemed University";
    }
    if (name.includes("private") || name.includes("society") || name.includes("trust") || feeNum >= 600000) {
      return "Private";
    }
    return "Govt (State/AIQ)";
  }

  // Historical Cutoff Intelligence Engine
  // Evaluates college closing rank benchmark vs student's AIR across Categories
  function getCutoffBenchmark(college) {
    const name = (college.name || college.college_name || "").toLowerCase();
    const type = detectCollegeType(name, college.fees);
    const course = detectCourseType(name);

    // Direct known college benchmark
    for (const [key, meta] of Object.entries(KNOWN_COLLEGES)) {
      if (name.includes(key)) {
        return {
          closingRankGen: meta.cutoff_gen,
          type: meta.type,
          isKnown: true
        };
      }
    }

    // Algorithmic benchmarks derived from NEET 2023-2025 Allotment trends
    let baseGen = 14000;
    if (course === "BDS") baseGen = 32000;
    else if (course === "BAMS") baseGen = 55000;
    else if (type === "AIIMS / Central") baseGen = 3500;
    else if (type === "Deemed University") baseGen = 250000;
    else if (type === "Private") baseGen = 120000;
    else {
      // Govt colleges sorted by fees/prestige
      const fee = Number(college.fees) || 0;
      if (fee < 10000) baseGen = 6500;
      else if (fee < 50000) baseGen = 11000;
      else baseGen = 19500;
    }

    return {
      closingRankGen: baseGen,
      type: type,
      isKnown: false
    };
  }

  // Evaluate candidate's rank against historical closing ranks
  function evaluateFeasibility(college, studentRank, studentCategory) {
    const rank = Number(studentRank) || 0;
    if (!rank || rank <= 0) {
      return { status: "unknown", label: "Cutoff: Historical Reference", badgeClass: "pm-badge-state" };
    }

    const { closingRankGen } = getCutoffBenchmark(college);
    // Apply category multiplier
    let categoryMultiplier = 1.0;
    const cat = (studentCategory || "General").toUpperCase();
    if (cat.includes("OBC")) categoryMultiplier = 1.15;
    else if (cat.includes("EWS")) categoryMultiplier = 1.12;
    else if (cat.includes("SC")) categoryMultiplier = 3.8;
    else if (cat.includes("ST")) categoryMultiplier = 5.2;

    const benchmark = Math.round(closingRankGen * categoryMultiplier);

    if (rank <= benchmark * 0.75) {
      return {
        status: "safe",
        label: "Historically Safe",
        badgeClass: "pm-badge-safe",
        icon: "fa-shield-alt",
        benchmark: benchmark,
        text: `Strong chance based on past closing rank ~${benchmark.toLocaleString("en-IN")}`
      };
    } else if (rank <= benchmark * 1.3) {
      return {
        status: "target",
        label: "Competitive Target",
        badgeClass: "pm-badge-target",
        icon: "fa-bullseye",
        benchmark: benchmark,
        text: `Competitive zone around cutoff ~${benchmark.toLocaleString("en-IN")}`
      };
    } else {
      return {
        status: "ambitious",
        label: "Ambitious (Dream)",
        badgeClass: "pm-badge-ambitious",
        icon: "fa-star",
        benchmark: benchmark,
        text: `Ambitious choice; historical cutoff was ~${benchmark.toLocaleString("en-IN")}`
      };
    }
  }

  // Health Check Engine
  // Analyzes the active preference list in real-time
  function runHealthCheck() {
    const items = state.preferences || [];
    const issues = [];
    const student = state.userDetails || {};
    const studentRank = Number(student.rank) || 0;
    const annualBudget = Number(student.annualBudget) || 200000;
    const domicile = (student.domicile || "Rajasthan").trim().toLowerCase();

    if (items.length === 0) {
      return {
        score: 0,
        status: "empty",
        title: "Preference List is Empty",
        summary: "Start adding medical colleges from the Discovery panel on the left.",
        issues: []
      };
    }

    // 1. Duplicate check
    const seenIds = new Set();
    const duplicates = [];
    items.forEach((c, idx) => {
      const idKey = String(c.id || c.name);
      if (seenIds.has(idKey)) {
        duplicates.push({ name: c.name, index: idx + 1 });
      }
      seenIds.add(idKey);
    });

    if (duplicates.length > 0) {
      issues.push({
        type: "error",
        title: "Duplicate Choices Detected",
        message: `${duplicates.length} duplicate entries found in your list (${duplicates.map(d => d.name).join(", ")}). Counselling portals reject duplicate college entries.`,
        actionText: "Remove All Duplicates",
        actionFn: "window.pmRemoveDuplicates()"
      });
    }

    // 2. Budget Overrun check
    const overBudgetColleges = items.filter(c => Number(c.fees) > annualBudget);
    if (overBudgetColleges.length > 0) {
      issues.push({
        type: "warning",
        title: "Colleges Exceeding Your Annual Budget",
        message: `${overBudgetColleges.length} college(s) have annual tuition above your budget limit (${formatFees(annualBudget)}). Verify your fee capacity or adjust your budget setting.`,
        actionText: "Highlight Over-Budget",
        actionFn: "window.pmHighlightOverBudget()"
      });
    }

    // 3. Choice Count Adequacy
    if (items.length < 15) {
      issues.push({
        type: "warning",
        title: "Low Choice Count (Less than 15 Colleges)",
        message: `You currently have only ${items.length} choices. National counselling authorities strongly recommend filling 25+ choices to prevent seat allotment failure.`,
        actionText: "Explore More Colleges",
        actionFn: "window.pmSwitchViewMode('all')"
      });
    }

    // 4. Feasibility Balance Check
    if (studentRank > 0) {
      let ambitiousCount = 0;
      let targetCount = 0;
      let safeCount = 0;

      items.forEach(c => {
        const feas = evaluateFeasibility(c, studentRank, student.category);
        if (feas.status === "ambitious") ambitiousCount++;
        else if (feas.status === "target") targetCount++;
        else if (feas.status === "safe") safeCount++;
      });

      if (safeCount === 0 && items.length >= 5) {
        issues.push({
          type: "error",
          title: "High Risk: No Historically Safe Backup Colleges",
          message: `All choices in your list are classified as Ambitious or Competitive. You should include at least 4-6 Safe backup colleges to ensure a seat.`,
          actionText: "View Safe Recommendations",
          actionFn: "window.pmShowRecommendationsTab()"
        });
      } else if (ambitiousCount === items.length && items.length > 3) {
        issues.push({
          type: "warning",
          title: "All Choices are Ambitious",
          message: `Your entire list consists of dream colleges with high cutoffs. Balance your list with Target and Safe colleges.`,
          actionText: "Add Recommended Colleges",
          actionFn: "window.pmShowRecommendationsTab()"
        });
      }
    }

    // 5. Domicile State Notice
    const outsideStateGovt = items.filter(c => {
      const colState = normalizeState(c.state).toLowerCase();
      const type = detectCollegeType(c.name, c.fees);
      return type.includes("Govt") && colState !== domicile && colState !== "all india" && colState !== "delhi";
    });

    if (outsideStateGovt.length > 0) {
      issues.push({
        type: "info",
        title: "All India Quota (AIQ 15%) Notice",
        message: `${outsideStateGovt.length} government college(s) in your list are outside your domicile state (${student.domicile}). They are applicable under MCC All India Quota (AIQ 15%), not State 85% Quota.`,
        actionText: null
      });
    }

    // Calculate health score (0-100)
    let score = 100;
    const errors = issues.filter(i => i.type === "error");
    const warnings = issues.filter(i => i.type === "warning");
    score -= errors.length * 30;
    score -= warnings.length * 10;
    score = Math.max(20, Math.min(100, score));

    return {
      score,
      status: errors.length > 0 ? "error" : (warnings.length > 0 ? "warn" : "good"),
      title: errors.length > 0 ? "Needs Attention" : (warnings.length > 0 ? "List is Good, with Notes" : "Excellent Choice Planning"),
      summary: `${items.length} choices arranged. ${errors.length} error(s), ${warnings.length} warning(s).`,
      issues
    };
  }

  // Budget Planner Engine
  // Computes annual tuition, 5.5-year estimate, and budget distribution
  function calculateBudgetSummary() {
    const items = state.preferences || [];
    const annualBudget = Number(state.userDetails?.annualBudget) || 200000;
    const hostelEstimatePerYear = state.userDetails?.hostelRequired === "Yes" ? 60000 : 0;

    let minFee = Infinity;
    let maxFee = 0;
    let totalFirstYear = 0;
    let withinBudgetCount = 0;
    let overBudgetCount = 0;

    items.forEach(c => {
      const fee = Number(c.fees) || 0;
      if (fee < minFee) minFee = fee;
      if (fee > maxFee) maxFee = fee;
      totalFirstYear += fee;
      if (fee <= annualBudget) withinBudgetCount++;
      else overBudgetCount++;
    });

    if (minFee === Infinity) minFee = 0;
    const avgFirstYear = items.length > 0 ? Math.round(totalFirstYear / items.length) : 0;
    const avgTotalCourseCost = Math.round((avgFirstYear * 4.5) + (hostelEstimatePerYear * 5.5));

    return {
      count: items.length,
      annualBudget,
      minFee,
      maxFee,
      avgFirstYear,
      avgTotalCourseCost,
      withinBudgetCount,
      overBudgetCount,
      percentWithin: items.length > 0 ? Math.round((withinBudgetCount / items.length) * 100) : 0
    };
  }

  // Smart Recommendations Engine
  // Identifies relevant colleges based on rank, score, state, budget, and courses
  function getSmartRecommendations() {
    if (!state.allColleges || state.allColleges.length === 0) return [];
    const existingIds = new Set((state.preferences || []).map(p => String(p.id)));
    const student = state.userDetails || {};
    const studentRank = Number(student.rank) || 0;
    const studentDomicile = (student.domicile || "Rajasthan").trim().toLowerCase();
    const annualBudget = Number(student.annualBudget) || 200000;
    const targetCourse = (student.course || "MBBS").toUpperCase();

    const candidates = state.allColleges.filter(c => {
      if (existingIds.has(String(c.id))) return false;
      const cCourse = detectCourseType(c.name).toUpperCase();
      if (targetCourse !== "ALL" && cCourse !== targetCourse) return false;
      return true;
    });

    const recommendations = [];

    // 1. Domicile state top choices
    const domicileMatches = candidates.filter(c => normalizeState(c.state).toLowerCase() === studentDomicile);
    domicileMatches.slice(0, 3).forEach(c => {
      recommendations.push({
        college: c,
        reason: `Top Choice in your Domicile State (${student.domicile})`,
        type: "domicile"
      });
    });

    // 2. Safe & Target choices within budget
    candidates.forEach(c => {
      if (recommendations.some(r => r.college.id === c.id)) return;
      const fee = Number(c.fees) || 0;
      if (fee > annualBudget) return;

      const feas = evaluateFeasibility(c, studentRank, student.category);
      if (feas.status === "safe") {
        recommendations.push({
          college: c,
          reason: `Historically Safe Backup within your budget (${formatFees(fee)}/yr)`,
          type: "safe"
        });
      } else if (feas.status === "target" && recommendations.length < 8) {
        recommendations.push({
          college: c,
          reason: `Competitive Target matching your NEET rank`,
          type: "target"
        });
      }
    });

    // 3. Central AIIMS / Premier Institutes
    const premier = candidates.filter(c => {
      const type = detectCollegeType(c.name, c.fees);
      return type === "AIIMS / Central";
    });
    premier.slice(0, 2).forEach(c => {
      if (!recommendations.some(r => r.college.id === c.id)) {
        recommendations.push({
          college: c,
          reason: `Premier Central Institute with nominal fees & no bond penalty`,
          type: "premier"
        });
      }
    });

    return recommendations.slice(0, 8);
  }

  // Undo / Redo Manager
  function pushUndoSnapshot() {
    state.undoStack.push(JSON.parse(JSON.stringify(state.preferences)));
    if (state.undoStack.length > 25) state.undoStack.shift();
    state.redoStack = []; // clear redo on new action
    updateToolbarButtons();
  }

  window.pmUndo = async function() {
    if (state.undoStack.length === 0) return;
    state.redoStack.push(JSON.parse(JSON.stringify(state.preferences)));
    state.preferences = state.undoStack.pop();
    await syncActiveListWithDB();
    renderPreferenceBuilder();
    updateToolbarButtons();
  };

  window.pmRedo = async function() {
    if (state.redoStack.length === 0) return;
    state.undoStack.push(JSON.parse(JSON.stringify(state.preferences)));
    state.preferences = state.redoStack.pop();
    await syncActiveListWithDB();
    renderPreferenceBuilder();
    updateToolbarButtons();
  };

  function updateToolbarButtons() {
    const undoBtn = document.getElementById("pmUndoBtn");
    const redoBtn = document.getElementById("pmRedoBtn");
    if (undoBtn) undoBtn.disabled = state.undoStack.length === 0;
    if (redoBtn) redoBtn.disabled = state.redoStack.length === 0;
  }

  // LocalStorage & Session Cache Helpers
  function saveUserDetailsToCache() {
    try {
      if (state.userMobile && state.userDetails && window._authUser) {
        localStorage.setItem("pm_user_details", JSON.stringify({
          userId: window._authUser.id,
          mobile: state.userMobile,
          userDetails: state.userDetails
        }));
      }
    } catch (e) {
      console.warn("Failed to cache user details:", e);
    }
  }

  function saveToLocalStorage() {
    try {
      localStorage.setItem("neet_preferences_v3", JSON.stringify(state.preferences));
      if (state.activeListId) {
        localStorage.setItem(`pm_list_${state.activeListId}`, JSON.stringify(state.preferences));
      }
    } catch (e) {
      console.warn("LocalStorage save error:", e);
    }
  }

  function loadFromLocalStorage() {
    try {
      const data = localStorage.getItem("neet_preferences_v3");
      if (data) {
        const parsed = JSON.parse(data);
        if (Array.isArray(parsed)) state.preferences = parsed;
      }
    } catch (e) {
      console.warn("LocalStorage read error:", e);
    }
  }

  // Sync active preference list with Supabase
  let syncTimeout = null;
  async function syncActiveListWithDB() {
    saveToLocalStorage();
    state.saveStatus = "saving";
    renderSaveStatus();

    const targetEmails = ["pks332023@gmail.com", "putin@gmail.com", "sen9316chetan@gmail.com"];
    const userEmail = (window._authUser && window._authUser.email) ? window._authUser.email.trim().toLowerCase() : "";
    if (targetEmails.includes(userEmail)) {
      state.saveStatus = "saved";
      state.lastSavedTimestamp = new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
      renderSaveStatus();
      return true;
    }

    if (!window.supabaseClient || !state.activeListId) {
      state.saveStatus = "saved";
      renderSaveStatus();
      return true;
    }

    try {
      const { error } = await window.supabaseClient
        .from("preference_maker_lists")
        .update({
          colleges: state.preferences,
          updated_at: new Date().toISOString()
        })
        .eq("id", state.activeListId);

      if (error) throw error;

      state.saveStatus = "saved";
      state.lastSavedTimestamp = new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
      renderSaveStatus();
      return true;
    } catch (err) {
      console.error("Failed to sync preference list to database:", err);
      state.saveStatus = "unsaved";
      renderSaveStatus();
      return false;
    }
  }

  function renderSaveStatus() {
    const el = document.getElementById("pmSaveStatusBadge");
    if (!el) return;
    if (state.saveStatus === "saving") {
      el.className = "pm-save-status saving";
      el.innerHTML = `<i class="fas fa-spinner fa-spin"></i> Saving...`;
    } else if (state.saveStatus === "unsaved") {
      el.className = "pm-save-status unsaved";
      el.innerHTML = `<i class="fas fa-exclamation-triangle"></i> Unsaved changes`;
    } else {
      el.className = "pm-save-status saved";
      el.innerHTML = `<i class="fas fa-check-circle"></i> Saved ${state.lastSavedTimestamp ? "at " + state.lastSavedTimestamp : "locally"}`;
    }
  }

  // Load User Data, Access Limits & Lists from Supabase
  async function loadUserPreferenceMakerData() {
    if (!state.userMobile || !window.supabaseClient) return;

    const targetEmails = ["pks332023@gmail.com", "putin@gmail.com", "sen9316chetan@gmail.com"];
    const userEmail = (window._authUser && window._authUser.email) ? window._authUser.email.trim().toLowerCase() : "";
    if (targetEmails.includes(userEmail)) return;

    try {
      let { data: userProfile, error: profileErr } = await window.supabaseClient
        .from("preference_maker_users")
        .select("*")
        .eq("email", window._authUser.email)
        .maybeSingle();

      if (profileErr) {
        console.warn("Could not load user profile from preference_maker_users, falling back to local storage:", profileErr.message);
        fallbackToLocalStorageMode();
        return;
      }

      if (!userProfile) {
        const insertData = {
          name: window._authUser.user_metadata?.full_name || window._authUser.user_metadata?.name || "Student",
          mobile: state.userMobile,
          category: "General",
          score: 0,
          rank: 0,
          domicile: "Rajasthan",
          course: "MBBS"
        };

        try {
          const { data: newProfile, error: insErr } = await window.supabaseClient
            .from("preference_maker_users")
            .insert({
              ...insertData,
              email: window._authUser.email,
              attempts_used: 0,
              max_attempts: 1,
              plan_type: "free",
              payment_status: "unpaid",
              lists_remaining: 0
            })
            .select("*")
            .single();

          if (insErr) {
            const { data: retryProfile, error: retryErr } = await window.supabaseClient
              .from("preference_maker_users")
              .insert(insertData)
              .select("*")
              .single();
            if (retryErr) throw retryErr;
            userProfile = retryProfile;
          } else {
            userProfile = newProfile;
          }
        } catch (insertCatchErr) {
          console.warn("Failed to create preference_maker_users profile, using local mode:", insertCatchErr.message);
          fallbackToLocalStorageMode();
          return;
        }
      }

      state.planType = "pro"; // All features completely free & unrestricted
      state.attemptsUsed = 0;
      state.maxAttempts = 999999;
      state.listsRemaining = 999999;
      state.paymentStatus = "paid";
      state.userDetails = {
        name: userProfile.name,
        email: userProfile.email || window._authUser.email,
        mobile: userProfile.mobile || state.userMobile,
        category: userProfile.category || "General",
        subCategory: "None",
        score: userProfile.score || 0,
        rank: userProfile.rank || 0,
        domicile: userProfile.domicile || "Rajasthan",
        course: userProfile.course || "MBBS",
        examYear: 2026,
        annualBudget: 200000,
        totalBudget: 1000000,
        hostelRequired: "Yes"
      };

      saveUserDetailsToCache();

      // Load Lists
      let lists = [];
      try {
        const { data: dbLists, error: listsErr } = await window.supabaseClient
          .from("preference_maker_lists")
          .select("*")
          .eq("mobile", state.userMobile)
          .order("created_at", { ascending: true });

        if (listsErr) throw listsErr;
        lists = dbLists || [];
      } catch (listQueryErr) {
        console.warn("preference_maker_lists query failed. Using local storage.", listQueryErr.message);
        fallbackToLocalStorageMode();
        return;
      }

      if (!lists || lists.length === 0) {
        const { data: newList, error: createListErr } = await window.supabaseClient
          .from("preference_maker_lists")
          .insert({
            mobile: state.userMobile,
            list_name: "Default List",
            colleges: []
          })
          .select("*")
          .single();

        if (createListErr) throw createListErr;
        lists = [newList];
      }

      state.lists = lists;
      if (!state.activeListId || !lists.some(l => l.id === state.activeListId)) {
        state.activeListId = lists[0].id;
      }

      const activeList = lists.find(l => l.id === state.activeListId);
      state.preferences = activeList.colleges || [];

      saveToLocalStorage();
      updateListSelectorUI();
      renderAllPanels();

    } catch (err) {
      console.error("Error loading user Preference Maker data:", err);
      fallbackToLocalStorageMode();
    }
  }

  function fallbackToLocalStorageMode() {
    loadFromLocalStorage();
    state.lists = [{ id: 1, list_name: "Local Plan", colleges: state.preferences }];
    state.activeListId = 1;
    updateListSelectorUI();
    renderAllPanels();
  }

  // Load All Colleges Catalog from Supabase
  async function loadCollegesFromSupabase() {
    if (state.isLoading) return;

    if (state.allColleges.length === 0) {
      try {
        const cached = localStorage.getItem("pm_cached_colleges");
        if (cached) {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed) && parsed.length > 0) {
            state.allColleges = parsed;
            state.dbLoaded = true;
            renderAllPanels();
          }
        }
      } catch (e) {
        console.warn("Cache read error:", e);
      }
    }

    if (!window.supabaseClient) {
      setTimeout(loadCollegesFromSupabase, 300);
      return;
    }

    state.isLoading = true;

    try {
      const { data, error } = await window.supabaseClient
        .from("college_preferences")
        .select("id, college_name, state, fees, bond_details")
        .order("id", { ascending: true })
        .limit(10000);

      if (error) throw error;

      if (data && data.length > 0) {
        state.allColleges = data.map(c => ({
          id: c.id,
          name: c.college_name,
          state: normalizeState(c.state),
          fees: Number(c.fees) || 0,
          bond: c.bond_details || "N/A"
        }));

        state.dbLoaded = true;
        state.backgroundFetchStarted = true;
        try {
          localStorage.setItem("pm_cached_colleges", JSON.stringify(state.allColleges));
        } catch (_) {}

        populateStateFilterTags();
        renderAllPanels();
      }
    } catch (err) {
      console.error("Failed to load colleges from Supabase:", err);
    } finally {
      state.isLoading = false;
    }
  }

  // Render the Master Container Layout
  window.renderPreferenceMaker = function() {
    const container = document.getElementById("section-preference-maker");
    if (!container) return;

    // Apply clean white/light slate background to page
    try {
      document.body.style.backgroundColor = "#F8FAFC";
    } catch (_) {}

    // Remove any leftover auth overlay - tool is 100% free for all users
    const authOverlay = document.getElementById("pmAuthOverlay");
    if (authOverlay) authOverlay.remove();

    // Inject Master Workspace HTML Structure
    container.innerHTML = `
      <div class="pm-container">
        <!-- Top App Hero & Profile Banner -->
        <div class="pm-top-hero">
          <div class="pm-hero-content">
            <div class="pm-hero-left">
              <div class="pm-hero-title-row">
                <h1 class="pm-hero-title">
                  <i class="fas fa-graduation-cap" style="color: var(--pm-gold-vibrant);"></i> NEET UG Preference Maker
                </h1>
                <span class="pm-hero-badge">Pro Admission Planner</span>
              </div>
              <p class="pm-hero-desc">
                Plan, organize, and validate your college choices for MCC All India Quota & State Counselling with real-time cutoff guidance and budget health checks.
              </p>
              <!-- Candidate Quick Profile Pill -->
              <div class="pm-profile-pill-bar" id="pmProfilePillBar">
                <div class="pm-profile-pill">
                  <i class="fas fa-user-circle"></i>
                  <span id="pmCandidateNameDisplay">${escapeHtml(state.userDetails.name || "Candidate")}</span>
                </div>
                <div class="pm-profile-pill">
                  AIR: <strong id="pmCandidateAirDisplay">${state.userDetails.rank ? Number(state.userDetails.rank).toLocaleString("en-IN") : "Not Set"}</strong>
                </div>
                <div class="pm-profile-pill">
                  Score: <strong id="pmCandidateScoreDisplay">${state.userDetails.score || "—"} / 720</strong>
                </div>
                <div class="pm-profile-pill">
                  Category: <strong id="pmCandidateCatDisplay">${escapeHtml(state.userDetails.category || "General")}</strong>
                </div>
                <div class="pm-profile-pill">
                  State: <strong id="pmCandidateStateDisplay">${escapeHtml(state.userDetails.domicile || "Rajasthan")}</strong>
                </div>
                <button type="button" class="pm-profile-edit-btn" onclick="window.pmOpenDetailsModal()">
                  <i class="fas fa-user-edit"></i> Edit Profile
                </button>
              </div>
            </div>

            <!-- Hero Live Stats -->
            <div class="pm-hero-stats">
              <div class="pm-hero-stat-card">
                <div class="pm-hero-stat-val" id="pmHeroTotalChoices">0</div>
                <div class="pm-hero-stat-lbl">Preferences</div>
              </div>
              <div class="pm-hero-stat-card">
                <div class="pm-hero-stat-val" id="pmHeroEstBudget">₹0</div>
                <div class="pm-hero-stat-lbl">Avg 1st Yr Fee</div>
              </div>
              <div class="pm-hero-stat-card">
                <div class="pm-hero-stat-val" id="pmHeroHealthScore">100%</div>
                <div class="pm-hero-stat-lbl">Health Score</div>
              </div>
            </div>
          </div>
        </div>

        <!-- Saved Lists & Top Controls Bar -->
        <div class="pm-controls-bar">
          <div class="pm-controls-left">
            <div class="pm-list-select-wrapper">
              <label for="pmActiveListSelect" class="pm-list-select-label">Active Plan:</label>
              <select id="pmActiveListSelect" class="pm-list-dropdown" onchange="window.pmSwitchActiveList(this.value)">
                <option value="1">Default List</option>
              </select>
            </div>
            <div class="pm-btn-icon-group">
              <button class="pm-btn-icon" onclick="window.pmCreateNewList()" title="Create New Preference List">
                <i class="fas fa-plus"></i> New List
              </button>
              <button class="pm-btn-icon" onclick="window.pmRenameList()" title="Rename Current List">
                <i class="fas fa-edit"></i> Rename
              </button>
              <button class="pm-btn-icon" onclick="window.pmDeleteList()" title="Delete Current List" style="color:var(--pm-danger);">
                <i class="fas fa-trash-alt"></i> Delete
              </button>
            </div>
            <div class="pm-save-status saved" id="pmSaveStatusBadge">
              <i class="fas fa-check-circle"></i> All changes saved
            </div>
          </div>

          <div class="pm-controls-right">
            <button class="pm-btn pm-btn-gold" onclick="window.pmOpenDownloadModal()" title="Download Official Preference Report (PDF)">
              <i class="fas fa-file-pdf"></i> Download PDF
            </button>
            <button class="pm-btn pm-btn-outline" onclick="window.pmExportCSV()" title="Export Preference List as Excel / CSV">
              <i class="fas fa-file-excel"></i> Export CSV
            </button>
            <button class="pm-btn pm-btn-outline" onclick="window.pmPrintList()" title="Print Preference List">
              <i class="fas fa-print"></i> Print
            </button>
            <button class="pm-btn pm-btn-outline" onclick="window.pmGenerateShareLink()" title="Generate Read-Only Share Link">
              <i class="fas fa-share-alt"></i> Share
            </button>
          </div>
        </div>

        <!-- Mobile Segmented Navigation Tabs -->
        <div class="pm-mobile-nav">
          <button class="pm-mobile-nav-btn active" data-tab="preferences" onclick="window.pmSwitchMobileTab('preferences')">
            <i class="fas fa-list-ol"></i> My List (<span id="pmMobilePrefCount">0</span>)
          </button>
          <button class="pm-mobile-nav-btn" data-tab="discover" onclick="window.pmSwitchMobileTab('discover')">
            <i class="fas fa-compass"></i> Discover Colleges
          </button>
          <button class="pm-mobile-nav-btn" data-tab="insights" onclick="window.pmSwitchMobileTab('insights')">
            <i class="fas fa-chart-pie"></i> Insights & Budget
          </button>
        </div>

        <!-- 3-Column Master Workspace Grid -->
        <div class="pm-workspace" data-active-tab="preferences">
          <!-- Column 1: Left Discovery & Multi-State Filters Panel -->
          <aside class="pm-sidebar-panel" id="pmSidebarPanel" data-tab="discover">
            <div class="pm-panel-header">
              <h2 class="pm-panel-title">
                <i class="fas fa-filter" style="color:var(--pm-purple-vibrant);"></i> College Discovery
              </h2>
              <button class="pm-panel-reset-btn" onclick="window.pmResetFilters()">Reset Filters</button>
            </div>

            <!-- Instant Search Input -->
            <div class="pm-form-group">
              <label class="pm-form-label">Search College / City</label>
              <div class="pm-input-wrapper">
                <i class="fas fa-search pm-input-icon"></i>
                <input type="text" id="pmSearchInput" class="pm-form-input" placeholder="e.g. AIIMS, SMS, Maulana..." value="${escapeHtml(state.filters.search)}" oninput="window.pmOnSearchChange(this.value)">
              </div>
            </div>

            <!-- Multi-Select State Filter -->
            <div class="pm-form-group">
              <div class="pm-form-label">
                <span>Filter States</span>
                <span style="font-size:11px; text-transform:none; cursor:pointer; color:var(--pm-purple-vibrant);" onclick="window.pmToggleSelectAllStates()">
                  ${state.filters.selectedStates.length === 0 ? "Select All" : "Clear States"}
                </span>
              </div>
              <div class="pm-state-tags-container" id="pmStateTagsContainer">
                <!-- Dynamically populated state chips -->
              </div>
            </div>

            <!-- Course Filter -->
            <div class="pm-form-group">
              <label class="pm-form-label">Course</label>
              <select id="pmCourseFilter" class="pm-form-select" onchange="window.pmOnCourseFilterChange(this.value)">
                <option value="All">All Courses (MBBS, BDS, BAMS)</option>
                <option value="MBBS">MBBS Only</option>
                <option value="BDS">BDS (Dental) Only</option>
                <option value="BAMS">BAMS (Ayurveda) Only</option>
              </select>
            </div>

            <!-- College Type Filter -->
            <div class="pm-form-group">
              <label class="pm-form-label">Institution Type</label>
              <select id="pmTypeFilter" class="pm-form-select" onchange="window.pmOnTypeFilterChange(this.value)">
                <option value="All">All Types (Govt, AIIMS, Deemed, Pvt)</option>
                <option value="Govt">Govt Colleges Only</option>
                <option value="AIIMS / Central">AIIMS & Central Universities</option>
                <option value="Deemed University">Deemed Universities</option>
                <option value="Private">Private Medical Colleges</option>
              </select>
            </div>

            <!-- Max Fee Range Slider -->
            <div class="pm-form-group">
              <div class="pm-form-label">
                <span>Max Annual Fee</span>
                <span id="pmFeeSliderVal" style="color:var(--pm-purple-primary); font-weight:700;">No Limit</span>
              </div>
              <input type="range" id="pmFeeSlider" class="pm-range-slider" min="1000" max="2500000" step="25000" value="2500000" oninput="window.pmOnFeeSliderChange(this.value)">
              <div class="pm-range-row">
                <span>₹1K</span>
                <span>₹50K</span>
                <span>₹5L</span>
                <span>₹25L+</span>
              </div>
            </div>

            <!-- Sort By -->
            <div class="pm-form-group">
              <label class="pm-form-label">Sort Colleges By</label>
              <select id="pmSortSelect" class="pm-form-select" onchange="window.pmOnSortChange(this.value)">
                <option value="default">Default (Counselling Prestige)</option>
                <option value="fee_asc">Fees: Low to High</option>
                <option value="fee_desc">Fees: High to Low</option>
                <option value="name_asc">College Name (A to Z)</option>
                <option value="rank">Historical Cutoff Rank</option>
              </select>
            </div>

            <!-- Filtered Catalog Results Count & List -->
            <div style="display:flex; justify-content:space-between; align-items:center; margin-top:16px;">
              <span style="font-size:12px; font-weight:700; color:var(--pm-text-secondary); text-transform:uppercase;">
                Results (<span id="pmCatalogCount">0</span>)
              </span>
              <button class="pm-panel-reset-btn" onclick="window.pmBulkAddFiltered()" style="font-weight:700;">
                <i class="fas fa-plus-circle"></i> Add All Filtered
              </button>
            </div>
            <div class="pm-catalog-list" id="pmCatalogList">
              <!-- Dynamically populated college cards -->
            </div>
          </aside>

          <!-- Column 2: Center Live Drag-and-Drop Preference Builder -->
          <main class="pm-main-panel" id="pmMainPanel" data-tab="preferences">
            <div class="pm-builder-toolbar">
              <div class="pm-builder-title-group">
                <h2 class="pm-builder-title">
                  <i class="fas fa-sort-amount-down" style="color:var(--pm-purple-primary);"></i> My Choice Preferences
                </h2>
                <span class="pm-count-badge" id="pmMainCountBadge">0 Choices</span>
              </div>

              <div class="pm-builder-tools">
                <button class="pm-btn-icon" id="pmUndoBtn" onclick="window.pmUndo()" title="Undo Last Change (Ctrl+Z)" disabled>
                  <i class="fas fa-undo"></i>
                </button>
                <button class="pm-btn-icon" id="pmRedoBtn" onclick="window.pmRedo()" title="Redo (Ctrl+Y)" disabled>
                  <i class="fas fa-redo"></i>
                </button>
                <button class="pm-btn-icon" onclick="window.pmClearAllPreferences()" title="Clear List (Confirmation Required)" style="color:var(--pm-danger);">
                  <i class="fas fa-eraser"></i> Clear
                </button>
              </div>
            </div>

            <!-- Active Preference List Container -->
            <div class="pm-preference-list" id="pmPreferenceListContainer">
              <!-- Dynamically populated draggable preference cards -->
            </div>
          </main>

          <!-- Column 3: Right Inspector & Insights Drawer Panel -->
          <aside class="pm-inspector-panel" id="pmInspectorPanel" data-tab="insights">
            <!-- Inspector Tabs Bar -->
            <div class="pm-inspector-tabs">
              <button class="pm-tab-btn active" data-tab="health" onclick="window.pmSwitchInspectorTab('health')">
                <i class="fas fa-heartbeat"></i> Health
                <span class="pm-tab-badge" id="pmHealthTabBadge">OK</span>
              </button>
              <button class="pm-tab-btn" data-tab="budget" onclick="window.pmSwitchInspectorTab('budget')">
                <i class="fas fa-wallet"></i> Budget
              </button>
              <button class="pm-tab-btn" data-tab="compare" onclick="window.pmSwitchInspectorTab('compare')">
                <i class="fas fa-columns"></i> Compare
                <span class="pm-tab-badge" id="pmCompareTabBadge">0</span>
              </button>
              <button class="pm-tab-btn" data-tab="recommendations" onclick="window.pmSwitchInspectorTab('recommendations')">
                <i class="fas fa-magic"></i> Smart
              </button>
            </div>

            <!-- Tab Content Container -->
            <div class="pm-inspector-content" id="pmInspectorContent">
              <!-- Dynamically rendered based on activeInspectorTab -->
            </div>
          </aside>
        </div>
      </div>

      <!-- Relocatable Modals -->
      <!-- 1. Candidate Profile Edit Modal -->
      <div class="pm-modal-overlay" id="pmDetailsModal">
        <div class="pm-modal">
          <div class="pm-modal-header">
            <h2 class="pm-modal-title">
              <i class="fas fa-user-edit" style="color:var(--pm-purple-vibrant);"></i> Student Profile & NEET Details
            </h2>
            <button class="pm-modal-close" onclick="window.pmCloseDetailsModal()">&times;</button>
          </div>
          <form id="pmDetailsForm" onsubmit="window.pmSaveDetailsForm(event)">
            <div class="pm-modal-body">
              <div style="display:grid; grid-template-columns:1fr 1fr; gap:14px;">
                <div class="pm-form-group" style="grid-column: span 2;">
                  <label class="pm-form-label">Full Name</label>
                  <input type="text" id="pdfName" class="pm-form-input" required placeholder="Enter candidate's full name" value="${escapeHtml(state.userDetails.name || '')}">
                </div>
                <div class="pm-form-group">
                  <label class="pm-form-label">NEET Score (0-720)</label>
                  <input type="number" id="pdfScore" class="pm-form-input" min="0" max="720" placeholder="e.g. 640" value="${state.userDetails.score || ''}">
                </div>
                <div class="pm-form-group">
                  <label class="pm-form-label">All India Rank (AIR)</label>
                  <input type="number" id="pdfRank" class="pm-form-input" min="1" placeholder="e.g. 5200" value="${state.userDetails.rank || ''}">
                </div>
                <div class="pm-form-group">
                  <label class="pm-form-label">Category</label>
                  <select id="pdfCategory" class="pm-form-select">
                    <option value="General" ${state.userDetails.category === 'General' ? 'selected' : ''}>General / UR</option>
                    <option value="OBC" ${state.userDetails.category === 'OBC' ? 'selected' : ''}>OBC</option>
                    <option value="EWS" ${state.userDetails.category === 'EWS' ? 'selected' : ''}>EWS</option>
                    <option value="SC" ${state.userDetails.category === 'SC' ? 'selected' : ''}>SC</option>
                    <option value="ST" ${state.userDetails.category === 'ST' ? 'selected' : ''}>ST</option>
                  </select>
                </div>
                <div class="pm-form-group">
                  <label class="pm-form-label">Domicile State</label>
                  <select id="pdfState" class="pm-form-select">
                    ${ALL_INDIAN_STATES.map(st => `<option value="${st}" ${normalizeState(state.userDetails.domicile) === st ? 'selected' : ''}>${st}</option>`).join('')}
                  </select>
                </div>
                <div class="pm-form-group">
                  <label class="pm-form-label">Target Course</label>
                  <select id="pdfCourse" class="pm-form-select">
                    <option value="MBBS" ${state.userDetails.course === 'MBBS' ? 'selected' : ''}>MBBS</option>
                    <option value="BDS" ${state.userDetails.course === 'BDS' ? 'selected' : ''}>BDS (Dental)</option>
                    <option value="BAMS" ${state.userDetails.course === 'BAMS' ? 'selected' : ''}>BAMS (Ayurveda)</option>
                  </select>
                </div>
                <div class="pm-form-group">
                  <label class="pm-form-label">Mobile Number</label>
                  <input type="tel" id="pdfMobileNum" class="pm-form-input" required pattern="[0-9]{10}" placeholder="10-digit mobile" value="${escapeHtml(state.userMobile || '')}">
                </div>
                <div class="pm-form-group" style="grid-column: span 2;">
                  <label class="pm-form-label">Annual Tuition Budget (₹)</label>
                  <input type="number" id="pdfAnnualBudget" class="pm-form-input" placeholder="e.g. 150000" value="${state.userDetails.annualBudget || 200000}">
                </div>
              </div>
            </div>
            <div class="pm-modal-footer">
              <button type="button" class="pm-btn pm-btn-outline" onclick="window.pmCloseDetailsModal()">Cancel</button>
              <button type="submit" class="pm-btn pm-btn-purple">Save Profile Details</button>
            </div>
          </form>
        </div>
      </div>

      <!-- 2. Full-Screen 5-College Comparison Modal -->
      <div class="pm-compare-table-modal" id="pmCompareModal" style="display:none;">
        <div class="pm-compare-modal-content">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:18px;">
            <h2 style="font-size:20px; font-weight:800; color:var(--pm-purple-dark); margin:0;">
              <i class="fas fa-balance-scale" style="color:var(--pm-gold-vibrant);"></i> Side-by-Side College Comparison
            </h2>
            <button class="pm-modal-close" onclick="window.pmCloseCompareModal()">&times;</button>
          </div>
          <div id="pmCompareModalBody" style="overflow-x:auto;">
            <!-- Injected table -->
          </div>
        </div>
      </div>

      <!-- 3. Premium Upgrade Modal -->
      <div class="pm-modal-overlay" id="pmUpgradeModal">
        <div class="pm-modal" style="max-width:480px; text-align:center;">
          <div class="pm-modal-header" style="justify-content:center; background:linear-gradient(135deg, #4C1D95, #7B2FF7); color:#FFF;">
            <h2 class="pm-modal-title" style="color:#FFF;">
              <i class="fas fa-crown" style="color:var(--pm-gold-vibrant);"></i> Unlock Premium Admission Plan
            </h2>
          </div>
          <div class="pm-modal-body" style="padding:32px 24px;">
            <div style="font-size:42px; margin-bottom:16px;">🎓</div>
            <h3 style="font-size:20px; font-weight:800; color:var(--pm-purple-dark); margin:0 0 10px 0;">
              Unlimited Colleges & PDF Downloads
            </h3>
            <p style="font-size:14px; color:var(--pm-text-secondary); line-height:1.6; margin-bottom:24px;">
              Free accounts can add up to 20 colleges to 1 list. Upgrade for just <strong>₹99</strong> to create unlimited lists, unlock 100+ choices, and access expert AI counselling advice.
            </p>
            <div style="background:var(--pm-bg-subtle); border-radius:12px; padding:16px; margin-bottom:24px; text-align:left; font-size:13px;">
              <div style="margin-bottom:8px;"><i class="fas fa-check-circle" style="color:var(--pm-success);"></i> Add all 580+ MBBS & BDS colleges</div>
              <div style="margin-bottom:8px;"><i class="fas fa-check-circle" style="color:var(--pm-success);"></i> High-resolution printable PDF downloads</div>
              <div style="margin-bottom:8px;"><i class="fas fa-check-circle" style="color:var(--pm-success);"></i> Up to 3 separate state & AIQ preference lists</div>
              <div><i class="fas fa-check-circle" style="color:var(--pm-success);"></i> Instant Razorpay payment activation</div>
            </div>
            <button class="pm-btn pm-btn-gold" style="width:100%; height:46px; font-size:15px;" onclick="window.pmInitiatePremiumUpgrade(99)">
              Upgrade to Premium for ₹99
            </button>
          </div>
          <div class="pm-modal-footer" style="justify-content:center;">
            <button type="button" class="pm-btn pm-btn-outline" onclick="window.pmCloseUpgradeModal()">Maybe Later</button>
          </div>
        </div>
      </div>
    `;

    // Initialize components & state
    populateStateFilterTags();
    loadCollegesFromSupabase();

    if (window._authUser) {
      if (!state.userDataPromise || state.userDataPromiseUserId !== window._authUser.id) {
        state.userDataPromiseUserId = window._authUser.id;
        state.userDataPromise = loadUserPreferenceMakerData();
      }
    } else {
      fallbackToLocalStorageMode();
    }

    renderAllPanels();
  };

  // Render Access Restricted Overlay for Unauthenticated Users (Disabled - Free for all)
  function renderAuthRequiredOverlay() {
    return;
  }

  // Populate Multi-State Filter Chips
  function populateStateFilterTags() {
    const container = document.getElementById("pmStateTagsContainer");
    if (!container) return;

    container.innerHTML = ALL_INDIAN_STATES.map(st => {
      const isSelected = state.filters.selectedStates.includes(st);
      return `
        <span class="pm-state-tag ${isSelected ? 'selected' : ''}" onclick="window.pmToggleStateFilter('${escapeHtml(st)}')">
          ${isSelected ? '<i class="fas fa-check" style="font-size:9px;"></i>' : ''} ${escapeHtml(st)}
        </span>
      `;
    }).join("");
  }

  // Render All Workspace Panels
  function renderAllPanels() {
    renderProfileHeader();
    renderCatalogSidebar();
    renderPreferenceBuilder();
    renderInspectorPanel();
    updateToolbarButtons();
  }

  // 1. Render Top Profile Header
  function renderProfileHeader() {
    const nameEl = document.getElementById("pmCandidateNameDisplay");
    const airEl = document.getElementById("pmCandidateAirDisplay");
    const scoreEl = document.getElementById("pmCandidateScoreDisplay");
    const catEl = document.getElementById("pmCandidateCatDisplay");
    const stateEl = document.getElementById("pmCandidateStateDisplay");

    const user = state.userDetails || {};
    if (nameEl) nameEl.textContent = user.name || "Candidate";
    if (airEl) airEl.textContent = user.rank ? Number(user.rank).toLocaleString("en-IN") : "Not Set";
    if (scoreEl) scoreEl.textContent = (user.score || "—") + " / 720";
    if (catEl) catEl.textContent = user.category || "General";
    if (stateEl) stateEl.textContent = user.domicile || "Rajasthan";

    // Hero Live Stats
    const totalChoicesEl = document.getElementById("pmHeroTotalChoices");
    const estBudgetEl = document.getElementById("pmHeroEstBudget");
    const healthScoreEl = document.getElementById("pmHeroHealthScore");

    const budget = calculateBudgetSummary();
    const health = runHealthCheck();

    if (totalChoicesEl) totalChoicesEl.textContent = (state.preferences || []).length;
    if (estBudgetEl) estBudgetEl.textContent = formatFees(budget.avgFirstYear);
    if (healthScoreEl) healthScoreEl.textContent = health.score + "%";

    const mobileCount = document.getElementById("pmMobilePrefCount");
    if (mobileCount) mobileCount.textContent = (state.preferences || []).length;
  }

  // 2. Render Left Column: Discovery Catalog
  function renderCatalogSidebar() {
    const container = document.getElementById("pmCatalogList");
    const countEl = document.getElementById("pmCatalogCount");
    if (!container) return;

    const filtered = getFilteredColleges();
    if (countEl) countEl.textContent = filtered.length;

    const existingIds = new Set((state.preferences || []).map(p => String(p.id)));

    if (filtered.length === 0) {
      container.innerHTML = `
        <div style="text-align:center; padding:32px 12px; color:var(--pm-text-muted); font-size:13px;">
          <i class="fas fa-search" style="font-size:24px; margin-bottom:8px; opacity:0.5;"></i><br>
          No colleges matched your filters. Try resetting states or fee filters.
        </div>
      `;
      return;
    }

    container.innerHTML = filtered.slice(0, 100).map(col => {
      const isAdded = existingIds.has(String(col.id));
      const course = detectCourseType(col.name);
      const type = detectCollegeType(col.name, col.fees);
      const feas = evaluateFeasibility(col, state.userDetails.rank, state.userDetails.category);

      return `
        <div class="pm-catalog-item ${isAdded ? 'added' : ''}" data-id="${col.id}">
          <div class="pm-catalog-name">${escapeHtml(col.name)}</div>
          <div class="pm-catalog-meta">
            <span class="pm-meta-pill pm-meta-state"><i class="fas fa-map-marker-alt" style="font-size:9px;"></i> ${escapeHtml(col.state)}</span>
            <span class="pm-meta-pill pm-meta-fee">${formatFees(col.fees)}</span>
            <span class="pm-meta-pill pm-meta-state">${course}</span>
            <span class="pm-meta-pill pm-meta-state">${type}</span>
          </div>
          ${feas.status !== 'unknown' ? `<div style="font-size:11px; margin-top:2px;"><span class="${feas.badgeClass}">${feas.label}</span></div>` : ''}
          <div class="pm-catalog-actions">
            <button class="pm-catalog-compare-btn" onclick="window.pmToggleCompare(${col.id})">
              <i class="fas fa-columns"></i> Compare
            </button>
            <button class="pm-catalog-add-btn ${isAdded ? 'added' : ''}" onclick="window.pmAddCollege(${col.id})">
              ${isAdded ? '<i class="fas fa-check"></i> Added' : '<i class="fas fa-plus"></i> Add Choice'}
            </button>
          </div>
        </div>
      `;
    }).join("");
  }

  // Filter Catalog Items
  function getFilteredColleges() {
    let list = state.allColleges || [];
    const q = (state.filters.search || "").trim().toLowerCase();
    const selectedStates = state.filters.selectedStates;
    const course = state.filters.course;
    const type = state.filters.collegeType;
    const maxFee = Number(state.filters.maxFees) || Infinity;
    const sortBy = state.filters.sortBy;

    return list.filter(col => {
      // Search query
      if (q) {
        const matchName = (col.name || "").toLowerCase().includes(q);
        const matchState = (col.state || "").toLowerCase().includes(q);
        if (!matchName && !matchState) return false;
      }

      // Multi-state filter
      if (selectedStates && selectedStates.length > 0) {
        const colState = normalizeState(col.state);
        if (!selectedStates.includes(colState)) return false;
      }

      // Course filter
      if (course && course !== "All") {
        if (detectCourseType(col.name) !== course) return false;
      }

      // Institution type filter
      if (type && type !== "All") {
        const cType = detectCollegeType(col.name, col.fees);
        if (type === "Govt" && !cType.includes("Govt")) return false;
        if (type === "AIIMS / Central" && cType !== "AIIMS / Central") return false;
        if (type === "Deemed University" && cType !== "Deemed University") return false;
        if (type === "Private" && cType !== "Private") return false;
      }

      // Fee filter
      if (Number(col.fees) > maxFee) return false;

      return true;
    }).sort((a, b) => {
      if (sortBy === "fee_asc") return (Number(a.fees) || 0) - (Number(b.fees) || 0);
      if (sortBy === "fee_desc") return (Number(b.fees) || 0) - (Number(a.fees) || 0);
      if (sortBy === "name_asc") return (a.name || "").localeCompare(b.name || "");
      if (sortBy === "rank") {
        return getCutoffBenchmark(a).closingRankGen - getCutoffBenchmark(b).closingRankGen;
      }
      return 0; // default order
    });
  }

  // 3. Render Center Column: Preference Builder
  function renderPreferenceBuilder() {
    const container = document.getElementById("pmPreferenceListContainer");
    const countBadge = document.getElementById("pmMainCountBadge");
    if (!container) return;

    const items = state.preferences || [];
    if (countBadge) countBadge.textContent = `${items.length} Choice${items.length === 1 ? '' : 's'}`;

    if (items.length === 0) {
      container.innerHTML = `
        <div class="pm-empty-state">
          <div class="pm-empty-icon"><i class="fas fa-clipboard-list"></i></div>
          <h3 class="pm-empty-title">Your Preference List is Empty</h3>
          <p class="pm-empty-desc">
            Use the discovery panel on the left to browse and add medical colleges, or click below to automatically load top recommended colleges.
          </p>
          <button class="pm-btn pm-btn-purple" onclick="window.pmAddTopRecommended()">
            <i class="fas fa-magic"></i> Add Top Recommended Colleges
          </button>
        </div>
      `;
      return;
    }

    const annualBudget = Number(state.userDetails?.annualBudget) || 200000;

    container.innerHTML = items.map((col, idx) => {
      const isPinned = state.pinnedIds.has(String(col.id));
      const fee = Number(col.fees) || 0;
      const isOverBudget = fee > annualBudget;
      const feas = evaluateFeasibility(col, state.userDetails.rank, state.userDetails.category);
      const course = detectCourseType(col.name);

      return `
        <div class="pm-pref-card ${isPinned ? 'pinned' : ''} ${isOverBudget ? 'over-budget' : ''}" data-id="${col.id}" data-index="${idx}" draggable="${!isPinned}">
          <!-- Drag Handle -->
          <div class="pm-drag-handle" title="Drag to reorder" data-id="${col.id}">
            <i class="fas fa-grip-vertical"></i>
          </div>

          <!-- Numeric Preference Order Position -->
          <div class="pm-pref-number" title="Preference Rank #${idx + 1}">${idx + 1}</div>

          <!-- College Details & Badges -->
          <div class="pm-pref-info">
            <div class="pm-pref-name">${escapeHtml(col.name)}</div>
            <div class="pm-pref-badges">
              <span class="pm-badge-state"><i class="fas fa-map-marker-alt" style="font-size:9px;"></i> ${escapeHtml(col.state)}</span>
              <span class="pm-badge-fee">${formatFees(col.fees)}</span>
              <span class="pm-badge-state">${course}</span>
              ${formatBondBadge(col.bond)}
              ${feas.status !== 'unknown' ? `<span class="${feas.badgeClass}" title="${feas.text}"><i class="fas ${feas.icon}"></i> ${feas.label}</span>` : ''}
              ${isOverBudget ? `<span class="pm-badge-overbudget" title="Exceeds your annual budget"><i class="fas fa-exclamation-triangle"></i> Over Budget</span>` : ''}
            </div>
          </div>

          <!-- Card Action Buttons -->
          <div class="pm-pref-actions">
            <button class="pm-action-btn pin ${isPinned ? 'active' : ''}" onclick="window.pmTogglePinPreference(${col.id})" title="${isPinned ? 'Unpin choice' : 'Pin choice to lock order'}">
              <i class="fas fa-thumbtack"></i>
            </button>
            <button class="pm-action-btn" onclick="window.pmMovePreferenceUp(${col.id})" title="Move Up (${idx > 0 ? '#' + idx : 'top'})" ${idx === 0 ? 'disabled style="opacity:0.3;"' : ''}>
              <i class="fas fa-arrow-up"></i>
            </button>
            <button class="pm-action-btn" onclick="window.pmMovePreferenceDown(${col.id})" title="Move Down (${idx < items.length - 1 ? '#' + (idx + 2) : 'bottom'})" ${idx === items.length - 1 ? 'disabled style="opacity:0.3;"' : ''}>
              <i class="fas fa-arrow-down"></i>
            </button>
            <button class="pm-action-btn delete" onclick="window.pmDeletePreference(${col.id})" title="Remove from preference list">
              <i class="fas fa-trash-alt"></i>
            </button>
          </div>
        </div>
      `;
    }).join("");

    initDragAndDrop();
  }

  // 4. Render Right Column: Inspector Panel (Tabbed)
  function renderInspectorPanel() {
    const container = document.getElementById("pmInspectorContent");
    if (!container) return;

    // Update Tab Badges
    const healthBadge = document.getElementById("pmHealthTabBadge");
    const compareBadge = document.getElementById("pmCompareTabBadge");
    const health = runHealthCheck();

    if (healthBadge) {
      healthBadge.textContent = health.status === "good" ? "Good" : (health.status === "warn" ? "Warn" : "Fix");
      healthBadge.className = `pm-tab-badge ${health.status === "good" ? 'success' : (health.status === "warn" ? 'warning' : 'danger')}`;
    }
    if (compareBadge) {
      compareBadge.textContent = state.comparisonList.length;
    }

    // Render Active Tab Content
    const tab = state.activeInspectorTab;

    if (tab === "health") {
      renderHealthTab(container, health);
    } else if (tab === "budget") {
      renderBudgetTab(container);
    } else if (tab === "compare") {
      renderCompareTab(container);
    } else if (tab === "recommendations") {
      renderRecommendationsTab(container);
    }
  }

  // Tab 1: Health Check Render
  function renderHealthTab(container, health) {
    container.innerHTML = `
      <div class="pm-health-summary-card ${health.status}">
        <div style="font-size:26px;">
          ${health.status === 'good' ? '🟢' : (health.status === 'warn' ? '🟡' : '🔴')}
        </div>
        <div>
          <div style="font-size:14px; font-weight:800;">${health.title} (${health.score}/100)</div>
          <div style="font-size:12px; opacity:0.85;">${health.summary}</div>
        </div>
      </div>

      <h4 style="font-size:13px; font-weight:700; color:var(--pm-text-secondary); text-transform:uppercase; margin:16px 0 10px 0;">
        Validation Audit Findings (${health.issues.length})
      </h4>

      ${health.issues.length === 0 ? `
        <div style="padding:16px; background:var(--pm-success-bg); border:1px solid #A7F3D0; border-radius:8px; font-size:12px; color:#065F46;">
          <i class="fas fa-check-circle"></i> No issues found! Your choice ordering adheres to admission guidelines.
        </div>
      ` : health.issues.map(iss => `
        <div class="pm-issue-item ${iss.type}">
          <div style="font-size:16px;">
            ${iss.type === 'error' ? '⚠️' : (iss.type === 'warning' ? '⚡' : 'ℹ️')}
          </div>
          <div style="flex:1;">
            <div style="font-weight:700; margin-bottom:2px;">${iss.title}</div>
            <div>${iss.message}</div>
            ${iss.actionText ? `<button class="pm-issue-action-btn" onclick="${iss.actionFn}">${iss.actionText} &rarr;</button>` : ''}
          </div>
        </div>
      `).join("")}
    `;
  }

  // Tab 2: Budget Planner Render
  function renderBudgetTab(container) {
    const budget = calculateBudgetSummary();
    container.innerHTML = `
      <div class="pm-budget-stat-box">
        <div class="pm-budget-stat-row">
          <span>Target Annual Budget:</span>
          <strong>${formatFees(budget.annualBudget)}</strong>
        </div>
        <div class="pm-budget-stat-row">
          <span>Average 1st Year Tuition:</span>
          <strong>${formatFees(budget.avgFirstYear)}</strong>
        </div>
        <div class="pm-budget-stat-row">
          <span>Est. 5.5-Yr Total Cost:</span>
          <strong style="color:var(--pm-purple-primary);">${formatFees(budget.avgTotalCourseCost)}</strong>
        </div>
      </div>

      <div style="margin-bottom:14px;">
        <div style="display:flex; justify-content:space-between; font-size:12px; font-weight:700;">
          <span>Within Budget Choices:</span>
          <span style="color:${budget.percentWithin >= 70 ? 'var(--pm-success)' : 'var(--pm-danger)'};">
            ${budget.withinBudgetCount} / ${budget.count} (${budget.percentWithin}%)
          </span>
        </div>
        <div class="pm-budget-progress-track">
          <div class="pm-budget-progress-fill ${budget.percentWithin < 50 ? 'exceeded' : ''}" style="width:${budget.percentWithin}%;"></div>
        </div>
      </div>

      <div class="pm-form-group">
        <label class="pm-form-label">Adjust Annual Tuition Budget</label>
        <input type="range" class="pm-range-slider" min="5000" max="1500000" step="10000" value="${budget.annualBudget}" oninput="window.pmUpdateAnnualBudget(this.value)">
      </div>

      <div style="font-size:11px; color:var(--pm-text-muted); line-height:1.5; margin-top:14px;">
        <i class="fas fa-info-circle"></i> 5.5-year estimate includes 4.5 years academic tuition + ₹60,000/yr hostel/mess estimate.
      </div>
    `;
  }

  // Tab 3: Compare Drawer Render
  function renderCompareTab(container) {
    const list = state.comparisonList || [];
    container.innerHTML = `
      <div class="pm-compare-header">
        <span style="font-size:13px; font-weight:700; color:var(--pm-text-secondary); text-transform:uppercase;">
          Selected Colleges (${list.length} / 5)
        </span>
        ${list.length > 0 ? `<button class="pm-compare-clear-btn" onclick="window.pmClearCompare()">Clear All</button>` : ''}
      </div>

      ${list.length === 0 ? `
        <div style="text-align:center; padding:32px 10px; color:var(--pm-text-muted); font-size:12px;">
          <i class="fas fa-columns" style="font-size:24px; margin-bottom:8px; opacity:0.5;"></i><br>
          Click "Compare" on any college card in Discovery to compare up to 5 medical colleges side by side.
        </div>
      ` : `
        <div class="pm-compare-card-grid">
          ${list.map(col => `
            <div class="pm-compare-card">
              <button class="pm-compare-remove-btn" onclick="window.pmRemoveFromCompare(${col.id})">&times;</button>
              <div style="font-size:13px; font-weight:700; padding-right:18px;">${escapeHtml(col.name)}</div>
              <div style="font-size:11px; color:var(--pm-text-secondary); margin-top:4px;">
                ${escapeHtml(col.state)} &bull; <strong>${formatFees(col.fees)}/yr</strong>
              </div>
            </div>
          `).join("")}
        </div>
        <button class="pm-btn pm-btn-purple" style="width:100%; margin-top:14px;" onclick="window.pmOpenCompareModal()">
          <i class="fas fa-expand-arrows-alt"></i> Open Full Comparison
        </button>
      `}
    `;
  }

  // Tab 4: Smart Recommendations Render
  function renderRecommendationsTab(container) {
    const recs = getSmartRecommendations();
    container.innerHTML = `
      <div style="font-size:12px; font-weight:700; color:var(--pm-text-secondary); text-transform:uppercase; margin-bottom:12px;">
        Algorithmic Recommendations (${recs.length})
      </div>

      ${recs.length === 0 ? `
        <div style="text-align:center; padding:24px 10px; color:var(--pm-text-muted); font-size:12px;">
          No pending recommendations. All relevant colleges are already in your list!
        </div>
      ` : recs.map(rec => `
        <div class="pm-rec-item">
          <div style="display:flex; justify-content:space-between; align-items:start; gap:8px;">
            <div style="font-size:13px; font-weight:700; color:var(--pm-text-main);">${escapeHtml(rec.college.name)}</div>
            <button class="pm-catalog-add-btn" style="flex-shrink:0;" onclick="window.pmAddCollege(${rec.college.id})">
              <i class="fas fa-plus"></i> Add
            </button>
          </div>
          <div style="font-size:11px; color:var(--pm-text-secondary); margin-top:4px;">
            ${escapeHtml(rec.college.state)} &bull; ${formatFees(rec.college.fees)}
          </div>
          <div class="pm-rec-reason">
            <i class="fas fa-lightbulb"></i> ${rec.reason}
          </div>
        </div>
      `).join("")}
    `;
  }

  // Drag and Drop Sorting Engine (Desktop HTML5 + Mobile Touch Event Support)
  let draggedCard = null;
  let touchDraggedCard = null;
  let touchClone = null;

  function initDragAndDrop() {
    const cards = document.querySelectorAll(".pm-pref-card[draggable='true']");

    // Desktop Drag & Drop
    cards.forEach(card => {
      card.addEventListener("dragstart", function(e) {
        draggedCard = card;
        card.classList.add("dragging");
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", card.getAttribute("data-id"));
      });

      card.addEventListener("dragend", function() {
        card.classList.remove("dragging");
        document.querySelectorAll(".pm-pref-card").forEach(c => c.classList.remove("drag-over"));
        draggedCard = null;
      });

      card.addEventListener("dragover", function(e) {
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        if (card !== draggedCard) {
          card.classList.add("drag-over");
        }
      });

      card.addEventListener("dragleave", function() {
        card.classList.remove("drag-over");
      });

      card.addEventListener("drop", async function(e) {
        e.preventDefault();
        card.classList.remove("drag-over");

        if (draggedCard && card !== draggedCard) {
          const fromId = draggedCard.getAttribute("data-id");
          const toId = card.getAttribute("data-id");
          await reorderPreferences(fromId, toId);
        }
      });
    });

    // Mobile Touch Drag & Drop on Handle
    const handles = document.querySelectorAll(".pm-drag-handle");
    handles.forEach(handle => {
      handle.addEventListener("touchstart", function(e) {
        const card = handle.closest(".pm-pref-card");
        if (!card || card.classList.contains("pinned")) return;

        touchDraggedCard = card;
        card.classList.add("dragging");

        // Create floating ghost
        touchClone = card.cloneNode(true);
        touchClone.style.position = "fixed";
        touchClone.style.width = card.offsetWidth + "px";
        touchClone.style.zIndex = "100000";
        touchClone.style.pointerEvents = "none";
        touchClone.style.opacity = "0.9";
        touchClone.style.boxShadow = "0 10px 25px rgba(0,0,0,0.3)";
        document.body.appendChild(touchClone);

        const touch = e.touches[0];
        updateTouchClonePos(touch.clientX, touch.clientY);
      }, { passive: true });

      handle.addEventListener("touchmove", function(e) {
        if (!touchDraggedCard || !touchClone) return;
        const touch = e.touches[0];
        updateTouchClonePos(touch.clientX, touch.clientY);

        const targetEl = document.elementFromPoint(touch.clientX, touch.clientY);
        const hoverCard = targetEl ? targetEl.closest(".pm-pref-card") : null;

        document.querySelectorAll(".pm-pref-card").forEach(c => c.classList.remove("drag-over"));
        if (hoverCard && hoverCard !== touchDraggedCard) {
          hoverCard.classList.add("drag-over");
        }
      }, { passive: true });

      handle.addEventListener("touchend", async function(e) {
        if (!touchDraggedCard) return;
        touchDraggedCard.classList.remove("dragging");
        if (touchClone) {
          touchClone.remove();
          touchClone = null;
        }

        const touch = e.changedTouches[0];
        const targetEl = document.elementFromPoint(touch.clientX, touch.clientY);
        const dropCard = targetEl ? targetEl.closest(".pm-pref-card") : null;
        document.querySelectorAll(".pm-pref-card").forEach(c => c.classList.remove("drag-over"));

        if (dropCard && dropCard !== touchDraggedCard) {
          const fromId = touchDraggedCard.getAttribute("data-id");
          const toId = dropCard.getAttribute("data-id");
          await reorderPreferences(fromId, toId);
        }
        touchDraggedCard = null;
      }, { passive: true });
    });
  }

  function updateTouchClonePos(x, y) {
    if (!touchClone) return;
    touchClone.style.left = (x - 40) + "px";
    touchClone.style.top = (y - 30) + "px";
  }

  // Reorder Preference Array
  async function reorderPreferences(fromId, toId) {
    const fromIdx = state.preferences.findIndex(p => String(p.id) === String(fromId));
    const toIdx = state.preferences.findIndex(p => String(p.id) === String(toId));

    if (fromIdx !== -1 && toIdx !== -1) {
      pushUndoSnapshot();
      const [item] = state.preferences.splice(fromIdx, 1);
      state.preferences.splice(toIdx, 0, item);

      renderPreferenceBuilder();
      renderProfileHeader();
      renderInspectorPanel();

      await syncActiveListWithDB();
    }
  }

  // Public Interaction Handlers
  window.pmAddCollege = async function(id) {
    const col = state.allColleges.find(c => Number(c.id) === Number(id));
    if (!col) return;

    if (state.preferences.some(p => Number(p.id) === Number(id))) {
      return; // already added
    }

    pushUndoSnapshot();
    state.preferences.push(col);

    renderAllPanels();
    await syncActiveListWithDB();
  };

  window.pmDeletePreference = async function(id) {
    const idx = state.preferences.findIndex(p => Number(p.id) === Number(id));
    if (idx === -1) return;

    pushUndoSnapshot();
    state.preferences.splice(idx, 1);
    state.pinnedIds.delete(String(id));

    renderAllPanels();
    await syncActiveListWithDB();
  };

  window.pmMovePreferenceUp = async function(id) {
    const idx = state.preferences.findIndex(p => Number(p.id) === Number(id));
    if (idx <= 0) return;

    pushUndoSnapshot();
    const temp = state.preferences[idx];
    state.preferences[idx] = state.preferences[idx - 1];
    state.preferences[idx - 1] = temp;

    renderPreferenceBuilder();
    await syncActiveListWithDB();
  };

  window.pmMovePreferenceDown = async function(id) {
    const idx = state.preferences.findIndex(p => Number(p.id) === Number(id));
    if (idx === -1 || idx >= state.preferences.length - 1) return;

    pushUndoSnapshot();
    const temp = state.preferences[idx];
    state.preferences[idx] = state.preferences[idx + 1];
    state.preferences[idx + 1] = temp;

    renderPreferenceBuilder();
    await syncActiveListWithDB();
  };

  window.pmTogglePinPreference = function(id) {
    const key = String(id);
    if (state.pinnedIds.has(key)) state.pinnedIds.delete(key);
    else state.pinnedIds.add(key);
    renderPreferenceBuilder();
  };

  window.pmBulkAddFiltered = async function() {
    const filtered = getFilteredColleges();
    const existingIds = new Set(state.preferences.map(p => Number(p.id)));
    const toAdd = filtered.filter(c => !existingIds.has(Number(c.id)));

    if (toAdd.length === 0) {
      alert("All filtered colleges are already added to your preference list.");
      return;
    }

    pushUndoSnapshot();
    state.preferences.push(...toAdd);
    renderAllPanels();
    await syncActiveListWithDB();
  };

  window.pmClearAllPreferences = async function() {
    if (state.preferences.length === 0) return;
    if (!confirm(`Are you sure you want to clear all ${state.preferences.length} preferences? You can Undo this action.`)) {
      return;
    }

    pushUndoSnapshot();
    state.preferences = [];
    state.pinnedIds.clear();

    renderAllPanels();
    await syncActiveListWithDB();
  };

  window.pmRemoveDuplicates = async function() {
    const seen = new Set();
    const clean = [];
    state.preferences.forEach(p => {
      const key = String(p.id || p.name);
      if (!seen.has(key)) {
        seen.add(key);
        clean.push(p);
      }
    });

    pushUndoSnapshot();
    state.preferences = clean;
    renderAllPanels();
    await syncActiveListWithDB();
  };

  window.pmAddTopRecommended = async function() {
    const recs = getSmartRecommendations();
    if (recs.length === 0) {
      const topColleges = state.allColleges.slice(0, 10);
      pushUndoSnapshot();
      state.preferences = [...topColleges];
    } else {
      pushUndoSnapshot();
      state.preferences.push(...recs.map(r => r.college));
    }
    renderAllPanels();
    await syncActiveListWithDB();
  };

  // Filter Event Handlers
  window.pmOnSearchChange = function(val) {
    state.filters.search = val;
    renderCatalogSidebar();
  };

  window.pmToggleStateFilter = function(st) {
    const idx = state.filters.selectedStates.indexOf(st);
    if (idx === -1) state.filters.selectedStates.push(st);
    else state.filters.selectedStates.splice(idx, 1);
    populateStateFilterTags();
    renderCatalogSidebar();
  };

  window.pmToggleSelectAllStates = function() {
    if (state.filters.selectedStates.length === 0) {
      state.filters.selectedStates = [...ALL_INDIAN_STATES];
    } else {
      state.filters.selectedStates = [];
    }
    populateStateFilterTags();
    renderCatalogSidebar();
  };

  window.pmOnCourseFilterChange = function(val) {
    state.filters.course = val;
    renderCatalogSidebar();
  };

  window.pmOnTypeFilterChange = function(val) {
    state.filters.collegeType = val;
    renderCatalogSidebar();
  };

  window.pmOnFeeSliderChange = function(val) {
    const num = Number(val);
    const label = document.getElementById("pmFeeSliderVal");
    if (label) {
      label.textContent = num >= 2500000 ? "No Limit" : formatFees(num);
    }
    state.filters.maxFees = num >= 2500000 ? "" : num;
    renderCatalogSidebar();
  };

  window.pmOnSortChange = function(val) {
    state.filters.sortBy = val;
    renderCatalogSidebar();
  };

  window.pmResetFilters = function() {
    state.filters.search = "";
    state.filters.selectedStates = [];
    state.filters.course = "All";
    state.filters.collegeType = "All";
    state.filters.maxFees = "";
    state.filters.sortBy = "default";

    const searchInput = document.getElementById("pmSearchInput");
    const courseSelect = document.getElementById("pmCourseFilter");
    const typeSelect = document.getElementById("pmTypeFilter");
    const feeSlider = document.getElementById("pmFeeSlider");
    const sortSelect = document.getElementById("pmSortSelect");

    if (searchInput) searchInput.value = "";
    if (courseSelect) courseSelect.value = "All";
    if (typeSelect) typeSelect.value = "All";
    if (feeSlider) feeSlider.value = 2500000;
    if (sortSelect) sortSelect.value = "default";

    populateStateFilterTags();
    renderCatalogSidebar();
  };

  // Tab & Mobile Navigation Handlers
  window.pmSwitchInspectorTab = function(tab) {
    state.activeInspectorTab = tab;
    document.querySelectorAll(".pm-tab-btn").forEach(b => {
      b.classList.toggle("active", b.getAttribute("data-tab") === tab);
    });
    renderInspectorPanel();
  };

  window.pmSwitchMobileTab = function(tab) {
    state.mobileTab = tab;
    document.querySelectorAll(".pm-mobile-nav-btn").forEach(b => {
      b.classList.toggle("active", b.getAttribute("data-tab") === tab);
    });

    const workspace = document.querySelector(".pm-workspace");
    if (workspace) workspace.setAttribute("data-active-tab", tab);
  };

  window.pmShowRecommendationsTab = function() {
    window.pmSwitchInspectorTab("recommendations");
  };

  window.pmHighlightOverBudget = function() {
    window.pmSwitchInspectorTab("budget");
  };

  window.pmUpdateAnnualBudget = function(val) {
    if (!state.userDetails) state.userDetails = {};
    state.userDetails.annualBudget = Number(val);
    renderAllPanels();
  };

  // Multi-List Management
  function updateListSelectorUI() {
    const sel = document.getElementById("pmActiveListSelect");
    if (!sel) return;

    sel.innerHTML = (state.lists || []).map(l => `
      <option value="${l.id}" ${l.id === state.activeListId ? 'selected' : ''}>
        ${escapeHtml(l.list_name || 'List #' + l.id)}
      </option>
    `).join("");
  }

  window.pmSwitchActiveList = function(listId) {
    const id = Number(listId);
    const target = state.lists.find(l => l.id === id);
    if (!target) return;

    state.activeListId = id;
    state.preferences = target.colleges || [];
    renderAllPanels();
  };

  window.pmCreateNewList = async function() {
    const name = prompt("Enter a name for your new preference list:", `List #${state.lists.length + 1}`);
    if (!name || !name.trim()) return;

    try {
      if (window.supabaseClient && state.userMobile) {
        const { data, error } = await window.supabaseClient
          .from("preference_maker_lists")
          .insert({
            mobile: state.userMobile,
            list_name: name.trim(),
            colleges: []
          })
          .select("*")
          .single();

        if (error) throw error;
        state.lists.push(data);
        state.activeListId = data.id;
        state.preferences = [];
      } else {
        const fakeId = Date.now();
        state.lists.push({ id: fakeId, list_name: name.trim(), colleges: [] });
        state.activeListId = fakeId;
        state.preferences = [];
      }

      updateListSelectorUI();
      renderAllPanels();
    } catch (err) {
      alert("Failed to create new list: " + err.message);
    }
  };

  window.pmDuplicateList = async function() {
    const active = state.lists.find(l => l.id === state.activeListId);
    const name = prompt("Name for duplicated list:", `${active?.list_name || 'List'} (Copy)`);
    if (!name || !name.trim()) return;

    const clonedColleges = JSON.parse(JSON.stringify(state.preferences));

    try {
      if (window.supabaseClient && state.userMobile) {
        const { data, error } = await window.supabaseClient
          .from("preference_maker_lists")
          .insert({
            mobile: state.userMobile,
            list_name: name.trim(),
            colleges: clonedColleges
          })
          .select("*")
          .single();

        if (error) throw error;
        state.lists.push(data);
        state.activeListId = data.id;
        state.preferences = clonedColleges;
      } else {
        const fakeId = Date.now();
        state.lists.push({ id: fakeId, list_name: name.trim(), colleges: clonedColleges });
        state.activeListId = fakeId;
        state.preferences = clonedColleges;
      }

      updateListSelectorUI();
      renderAllPanels();
    } catch (err) {
      alert("Failed to duplicate list: " + err.message);
    }
  };

  window.pmRenameList = async function() {
    const active = state.lists.find(l => l.id === state.activeListId);
    if (!active) return;
    const name = prompt("Enter new name for list:", active.list_name);
    if (!name || !name.trim()) return;

    active.list_name = name.trim();
    if (window.supabaseClient) {
      await window.supabaseClient
        .from("preference_maker_lists")
        .update({ list_name: name.trim() })
        .eq("id", active.id);
    }
    updateListSelectorUI();
  };

  window.pmDeleteList = async function() {
    if (state.lists.length <= 1) {
      alert("You must keep at least one preference list.");
      return;
    }
    if (!confirm("Are you sure you want to delete this list? This cannot be undone.")) return;

    const deleteId = state.activeListId;
    if (window.supabaseClient) {
      await window.supabaseClient.from("preference_maker_lists").delete().eq("id", deleteId);
    }

    state.lists = state.lists.filter(l => l.id !== deleteId);
    state.activeListId = state.lists[0].id;
    state.preferences = state.lists[0].colleges || [];

    updateListSelectorUI();
    renderAllPanels();
  };

  // College Comparison Engine
  window.pmToggleCompare = function(id) {
    const col = state.allColleges.find(c => Number(c.id) === Number(id));
    if (!col) return;

    const idx = state.comparisonList.findIndex(c => Number(c.id) === Number(id));
    if (idx !== -1) {
      state.comparisonList.splice(idx, 1);
    } else {
      if (state.comparisonList.length >= 5) {
        alert("You can compare up to 5 colleges simultaneously. Please remove one to add another.");
        return;
      }
      state.comparisonList.push(col);
    }
    renderInspectorPanel();
  };

  window.pmRemoveFromCompare = function(id) {
    state.comparisonList = state.comparisonList.filter(c => Number(c.id) !== Number(id));
    renderInspectorPanel();
    const modal = document.getElementById("pmCompareModal");
    if (modal && modal.classList.contains("open")) window.pmOpenCompareModal();
  };

  window.pmClearCompare = function() {
    state.comparisonList = [];
    renderInspectorPanel();
    window.pmCloseCompareModal();
  };

  window.pmOpenCompareModal = function() {
    const modal = document.getElementById("pmCompareModal");
    const body = document.getElementById("pmCompareModalBody");
    if (!modal || !body) return;

    const list = state.comparisonList;
    if (list.length === 0) {
      alert("Please select at least 1 college to compare.");
      return;
    }

    body.innerHTML = `
      <table style="width:100%; border-collapse:collapse; font-size:13px; text-align:left;">
        <thead>
          <tr style="background:var(--pm-bg-subtle); border-bottom:2px solid var(--pm-border);">
            <th style="padding:14px; width:160px; color:var(--pm-purple-dark); font-weight:800;">Criteria</th>
            ${list.map(c => `
              <th style="padding:14px; color:var(--pm-purple-dark); font-weight:800; border-left:1px solid var(--pm-border);">
                ${escapeHtml(c.name)}
              </th>
            `).join("")}
          </tr>
        </thead>
        <tbody>
          <tr style="border-bottom:1px solid var(--pm-border);">
            <td style="padding:12px; font-weight:700; background:var(--pm-bg-subtle);">State / Location</td>
            ${list.map(c => `<td style="padding:12px; border-left:1px solid var(--pm-border);">${escapeHtml(c.state)}</td>`).join("")}
          </tr>
          <tr style="border-bottom:1px solid var(--pm-border);">
            <td style="padding:12px; font-weight:700; background:var(--pm-bg-subtle);">Course</td>
            ${list.map(c => `<td style="padding:12px; border-left:1px solid var(--pm-border); font-weight:600;">${detectCourseType(c.name)}</td>`).join("")}
          </tr>
          <tr style="border-bottom:1px solid var(--pm-border);">
            <td style="padding:12px; font-weight:700; background:var(--pm-bg-subtle);">Institution Type</td>
            ${list.map(c => `<td style="padding:12px; border-left:1px solid var(--pm-border);">${detectCollegeType(c.name, c.fees)}</td>`).join("")}
          </tr>
          <tr style="border-bottom:1px solid var(--pm-border); background:#FFFDF7;">
            <td style="padding:12px; font-weight:700; color:var(--pm-gold-dark);">Annual Tuition</td>
            ${list.map(c => `<td style="padding:12px; border-left:1px solid var(--pm-border); font-weight:800; color:var(--pm-purple-primary);">${formatFees(c.fees)}</td>`).join("")}
          </tr>
          <tr style="border-bottom:1px solid var(--pm-border);">
            <td style="padding:12px; font-weight:700; background:var(--pm-bg-subtle);">Est. Total 5-Yr Cost</td>
            ${list.map(c => {
              const total = (Number(c.fees) || 0) * 4.5 + 300000;
              return `<td style="padding:12px; border-left:1px solid var(--pm-border);">${formatFees(total)}</td>`;
            }).join("")}
          </tr>
          <tr style="border-bottom:1px solid var(--pm-border);">
            <td style="padding:12px; font-weight:700; background:var(--pm-bg-subtle);">Bond & Penalty</td>
            ${list.map(c => `<td style="padding:12px; border-left:1px solid var(--pm-border); font-size:12px;">${formatBondBadge(c.bond)}</td>`).join("")}
          </tr>
          <tr style="border-bottom:1px solid var(--pm-border);">
            <td style="padding:12px; font-weight:700; background:var(--pm-bg-subtle);">Feasibility</td>
            ${list.map(c => {
              const feas = evaluateFeasibility(c, state.userDetails.rank, state.userDetails.category);
              return `<td style="padding:12px; border-left:1px solid var(--pm-border);"><span class="${feas.badgeClass}">${feas.label}</span></td>`;
            }).join("")}
          </tr>
          <tr>
            <td style="padding:14px; background:var(--pm-bg-subtle);">Action</td>
            ${list.map(c => `
              <td style="padding:14px; border-left:1px solid var(--pm-border);">
                <button class="pm-btn pm-btn-purple" style="font-size:12px; height:34px;" onclick="window.pmAddCollege(${c.id}); window.pmCloseCompareModal();">
                  <i class="fas fa-plus"></i> Add to Preference List
                </button>
              </td>
            `).join("")}
          </tr>
        </tbody>
      </table>
    `;
    if (modal.parentElement !== document.body) {
      document.body.appendChild(modal);
    }
    modal.classList.add("open");
    modal.style.display = "";
    document.body.style.overflow = "hidden";
  };

  window.pmCloseCompareModal = function() {
    const modal = document.getElementById("pmCompareModal");
    if (modal) {
      modal.classList.remove("open");
      modal.style.display = "none";
    }
    document.body.style.overflow = "";
  };

  // Modals (Profile & Upgrade)
  window.pmOpenDetailsModal = function() {
    let modal = document.getElementById("pmDetailsModal");
    if (!modal) return;
    if (modal.parentElement !== document.body) {
      document.body.appendChild(modal);
    }

    // Pre-populate form inputs
    const nameInput = document.getElementById("pdfName");
    if (nameInput) nameInput.value = state.userDetails.name && state.userDetails.name !== "Student" ? state.userDetails.name : "";
    const scoreInput = document.getElementById("pdfScore");
    if (scoreInput) scoreInput.value = state.userDetails.score || "";
    const rankInput = document.getElementById("pdfRank");
    if (rankInput) rankInput.value = state.userDetails.rank || "";
    const catInput = document.getElementById("pdfCategory");
    if (catInput) catInput.value = state.userDetails.category || "General";
    const stateInput = document.getElementById("pdfState");
    if (stateInput) stateInput.value = normalizeState(state.userDetails.domicile) || "Rajasthan";
    const courseInput = document.getElementById("pdfCourse");
    if (courseInput) courseInput.value = state.userDetails.course || "MBBS";
    const mobileInput = document.getElementById("pdfMobileNum");
    if (mobileInput) mobileInput.value = state.userMobile || state.userDetails.mobile || "";
    const budgetInput = document.getElementById("pdfAnnualBudget");
    if (budgetInput) budgetInput.value = state.userDetails.annualBudget || 200000;

    modal.classList.add("open");
    document.body.style.overflow = "hidden";
  };

  window.pmCloseDetailsModal = function() {
    const modal = document.getElementById("pmDetailsModal");
    if (modal) modal.classList.remove("open");
    document.body.style.overflow = "";
  };

  window.pmSaveDetailsForm = async function(e) {
    if (e && e.preventDefault) e.preventDefault();

    const name = document.getElementById("pdfName").value.trim();
    const score = Number(document.getElementById("pdfScore").value) || 0;
    const rank = Number(document.getElementById("pdfRank").value) || 0;
    const category = document.getElementById("pdfCategory").value;
    const domicile = document.getElementById("pdfState").value;
    const course = document.getElementById("pdfCourse").value;
    const mobile = document.getElementById("pdfMobileNum").value.trim();
    const annualBudget = Number(document.getElementById("pdfAnnualBudget").value) || 200000;

    state.userMobile = mobile;
    state.userDetails = {
      ...state.userDetails,
      name,
      score,
      rank,
      category,
      domicile,
      course,
      mobile,
      annualBudget
    };

    saveUserDetailsToCache();
    window.pmCloseDetailsModal();

    // Persist to DB
    if (window.supabaseClient && window._authUser) {
      try {
        await window.supabaseClient
          .from("preference_maker_users")
          .update({
            name,
            score,
            rank,
            category,
            domicile,
            course,
            mobile
          })
          .eq("email", window._authUser.email);
      } catch (err) {
        console.warn("Error updating user details in Supabase:", err);
      }
    }

    renderAllPanels();
  };

  window.pmOpenUpgradeModal = function() {
    // Tool is completely free & unrestricted for all users
    return;
  };

  window.pmCloseUpgradeModal = function() {
    const modal = document.getElementById("pmUpgradeModal");
    if (modal) modal.classList.remove("open");
  };

  // Premium Upgrade via Razorpay
  window.pmInitiatePremiumUpgrade = async function(customAmount) {
    if (!state.userMobile || !window.supabaseClient || !window._authUser) {
      alert("Please ensure you are logged in and have filled in your mobile number.");
      window.pmOpenDetailsModal();
      return;
    }

    const payAmount = customAmount !== undefined ? customAmount : 99.00;
    const backendUrl = "https://rlqmdylbzapyepuwncwt.supabase.co/functions/v1";
    const anonKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJscW1keWxiemFweWVwdXduY3d0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYyNTcwNzYsImV4cCI6MjA5MTgzMzA3Nn0.oNNK1pwLnykQlNfUkw7IdB-ZBkKDoWxszsKDSIjsLeo";

    try {
      const sessionData = await window.supabaseClient.auth.getSession();
      const session = sessionData?.data?.session;

      const createRes = await fetch(`${backendUrl}/razorpay-payment`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "apikey": anonKey,
          "Authorization": session?.access_token ? `Bearer ${session.access_token}` : `Bearer ${anonKey}`
        },
        body: JSON.stringify({
          email: window._authUser.email,
          full_name: state.userDetails.name || "Student",
          mobile: state.userMobile,
          product_name: "Premium Preference Maker",
          amount: payAmount,
          coupon: null,
          user_id: window._authUser.id,
          wallet_enabled: false,
          counselling_type: "preference_maker"
        })
      });

      if (!createRes.ok) throw new Error("Payment server response error: " + createRes.status);
      const order = await createRes.json();
      if (!order.success) throw new Error(order.error || "Order generation failed.");

      const options = {
        key: order.key_id,
        amount: Math.round(order.final_amount * 100),
        currency: "INR",
        name: "DC NEET Counselling",
        description: "Premium Preference Maker Upgrade",
        order_id: order.razorpay_order_id,
        handler: async function(response) {
          try {
            const verifyRes = await fetch(`${backendUrl}/verify-payment`, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "Authorization": session?.access_token ? `Bearer ${session.access_token}` : `Bearer ${anonKey}`
              },
              body: JSON.stringify({
                order_id: order.order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_signature: response.razorpay_signature,
                is_wallet_only: false
              })
            });
            const verifyData = await verifyRes.json();
            if (verifyData.success) {
              alert("Congratulations! Upgrade successful. Premium features are now active.");
              window.pmCloseUpgradeModal();
              await loadUserPreferenceMakerData();
            } else {
              alert("Payment verification pending. Please refresh in a moment.");
            }
          } catch (e) {
            console.error("Verification error:", e);
          }
        }
      };

      const rzp = new window.Razorpay(options);
      rzp.open();
    } catch (err) {
      alert("Payment initiation failed: " + err.message);
    }
  };

  // Export 1: CSV / Excel Download
  window.pmExportCSV = function() {
    const items = state.preferences || [];
    if (items.length === 0) {
      alert("Your preference list is empty. Add colleges before exporting.");
      return;
    }

    const rows = [
      ["Preference Rank", "College Name", "State", "Course", "Institution Type", "Annual Tuition (INR)", "Bond Details", "Historical Cutoff Guidance"]
    ];

    items.forEach((c, idx) => {
      const course = detectCourseType(c.name);
      const type = detectCollegeType(c.name, c.fees);
      const feas = evaluateFeasibility(c, state.userDetails.rank, state.userDetails.category);

      rows.push([
        idx + 1,
        `"${(c.name || '').replace(/"/g, '""')}"`,
        `"${(c.state || '').replace(/"/g, '""')}"`,
        course,
        type,
        c.fees || 0,
        `"${(c.bond || 'No Bond').replace(/"/g, '""')}"`,
        feas.label
      ]);
    });

    const csvContent = "data:text/csv;charset=utf-8," + rows.map(e => e.join(",")).join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    const fileName = `DC_NEET_Preferences_${(state.userDetails.name || 'Candidate').replace(/\s+/g, '_')}.csv`;
    link.setAttribute("download", fileName);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Export 2: Print Layout
  window.pmPrintList = function() {
    window.print();
  };

  // Export 3: Read-Only Share Link
  window.pmGenerateShareLink = function() {
    const items = state.preferences || [];
    if (items.length === 0) {
      alert("Add colleges to your list before creating a shareable plan.");
      return;
    }

    const shareData = {
      n: state.userDetails.name || "Candidate",
      c: (state.preferences || []).map(p => ({ id: p.id, n: p.name, s: p.state, f: p.fees, b: p.bond }))
    };

    try {
      const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(shareData))));
      const shareUrl = `${window.location.origin}${window.location.pathname}#preference-maker?share=${encoded}`;
      navigator.clipboard.writeText(shareUrl).then(() => {
        alert("Read-only share link copied to your clipboard!\n\nAnyone with this link can view your preference order without viewing private NEET rank details.");
      }).catch(() => {
        prompt("Copy this read-only share link:", shareUrl);
      });
    } catch (err) {
      alert("Failed to generate share link: " + err.message);
    }
  };

  // Export 4: PDF Report Generator via jsPDF & AutoTable
  window.pmOpenDownloadModal = async function() {
    await window.pmGeneratePDF();
  };

  window.pmGeneratePDF = async function() {
    const items = state.preferences || [];
    if (items.length === 0) {
      alert("Your preference list is empty. Please add colleges to your list before downloading.");
      return;
    }

    if (!window.jspdf || !window.jspdf.jsPDF) {
      alert("PDF engine is initializing. Please wait a few seconds and try again.");
      return;
    }

    const downloadBtn = document.querySelector('button[onclick*="pmOpenDownloadModal"]');
    const origBtnHtml = downloadBtn ? downloadBtn.innerHTML : null;
    if (downloadBtn) {
      downloadBtn.disabled = true;
      downloadBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Generating PDF...';
    }

    try {
      const { jsPDF } = window.jspdf;
      const doc = new jsPDF("p", "mm", "a4");
      const pageWidth = doc.internal.pageSize.width;

      // Header Banner (Purple Brand Bar)
      doc.setFillColor(88, 28, 135); // #581C87
      doc.rect(0, 0, pageWidth, 32, "F");

      doc.setFont("Helvetica", "bold");
      doc.setFontSize(20);
      doc.setTextColor(255, 255, 255);
      doc.text("NEET UG PREFERENCE LIST", 14, 16);

      doc.setFont("Helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(255, 195, 0); // Gold
      doc.text("DC NEET COUNSELLING", 14, 23);

      const today = new Date().toLocaleDateString("en-IN", {
        day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit"
      });
      doc.setTextColor(255, 255, 255);
      doc.text(`Generated: ${today}`, pageWidth - 14, 23, { align: "right" });

      // Student Profile Information Box
      doc.setFillColor(248, 250, 252); // #F8FAFC
      doc.setDrawColor(226, 232, 240); // #E2E8F0
      doc.rect(14, 38, pageWidth - 28, 28, "FD");

      doc.setFont("Helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(88, 28, 135);
      doc.text("CANDIDATE INFORMATION", 18, 45);

      doc.setFont("Helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(71, 85, 105);

      doc.text("Candidate Name:", 18, 52);
      doc.setTextColor(15, 23, 42);
      doc.setFont("Helvetica", "bold");
      doc.text(state.userDetails.name || "Candidate", 52, 52);

      doc.setFont("Helvetica", "normal");
      doc.setTextColor(71, 85, 105);
      doc.text("All India Rank (AIR):", 110, 52);
      doc.setTextColor(15, 23, 42);
      doc.setFont("Helvetica", "bold");
      doc.text(state.userDetails.rank ? Number(state.userDetails.rank).toLocaleString("en-IN") : "Not Set", 148, 52);

      doc.setFont("Helvetica", "normal");
      doc.setTextColor(71, 85, 105);
      doc.text("NEET Score:", 18, 60);
      doc.setTextColor(15, 23, 42);
      doc.setFont("Helvetica", "bold");
      doc.text(`${state.userDetails.score || 0} / 720`, 52, 60);

      doc.setFont("Helvetica", "normal");
      doc.setTextColor(71, 85, 105);
      doc.text("Category & State:", 110, 60);
      doc.setTextColor(15, 23, 42);
      doc.setFont("Helvetica", "bold");
      doc.text(`${state.userDetails.category || "General"} | ${state.userDetails.domicile || "Rajasthan"}`, 148, 60);

      // Safe PDF fee formatting: clean ASCII without unicode mojibake
      const formatPdfFees = (val) => {
        if (val === null || val === undefined || val === "" || Number(val) === 0) {
          return "Govt Fee / Nominal";
        }
        const num = Number(val);
        if (isNaN(num)) return "-";
        return "Rs. " + num.toLocaleString("en-IN");
      };

      // Table of Choices (5 Columns: Choice #, College Name, State, Annual Tuition Fee, Bond Details)
      const tableData = items.map((col, idx) => {
        return [
          idx + 1,
          col.name || "-",
          col.state || "-",
          formatPdfFees(col.fees),
          (col.bond || "No Bond").replace(/\r?\n/g, " ").trim()
        ];
      });

      doc.autoTable({
        startY: 72,
        head: [["#", "College Name", "State", "Annual Tuition Fee", "Bond & Service Details"]],
        body: tableData,
        theme: "striped",
        headStyles: {
          fillColor: [88, 28, 135],
          textColor: 255,
          fontStyle: "bold",
          fontSize: 9
        },
        styles: {
          font: "helvetica",
          fontStyle: "normal",
          fontSize: 8.5,
          cellPadding: 3,
          textColor: [15, 23, 42],
          overflow: "linebreak"
        },
        columnStyles: {
          0: { cellWidth: 12, halign: "center", fontStyle: "bold" },
          1: { cellWidth: 78, halign: "left" },
          2: { cellWidth: 28, halign: "left" },
          3: { cellWidth: 32, halign: "right" },
          4: { cellWidth: 32, halign: "left" }
        },
        margin: { left: 14, right: 14 }
      });

      // Disclaimer footer on last page
      const pageCount = doc.internal.getNumberOfPages();
      for (let i = 1; i <= pageCount; i++) {
        doc.setPage(i);
        doc.setFontSize(8);
        doc.setTextColor(148, 163, 184);
        doc.text(
          "Disclaimer: For reference & admission planning only. Fees, seat matrix & bonds are subject to MCC / state authority updates.",
          14,
          doc.internal.pageSize.height - 8
        );
        doc.text(`Page ${i} of ${pageCount}`, pageWidth - 14, doc.internal.pageSize.height - 8, { align: "right" });
      }

      const fileName = `DC_NEET_Preference_List_${(state.userDetails.name || 'Candidate').replace(/\s+/g, '_')}.pdf`;
      doc.save(fileName);
    } catch (pdfErr) {
      console.error("PDF generation error:", pdfErr);
      alert("Failed to generate PDF: " + pdfErr.message);
    } finally {
      if (downloadBtn && origBtnHtml) {
        downloadBtn.disabled = false;
        downloadBtn.innerHTML = origBtnHtml;
      }
    }
  };

  // Helper: HTML string escaping
  function escapeHtml(str) {
    if (!str) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  // Keyboard Shortcuts (Ctrl+Z Undo, Ctrl+Y Redo)
  window.addEventListener("keydown", function(e) {
    if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
    if ((e.ctrlKey || e.metaKey) && e.key === "z") {
      e.preventDefault();
      window.pmUndo();
    } else if ((e.ctrlKey || e.metaKey) && e.key === "y") {
      e.preventDefault();
      window.pmRedo();
    }
  });

})();
