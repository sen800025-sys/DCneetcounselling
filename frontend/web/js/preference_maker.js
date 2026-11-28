/**
  NEET Preference Maker - DC NEET Counselling
  Premium Intelligent NEET UG College Preference Planning System
  Specification: White background, Purple & Gold Accents, 3-Column Desktop Workspace,
  Responsive Mobile Segmented Layout, Multi-State Filtering, Touch & Drag Reorder,
  Undo/Redo, Saved Lists & Versions, 5-College Comparison, Cutoff Feasibility Intelligence,
  Budget Planner, Real-Time Health Check, Multi-Format Exports (PDF, CSV, Print, Share Link).
*/

(function () {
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
      authority: "All", // "All", "MCC AIQ 15%", "AIIMS / Central", "State Quota", "Deemed University", "AACCC (AYUSH)"
      bond: "All", // "All", "No Bond", "1 Year", "2+ Years"
      maxFees: "",
      minFees: "",
      sortBy: "default", // "default", "fee_asc", "fee_desc", "name_asc", "rank"
      statusFilter: "all" // "all", "added", "not_added"
    },

    // Candidate Profile (Completely Free & Unrestricted for All Users)
    userId: null,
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
    saveStatus: "saved", // "saved", "saving", "error"
    lastSavedTimestamp: null,

    // In-Preference Workspace & Bulk Mode
    preferenceSearchQuery: "",
    bulkSelectMode: false,
    selectedPreferenceIds: new Set(),
    customTiers: {}, // maps col.id -> "dream" | "target" | "backup" | "auto"
    hostelIncluded: true,
    hostelAnnualEst: 80000,
    cautionDepositEst: 25000,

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

  // Detect Counselling Authority and Quota Pathway
  function detectCounsellingAuthority(col) {
    const name = (col.name || col.college_name || "").toLowerCase();
    const type = detectCollegeType(name, col.fees);
    const course = detectCourseType(name);

    if (course === "BAMS" || course === "BHMS" || course === "BUMS") {
      return "AACCC (AYUSH)";
    }
    if (type === "AIIMS / Central") {
      return "AIIMS / Central";
    }
    if (type === "Deemed University") {
      return "Deemed University";
    }
    const domicile = (state.userDetails?.domicile || "").toLowerCase();
    const colState = (col.state || "").toLowerCase();
    if (domicile && colState.includes(domicile)) {
      return "State Quota";
    }
    return "MCC AIQ 15%";
  }

  // Detect Bond term category
  function detectBondTerm(bondStr) {
    if (!bondStr || bondStr === "N/A" || bondStr.trim().toLowerCase() === "no bond" || bondStr.trim().toLowerCase() === "no service bond") {
      return "No Bond";
    }
    const lower = bondStr.toLowerCase();
    if (lower.includes("1 year") || lower.includes("1 yr") || lower.includes("none")) {
      return "1 Year";
    }
    return "2+ Years";
  }

  // Determine or get choice tier (Dream, Target, Backup)
  function getChoiceTier(col) {
    const custom = state.customTiers[String(col.id)];
    if (custom && custom !== "auto") return custom;

    const feas = evaluateFeasibility(col, state.userDetails.rank, state.userDetails.category);
    if (feas.status === "ambitious") return "dream";
    if (feas.status === "target") return "target";
    if (feas.status === "safe") return "backup";
    return "target";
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
  // Computes annual tuition, 5.5-year estimate, hostel/mess breakdown, and refundable deposits
  function calculateBudgetSummary() {
    const items = state.preferences || [];
    const annualBudget = Number(state.userDetails?.annualBudget) || 200000;
    const hostelEstimatePerYear = state.hostelIncluded ? (state.hostelAnnualEst || 80000) : 0;
    const cautionDeposit = state.cautionDepositEst || 25000;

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
    const avgTuition4Point5 = Math.round(avgFirstYear * 4.5);
    const totalHostelMess = Math.round(hostelEstimatePerYear * 5.5);
    const avgTotalCourseCost = avgTuition4Point5 + totalHostelMess;

    return {
      count: items.length,
      annualBudget,
      minFee,
      maxFee,
      avgFirstYear,
      avgTuition4Point5,
      totalHostelMess,
      cautionDeposit,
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

  window.pmUndo = async function () {
    if (state.undoStack.length === 0) return;
    state.redoStack.push(JSON.parse(JSON.stringify(state.preferences)));
    state.preferences = state.undoStack.pop();
    await syncActiveListWithDB();
    renderPreferenceBuilder();
    updateToolbarButtons();
  };

  window.pmRedo = async function () {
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
      if (state.userDetails) {
        localStorage.setItem("pm_user_details", JSON.stringify({
          userId: window._authUser?.id || null,
          mobile: state.userMobile || state.userDetails.mobile || "",
          userDetails: state.userDetails
        }));
      }
    } catch (e) {
      console.warn("Failed to cache user details:", e);
    }
  }

  function loadUserDetailsFromCache() {
    try {
      const raw = localStorage.getItem("pm_user_details");
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.userDetails) {
        return parsed;
      }
    } catch (e) {
      console.warn("Failed to read cached user details:", e);
    }
    return null;
  }

  function getAccountStorageKey() {
    if (window._authUser && window._authUser.id) return String(window._authUser.id);
    if (state.userMobile) return String(state.userMobile);
    return "guest";
  }

  function getDeterministicFallbackMobile() {
    const metaPhone = window._authUser?.phone || window._authUser?.user_metadata?.mobile || window._authUser?.user_metadata?.phone || "";
    const digits = String(metaPhone).replace(/\D/g, "").slice(-10);
    if (digits.length === 10) return digits;
    if (window._authUser && window._authUser.id) {
      return "u_" + String(window._authUser.id).replace(/[^a-zA-Z0-9]/g, "").slice(0, 13);
    }
    return "";
  }

  function saveToLocalStorage() {
    try {
      const acctKey = getAccountStorageKey();
      localStorage.setItem(`neet_preferences_v3_${acctKey}`, JSON.stringify(state.preferences));
      if (acctKey === "guest") {
        localStorage.setItem("neet_preferences_v3", JSON.stringify(state.preferences));
      }
      if (state.activeListId) {
        localStorage.setItem(`pm_active_list_${acctKey}`, String(state.activeListId));
        localStorage.setItem(`pm_list_${acctKey}_${state.activeListId}`, JSON.stringify(state.preferences));
      }
    } catch (e) {
      console.warn("LocalStorage save error:", e);
    }
  }

  function loadFromLocalStorage() {
    try {
      const acctKey = getAccountStorageKey();
      const data = localStorage.getItem(`neet_preferences_v3_${acctKey}`)
        || (acctKey === "guest" ? localStorage.getItem("neet_preferences_v3") : null);
      if (data) {
        const parsed = JSON.parse(data);
        if (Array.isArray(parsed)) state.preferences = parsed;
      } else {
        state.preferences = [];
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

    if (!window.supabaseClient) {
      state.saveStatus = "saved";
      renderSaveStatus();
      return true;
    }

    const activeList = state.lists.find(l => l.id === state.activeListId);
    const hasAccount = Boolean((window._authUser && window._authUser.email) || state.userMobile);

    if (!hasAccount) {
      state.saveStatus = "saved";
      state.lastSavedTimestamp = new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
      renderSaveStatus();
      return true;
    }

    try {
      // Ensure we have a valid user_id / mobile key linked to preference_maker_users
      if ((!state.userId || !state.userMobile) && window._authUser) {
        await loadUserPreferenceMakerData();
      }

      const currentActive = state.lists.find(l => l.id === state.activeListId);

      // If current list is a local-only placeholder (e.g. from initial load before auth), insert it into Supabase for this account
      if (!currentActive || currentActive.isLocal) {
        if (!state.userId && !state.userMobile) {
          state.saveStatus = "saved";
          renderSaveStatus();
          return true;
        }
        const listName = currentActive?.list_name || "Default List";
        const insertPayload = {
          mobile: state.userMobile,
          list_name: listName,
          colleges: state.preferences
        };
        if (state.userId) insertPayload.user_id = state.userId;

        const { data: insertedList, error: insErr } = await window.supabaseClient
          .from("preference_maker_lists")
          .insert(insertPayload)
          .select("*")
          .single();

        if (insErr) throw insErr;

        state.lists = state.lists.filter(l => !l.isLocal);
        state.lists.push(insertedList);
        state.activeListId = insertedList.id;
        updateListSelectorUI();
      } else {
        let updateQuery = window.supabaseClient
          .from("preference_maker_lists")
          .update({
            colleges: state.preferences,
            updated_at: new Date().toISOString()
          })
          .eq("id", state.activeListId);

        if (state.userId) {
          updateQuery = updateQuery.eq("user_id", state.userId);
        }

        const { error } = await updateQuery;

        if (error) throw error;

        currentActive.colleges = [...state.preferences];
      }

      saveToLocalStorage();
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
    } else if (state.saveStatus === "unsaved" || state.saveStatus === "error") {
      el.className = "pm-save-status unsaved";
      el.innerHTML = `<i class="fas fa-exclamation-triangle"></i> Save failed <button type="button" class="pm-btn pm-btn-outline" style="font-size:10px; padding:2px 7px; margin-left:6px; height:20px; line-height:1; color:var(--pm-danger); border-color:#FECACA;" onclick="window.pmRetrySave()">Retry</button>`;
    } else {
      el.className = "pm-save-status saved";
      el.innerHTML = `<i class="fas fa-check-circle"></i> Saved ${state.lastSavedTimestamp ? "at " + state.lastSavedTimestamp : "locally"}`;
    }
  }

  window.pmRetrySave = async function () {
    await syncActiveListWithDB();
  };


  // Load User Data, Access Limits & Lists from Supabase
  async function loadUserPreferenceMakerData() {
    if (!window.supabaseClient) return;

    const cached = loadUserDetailsFromCache();
    if (cached && (!window._authUser || !cached.userId || cached.userId === window._authUser.id)) {
      if (!state.userMobile && cached.mobile) {
        state.userMobile = cached.mobile;
      }
      if (cached.userDetails) {
        state.userDetails = { ...state.userDetails, ...cached.userDetails };
      }
    }

    const authEmail = (window._authUser && window._authUser.email) ? window._authUser.email.trim() : "";

    if (!authEmail && !state.userMobile) {
      fallbackToLocalStorageMode();
      return;
    }

    try {
      let userProfile = null;
      let profileErr = null;

      if (authEmail) {
        const res = await window.supabaseClient
          .from("preference_maker_users")
          .select("*")
          .eq("email", authEmail)
          .maybeSingle();
        userProfile = res.data;
        profileErr = res.error;
      }

      if (!userProfile && !profileErr && state.userMobile) {
        const res = await window.supabaseClient
          .from("preference_maker_users")
          .select("*")
          .eq("mobile", state.userMobile)
          .maybeSingle();
        userProfile = res.data;
        profileErr = res.error;
      }

      if (profileErr) {
        console.warn("Could not load user profile from preference_maker_users, falling back to local storage:", profileErr.message);
        fallbackToLocalStorageMode();
        return;
      }

      if (!userProfile) {
        if (!state.userMobile && window._authUser) {
          state.userMobile = getDeterministicFallbackMobile();
        }
        if (!state.userMobile) {
          fallbackToLocalStorageMode();
          return;
        }
        const insertData = {
          name: window._authUser?.user_metadata?.full_name || window._authUser?.user_metadata?.name || state.userDetails.name || "Student",
          mobile: state.userMobile,
          email: authEmail || `${state.userMobile}@dcneetcounselling.local`,
          category: state.userDetails.category || "General",
          score: state.userDetails.score || 0,
          rank: state.userDetails.rank || 0,
          domicile: state.userDetails.domicile || "Rajasthan",
          course: state.userDetails.course || "MBBS"
        };

        try {
          const { data: newProfile, error: insErr } = await window.supabaseClient
            .from("preference_maker_users")
            .insert({
              ...insertData,
              attempts_used: 0,
              max_attempts: 1,
              plan_type: "free",
              payment_status: "unpaid",
              lists_remaining: 0
            })
            .select("*")
            .single();

          if (insErr) {
            // If another concurrent login/tab already created the row, re-fetch instead of creating a duplicate
            if (authEmail) {
              const { data: existingByEmail } = await window.supabaseClient
                .from("preference_maker_users")
                .select("*")
                .eq("email", authEmail)
                .maybeSingle();
              if (existingByEmail) userProfile = existingByEmail;
            }
            if (!userProfile && state.userMobile) {
              const { data: existingByMobile } = await window.supabaseClient
                .from("preference_maker_users")
                .select("*")
                .eq("mobile", state.userMobile)
                .maybeSingle();
              if (existingByMobile) userProfile = existingByMobile;
            }
            if (!userProfile) {
              const { data: retryProfile, error: retryErr } = await window.supabaseClient
                .from("preference_maker_users")
                .insert(insertData)
                .select("*")
                .single();
              if (retryErr) throw retryErr;
              userProfile = retryProfile;
            }
          } else {
            userProfile = newProfile;
          }
        } catch (insertCatchErr) {
          console.warn("Failed to create preference_maker_users profile, using local mode:", insertCatchErr.message);
          fallbackToLocalStorageMode();
          return;
        }
      }

      state.userId = userProfile.id || null;
      state.userMobile = userProfile.mobile || state.userMobile;
      state.planType = "pro"; // All features completely free & unrestricted
      state.attemptsUsed = 0;
      state.maxAttempts = 999999;
      state.listsRemaining = 999999;
      state.paymentStatus = "paid";
      state.userDetails = {
        name: userProfile.name,
        email: userProfile.email || authEmail,
        mobile: userProfile.mobile || state.userMobile,
        category: userProfile.category || "General",
        subCategory: "None",
        score: userProfile.score || 0,
        rank: userProfile.rank || 0,
        domicile: userProfile.domicile || "Rajasthan",
        course: userProfile.course || "MBBS",
        examYear: 2026,
        annualBudget: userProfile.annual_budget || state.userDetails.annualBudget || 200000,
        totalBudget: 1000000,
        hostelRequired: "Yes"
      };

      saveUserDetailsToCache();

      // Load Lists (using user_id primary relationship, with mobile fallback)
      let lists = [];
      try {
        let listsQuery = window.supabaseClient
          .from("preference_maker_lists")
          .select("*");

        if (state.userId) {
          listsQuery = listsQuery.eq("user_id", state.userId);
        } else {
          listsQuery = listsQuery.eq("mobile", state.userMobile);
        }

        const { data: dbLists, error: listsErr } = await listsQuery.order("created_at", { ascending: true });

        if (listsErr) throw listsErr;
        lists = dbLists || [];
      } catch (listQueryErr) {
        console.warn("preference_maker_lists query failed. Using local storage.", listQueryErr.message);
        fallbackToLocalStorageMode();
        return;
      }

      if (!lists || lists.length === 0) {
        const defaultInsert = {
          mobile: state.userMobile,
          list_name: "Default List",
          colleges: []
        };
        if (state.userId) defaultInsert.user_id = state.userId;

        const { data: newList, error: createListErr } = await window.supabaseClient
          .from("preference_maker_lists")
          .insert(defaultInsert)
          .select("*")
          .single();

        if (createListErr) throw createListErr;
        lists = [newList];
      }

      state.lists = lists;
      const savedActiveId = Number(localStorage.getItem(`pm_active_list_${getAccountStorageKey()}`));
      if (savedActiveId && lists.some(l => l.id === savedActiveId)) {
        state.activeListId = savedActiveId;
      } else if (!state.activeListId || !lists.some(l => l.id === state.activeListId)) {
        state.activeListId = lists[0].id;
      }

      const activeList = lists.find(l => l.id === state.activeListId);
      let loadedColleges = Array.isArray(activeList.colleges) ? activeList.colleges : [];

      // If DB list is empty and user had unsynced local colleges for this account, preserve & sync them
      if (loadedColleges.length === 0 && state.preferences.length > 0 && state.lists.some(l => !l.isLocal)) {
        loadedColleges = [...state.preferences];
        state.preferences = loadedColleges;
        await syncActiveListWithDB();
      } else {
        state.preferences = loadedColleges;
      }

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
    state.lists = [{ id: 1, list_name: "Local Plan", colleges: state.preferences, isLocal: true }];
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
        } catch (_) { }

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
  window.renderPreferenceMaker = function () {
    const container = document.getElementById("section-preference-maker");
    if (!container) return;

    // Apply clean white/light slate background to page
    try {
      document.body.style.backgroundColor = "#F8FAFC";
    } catch (_) { }

    // Remove any leftover auth overlay - tool is 100% free for all users
    const authOverlay = document.getElementById("pmAuthOverlay");
    if (authOverlay) authOverlay.remove();

    // Inject Master Workspace HTML Structure
    container.innerHTML = `
      <div class="pm-container">
        <!-- Top App Dashboard Header -->
        <div class="pm-top-hero" role="region" aria-label="Student Dashboard Summary">
          <div class="pm-hero-content">
            <div class="pm-hero-left">
              <div class="pm-hero-title-row">
                <div class="pm-hero-brand">
                  <span class="pm-hero-icon-wrap" aria-hidden="true">
                    <i class="fas fa-graduation-cap"></i>
                  </span>
                  <h1 class="pm-hero-title">NEET UG Preference Maker</h1>
                  <span class="pm-hero-badge">Pro Planner</span>
                </div>
                <span class="pm-hero-subtitle">MCC All India Quota &amp; State Counselling</span>
              </div>

              <!-- Candidate Compact Profile Strip -->
              <div class="pm-profile-pill-bar" id="pmProfilePillBar">
                <div class="pm-profile-pill pm-profile-pill-name" title="Student Name">
                  <i class="fas fa-user-circle" aria-hidden="true"></i>
                  <span id="pmCandidateNameDisplay">${escapeHtml(state.userDetails.name || "Candidate")}</span>
                </div>
                <div class="pm-profile-pill">
                  <span class="pm-pill-k">AIR</span>
                  <strong id="pmCandidateAirDisplay">${state.userDetails.rank ? Number(state.userDetails.rank).toLocaleString("en-IN") : "Not Set"}</strong>
                </div>
                <div class="pm-profile-pill">
                  <span class="pm-pill-k">Score</span>
                  <strong id="pmCandidateScoreDisplay">${state.userDetails.score || "—"} / 720</strong>
                </div>
                <div class="pm-profile-pill">
                  <span class="pm-pill-k">Category</span>
                  <strong id="pmCandidateCatDisplay">${escapeHtml(state.userDetails.category || "General")}</strong>
                </div>
                <div class="pm-profile-pill">
                  <span class="pm-pill-k">Domicile</span>
                  <strong id="pmCandidateStateDisplay">${escapeHtml(state.userDetails.domicile || "Rajasthan")}</strong>
                </div>
                <button type="button" class="pm-profile-edit-btn" onclick="window.pmOpenDetailsModal()" aria-label="Edit student profile">
                  <i class="fas fa-user-edit" aria-hidden="true"></i>
                  <span>Edit Profile</span>
                </button>
              </div>
            </div>

            <!-- Compact Live KPI Stats -->
            <div class="pm-hero-stats" role="group" aria-label="Preference list metrics">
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
              <button class="pm-btn-icon" onclick="window.pmDuplicateList()" title="Duplicate Current List">
                <i class="fas fa-copy"></i> Duplicate
              </button>
              <button class="pm-btn-icon" onclick="window.pmDeleteList()" title="Delete Current List" style="color:var(--pm-danger);">
                <i class="fas fa-trash-alt"></i> Delete
              </button>
            </div>
            <button type="button" class="pm-btn pm-btn-gold pm-auto-gen-top-btn" onclick="window.pmOpenAutoGenerateWizard()" title="Auto-Generate AI Preference List based on your NEET score & preferences">
              <i class="fas fa-magic"></i> Auto-Generate List
            </button>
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

            <!-- Smart Preference Builder Action Button -->
            <button type="button" class="pm-smart-suggest-btn" onclick="window.pmOpenAutoGenerateWizard()" title="Auto-Generate AI Preference List based on your NEET score & preferences">
              <i class="fas fa-magic"></i> Auto-Generate List
            </button>

            <!-- Active Filter Chips Bar -->
            <div class="pm-filter-chips-bar" id="pmFilterChipsBar" style="display:none;"></div>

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

            <!-- Counselling Authority Filter -->
            <div class="pm-form-group">
              <label class="pm-form-label">Counselling Authority / Quota</label>
              <select id="pmAuthorityFilter" class="pm-form-select" onchange="window.pmOnAuthorityFilterChange(this.value)">
                <option value="All">All Authorities & Pathways</option>
                <option value="MCC AIQ 15%">MCC All India Quota (AIQ 15%)</option>
                <option value="AIIMS / Central">AIIMS & Central Universities</option>
                <option value="State Quota">State 85% Quota (Domicile)</option>
                <option value="Deemed University">Deemed Universities (100% AIQ)</option>
                <option value="AACCC (AYUSH)">AACCC (AYUSH - BAMS/BHMS)</option>
              </select>
            </div>

            <!-- Service Bond Obligation Filter -->
            <div class="pm-form-group">
              <label class="pm-form-label">Service Bond Obligation</label>
              <select id="pmBondFilter" class="pm-form-select" onchange="window.pmOnBondFilterChange(this.value)">
                <option value="All">All Bond Terms</option>
                <option value="No Bond">No Bond / Compulsory Service</option>
                <option value="1 Year">1 Year Service</option>
                <option value="2+ Years">2+ Years Service</option>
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

              <!-- Search within preferences -->
              <div class="pm-search-within-wrapper">
                <i class="fas fa-search pm-search-within-icon"></i>
                <input type="text" id="pmSearchWithinChoices" class="pm-search-within-input" placeholder="Search choices..." value="${escapeHtml(state.preferenceSearchQuery)}" oninput="window.pmOnPreferenceSearch(this.value)">
              </div>

              <div class="pm-builder-tools">
                <button class="pm-btn-icon" onclick="window.pmOpenSwapModal()" title="Interchange / Swap two college positions (e.g. #5 with #88)">
                  <i class="fas fa-exchange-alt"></i> Swap
                </button>
                <button class="pm-btn-icon ${state.bulkSelectMode ? 'active' : ''}" id="pmBulkSelectToggleBtn" onclick="window.pmToggleBulkSelectMode()" title="Toggle Multi-Select for bulk actions">
                  <i class="fas fa-tasks"></i> Select
                </button>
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

            <!-- Bulk Selection Floating/Embedded Toolbar -->
            <div class="pm-bulk-toolbar" id="pmBulkToolbar" style="${state.bulkSelectMode ? 'display:flex;' : 'display:none;'}">
              <div>
                <span id="pmBulkSelectedCount">${state.selectedPreferenceIds.size}</span> choices selected
              </div>
              <div class="pm-bulk-actions-group">
                <button type="button" class="pm-btn pm-btn-outline" style="font-size:11px; padding:3px 8px; height:26px;" onclick="window.pmSelectAllCards()">Select All</button>
                <button type="button" class="pm-btn pm-btn-outline" style="font-size:11px; padding:3px 8px; height:26px;" onclick="window.pmDeselectAllCards()">Deselect All</button>
                <button type="button" class="pm-btn pm-btn-outline" style="font-size:11px; padding:3px 8px; height:26px; color:var(--pm-danger); border-color:#FECACA;" onclick="window.pmBulkRemoveSelected()">
                  <i class="fas fa-trash-alt"></i> Remove Selected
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
                <i class="fas fa-clipboard-check"></i> List Health / Audit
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
              <div id="pmDetailsFormError" style="display:none; margin-bottom:14px; padding:10px 12px; border-radius:8px; background:#FEF2F2; border:1px solid #FECACA; color:#B91C1C; font-size:13px; font-weight:600;"></div>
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
              <button type="submit" id="pmSaveDetailsBtn" class="pm-btn pm-btn-purple">Save Profile Details</button>
            </div>
          </form>
        </div>
      </div>

      <!-- 1b. Swap / Interchange Positions Modal -->
      <div class="pm-modal-overlay" id="pmSwapModal">
        <div class="pm-modal" style="max-width:480px;">
          <div class="pm-modal-header">
            <h2 class="pm-modal-title">
              <i class="fas fa-exchange-alt" style="color:var(--pm-purple-vibrant);"></i> Interchange / Swap Positions
            </h2>
            <button class="pm-modal-close" onclick="window.pmCloseSwapModal()">&times;</button>
          </div>
          <form id="pmSwapForm" onsubmit="window.pmConfirmSwap(event)">
            <div class="pm-modal-body">
              <p style="font-size:13px; margin:0 0 14px 0; color:#475569;">
                Enter two preference numbers (1 to <span id="pmSwapMaxLabel">1</span>) to interchange their positions directly.
              </p>
              <div id="pmSwapFormError" style="display:none; margin-bottom:12px; padding:10px 12px; border-radius:8px; background:#FEF2F2; border:1px solid #FECACA; color:#B91C1C; font-size:13px; font-weight:600;"></div>
              <div style="display:grid; grid-template-columns:1fr 1fr; gap:14px;">
                <div class="pm-form-group">
                  <label class="pm-form-label">Position #A</label>
                  <input type="number" id="pmSwapPosA" class="pm-form-input" min="1" required placeholder="e.g. 5" oninput="window.pmUpdateSwapPreview()">
                  <div id="pmSwapPreviewA" style="margin-top:6px; font-size:12px; color:#334155; font-weight:600; min-height:32px; line-height:1.35;"></div>
                </div>
                <div class="pm-form-group">
                  <label class="pm-form-label">Position #B</label>
                  <input type="number" id="pmSwapPosB" class="pm-form-input" min="1" required placeholder="e.g. 88" oninput="window.pmUpdateSwapPreview()">
                  <div id="pmSwapPreviewB" style="margin-top:6px; font-size:12px; color:#334155; font-weight:600; min-height:32px; line-height:1.35;"></div>
                </div>
              </div>
            </div>
            <div class="pm-modal-footer">
              <button type="button" class="pm-btn pm-btn-outline" onclick="window.pmCloseSwapModal()">Cancel</button>
              <button type="submit" class="pm-btn pm-btn-purple">
                <i class="fas fa-exchange-alt"></i> Interchange Colleges
              </button>
            </div>
          </form>
        </div>
      </div>

      <!-- 2. Full-Screen College Comparison Modal -->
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

      <!-- 3. Smart Preference Builder Modal -->
      <div class="pm-modal-overlay" id="pmSmartBuilderModal" style="display:none;">
        <div class="pm-modal" style="max-width:840px; width:95%;">
          <div class="pm-modal-header">
            <h2 class="pm-modal-title">
              <i class="fas fa-magic" style="color:var(--pm-gold-vibrant);"></i> Smart Preference Builder
            </h2>
            <button class="pm-modal-close" onclick="window.pmCloseSmartBuilderModal()">&times;</button>
          </div>
          <div class="pm-modal-body" style="max-height:68vh; overflow-y:auto; padding:18px 24px;">
            <p style="font-size:13px; color:var(--pm-text-secondary); margin-bottom:14px; line-height:1.5;">
              Our transparent rules-based engine formulates an evidence-backed draft list balancing <strong>Dream (25%)</strong>, <strong>Target (50%)</strong>, and <strong>Backup (25%)</strong> choices calibrated to your AIR <strong>${state.userDetails.rank ? Number(state.userDetails.rank).toLocaleString("en-IN") : "Not Set"}</strong>, Category <strong>${escapeHtml(state.userDetails.category || 'General')}</strong>, and Domicile State <strong>${escapeHtml(state.userDetails.domicile || 'Rajasthan')}</strong>.
            </p>
            <div id="pmSmartBuilderPreviewContainer">
              <!-- Dynamically rendered preview table -->
            </div>
          </div>
          <div class="pm-modal-footer" style="justify-content:space-between; flex-wrap:wrap; gap:10px;">
            <div style="font-size:12px; color:var(--pm-text-muted);">
              <i class="fas fa-shield-alt"></i> Your existing choices will never be overwritten without your explicit consent.
            </div>
            <div style="display:flex; gap:8px;">
              <button type="button" class="pm-btn pm-btn-outline" onclick="window.pmCloseSmartBuilderModal()">Cancel</button>
              <button type="button" class="pm-btn pm-btn-gold" onclick="window.pmApplySmartSuggestions('merge')">
                <i class="fas fa-plus-circle"></i> Add to Current List
              </button>
              <button type="button" class="pm-btn pm-btn-purple" onclick="window.pmApplySmartSuggestions('replace')">
                <i class="fas fa-sync-alt"></i> Replace Entire List
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- 4. Auto-Generate Preference List Wizard Modal -->
      <div class="pm-modal-overlay" id="pmAutoGenerateWizardModal" style="display:none;">
        <div class="pm-modal pm-wizard-modal">
          <!-- Wizard Header -->
          <div class="pm-modal-header" style="background:linear-gradient(135deg, #4C1D95, #7B2FF7); color:#FFF; padding:18px 24px;">
            <div style="display:flex; align-items:center; gap:10px;">
              <div style="width:36px; height:36px; border-radius:10px; background:rgba(255,255,255,0.15); display:flex; align-items:center; justify-content:center; font-size:18px; color:var(--pm-gold-vibrant);">
                <i class="fas fa-magic"></i>
              </div>
              <div>
                <h2 class="pm-modal-title" style="color:#FFF; font-size:18px; margin:0;">Auto-Generate Preference List</h2>
                <div style="font-size:11.5px; opacity:0.85; margin-top:2px;">Deterministic admission intelligence calibrated to NEET closing ranks</div>
              </div>
            </div>
            <button class="pm-modal-close" style="color:#FFF;" onclick="window.pmCloseAutoGenerateWizard()">&times;</button>
          </div>

          <!-- Stepper Progress Bar -->
          <div class="pm-wizard-stepper">
            <div class="pm-wizard-step active" id="pmWizStepIndicator1">
              <div class="pm-step-circle">1</div>
              <div class="pm-step-label-group">
                <span class="pm-step-sub">Step 1</span>
                <span class="pm-step-title">NEET Profile</span>
              </div>
            </div>
            <div class="pm-step-connector" id="pmWizConnector1"></div>
            <div class="pm-wizard-step" id="pmWizStepIndicator2">
              <div class="pm-step-circle">2</div>
              <div class="pm-step-label-group">
                <span class="pm-step-sub">Step 2</span>
                <span class="pm-step-title">Preferences</span>
              </div>
            </div>
            <div class="pm-step-connector" id="pmWizConnector2"></div>
            <div class="pm-wizard-step" id="pmWizStepIndicator3">
              <div class="pm-step-circle">3</div>
              <div class="pm-step-label-group">
                <span class="pm-step-sub">Step 3</span>
                <span class="pm-step-title">Review & Apply</span>
              </div>
            </div>
          </div>

          <!-- Wizard Body -->
          <div class="pm-modal-body" style="padding:22px 24px; max-height:64vh; overflow-y:auto;">
            <!-- Step 1: Student Profile Pane -->
            <div class="pm-wizard-pane active" id="pmWizardPane1">
              <div style="background:#FAF5FF; border:1px solid #E9D5FF; border-radius:10px; padding:12px 16px; margin-bottom:18px; font-size:12.5px; color:#581C87; line-height:1.5;">
                <i class="fas fa-info-circle"></i> Provide your NEET credentials to match historical closing cutoffs and verify quota eligibility across All India (15%) and State Quotas (85%).
              </div>

              <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:14px;">
                <div class="pm-form-group">
                  <label class="pm-form-label">NEET Exam Year</label>
                  <select id="pmWizExamYear" class="pm-form-select">
                    <option value="2026" selected>2026 (Upcoming Counselling)</option>
                    <option value="2025">2025 (Reference Year)</option>
                    <option value="2024">2024</option>
                  </select>
                </div>

                <div class="pm-form-group">
                  <label class="pm-form-label">All India Rank (AIR) <span style="color:var(--pm-danger);">*</span></label>
                  <input type="number" id="pmWizRank" class="pm-form-input" min="1" max="1500000" placeholder="e.g. 8450" required>
                  <span style="font-size:11px; color:var(--pm-text-muted);">Required for historical closing cutoff calibration</span>
                </div>

                <div class="pm-form-group">
                  <label class="pm-form-label">NEET Score (0-720) <span style="font-size:11px; color:var(--pm-text-muted);">(Optional)</span></label>
                  <input type="number" id="pmWizScore" class="pm-form-input" min="0" max="720" placeholder="e.g. 635">
                </div>

                <div class="pm-form-group">
                  <label class="pm-form-label">Category</label>
                  <select id="pmWizCategory" class="pm-form-select">
                    <option value="General" selected>General / Open (UR)</option>
                    <option value="OBC">OBC-NCL (Non-Creamy Layer)</option>
                    <option value="EWS">Economically Weaker Section (EWS)</option>
                    <option value="SC">Scheduled Caste (SC)</option>
                    <option value="ST">Scheduled Tribe (ST)</option>
                  </select>
                </div>

                <div class="pm-form-group">
                  <label class="pm-form-label">Category Rank <span style="font-size:11px; color:var(--pm-text-muted);">(Optional)</span></label>
                  <input type="number" id="pmWizCatRank" class="pm-form-input" min="1" placeholder="e.g. 2100">
                </div>

                <div class="pm-form-group">
                  <label class="pm-form-label">Domicile State <span style="color:var(--pm-danger);">*</span></label>
                  <select id="pmWizDomicile" class="pm-form-select">
                    ${ALL_INDIAN_STATES.map(st => `<option value="${st}">${st}</option>`).join('')}
                  </select>
                </div>

                <div class="pm-form-group">
                  <label class="pm-form-label">Target Course</label>
                  <select id="pmWizCourse" class="pm-form-select">
                    <option value="MBBS" selected>MBBS (Medical)</option>
                    <option value="BDS">BDS (Dental)</option>
                    <option value="BAMS">BAMS (Ayurveda)</option>
                    <option value="BHMS">BHMS (Homeopathy)</option>
                  </select>
                </div>

                <div class="pm-form-group">
                  <label class="pm-form-label">Counselling Pathway</label>
                  <select id="pmWizPathway" class="pm-form-select">
                    <option value="All" selected>All Eligible Pathways (AIQ + State Quota)</option>
                    <option value="MCC AIQ 15%">MCC All India Quota (15%) Only</option>
                    <option value="AIIMS / Central">AIIMS & Central Universities Only</option>
                    <option value="State Quota">State 85% Domicile Quota Only</option>
                    <option value="Deemed University">Deemed Universities (100% AIQ)</option>
                  </select>
                </div>
              </div>
            </div>

            <!-- Step 2: Preferences & Constraints Pane -->
            <div class="pm-wizard-pane" id="pmWizardPane2">
              <div class="pm-form-group">
                <div class="pm-form-label">
                  <span>Preferred States</span>
                  <span style="font-size:11px; cursor:pointer; color:var(--pm-purple-vibrant);" onclick="window.pmWizToggleAllStates()">
                    <span id="pmWizAllStatesText">Select All States</span>
                  </span>
                </div>
                <div class="pm-state-tags-container" id="pmWizStateTagsContainer" style="max-height:110px;">
                  <!-- Dynamic states -->
                </div>
              </div>

              <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(240px, 1fr)); gap:14px; margin-top:14px;">
                <div class="pm-form-group">
                  <label class="pm-form-label">Institution Types Allowed</label>
                  <div style="display:flex; flex-direction:column; gap:6px; font-size:12.5px; margin-top:4px;">
                    <label style="cursor:pointer; display:flex; align-items:center; gap:8px;">
                      <input type="checkbox" id="pmWizTypeGovt" checked>
                      <span>Government Colleges (State & AIQ)</span>
                    </label>
                    <label style="cursor:pointer; display:flex; align-items:center; gap:8px;">
                      <input type="checkbox" id="pmWizTypeAiims" checked>
                      <span>AIIMS & Premier Central Institutes</span>
                    </label>
                    <label style="cursor:pointer; display:flex; align-items:center; gap:8px;">
                      <input type="checkbox" id="pmWizTypePrivate" checked>
                      <span>Private Medical Colleges</span>
                    </label>
                    <label style="cursor:pointer; display:flex; align-items:center; gap:8px;">
                      <input type="checkbox" id="pmWizTypeDeemed" checked>
                      <span>Deemed Universities</span>
                    </label>
                  </div>
                </div>

                <div class="pm-form-group">
                  <div class="pm-form-label">
                    <span>Max Annual Tuition Fee</span>
                    <span id="pmWizFeeVal" style="color:var(--pm-purple-primary); font-weight:700;">No Limit (Any Budget)</span>
                  </div>
                  <input type="range" id="pmWizFeeSlider" class="pm-range-slider" min="5000" max="2500000" step="25000" value="2500000" oninput="window.pmWizOnFeeSlider(this.value)">
                  <div class="pm-range-row">
                    <span>₹5K (Govt)</span>
                    <span>₹1L</span>
                    <span>₹5L</span>
                    <span>₹25L+ (Any)</span>
                  </div>
                </div>

                <div class="pm-form-group">
                  <label class="pm-form-label">Rural Service Bond Preference</label>
                  <select id="pmWizBond" class="pm-form-select">
                    <option value="All" selected>Any Bond Term Acceptable</option>
                    <option value="No Bond">No Rural Service Bond Only</option>
                    <option value="1 Year">Max 1 Year Service Bond</option>
                  </select>
                </div>

                <div class="pm-form-group">
                  <label class="pm-form-label">Number of Choices to Generate</label>
                  <select id="pmWizChoiceLimit" class="pm-form-select">
                    <option value="all" selected>Unlimited (All Available Colleges)</option>
                    <option value="15">15 Choices (Essential List)</option>
                    <option value="25">25 Choices (Standard)</option>
                    <option value="35">35 Choices (Balanced Selection)</option>
                    <option value="50">50 Choices (Comprehensive India-Wide)</option>
                    <option value="100">100 Choices (Extended List)</option>
                    <option value="200">200 Choices (Max Coverage)</option>
                  </select>
                </div>
              </div>

              <!-- Choice Ordering Strategy Selector -->
              <div class="pm-form-group" style="margin-top:16px;">
                <label class="pm-form-label">Choice Ordering Strategy</label>
                <div class="pm-strategy-grid">
                  <div class="pm-strategy-card selected" data-strategy="balanced" onclick="window.pmWizSelectStrategy('balanced')">
                    <div class="pm-strategy-card-title"><i class="fas fa-balance-scale"></i> Balanced (Recommended)</div>
                    <div class="pm-strategy-card-desc">25% Dream, 50% Target, 25% Safe Backup. Ensures maximum seat security.</div>
                  </div>
                  <div class="pm-strategy-card" data-strategy="preference_first" onclick="window.pmWizSelectStrategy('preference_first')">
                    <div class="pm-strategy-card-title"><i class="fas fa-home"></i> Domicile & Prestige</div>
                    <div class="pm-strategy-card-desc">Top Domicile colleges & AIIMS first, followed by national institutions.</div>
                  </div>
                  <div class="pm-strategy-card" data-strategy="budget_first" onclick="window.pmWizSelectStrategy('budget_first')">
                    <div class="pm-strategy-card-title"><i class="fas fa-rupee-sign"></i> Budget-First</div>
                    <div class="pm-strategy-card-desc">Lowest tuition fee options sorted first to minimize academic cost.</div>
                  </div>
                  <div class="pm-strategy-card" data-strategy="cutoff_first" onclick="window.pmWizSelectStrategy('cutoff_first')">
                    <div class="pm-strategy-card-title"><i class="fas fa-sort-numeric-down"></i> Cutoff-Calibrated</div>
                    <div class="pm-strategy-card-desc">Strictly ordered from most competitive closing rank to safest.</div>
                  </div>
                </div>
              </div>
            </div>

            <!-- Step 3: Review & Finalize Pane -->
            <div class="pm-wizard-pane" id="pmWizardPane3">
              <!-- Review Summary Metrics -->
              <div class="pm-wizard-metrics" id="pmWizMetricsContainer">
                <!-- Dynamically rendered metrics -->
              </div>

              <!-- Search within generated choices -->
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px; gap:10px;">
                <div class="pm-search-within-wrapper" style="max-width:280px;">
                  <i class="fas fa-search pm-search-within-icon"></i>
                  <input type="text" id="pmWizSearchChoices" class="pm-search-within-input" placeholder="Search generated choices..." oninput="window.pmWizFilterGenerated(this.value)">
                </div>
                <div style="font-size:12px; color:var(--pm-text-muted);">
                  <i class="fas fa-info-circle"></i> Review, remove or modify choices before applying.
                </div>
              </div>

              <!-- Review Table -->
              <div id="pmWizReviewTableContainer" style="overflow-x:auto;">
                <!-- Dynamically rendered table -->
              </div>
            </div>
          </div>

          <!-- Wizard Footer -->
          <div class="pm-wizard-footer">
            <div class="pm-wizard-footer-nav">
              <button type="button" class="pm-btn pm-btn-outline" id="pmWizBackBtn" onclick="window.pmWizBack()" style="display:none;">
                &larr; Back
              </button>
              <button type="button" class="pm-btn pm-btn-outline pm-wiz-cancel-mobile" onclick="window.pmCloseAutoGenerateWizard()">
                Cancel
              </button>
            </div>
            <div class="pm-wizard-footer-actions">
              <button type="button" class="pm-btn pm-btn-outline pm-wiz-cancel-desktop" onclick="window.pmCloseAutoGenerateWizard()">
                Cancel
              </button>
              <button type="button" class="pm-btn pm-btn-purple" id="pmWizContinueBtn" onclick="window.pmWizContinue()">
                Continue &rarr;
              </button>
              <div id="pmWizFinalActions" style="display:none; gap:8px;">
                <button type="button" class="pm-btn pm-btn-gold" onclick="window.pmWizSaveAsNewList()">
                  <i class="fas fa-plus-circle"></i> Save as New List
                </button>
                <button type="button" class="pm-btn pm-btn-purple" onclick="window.pmWizReplaceCurrentList()">
                  <i class="fas fa-sync-alt"></i> Replace Active List
                </button>
              </div>
            </div>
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
      if (window.supabaseClient && window.supabaseClient.auth && !state.authWatcherAttached) {
        state.authWatcherAttached = true;
        window.supabaseClient.auth.getSession().then(({ data }) => {
          if (data && data.session && data.session.user) {
            window._authUser = data.session.user;
            if (!state.userDataPromise || state.userDataPromiseUserId !== window._authUser.id) {
              state.userDataPromiseUserId = window._authUser.id;
              state.userDataPromise = loadUserPreferenceMakerData();
            }
          }
        }).catch(() => {});

        window.supabaseClient.auth.onAuthStateChange((_event, session) => {
          const nextUser = session?.user || null;
          const nextId = nextUser?.id || null;
          if (nextId !== state.userDataPromiseUserId) {
            window._authUser = nextUser;
            state.userDataPromiseUserId = nextId;
            if (nextUser) {
              state.userId = null;
              state.userMobile = null;
              state.activeListId = null;
              state.userDataPromise = loadUserPreferenceMakerData();
            } else {
              state.userId = null;
              state.userMobile = null;
              state.activeListId = null;
              fallbackToLocalStorageMode();
            }
          }
        });
      }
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
    renderFilterChips();
    renderPreferenceBuilder();
    renderInspectorPanel();
    updateToolbarButtons();
  }

  // Active Filter Chips Renderer
  function renderFilterChips() {
    const container = document.getElementById("pmFilterChipsBar");
    if (!container) return;

    const chips = [];

    if (state.filters.search) {
      chips.push({ label: `Search: "${state.filters.search}"`, key: "search" });
    }
    if (state.filters.selectedStates && state.filters.selectedStates.length > 0) {
      chips.push({ label: `States: ${state.filters.selectedStates.length}`, key: "states" });
    }
    if (state.filters.course && state.filters.course !== "All") {
      chips.push({ label: `Course: ${state.filters.course}`, key: "course" });
    }
    if (state.filters.collegeType && state.filters.collegeType !== "All") {
      chips.push({ label: `Type: ${state.filters.collegeType}`, key: "collegeType" });
    }
    if (state.filters.authority && state.filters.authority !== "All") {
      chips.push({ label: `Authority: ${state.filters.authority}`, key: "authority" });
    }
    if (state.filters.bond && state.filters.bond !== "All") {
      chips.push({ label: `Bond: ${state.filters.bond}`, key: "bond" });
    }
    if (state.filters.maxFees) {
      chips.push({ label: `Max Fee: <= ${formatFees(state.filters.maxFees)}`, key: "maxFees" });
    }

    if (chips.length === 0) {
      container.style.display = "none";
      container.innerHTML = "";
      return;
    }

    container.style.display = "flex";
    container.innerHTML = chips.map(chip => `
      <div class="pm-filter-chip">
        <span>${escapeHtml(chip.label)}</span>
        <button type="button" class="pm-filter-chip-remove" onclick="window.pmRemoveFilterChip('${chip.key}')" title="Remove filter">&times;</button>
      </div>
    `).join("") + `
      <span class="pm-filter-clear-all" onclick="window.pmResetFilters()">Clear All</span>
    `;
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
    if (estBudgetEl) {
      estBudgetEl.textContent = (state.preferences || []).length === 0 || !budget.avgFirstYear
        ? "₹0"
        : formatFees(budget.avgFirstYear);
    }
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
    const authority = state.filters.authority;
    const bond = state.filters.bond;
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

      // Authority filter
      if (authority && authority !== "All") {
        const cAuth = detectCounsellingAuthority(col);
        if (cAuth !== authority) return false;
      }

      // Service Bond filter
      if (bond && bond !== "All") {
        const cBond = detectBondTerm(col.bond);
        if (cBond !== bond) return false;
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
            Use the Auto-Generate wizard to create an evidence-backed preference list calibrated to your AIR, category, and budget, or browse the college catalog on the left.
          </p>
          <div style="display:flex; justify-content:center; gap:12px; flex-wrap:wrap;">
            <button type="button" class="pm-btn pm-btn-gold" style="font-size:14px; padding:10px 22px; font-weight:800;" onclick="window.pmOpenAutoGenerateWizard()">
              <i class="fas fa-magic"></i> Auto-Generate List
            </button>
            <button type="button" class="pm-btn pm-btn-outline" onclick="window.pmSwitchMobileTab('discover')">
              <i class="fas fa-search"></i> Browse Catalog
            </button>
          </div>
        </div>
      `;
      return;
    }

    // Filter displayed items if user typed in Search Within Choices
    const q = (state.preferenceSearchQuery || "").trim().toLowerCase();
    let displayItems = items.map((col, originalIndex) => ({ col, originalIndex }));
    if (q) {
      displayItems = displayItems.filter(item => {
        const name = (item.col.name || "").toLowerCase();
        const st = (item.col.state || "").toLowerCase();
        return name.includes(q) || st.includes(q);
      });
    }

    if (displayItems.length === 0) {
      container.innerHTML = `
        <div style="text-align:center; padding:40px 20px; color:var(--pm-text-muted); font-size:13px;">
          <i class="fas fa-search" style="font-size:24px; margin-bottom:8px; opacity:0.5;"></i><br>
          No choices in your list matched "<strong>${escapeHtml(state.preferenceSearchQuery)}</strong>".
          <div style="margin-top:10px;">
            <button class="pm-btn pm-btn-outline" style="font-size:12px; height:32px;" onclick="window.pmOnPreferenceSearch('')">Clear Search</button>
          </div>
        </div>
      `;
      return;
    }

    // Duplicate detection across full list
    const seenIds = new Set();
    const duplicateIds = new Set();
    items.forEach(c => {
      const idKey = String(c.id || c.name);
      if (seenIds.has(idKey)) duplicateIds.add(idKey);
      seenIds.add(idKey);
    });

    const annualBudget = Number(state.userDetails?.annualBudget) || 200000;

    container.innerHTML = displayItems.map(({ col, originalIndex: idx }) => {
      const isPinned = state.pinnedIds.has(String(col.id));
      const fee = Number(col.fees) || 0;
      const isOverBudget = fee > annualBudget;
      const feas = evaluateFeasibility(col, state.userDetails.rank, state.userDetails.category);
      const course = detectCourseType(col.name);
      const authority = detectCounsellingAuthority(col);
      const tier = getChoiceTier(col);
      const isDuplicate = duplicateIds.has(String(col.id || col.name));
      const isSelected = state.selectedPreferenceIds.has(String(col.id));

      return `
        <div class="pm-pref-card ${isPinned ? 'pinned' : ''} ${isOverBudget ? 'over-budget' : ''} ${isSelected ? 'bulk-selected' : ''}" data-id="${col.id}" data-index="${idx}" draggable="${!isPinned}">
          <!-- Bulk Checkbox (if in bulk mode) -->
          ${state.bulkSelectMode ? `
            <input type="checkbox" class="pm-card-checkbox" ${isSelected ? 'checked' : ''} onchange="window.pmToggleSelectCard(${col.id}, this.checked)" title="Select choice for bulk actions">
          ` : ''}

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
              <!-- Tier Badge (Click to toggle Dream / Target / Backup) -->
              <span class="pm-tier-badge pm-tier-${tier}" onclick="window.pmCycleChoiceTier(${col.id})" title="Click to cycle Dream / Target / Backup">
                <i class="fas ${tier === 'dream' ? 'fa-star' : (tier === 'target' ? 'fa-crosshairs' : 'fa-shield-alt')}"></i> ${tier.toUpperCase()}
              </span>

              <!-- Authority Badge -->
              <span class="pm-badge-authority" title="Applicable Counselling Authority">${authority}</span>

              <span class="pm-badge-state"><i class="fas fa-map-marker-alt" style="font-size:9px;"></i> ${escapeHtml(col.state)}</span>
              <span class="pm-badge-fee">${formatFees(col.fees)}</span>
              <span class="pm-badge-state">${course}</span>
              ${formatBondBadge(col.bond)}
              ${feas.status !== 'unknown' ? `<span class="${feas.badgeClass}" title="${feas.text}"><i class="fas ${feas.icon}"></i> ${feas.label}</span>` : ''}
              ${isOverBudget ? `<span class="pm-badge-overbudget" title="Exceeds your annual budget"><i class="fas fa-exclamation-triangle"></i> Over Budget</span>` : ''}
              ${isDuplicate ? `<span class="pm-badge-overbudget" title="Duplicate choice entry"><i class="fas fa-clone"></i> Duplicate</span>` : ''}
            </div>
          </div>

          <!-- Card Action Buttons -->
          <div class="pm-pref-actions">
            <button class="pm-action-btn" onclick="window.pmOpenSwapModal(${idx + 1})" title="Interchange / Swap #${idx + 1} with another position">
              <i class="fas fa-exchange-alt"></i>
            </button>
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
      <div class="pm-budget-breakdown-card">
        <h4 style="font-size:13px; font-weight:800; color:var(--pm-purple-dark); margin:0 0 10px 0;">
          <i class="fas fa-calculator" style="color:var(--pm-gold-vibrant);"></i> Cost Breakdown (Avg per Choice)
        </h4>
        <div class="pm-budget-row">
          <span>1st Year Tuition (Avg):</span>
          <strong>${formatFees(budget.avgFirstYear)}</strong>
        </div>
        <div class="pm-budget-row">
          <span>4.5-Year Course Tuition:</span>
          <strong>${formatFees(budget.avgTuition4Point5)}</strong>
        </div>
        <div class="pm-budget-row">
          <label style="cursor:pointer; display:flex; align-items:center; gap:6px;">
            <input type="checkbox" ${state.hostelIncluded ? 'checked' : ''} onchange="window.pmToggleHostelEstimate(this.checked)">
            <span>Hostel & Mess (~${formatFees(state.hostelAnnualEst || 80000)}/yr)</span>
          </label>
          <span>${formatFees(budget.totalHostelMess)}</span>
        </div>
        <div class="pm-budget-row" style="color:var(--pm-text-muted); font-size:11.5px;">
          <span>Caution Deposit (Refundable):</span>
          <span>${formatFees(budget.cautionDeposit)}</span>
        </div>
        <div class="pm-budget-row">
          <span>Est. Total Course Cost:</span>
          <span style="color:var(--pm-purple-primary); font-weight:800;">${formatFees(budget.avgTotalCourseCost)}</span>
        </div>
      </div>

      <div style="margin-bottom:14px;">
        <div style="display:flex; justify-content:space-between; font-size:12px; font-weight:700;">
          <span>Within Annual Budget (${formatFees(budget.annualBudget)}):</span>
          <span style="color:${budget.percentWithin >= 70 ? 'var(--pm-success)' : 'var(--pm-danger)'};">
            ${budget.withinBudgetCount} / ${budget.count} (${budget.percentWithin}%)
          </span>
        </div>
        <div class="pm-budget-progress-track">
          <div class="pm-budget-progress-fill ${budget.percentWithin < 50 ? 'exceeded' : ''}" style="width:${budget.percentWithin}%;"></div>
        </div>
      </div>

      <div class="pm-form-group">
        <label class="pm-form-label">Adjust Annual Tuition Capacity</label>
        <input type="range" class="pm-range-slider" min="5000" max="1500000" step="10000" value="${budget.annualBudget}" oninput="window.pmUpdateAnnualBudget(this.value)">
      </div>

      <div style="font-size:11px; color:var(--pm-text-muted); line-height:1.5; margin-top:14px; background:#F8FAFC; padding:10px; border-radius:8px; border:1px solid #E2E8F0;">
        <i class="fas fa-info-circle" style="color:var(--pm-purple-vibrant);"></i> <strong>Note:</strong> Caution deposit is refundable upon degree completion and is not a permanent expenditure. Mess & hostel charges vary by room sharing type.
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
  let touchSession = null;
  let autoScrollTimer = null;

  function startAutoScroll(direction, speed) {
    if (autoScrollTimer) return;
    autoScrollTimer = setInterval(() => {
      window.scrollBy({ top: direction * speed, behavior: "instant" });
    }, 16);
  }

  function stopAutoScroll() {
    if (autoScrollTimer) {
      clearInterval(autoScrollTimer);
      autoScrollTimer = null;
    }
  }

  function initDragAndDrop() {
    const cards = document.querySelectorAll(".pm-pref-card[draggable='true']");

    // 1. Desktop HTML5 Drag & Drop
    cards.forEach(card => {
      card.addEventListener("dragstart", function (e) {
        draggedCard = card;
        card.classList.add("dragging");
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", card.getAttribute("data-id"));
      });

      card.addEventListener("dragend", function () {
        card.classList.remove("dragging");
        document.querySelectorAll(".pm-pref-card").forEach(c => {
          c.classList.remove("drag-over", "drag-over-top", "drag-over-bottom");
        });
        draggedCard = null;
      });

      card.addEventListener("dragover", function (e) {
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        if (card !== draggedCard) {
          const rect = card.getBoundingClientRect();
          const isTopHalf = e.clientY < (rect.top + rect.height / 2);
          card.classList.toggle("drag-over-top", isTopHalf);
          card.classList.toggle("drag-over-bottom", !isTopHalf);
        }
      });

      card.addEventListener("dragleave", function () {
        card.classList.remove("drag-over", "drag-over-top", "drag-over-bottom");
      });

      card.addEventListener("drop", async function (e) {
        e.preventDefault();
        const rect = card.getBoundingClientRect();
        const insertAfter = e.clientY >= (rect.top + rect.height / 2);
        card.classList.remove("drag-over", "drag-over-top", "drag-over-bottom");

        if (draggedCard && card !== draggedCard) {
          const fromId = draggedCard.getAttribute("data-id");
          const toId = card.getAttribute("data-id");
          await reorderPreferences(fromId, toId, insertAfter);
        }
      });
    });

    // 2. High-Performance Mobile Touch Drag Engine
    // Triggerable from either the Grip Handle (.pm-drag-handle) or Rank Badge (.pm-pref-number)
    const touchTriggers = document.querySelectorAll(".pm-drag-handle, .pm-pref-number");
    touchTriggers.forEach(trigger => {
      trigger.style.touchAction = "none";

      trigger.addEventListener("touchstart", function (e) {
        const card = trigger.closest(".pm-pref-card");
        if (!card || card.classList.contains("pinned")) return;

        // Clean up any lingering touch drag session
        if (touchSession) {
          cleanupTouchDrag();
        }

        const touch = e.touches[0];
        const rect = card.getBoundingClientRect();

        // Prevent native viewport scrolling when grabbing drag handles
        e.preventDefault();

        // Haptic feedback if supported on device
        if (navigator.vibrate) {
          try { navigator.vibrate(30); } catch (_) { }
        }

        // Create floating ghost clone for 60fps tracking
        const clone = card.cloneNode(true);
        clone.classList.add("pm-touch-drag-clone");
        clone.style.position = "fixed";
        clone.style.left = "0px";
        clone.style.top = "0px";
        clone.style.width = rect.width + "px";
        clone.style.height = rect.height + "px";
        clone.style.margin = "0";
        clone.style.zIndex = "9999999";
        clone.style.pointerEvents = "none";
        clone.style.opacity = "0.95";
        clone.style.boxShadow = "0 18px 40px rgba(76, 29, 149, 0.35)";
        clone.style.border = "2px solid #7B2FF7";
        clone.style.borderRadius = "14px";
        clone.style.background = "#FFFFFF";
        clone.style.transform = `translate3d(${rect.left}px, ${rect.top}px, 0)`;
        clone.style.transition = "none";
        document.body.appendChild(clone);

        card.classList.add("touch-dragging");

        touchSession = {
          card: card,
          fromId: card.getAttribute("data-id"),
          clone: clone,
          offsetX: touch.clientX - rect.left,
          offsetY: touch.clientY - rect.top,
          targetCard: null,
          insertAfter: false
        };

        // Bind global listeners on window with non-passive flag to lock native scroll
        window.addEventListener("touchmove", onGlobalTouchMove, { passive: false });
        window.addEventListener("touchend", onGlobalTouchEnd, { passive: false });
        window.addEventListener("touchcancel", onGlobalTouchCancel, { passive: false });
      }, { passive: false });
    });
  }

  function onGlobalTouchMove(e) {
    if (!touchSession) return;
    e.preventDefault(); // Stop mobile browser from scrolling page instead of dragging

    const touch = e.touches[0];
    const x = touch.clientX - touchSession.offsetX;
    const y = touch.clientY - touchSession.offsetY;

    // Smooth GPU translate3d positioning
    touchSession.clone.style.transform = `translate3d(${x}px, ${y}px, 0)`;

    // Auto-scroll when near top or bottom edges of screen
    const viewportHeight = window.innerHeight;
    const topZone = 110;
    const bottomZone = viewportHeight - 110;

    if (touch.clientY < topZone) {
      const speed = Math.min(18, Math.max(4, (topZone - touch.clientY) * 0.22));
      startAutoScroll(-1, speed);
    } else if (touch.clientY > bottomZone) {
      const speed = Math.min(18, Math.max(4, (touch.clientY - bottomZone) * 0.22));
      startAutoScroll(1, speed);
    } else {
      stopAutoScroll();
    }

    // Identify card beneath finger
    const elUnder = document.elementFromPoint(touch.clientX, touch.clientY);
    const hoverCard = elUnder ? elUnder.closest(".pm-pref-card") : null;

    // Reset previous indicators
    document.querySelectorAll(".pm-pref-card").forEach(c => {
      c.classList.remove("drag-over-top", "drag-over-bottom");
    });

    if (hoverCard && hoverCard !== touchSession.card && !hoverCard.classList.contains("pinned")) {
      const targetRect = hoverCard.getBoundingClientRect();
      const insertAfter = touch.clientY >= (targetRect.top + targetRect.height / 2);
      hoverCard.classList.toggle("drag-over-top", !insertAfter);
      hoverCard.classList.toggle("drag-over-bottom", insertAfter);
      touchSession.targetCard = hoverCard;
      touchSession.insertAfter = insertAfter;
    } else {
      touchSession.targetCard = null;
    }
  }

  async function onGlobalTouchEnd(e) {
    if (!touchSession) return;
    stopAutoScroll();

    const session = touchSession;
    cleanupTouchDrag();

    if (session.targetCard && session.targetCard !== session.card) {
      const toId = session.targetCard.getAttribute("data-id");
      if (session.fromId && toId && session.fromId !== toId) {
        if (navigator.vibrate) {
          try { navigator.vibrate(25); } catch (_) { }
        }
        await reorderPreferences(session.fromId, toId, session.insertAfter);
      }
    }
  }

  function onGlobalTouchCancel() {
    stopAutoScroll();
    cleanupTouchDrag();
  }

  function cleanupTouchDrag() {
    stopAutoScroll();
    window.removeEventListener("touchmove", onGlobalTouchMove);
    window.removeEventListener("touchend", onGlobalTouchEnd);
    window.removeEventListener("touchcancel", onGlobalTouchCancel);

    if (touchSession) {
      if (touchSession.card) {
        touchSession.card.classList.remove("touch-dragging");
      }
      if (touchSession.clone && touchSession.clone.parentNode) {
        touchSession.clone.parentNode.removeChild(touchSession.clone);
      }
      touchSession = null;
    }

    document.querySelectorAll(".pm-pref-card").forEach(c => {
      c.classList.remove("touch-dragging", "drag-over-top", "drag-over-bottom", "drag-over");
    });
  }

  // Reorder Preference Array with precise insertBefore/insertAfter math
  async function reorderPreferences(fromId, toId, insertAfter = false) {
    const fromIdx = state.preferences.findIndex(p => String(p.id) === String(fromId));
    let toIdx = state.preferences.findIndex(p => String(p.id) === String(toId));

    if (fromIdx !== -1 && toIdx !== -1 && fromIdx !== toIdx) {
      pushUndoSnapshot();
      const [item] = state.preferences.splice(fromIdx, 1);
      if (fromIdx < toIdx) {
        toIdx--;
      }
      if (insertAfter) {
        toIdx++;
      }
      state.preferences.splice(toIdx, 0, item);

      renderPreferenceBuilder();
      renderProfileHeader();
      renderInspectorPanel();

      await syncActiveListWithDB();
    }
  }

  // Public Interaction Handlers
  window.pmAddCollege = async function (id) {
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

  window.pmDeletePreference = async function (id) {
    const idx = state.preferences.findIndex(p => Number(p.id) === Number(id));
    if (idx === -1) return;

    pushUndoSnapshot();
    state.preferences.splice(idx, 1);
    state.pinnedIds.delete(String(id));

    renderAllPanels();
    await syncActiveListWithDB();
  };

  window.pmMovePreferenceUp = async function (id) {
    const idx = state.preferences.findIndex(p => Number(p.id) === Number(id));
    if (idx <= 0) return;

    pushUndoSnapshot();
    const temp = state.preferences[idx];
    state.preferences[idx] = state.preferences[idx - 1];
    state.preferences[idx - 1] = temp;

    renderPreferenceBuilder();
    await syncActiveListWithDB();
  };

  window.pmMovePreferenceDown = async function (id) {
    const idx = state.preferences.findIndex(p => Number(p.id) === Number(id));
    if (idx === -1 || idx >= state.preferences.length - 1) return;

    pushUndoSnapshot();
    const temp = state.preferences[idx];
    state.preferences[idx] = state.preferences[idx + 1];
    state.preferences[idx + 1] = temp;

    renderPreferenceBuilder();
    await syncActiveListWithDB();
  };

  window.pmOpenSwapModal = function (prefNum) {
    if (state.preferences.length < 2) {
      alert("Add at least 2 colleges to your preference list to interchange positions.");
      return;
    }

    const modal = document.getElementById("pmSwapModal");
    if (!modal) return;
    if (modal.parentElement !== document.body) {
      document.body.appendChild(modal);
    }

    const total = state.preferences.length;
    const maxLabel = document.getElementById("pmSwapMaxLabel");
    if (maxLabel) maxLabel.textContent = String(total);

    const posAInput = document.getElementById("pmSwapPosA");
    const posBInput = document.getElementById("pmSwapPosB");
    if (posAInput) {
      posAInput.max = String(total);
      posAInput.value = prefNum && prefNum >= 1 && prefNum <= total ? String(prefNum) : "1";
    }
    if (posBInput) {
      posBInput.max = String(total);
      posBInput.value = "";
    }

    const errBox = document.getElementById("pmSwapFormError");
    if (errBox) {
      errBox.style.display = "none";
      errBox.textContent = "";
    }

    window.pmUpdateSwapPreview();
    modal.classList.add("open");
    document.body.style.overflow = "hidden";
    if (posBInput) setTimeout(() => posBInput.focus(), 50);
  };

  window.pmCloseSwapModal = function () {
    const modal = document.getElementById("pmSwapModal");
    if (modal) modal.classList.remove("open");
    document.body.style.overflow = "";
  };

  window.pmUpdateSwapPreview = function () {
    const total = state.preferences.length;
    const posA = Number(document.getElementById("pmSwapPosA")?.value);
    const posB = Number(document.getElementById("pmSwapPosB")?.value);
    const prevA = document.getElementById("pmSwapPreviewA");
    const prevB = document.getElementById("pmSwapPreviewB");

    if (prevA) {
      if (posA >= 1 && posA <= total) {
        prevA.style.color = "#581C87";
        prevA.textContent = `#${posA}: ${state.preferences[posA - 1].name}`;
      } else {
        prevA.style.color = "#94A3B8";
        prevA.textContent = `Enter 1 - ${total}`;
      }
    }

    if (prevB) {
      if (posB >= 1 && posB <= total) {
        prevB.style.color = "#581C87";
        prevB.textContent = `#${posB}: ${state.preferences[posB - 1].name}`;
      } else {
        prevB.style.color = "#94A3B8";
        prevB.textContent = `Enter 1 - ${total}`;
      }
    }
  };

  window.pmConfirmSwap = async function (e) {
    if (e && e.preventDefault) e.preventDefault();

    const total = state.preferences.length;
    const posA = Number(document.getElementById("pmSwapPosA")?.value);
    const posB = Number(document.getElementById("pmSwapPosB")?.value);
    const errBox = document.getElementById("pmSwapFormError");

    const showErr = (msg) => {
      if (errBox) {
        errBox.textContent = msg;
        errBox.style.display = "block";
      } else {
        alert(msg);
      }
    };

    if (!Number.isInteger(posA) || posA < 1 || posA > total) {
      showErr(`Position #A must be between 1 and ${total}.`);
      return;
    }
    if (!Number.isInteger(posB) || posB < 1 || posB > total) {
      showErr(`Position #B must be between 1 and ${total}.`);
      return;
    }
    if (posA === posB) {
      showErr("Please enter two different position numbers to interchange.");
      return;
    }

    pushUndoSnapshot();
    const idxA = posA - 1;
    const idxB = posB - 1;
    const temp = state.preferences[idxA];
    state.preferences[idxA] = state.preferences[idxB];
    state.preferences[idxB] = temp;

    window.pmCloseSwapModal();
    renderAllPanels();
    await syncActiveListWithDB();
  };

  window.pmTogglePinPreference = function (id) {
    const key = String(id);
    if (state.pinnedIds.has(key)) state.pinnedIds.delete(key);
    else state.pinnedIds.add(key);
    renderPreferenceBuilder();
  };

  window.pmBulkAddFiltered = async function () {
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

  window.pmClearAllPreferences = async function () {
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

  window.pmRemoveDuplicates = async function () {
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

  window.pmAddTopRecommended = async function () {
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

  // In-Preference Search Handler
  window.pmOnPreferenceSearch = function (val) {
    state.preferenceSearchQuery = val;
    renderPreferenceBuilder();
  };

  // Bulk Selection Handlers
  window.pmToggleBulkSelectMode = function () {
    state.bulkSelectMode = !state.bulkSelectMode;
    if (!state.bulkSelectMode) {
      state.selectedPreferenceIds.clear();
    }
    const btn = document.getElementById("pmBulkSelectToggleBtn");
    if (btn) btn.classList.toggle("active", state.bulkSelectMode);
    const bulkBar = document.getElementById("pmBulkToolbar");
    if (bulkBar) bulkBar.style.display = state.bulkSelectMode ? "flex" : "none";
    renderPreferenceBuilder();
  };

  window.pmToggleSelectCard = function (id, checked) {
    const sId = String(id);
    if (checked) state.selectedPreferenceIds.add(sId);
    else state.selectedPreferenceIds.delete(sId);
    const countEl = document.getElementById("pmBulkSelectedCount");
    if (countEl) countEl.textContent = state.selectedPreferenceIds.size;
    const card = document.querySelector(`.pm-pref-card[data-id="${id}"]`);
    if (card) card.classList.toggle("bulk-selected", checked);
  };

  window.pmSelectAllCards = function () {
    (state.preferences || []).forEach(c => state.selectedPreferenceIds.add(String(c.id)));
    const countEl = document.getElementById("pmBulkSelectedCount");
    if (countEl) countEl.textContent = state.selectedPreferenceIds.size;
    renderPreferenceBuilder();
  };

  window.pmDeselectAllCards = function () {
    state.selectedPreferenceIds.clear();
    const countEl = document.getElementById("pmBulkSelectedCount");
    if (countEl) countEl.textContent = "0";
    renderPreferenceBuilder();
  };

  window.pmBulkRemoveSelected = async function () {
    if (state.selectedPreferenceIds.size === 0) {
      alert("No choices selected. Please check the boxes of colleges you want to remove.");
      return;
    }
    if (!confirm(`Are you sure you want to remove ${state.selectedPreferenceIds.size} selected choice(s)?`)) {
      return;
    }
    pushUndoSnapshot();
    state.preferences = (state.preferences || []).filter(c => !state.selectedPreferenceIds.has(String(c.id)));
    state.selectedPreferenceIds.clear();
    window.pmToggleBulkSelectMode(); // exit bulk mode
    renderAllPanels();
    await syncActiveListWithDB();
  };

  // Choice Tier Cycling (Dream -> Target -> Backup -> Dream)
  window.pmCycleChoiceTier = function (id) {
    const sId = String(id);
    const col = (state.preferences || []).find(c => String(c.id) === sId);
    if (!col) return;
    const current = getChoiceTier(col);
    const nextMap = { dream: "target", target: "backup", backup: "dream" };
    state.customTiers[sId] = nextMap[current] || "target";
    renderPreferenceBuilder();
  };

  // Toggle Hostel Estimate
  window.pmToggleHostelEstimate = function (checked) {
    state.hostelIncluded = checked;
    renderInspectorPanel();
  };

  // Smart Preference Builder Engine
  let smartSuggestionsCache = [];

  function buildSmartPreferenceList() {
    if (!state.allColleges || state.allColleges.length === 0) return [];

    const student = state.userDetails || {};
    const rank = Number(student.rank) || 0;
    const domicile = (student.domicile || "Rajasthan").trim().toLowerCase();
    const annualBudget = Number(student.annualBudget) || 200000;
    const course = (student.course || "MBBS").toUpperCase();

    // Pool of eligible candidates
    let candidates = state.allColleges.filter(c => {
      const cCourse = detectCourseType(c.name).toUpperCase();
      if (course !== "ALL" && cCourse !== course) return false;
      return true;
    });

    const dreams = [];
    const targets = [];
    const backups = [];

    candidates.forEach(c => {
      const fee = Number(c.fees) || 0;
      const feas = evaluateFeasibility(c, rank, student.category);
      const colState = normalizeState(c.state).toLowerCase();
      const isDomicile = colState === domicile;
      const type = detectCollegeType(c.name, c.fees);

      // Dream choices: AIIMS/Central or ambitious cutoffs
      if (type === "AIIMS / Central" || feas.status === "ambitious") {
        if (dreams.length < 8 && !dreams.some(d => d.college.id === c.id)) {
          dreams.push({
            college: c,
            tier: "dream",
            reason: type === "AIIMS / Central" ? "Premier AIIMS / Central University - High Clinical Prestige" : "Ambitious Top Tier Choice"
          });
        }
      }

      // Target choices: Domicile top colleges or matched cutoffs within reasonable fee
      if ((isDomicile && fee <= annualBudget * 1.5) || feas.status === "target") {
        if (targets.length < 14 && !targets.some(t => t.college.id === c.id)) {
          targets.push({
            college: c,
            tier: "target",
            reason: isDomicile ? `Top State Medical College in Domicile State (${student.domicile})` : "Competitive Target College Matching Your Rank"
          });
        }
      }

      // Backup choices: Safe feasibility and within budget
      if (feas.status === "safe" && fee <= annualBudget) {
        if (backups.length < 8 && !backups.some(b => b.college.id === c.id)) {
          backups.push({
            college: c,
            tier: "backup",
            reason: `Historically Safe Cutoff within Budget (${formatFees(fee)}/yr)`
          });
        }
      }
    });

    // If not enough targets or backups, fill from available candidates
    if (targets.length < 6) {
      candidates.filter(c => Number(c.fees) <= annualBudget).slice(0, 8).forEach(c => {
        if (!targets.some(t => t.college.id === c.id) && !dreams.some(d => d.college.id === c.id)) {
          targets.push({
            college: c,
            tier: "target",
            reason: "Reputed Medical College within Annual Budget"
          });
        }
      });
    }

    if (backups.length < 4) {
      candidates.filter(c => Number(c.fees) <= 100000).slice(0, 6).forEach(c => {
        if (!backups.some(b => b.college.id === c.id)) {
          backups.push({
            college: c,
            tier: "backup",
            reason: "Low-Fee Safe Seat Option"
          });
        }
      });
    }

    // Order: Dream choices first (25%), then Targets (50%), then Backups (25%)
    return [...dreams, ...targets, ...backups];
  }

  window.pmOpenSmartBuilderModal = function () {
    let modal = document.getElementById("pmSmartBuilderModal");
    if (!modal) return;
    if (modal.parentElement !== document.body) {
      document.body.appendChild(modal);
    }

    smartSuggestionsCache = buildSmartPreferenceList();
    const container = document.getElementById("pmSmartBuilderPreviewContainer");
    if (container) {
      if (smartSuggestionsCache.length === 0) {
        container.innerHTML = `
          <div style="text-align:center; padding:30px; color:var(--pm-text-muted);">
            No college suggestions found. Please check your profile rank and budget settings.
          </div>
        `;
      } else {
        container.innerHTML = `
          <div style="margin-bottom:10px; font-weight:700; color:var(--pm-purple-dark); font-size:13px;">
            Previewing ${smartSuggestionsCache.length} Balanced Choices (Dream: ${smartSuggestionsCache.filter(s => s.tier === 'dream').length}, Target: ${smartSuggestionsCache.filter(s => s.tier === 'target').length}, Backup: ${smartSuggestionsCache.filter(s => s.tier === 'backup').length}):
          </div>
          <table class="pm-smart-preview-table">
            <thead>
              <tr>
                <th style="width:30px;">#</th>
                <th>College Name & State</th>
                <th>Tier</th>
                <th>Annual Fee</th>
                <th>Recommendation Reason</th>
              </tr>
            </thead>
            <tbody>
              ${smartSuggestionsCache.map((item, idx) => `
                <tr>
                  <td style="font-weight:700;">${idx + 1}</td>
                  <td>
                    <strong>${escapeHtml(item.college.name)}</strong>
                    <div style="font-size:11px; color:var(--pm-text-muted);">${escapeHtml(item.college.state)} &bull; ${detectCollegeType(item.college.name, item.college.fees)}</div>
                  </td>
                  <td>
                    <span class="pm-tier-badge pm-tier-${item.tier}">
                      ${item.tier.toUpperCase()}
                    </span>
                  </td>
                  <td style="font-weight:700; color:var(--pm-purple-primary);">${formatFees(item.college.fees)}</td>
                  <td style="font-size:11.5px; color:var(--pm-text-secondary);">${escapeHtml(item.reason)}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        `;
      }
    }

    modal.classList.add("open");
    modal.style.display = "flex";
    document.body.style.overflow = "hidden";
  };

  window.pmCloseSmartBuilderModal = function () {
    const modal = document.getElementById("pmSmartBuilderModal");
    if (modal) {
      modal.classList.remove("open");
      modal.style.display = "none";
    }
    document.body.style.overflow = "";
  };

  window.pmApplySmartSuggestions = async function (mode) {
    if (!smartSuggestionsCache || smartSuggestionsCache.length === 0) {
      alert("No suggestions available to apply.");
      return;
    }

    pushUndoSnapshot();

    if (mode === "replace") {
      if (state.preferences.length > 0 && !confirm("This will replace your current preference list with the newly generated draft choices. Proceed?")) {
        return;
      }
      state.preferences = smartSuggestionsCache.map(s => s.college);
      smartSuggestionsCache.forEach(s => {
        state.customTiers[String(s.college.id)] = s.tier;
      });
    } else {
      // Merge
      const existingIds = new Set(state.preferences.map(p => String(p.id)));
      smartSuggestionsCache.forEach(s => {
        if (!existingIds.has(String(s.college.id))) {
          state.preferences.push(s.college);
          state.customTiers[String(s.college.id)] = s.tier;
        }
      });
    }

    window.pmCloseSmartBuilderModal();
    renderAllPanels();
    await syncActiveListWithDB();
  };

  // =========================================================================
  // PRODUCTION AUTO-GENERATE PREFERENCE LIST WIZARD (MULTI-STEP ENGINE)
  // =========================================================================

  const wizardState = {
    currentStep: 1,
    profile: {
      examYear: "2026",
      rank: 0,
      score: 0,
      category: "General",
      catRank: 0,
      domicile: "Rajasthan",
      course: "MBBS",
      pathway: "All"
    },
    constraints: {
      preferredStates: [], // empty = all
      typesAllowed: ["Govt", "AIIMS / Central", "Private", "Deemed University"],
      maxFees: Infinity,
      bondPreference: "All",
      choiceLimit: Infinity,
      orderingStrategy: "balanced"
    },
    generatedChoices: [], // Array of { college, tier, reason, closingRank, fee, isDomicile, isCentral }
    reviewSearchQuery: ""
  };

  // Open the wizard modal and prefill candidate state
  window.pmOpenAutoGenerateWizard = function () {
    let modal = document.getElementById("pmAutoGenerateWizardModal");
    if (!modal) return;
    if (modal.parentElement !== document.body) {
      document.body.appendChild(modal);
    }

    // Prefill from current user details
    const user = state.userDetails || {};
    const rankEl = document.getElementById("pmWizRank");
    if (rankEl) rankEl.value = user.rank && user.rank > 0 ? user.rank : "";

    const scoreEl = document.getElementById("pmWizScore");
    if (scoreEl) scoreEl.value = user.score && user.score > 0 ? user.score : "";

    const catEl = document.getElementById("pmWizCategory");
    if (catEl) catEl.value = user.category || "General";

    const domEl = document.getElementById("pmWizDomicile");
    if (domEl) domEl.value = normalizeState(user.domicile || "Rajasthan");

    const courseEl = document.getElementById("pmWizCourse");
    if (courseEl) courseEl.value = user.course || "MBBS";

    const feeSlider = document.getElementById("pmWizFeeSlider");
    const feeVal = document.getElementById("pmWizFeeVal");
    if (feeSlider) feeSlider.value = 2500000;
    if (feeVal) feeVal.textContent = "No Limit (Any Budget)";

    const limitSelect = document.getElementById("pmWizChoiceLimit");
    if (limitSelect) limitSelect.value = "all";

    // Initial state preferences: empty = All India (no state restriction)
    wizardState.constraints.preferredStates = [];
    renderWizardStateTags();

    // Reset to Step 1
    pmWizGoToStep(1);

    modal.classList.add("open");
    modal.style.display = "flex";
    document.body.style.overflow = "hidden";
  };

  window.pmCloseAutoGenerateWizard = function () {
    const modal = document.getElementById("pmAutoGenerateWizardModal");
    if (modal) {
      modal.classList.remove("open");
      modal.style.display = "none";
    }
    document.body.style.overflow = "";
  };

  // Step Navigator (1 -> 2 -> 3)
  function pmWizGoToStep(stepNum) {
    wizardState.currentStep = stepNum;

    // Update Stepper indicators
    for (let i = 1; i <= 3; i++) {
      const stepEl = document.getElementById(`pmWizStepIndicator${i}`);
      const paneEl = document.getElementById(`pmWizardPane${i}`);
      if (stepEl) {
        stepEl.classList.toggle("active", i === stepNum);
        stepEl.classList.toggle("completed", i < stepNum);
      }
      if (paneEl) {
        paneEl.classList.toggle("active", i === stepNum);
      }
    }

    const conn1 = document.getElementById("pmWizConnector1");
    const conn2 = document.getElementById("pmWizConnector2");
    if (conn1) conn1.classList.toggle("completed", stepNum > 1);
    if (conn2) conn2.classList.toggle("completed", stepNum > 2);

    // Footer buttons visibility
    const backBtn = document.getElementById("pmWizBackBtn");
    const contBtn = document.getElementById("pmWizContinueBtn");
    const finalActions = document.getElementById("pmWizFinalActions");

    if (backBtn) backBtn.style.display = stepNum > 1 ? "inline-block" : "none";
    if (contBtn) {
      contBtn.style.display = stepNum < 3 ? "inline-block" : "none";
      contBtn.innerHTML = stepNum === 2 ? 'Generate Preferences &rarr;' : 'Continue &rarr;';
    }
    if (finalActions) finalActions.style.display = stepNum === 3 ? "flex" : "none";
  }

  window.pmWizBack = function () {
    if (wizardState.currentStep > 1) {
      pmWizGoToStep(wizardState.currentStep - 1);
    }
  };

  window.pmWizContinue = function () {
    if (wizardState.currentStep === 1) {
      // Validate Step 1
      const rankInput = document.getElementById("pmWizRank");
      const rankVal = Number(rankInput ? rankInput.value : 0);
      if (!rankVal || rankVal <= 0 || isNaN(rankVal)) {
        alert("Please enter a valid All India Rank (AIR) to calibrate historical closing cutoffs.");
        if (rankInput) rankInput.focus();
        return;
      }

      wizardState.profile.rank = rankVal;
      wizardState.profile.score = Number(document.getElementById("pmWizScore")?.value) || 0;
      wizardState.profile.category = document.getElementById("pmWizCategory")?.value || "General";
      wizardState.profile.catRank = Number(document.getElementById("pmWizCatRank")?.value) || 0;
      wizardState.profile.domicile = document.getElementById("pmWizDomicile")?.value || "Rajasthan";
      wizardState.profile.course = document.getElementById("pmWizCourse")?.value || "MBBS";
      wizardState.profile.examYear = document.getElementById("pmWizExamYear")?.value || "2026";
      wizardState.profile.pathway = document.getElementById("pmWizPathway")?.value || "All";

      pmWizGoToStep(2);
    } else if (wizardState.currentStep === 2) {
      // Validate Step 2: Types Allowed
      const govt = document.getElementById("pmWizTypeGovt")?.checked;
      const aiims = document.getElementById("pmWizTypeAiims")?.checked;
      const pvt = document.getElementById("pmWizTypePrivate")?.checked;
      const deemed = document.getElementById("pmWizTypeDeemed")?.checked;

      const types = [];
      if (govt) types.push("Govt");
      if (aiims) types.push("AIIMS / Central");
      if (pvt) types.push("Private");
      if (deemed) types.push("Deemed University");

      if (types.length === 0) {
        alert("Please check at least one institution type (e.g. Government or AIIMS).");
        return;
      }

      wizardState.constraints.typesAllowed = types;
      const feeVal = Number(document.getElementById("pmWizFeeSlider")?.value) || 200000;
      wizardState.constraints.maxFees = feeVal >= 2500000 ? Infinity : feeVal;
      wizardState.constraints.bondPreference = document.getElementById("pmWizBond")?.value || "All";
      const rawLimitVal = document.getElementById("pmWizChoiceLimit")?.value;
      wizardState.constraints.choiceLimit = rawLimitVal === "all" ? Infinity : (Number(rawLimitVal) || 35);

      // Run generation engine
      runAutoGenerationEngine();

      // Render Review Step
      renderWizardReviewStep();

      pmWizGoToStep(3);
    }
  };

  // State tags in Step 2
  function renderWizardStateTags() {
    const container = document.getElementById("pmWizStateTagsContainer");
    if (!container) return;

    const selected = wizardState.constraints.preferredStates || [];
    container.innerHTML = ALL_INDIAN_STATES.map(st => {
      const isSel = selected.includes(st);
      return `
        <span class="pm-state-tag ${isSel ? 'selected' : ''}" onclick="window.pmWizToggleState('${escapeHtml(st)}')">
          ${isSel ? '<i class="fas fa-check" style="font-size:9px;"></i>' : ''} ${escapeHtml(st)}
        </span>
      `;
    }).join("");

    const textEl = document.getElementById("pmWizAllStatesText");
    if (textEl) {
      textEl.textContent = selected.length === 0 ? "Select All States" : "Clear All States";
    }
  }

  window.pmWizToggleState = function (st) {
    const arr = wizardState.constraints.preferredStates;
    const idx = arr.indexOf(st);
    if (idx === -1) arr.push(st);
    else arr.splice(idx, 1);
    renderWizardStateTags();
  };

  window.pmWizToggleAllStates = function () {
    if (wizardState.constraints.preferredStates.length === 0) {
      wizardState.constraints.preferredStates = [...ALL_INDIAN_STATES];
    } else {
      wizardState.constraints.preferredStates = [];
    }
    renderWizardStateTags();
  };

  window.pmWizOnFeeSlider = function (val) {
    const num = Number(val);
    const label = document.getElementById("pmWizFeeVal");
    if (label) {
      label.textContent = num >= 2500000 ? "No Limit (Any Budget)" : formatFees(num);
    }
  };

  window.pmWizSelectStrategy = function (stratName) {
    wizardState.constraints.orderingStrategy = stratName;
    document.querySelectorAll(".pm-strategy-card").forEach(c => {
      c.classList.toggle("selected", c.getAttribute("data-strategy") === stratName);
    });
  };

  // Deterministic Recommendation & Cutoff Comparison Engine
  function runAutoGenerationEngine() {
    if (!state.allColleges || state.allColleges.length === 0) {
      wizardState.generatedChoices = [];
      return;
    }

    const { profile, constraints } = wizardState;
    const rank = Number(profile.rank) || 0;
    const cat = profile.category || "General";
    const domicile = normalizeState(profile.domicile || "Rajasthan").toLowerCase();
    const course = (profile.course || "MBBS").toUpperCase();
    const pathway = profile.pathway || "All";
    const preferredStates = (constraints.preferredStates || []).map(s => s.toLowerCase());
    const typesAllowed = constraints.typesAllowed || ["Govt", "AIIMS / Central"];
    const maxFee = constraints.maxFees;
    const bondPref = constraints.bondPreference;
    const rawLimit = constraints.choiceLimit;
    const strategy = constraints.orderingStrategy || "balanced";

    // 1. Initial Filtering by Verified Dimensions
    const pool = state.allColleges.filter(col => {
      // Course matching
      const colCourse = detectCourseType(col.name).toUpperCase();
      if (course !== "ALL" && colCourse !== course) return false;

      // Institution type matching
      const cType = detectCollegeType(col.name, col.fees);
      const matchesType = typesAllowed.some(t => {
        if (t === "Govt" && cType.includes("Govt")) return true;
        if (t === "AIIMS / Central" && cType === "AIIMS / Central") return true;
        if (t === "Private" && cType === "Private") return true;
        if (t === "Deemed University" && cType === "Deemed University") return true;
        return false;
      });
      if (!matchesType) return false;

      // State matching
      if (preferredStates.length > 0) {
        const colState = normalizeState(col.state).toLowerCase();
        if (!preferredStates.includes(colState)) return false;
      }

      // Fee capacity
      if (Number(col.fees) > maxFee) return false;

      // Rural Bond preference
      if (bondPref === "No Bond") {
        if (detectBondTerm(col.bond) !== "No Bond") return false;
      } else if (bondPref === "1 Year") {
        if (detectBondTerm(col.bond) === "2+ Years") return false;
      }

      // Counselling pathway compatibility
      if (pathway !== "All") {
        const auth = detectCounsellingAuthority(col);
        if (auth !== pathway) return false;
      }

      return true;
    });

    // 2. Benchmarking & Evidence-Based Categorization
    const scoredCandidates = pool.map(col => {
      const benchmark = getCutoffBenchmark(col);
      const fee = Number(col.fees) || 0;
      const colState = normalizeState(col.state).toLowerCase();
      const isDomicile = colState === domicile;
      const cType = detectCollegeType(col.name, col.fees);

      // Category adjustment multipliers based on MCC UG historical ratios
      let categoryMultiplier = 1.0;
      if (cat === "OBC") categoryMultiplier = 1.06;
      else if (cat === "EWS") categoryMultiplier = 1.08;
      else if (cat === "SC") categoryMultiplier = 2.25;
      else if (cat === "ST") categoryMultiplier = 3.10;

      const adjustedClosingRank = Math.round(benchmark.closingRankGen * categoryMultiplier);

      // Classification into Dream, Target, Backup
      let tier = "target";
      let reason = "";

      if (cType === "AIIMS / Central" || rank <= adjustedClosingRank * 0.8) {
        tier = "dream";
        reason = cType === "AIIMS / Central"
          ? "Premier Central Institute — Exceptional clinical exposure with nominal fees"
          : "Ambitious Dream Choice with high national cutoff prestige";
      } else if (rank > adjustedClosingRank * 0.8 && rank <= adjustedClosingRank * 1.35) {
        tier = "target";
        reason = isDomicile
          ? `Top Medical College in your Domicile State (${profile.domicile} Quota)`
          : `Competitive Target College strictly matching your NEET rank bracket`;
      } else {
        tier = "backup";
        reason = `Historically Safe Cutoff within your tuition capacity (${formatFees(fee)}/yr)`;
      }

      if (detectBondTerm(col.bond) === "No Bond") {
        reason += " | No Rural Bond";
      }

      return {
        college: col,
        tier,
        reason,
        closingRank: adjustedClosingRank,
        fee,
        isDomicile,
        isCentral: cType === "AIIMS / Central"
      };
    });

    // 3. Strategy Arrangement
    const limit = (rawLimit === Infinity || rawLimit === "all")
      ? scoredCandidates.length
      : (Number(rawLimit) || 35);
    let arranged = [];

    if (strategy === "balanced") {
      const dreams = scoredCandidates.filter(c => c.tier === "dream").sort((a, b) => a.closingRank - b.closingRank);
      const targets = scoredCandidates.filter(c => c.tier === "target").sort((a, b) => Math.abs(a.closingRank - rank) - Math.abs(b.closingRank - rank));
      const backups = scoredCandidates.filter(c => c.tier === "backup").sort((a, b) => a.fee - b.fee);

      if (limit >= scoredCandidates.length) {
        arranged = [...dreams, ...targets, ...backups];
      } else {
        const dreamLimit = Math.max(3, Math.round(limit * 0.25));
        const targetLimit = Math.max(6, Math.round(limit * 0.50));
        const backupLimit = limit - dreamLimit - targetLimit;

        arranged = [
          ...dreams.slice(0, dreamLimit),
          ...targets.slice(0, targetLimit),
          ...backups.slice(0, Math.max(backupLimit, 4))
        ];

        // Fill remaining slots if needed
        if (arranged.length < limit) {
          scoredCandidates.forEach(c => {
            if (!arranged.some(a => a.college.id === c.college.id) && arranged.length < limit) {
              arranged.push(c);
            }
          });
        }
      }
    } else if (strategy === "preference_first") {
      // Domicile state & AIIMS first, then rank sorted
      arranged = scoredCandidates.sort((a, b) => {
        if (a.isCentral !== b.isCentral) return a.isCentral ? -1 : 1;
        if (a.isDomicile !== b.isDomicile) return a.isDomicile ? -1 : 1;
        return a.closingRank - b.closingRank;
      }).slice(0, limit);
    } else if (strategy === "budget_first") {
      // Lowest fees first
      arranged = scoredCandidates.sort((a, b) => a.fee - b.fee).slice(0, limit);
    } else if (strategy === "cutoff_first") {
      // Strict closing rank ascending
      arranged = scoredCandidates.sort((a, b) => a.closingRank - b.closingRank).slice(0, limit);
    }

    wizardState.generatedChoices = arranged;
    wizardState.reviewSearchQuery = "";
  }

  function renderWizardReviewStep() {
    const list = wizardState.generatedChoices || [];
    const metricsContainer = document.getElementById("pmWizMetricsContainer");

    const dreamCount = list.filter(c => c.tier === "dream").length;
    const targetCount = list.filter(c => c.tier === "target").length;
    const backupCount = list.filter(c => c.tier === "backup").length;
    const avgFee = list.length > 0 ? Math.round(list.reduce((sum, c) => sum + c.fee, 0) / list.length) : 0;
    const uniqueStates = new Set(list.map(c => normalizeState(c.college.state))).size;

    if (metricsContainer) {
      metricsContainer.innerHTML = `
        <div class="pm-metric-box">
          <div class="pm-metric-val" style="color:#581C87;">${list.length}</div>
          <div class="pm-metric-lbl">Total Choices</div>
        </div>
        <div class="pm-metric-box">
          <div class="pm-metric-val" style="color:#7E22CE;">${dreamCount}</div>
          <div class="pm-metric-lbl">★ Dream (25%)</div>
        </div>
        <div class="pm-metric-box">
          <div class="pm-metric-val" style="color:#1D4ED8;">${targetCount}</div>
          <div class="pm-metric-lbl">🎯 Target (50%)</div>
        </div>
        <div class="pm-metric-box">
          <div class="pm-metric-val" style="color:#047857;">${backupCount}</div>
          <div class="pm-metric-lbl">🛡️ Backup (25%)</div>
        </div>
        <div class="pm-metric-box">
          <div class="pm-metric-val" style="color:#D97706;">${formatFees(avgFee)}</div>
          <div class="pm-metric-lbl">Avg Annual Fee</div>
        </div>
        <div class="pm-metric-box">
          <div class="pm-metric-val">${uniqueStates}</div>
          <div class="pm-metric-lbl">States Covered</div>
        </div>
      `;
    }

    renderWizardReviewTable();
  }

  function renderWizardReviewTable() {
    const tableContainer = document.getElementById("pmWizReviewTableContainer");
    if (!tableContainer) return;

    const q = (wizardState.reviewSearchQuery || "").trim().toLowerCase();
    let displayList = wizardState.generatedChoices.map((c, originalIndex) => ({ ...c, originalIndex }));

    if (q) {
      displayList = displayList.filter(item => {
        const name = (item.college.name || "").toLowerCase();
        const st = (item.college.state || "").toLowerCase();
        return name.includes(q) || st.includes(q);
      });
    }

    if (displayList.length === 0) {
      tableContainer.innerHTML = `
        <div style="text-align:center; padding:32px 10px; color:var(--pm-text-muted); font-size:13px;">
          No generated choices match "${escapeHtml(wizardState.reviewSearchQuery)}".
        </div>
      `;
      return;
    }

    tableContainer.innerHTML = `
      <table class="pm-smart-preview-table" style="font-size:12px;">
        <thead>
          <tr>
            <th style="width:34px; text-align:center;">#</th>
            <th>College Name & State</th>
            <th style="width:95px;">Classification</th>
            <th style="width:110px;">Annual Fee</th>
            <th style="width:110px;">Cutoff Benchmark</th>
            <th>Why This College Is Included</th>
            <th style="width:40px; text-align:center;">Action</th>
          </tr>
        </thead>
        <tbody>
          ${displayList.map((item, idx) => `
            <tr>
              <td style="font-weight:800; text-align:center; color:var(--pm-purple-primary);">${item.originalIndex + 1}</td>
              <td>
                <div style="font-weight:700; color:#0F172A;">${escapeHtml(item.college.name)}</div>
                <div style="font-size:11px; color:#64748B;">
                  ${escapeHtml(item.college.state)} &bull; ${detectCollegeType(item.college.name, item.college.fees)} &bull; ${detectCourseType(item.college.name)}
                </div>
              </td>
              <td>
                <span class="pm-tier-badge pm-tier-${item.tier}">
                  ${item.tier === 'dream' ? '★ DREAM' : (item.tier === 'target' ? '🎯 TARGET' : '🛡️ BACKUP')}
                </span>
              </td>
              <td style="font-weight:700; color:var(--pm-purple-dark);">${formatFees(item.college.fees)}</td>
              <td style="font-size:11px; color:#475569;">
                AIR ~${item.closingRank.toLocaleString("en-IN")}<br>
                <span style="font-size:10px; color:#94A3B8;">MCC Round 1-3</span>
              </td>
              <td style="font-size:11.5px; color:#475569; line-height:1.4;">${escapeHtml(item.reason)}</td>
              <td style="text-align:center;">
                <button type="button" class="pm-action-btn delete" onclick="window.pmWizRemoveItem(${item.originalIndex})" title="Remove choice from preview">
                  <i class="fas fa-trash-alt"></i>
                </button>
              </td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    `;
  }

  window.pmWizFilterGenerated = function (val) {
    wizardState.reviewSearchQuery = val;
    renderWizardReviewTable();
  };

  window.pmWizRemoveItem = function (index) {
    if (index >= 0 && index < wizardState.generatedChoices.length) {
      wizardState.generatedChoices.splice(index, 1);
      renderWizardReviewStep();
    }
  };

  window.pmWizSaveAsNewList = async function () {
    if (wizardState.generatedChoices.length === 0) {
      alert("No choices to save. Please adjust filters and generate a list.");
      return;
    }

    const defaultName = `Auto-Generated Plan (${wizardState.profile.course})`;
    const name = prompt("Enter a name for your new preference list:", defaultName);
    if (!name || !name.trim()) return;

    const collegesToSave = wizardState.generatedChoices.map(c => c.college);

    try {
      let savedToDb = false;
      if (window.supabaseClient && (state.userId || state.userMobile)) {
        const wizPayload = {
          mobile: state.userMobile,
          list_name: name.trim(),
          colleges: collegesToSave
        };
        if (state.userId) wizPayload.user_id = state.userId;

        const { data, error } = await window.supabaseClient
          .from("preference_maker_lists")
          .insert(wizPayload)
          .select("*")
          .single();

        if (error) {
          const msg = (error.message || "").toLowerCase();
          if (msg.includes("free users") || msg.includes("already used all") || msg.includes("preference list")) {
            console.warn("Legacy DB trigger limit encountered, falling back to local list:", error.message);
          } else {
            throw error;
          }
        } else {
          state.lists.push(data);
          state.activeListId = data.id;
          state.preferences = collegesToSave;
          savedToDb = true;
        }
      }

      if (!savedToDb) {
        const fakeId = Date.now();
        const newList = { id: fakeId, list_name: name.trim(), colleges: collegesToSave };
        state.lists.push(newList);
        state.activeListId = fakeId;
        state.preferences = collegesToSave;
      }

      // Assign custom tiers
      wizardState.generatedChoices.forEach(c => {
        state.customTiers[String(c.college.id)] = c.tier;
      });

      window.pmCloseAutoGenerateWizard();
      updateListSelectorUI();
      renderAllPanels();
      if (savedToDb) {
        await syncActiveListWithDB();
      } else {
        saveToLocalStorage();
      }

      alert(`Success! Created new preference list: "${name.trim()}" with ${collegesToSave.length} balanced choices.`);
    } catch (err) {
      alert("Failed to save as new list: " + err.message);
    }
  };

  window.pmWizReplaceCurrentList = async function () {
    if (wizardState.generatedChoices.length === 0) {
      alert("No choices to save. Please adjust filters and generate a list.");
      return;
    }

    const active = state.lists.find(l => l.id === state.activeListId);
    const activeName = active?.list_name || "Active List";

    const msg = `Are you sure you want to replace all ${state.preferences.length} choices in "${activeName}" with these ${wizardState.generatedChoices.length} generated choices?\n\n(Your previous choices will be preserved in Undo history)`;
    if (!confirm(msg)) {
      return;
    }

    pushUndoSnapshot();

    state.preferences = wizardState.generatedChoices.map(c => c.college);
    wizardState.generatedChoices.forEach(c => {
      state.customTiers[String(c.college.id)] = c.tier;
    });

    window.pmCloseAutoGenerateWizard();
    renderAllPanels();
    await syncActiveListWithDB();

    alert(`Success! Updated "${activeName}" with ${state.preferences.length} generated choices.`);
  };

  // Filter Event Handlers
  window.pmOnSearchChange = function (val) {
    state.filters.search = val;
    renderFilterChips();
    renderCatalogSidebar();
  };

  window.pmToggleStateFilter = function (st) {
    const idx = state.filters.selectedStates.indexOf(st);
    if (idx === -1) state.filters.selectedStates.push(st);
    else state.filters.selectedStates.splice(idx, 1);
    populateStateFilterTags();
    renderFilterChips();
    renderCatalogSidebar();
  };

  window.pmToggleSelectAllStates = function () {
    if (state.filters.selectedStates.length === 0) {
      state.filters.selectedStates = [...ALL_INDIAN_STATES];
    } else {
      state.filters.selectedStates = [];
    }
    populateStateFilterTags();
    renderFilterChips();
    renderCatalogSidebar();
  };

  window.pmOnCourseFilterChange = function (val) {
    state.filters.course = val;
    renderFilterChips();
    renderCatalogSidebar();
  };

  window.pmOnTypeFilterChange = function (val) {
    state.filters.collegeType = val;
    renderFilterChips();
    renderCatalogSidebar();
  };

  window.pmOnAuthorityFilterChange = function (val) {
    state.filters.authority = val;
    renderFilterChips();
    renderCatalogSidebar();
  };

  window.pmOnBondFilterChange = function (val) {
    state.filters.bond = val;
    renderFilterChips();
    renderCatalogSidebar();
  };

  window.pmOnFeeSliderChange = function (val) {
    const num = Number(val);
    const label = document.getElementById("pmFeeSliderVal");
    if (label) {
      label.textContent = num >= 2500000 ? "No Limit" : formatFees(num);
    }
    state.filters.maxFees = num >= 2500000 ? "" : num;
    renderFilterChips();
    renderCatalogSidebar();
  };

  window.pmOnSortChange = function (val) {
    state.filters.sortBy = val;
    renderCatalogSidebar();
  };

  window.pmRemoveFilterChip = function (key) {
    if (key === "search") {
      state.filters.search = "";
      const el = document.getElementById("pmSearchInput");
      if (el) el.value = "";
    } else if (key === "states") {
      state.filters.selectedStates = [];
      populateStateFilterTags();
    } else if (key === "course") {
      state.filters.course = "All";
      const el = document.getElementById("pmCourseFilter");
      if (el) el.value = "All";
    } else if (key === "collegeType") {
      state.filters.collegeType = "All";
      const el = document.getElementById("pmTypeFilter");
      if (el) el.value = "All";
    } else if (key === "authority") {
      state.filters.authority = "All";
      const el = document.getElementById("pmAuthorityFilter");
      if (el) el.value = "All";
    } else if (key === "bond") {
      state.filters.bond = "All";
      const el = document.getElementById("pmBondFilter");
      if (el) el.value = "All";
    } else if (key === "maxFees") {
      state.filters.maxFees = "";
      const el = document.getElementById("pmFeeSlider");
      if (el) el.value = 2500000;
      const valEl = document.getElementById("pmFeeSliderVal");
      if (valEl) valEl.textContent = "No Limit";
    }
    renderFilterChips();
    renderCatalogSidebar();
  };

  window.pmResetFilters = function () {
    state.filters.search = "";
    state.filters.selectedStates = [];
    state.filters.course = "All";
    state.filters.collegeType = "All";
    state.filters.authority = "All";
    state.filters.bond = "All";
    state.filters.maxFees = "";
    state.filters.sortBy = "default";

    const searchInput = document.getElementById("pmSearchInput");
    const courseSelect = document.getElementById("pmCourseFilter");
    const typeSelect = document.getElementById("pmTypeFilter");
    const authSelect = document.getElementById("pmAuthorityFilter");
    const bondSelect = document.getElementById("pmBondFilter");
    const feeSlider = document.getElementById("pmFeeSlider");
    const sortSelect = document.getElementById("pmSortSelect");

    if (searchInput) searchInput.value = "";
    if (courseSelect) courseSelect.value = "All";
    if (typeSelect) typeSelect.value = "All";
    if (authSelect) authSelect.value = "All";
    if (bondSelect) bondSelect.value = "All";
    if (feeSlider) feeSlider.value = 2500000;
    if (sortSelect) sortSelect.value = "default";

    populateStateFilterTags();
    renderFilterChips();
    renderCatalogSidebar();
  };


  // Tab & Mobile Navigation Handlers
  window.pmSwitchInspectorTab = function (tab) {
    state.activeInspectorTab = tab;
    document.querySelectorAll(".pm-tab-btn").forEach(b => {
      b.classList.toggle("active", b.getAttribute("data-tab") === tab);
    });
    renderInspectorPanel();
  };

  window.pmSwitchMobileTab = function (tab) {
    state.mobileTab = tab;
    document.querySelectorAll(".pm-mobile-nav-btn").forEach(b => {
      b.classList.toggle("active", b.getAttribute("data-tab") === tab);
    });

    const workspace = document.querySelector(".pm-workspace");
    if (workspace) workspace.setAttribute("data-active-tab", tab);

    // Smooth scroll to sticky mobile nav or top of workspace on small screens
    const nav = document.querySelector(".pm-mobile-nav");
    if (nav && window.innerWidth <= 1080) {
      const navTop = nav.getBoundingClientRect().top + window.scrollY - 80;
      if (window.scrollY > navTop) {
        window.scrollTo({ top: Math.max(0, navTop), behavior: "smooth" });
      }
    }
  };

  window.pmShowRecommendationsTab = function () {
    window.pmSwitchInspectorTab("recommendations");
  };

  window.pmHighlightOverBudget = function () {
    window.pmSwitchInspectorTab("budget");
  };

  window.pmUpdateAnnualBudget = function (val) {
    if (!state.userDetails) state.userDetails = {};
    state.userDetails.annualBudget = Number(val);
    renderAllPanels();
  };

  // Multi-List Management
  function updateListSelectorUI() {
    const sel = document.getElementById("pmActiveListSelect");
    if (!sel) return;

    sel.innerHTML = (state.lists || []).map(l => {
      const label = l.list_name === "Default List" ? "★ Default List" : (l.list_name || "List #" + l.id);
      return `
      <option value="${l.id}" ${l.id === state.activeListId ? 'selected' : ''}>
        ${escapeHtml(label)}
      </option>
    `;
    }).join("");
  }

  window.pmSwitchActiveList = function (listId) {
    const id = Number(listId);
    const target = state.lists.find(l => l.id === id);
    if (!target) return;

    state.activeListId = id;
    state.preferences = target.colleges || [];
    renderAllPanels();
  };

  window.pmCreateNewList = async function () {
    const name = prompt("Enter a name for your new preference list:", `List #${state.lists.length + 1}`);
    if (!name || !name.trim()) return;

    try {
      if (window.supabaseClient && (state.userId || state.userMobile)) {
        const newPayload = {
          mobile: state.userMobile,
          list_name: name.trim(),
          colleges: []
        };
        if (state.userId) newPayload.user_id = state.userId;

        const { data, error } = await window.supabaseClient
          .from("preference_maker_lists")
          .insert(newPayload)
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

  window.pmDuplicateList = async function () {
    const active = state.lists.find(l => l.id === state.activeListId);
    const name = prompt("Name for duplicated list:", `${active?.list_name || 'List'} (Copy)`);
    if (!name || !name.trim()) return;

    const clonedColleges = JSON.parse(JSON.stringify(state.preferences));

    try {
      if (window.supabaseClient && (state.userId || state.userMobile)) {
        const dupPayload = {
          mobile: state.userMobile,
          list_name: name.trim(),
          colleges: clonedColleges
        };
        if (state.userId) dupPayload.user_id = state.userId;

        const { data, error } = await window.supabaseClient
          .from("preference_maker_lists")
          .insert(dupPayload)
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

  window.pmRenameList = async function () {
    const active = state.lists.find(l => l.id === state.activeListId);
    if (!active) return;
    const name = prompt("Enter new name for list:", active.list_name);
    if (!name || !name.trim()) return;

    active.list_name = name.trim();
    if (window.supabaseClient) {
      let renameQuery = window.supabaseClient
        .from("preference_maker_lists")
        .update({ list_name: name.trim(), updated_at: new Date().toISOString() })
        .eq("id", active.id);
      if (state.userId) renameQuery = renameQuery.eq("user_id", state.userId);
      await renameQuery;
    }
    updateListSelectorUI();
  };

  window.pmDeleteList = async function () {
    if (state.lists.length <= 1) {
      alert("You must keep at least one preference list.");
      return;
    }
    if (!confirm("Are you sure you want to delete this list? This cannot be undone.")) return;

    const deleteId = state.activeListId;
    if (window.supabaseClient) {
      let deleteQuery = window.supabaseClient
        .from("preference_maker_lists")
        .delete()
        .eq("id", deleteId);
      if (state.userId) deleteQuery = deleteQuery.eq("user_id", state.userId);
      await deleteQuery;
    }

    state.lists = state.lists.filter(l => l.id !== deleteId);
    state.activeListId = state.lists[0].id;
    state.preferences = state.lists[0].colleges || [];

    updateListSelectorUI();
    renderAllPanels();
  };

  // College Comparison Engine
  window.pmToggleCompare = function (id) {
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

  window.pmRemoveFromCompare = function (id) {
    state.comparisonList = state.comparisonList.filter(c => Number(c.id) !== Number(id));
    renderInspectorPanel();
    const modal = document.getElementById("pmCompareModal");
    if (modal && modal.classList.contains("open")) window.pmOpenCompareModal();
  };

  window.pmClearCompare = function () {
    state.comparisonList = [];
    renderInspectorPanel();
    window.pmCloseCompareModal();
  };

  window.pmOpenCompareModal = function () {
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

  window.pmCloseCompareModal = function () {
    const modal = document.getElementById("pmCompareModal");
    if (modal) {
      modal.classList.remove("open");
      modal.style.display = "none";
    }
    document.body.style.overflow = "";
  };

  // Modals (Profile & Upgrade)
  window.pmOpenDetailsModal = function () {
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
    const errBox = document.getElementById("pmDetailsFormError");
    if (errBox) {
      errBox.style.display = "none";
      errBox.textContent = "";
    }

    modal.classList.add("open");
    document.body.style.overflow = "hidden";
  };

  window.pmCloseDetailsModal = function () {
    const modal = document.getElementById("pmDetailsModal");
    if (modal) modal.classList.remove("open");
    document.body.style.overflow = "";
  };

  window.pmSaveDetailsForm = async function (e) {
    if (e && e.preventDefault) e.preventDefault();

    const errBox = document.getElementById("pmDetailsFormError");
    const submitBtn = document.getElementById("pmSaveDetailsBtn");
    const showFormError = (msg) => {
      if (errBox) {
        errBox.textContent = msg;
        errBox.style.display = "block";
      } else {
        alert(msg);
      }
    };

    if (errBox) {
      errBox.style.display = "none";
      errBox.textContent = "";
    }

    const name = document.getElementById("pdfName").value.trim();
    const score = Number(document.getElementById("pdfScore").value) || 0;
    const rank = Number(document.getElementById("pdfRank").value) || 0;
    const category = document.getElementById("pdfCategory").value;
    const domicile = document.getElementById("pdfState").value;
    const course = document.getElementById("pdfCourse").value;
    const mobile = document.getElementById("pdfMobileNum").value.trim();
    const annualBudget = Number(document.getElementById("pdfAnnualBudget").value) || 200000;

    if (!name) {
      showFormError("Please enter the candidate's full name.");
      return;
    }
    if (!/^[0-9]{10}$/.test(mobile)) {
      showFormError("Please enter a valid 10-digit mobile number.");
      return;
    }

    const prevMobile = state.userMobile || state.userDetails.mobile || "";
    const authEmail = (window._authUser && window._authUser.email)
      ? window._authUser.email.trim()
      : (state.userDetails.email || "");

    const originalBtnHtml = submitBtn ? submitBtn.innerHTML : "";
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.innerHTML = `<i class="fas fa-spinner fa-spin"></i> Saving...`;
    }

    try {
      // Persist to Supabase backend (preference_maker_users)
      if (window.supabaseClient) {
        const basePayload = {
          name,
          score,
          rank,
          category,
          domicile,
          course,
          mobile,
          annual_budget: annualBudget
        };
        if (authEmail) basePayload.email = authEmail;

        const runSave = async (payload) => {
          let existingRow = null;

          if (authEmail) {
            const { data, error } = await window.supabaseClient
              .from("preference_maker_users")
              .select("id, mobile, email")
              .eq("email", authEmail)
              .maybeSingle();
            if (error) throw error;
            existingRow = data;
          }

          if (!existingRow && (prevMobile || mobile)) {
            const lookupMobile = prevMobile || mobile;
            const { data, error } = await window.supabaseClient
              .from("preference_maker_users")
              .select("id, mobile, email")
              .eq("mobile", lookupMobile)
              .maybeSingle();
            if (error) throw error;
            existingRow = data;
          }

          if (!existingRow && prevMobile && prevMobile !== mobile) {
            const { data, error } = await window.supabaseClient
              .from("preference_maker_users")
              .select("id, mobile, email")
              .eq("mobile", mobile)
              .maybeSingle();
            if (error) throw error;
            existingRow = data;
          }

          if (existingRow) {
            const { data, error } = await window.supabaseClient
              .from("preference_maker_users")
              .update(payload)
              .eq("id", existingRow.id)
              .select("*")
              .single();
            if (error) throw error;
            return data;
          }

          const insertPayload = {
            ...payload,
            email: authEmail || `${mobile}@dcneetcounselling.local`,
            attempts_used: 0,
            max_attempts: 1,
            plan_type: "free",
            payment_status: "unpaid",
            lists_remaining: 0
          };
          const { data, error } = await window.supabaseClient
            .from("preference_maker_users")
            .insert(insertPayload)
            .select("*")
            .single();
          if (error) throw error;
          return data;
        };

        let savedProfile = null;
        try {
          savedProfile = await runSave(basePayload);
        } catch (dbErr) {
          // Graceful fallback if annual_budget column hasn't been migrated yet
          if (dbErr && typeof dbErr.message === "string" && dbErr.message.toLowerCase().includes("annual_budget")) {
            const { annual_budget, ...fallbackPayload } = basePayload;
            savedProfile = await runSave(fallbackPayload);
          } else {
            throw dbErr;
          }
        }
        if (savedProfile && savedProfile.id) {
          state.userId = savedProfile.id;
        }
      }

      state.userMobile = mobile;
      state.userDetails = {
        ...state.userDetails,
        name,
        email: authEmail || state.userDetails.email || "",
        score,
        rank,
        category,
        domicile,
        course,
        mobile,
        annualBudget
      };

      saveUserDetailsToCache();
      state.saveStatus = "saved";
      state.lastSavedTimestamp = new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
      renderSaveStatus();
      window.pmCloseDetailsModal();
      renderAllPanels();
    } catch (err) {
      console.error("Error saving profile details to Supabase:", err);
      const msg = err?.message || "Failed to save profile details. Please try again.";
      showFormError(msg);
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalBtnHtml || "Save Profile Details";
      }
    }
  };

  window.pmOpenUpgradeModal = function () {
    // Tool is completely free & unrestricted for all users
    return;
  };

  window.pmCloseUpgradeModal = function () {
    const modal = document.getElementById("pmUpgradeModal");
    if (modal) modal.classList.remove("open");
  };

  // Premium Upgrade via Razorpay
  window.pmInitiatePremiumUpgrade = async function (customAmount) {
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
        handler: async function (response) {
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
  window.pmExportCSV = function () {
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
  window.pmPrintList = function () {
    window.print();
  };

  // Export 3: Read-Only Share Link
  window.pmGenerateShareLink = function () {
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
  window.pmOpenDownloadModal = async function () {
    await window.pmGeneratePDF();
  };

  window.pmGeneratePDF = async function () {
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
  window.addEventListener("keydown", function (e) {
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
