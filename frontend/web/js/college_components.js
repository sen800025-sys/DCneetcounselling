/**
 * Reusable College Profile Data Display Components
 * Renders structured cards, tables, charts, galleries, ratings, and FAQs.
 * Omits unavailable fields cleanly; never displays verification/source warning labels on public pages.
 */

window.CollegeComponents = (function () {
  'use strict';

  function esc(val) {
    if (val === null || val === undefined) return '';
    var str = String(val);
    if (typeof window.sanitizeHTML === 'function') {
      return window.sanitizeHTML(str);
    }
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeUrl(url) {
    if (!url || typeof url !== 'string') return '';
    var trimmed = url.trim();
    if (/^(https?:\/\/|data:image\/|tel:|mailto:)/i.test(trimmed)) {
      return trimmed;
    }
    return '';
  }

  function formatVal(val, fallback) {
    if (val === null || val === undefined || val === '') return fallback || '';
    return esc(val);
  }

  function formatCurrency(val) {
    if (val === null || val === undefined || val === '') return '';
    if (typeof val === 'number' || /^\d+$/.test(String(val).trim())) {
      return '₹' + Number(val).toLocaleString('en-IN');
    }
    return esc(val);
  }

  function emptyState() {
    return '';
  }

  function asArray(val) {
    if (window.CollegeCatalogueCore && window.CollegeCatalogueCore.normalizeJsonArray) {
      return window.CollegeCatalogueCore.normalizeJsonArray(val);
    }
    if (typeof val === 'string') {
      try {
        val = JSON.parse(val);
      } catch (e) {
        return [];
      }
    }
    if (Array.isArray(val)) return val;
    if (val && Array.isArray(val.rows)) return val.rows;
    if (val && Array.isArray(val.items)) return val.items;
    return [];
  }

  // 1. Courses Cards & Specializations (omits missing fields automatically)
  function renderCoursesAndSpecializations(coursesInfo, specializations) {
    var rows = asArray(coursesInfo);
    var specs = Array.isArray(specializations) ? specializations : [];

    if (!rows.length && !specs.length) return '';

    var hasDoctoral = rows.some(function (c) {
      var lvl = (c && (c.level || c.degree_type)) || '';
      return /doctoral|phd|fellowship/i.test(lvl);
    });
    var superGroupName = hasDoctoral ? 'Super-speciality & Doctoral' : 'Super-speciality';

    var groups = {
      Undergraduate: [],
      Postgraduate: []
    };
    groups[superGroupName] = [];
    groups.Other = [];

    rows.forEach(function (c) {
      if (typeof c === 'string') {
        groups.Other.push({ name: c });
        return;
      }
      var lvl = c.level || c.degree_type || 'Other';
      if (/undergraduate|ug/i.test(lvl)) groups.Undergraduate.push(c);
      else if (/postgraduate|pg/i.test(lvl)) groups.Postgraduate.push(c);
      else if (/super|doctoral|phd|fellowship/i.test(lvl)) groups[superGroupName].push(c);
      else groups.Other.push(c);
    });

    var html = '';
    ['Undergraduate', 'Postgraduate', superGroupName, 'Other'].forEach(function (groupName) {
      var list = groups[groupName];
      if (!list.length) return;
      html +=
        '<div class="ci-course-group">' +
        '  <h3 class="ci-course-group-title">' + esc(groupName) + ' Programmes</h3>' +
        '  <div class="ci-course-cards-grid">' +
        list.map(function (c) {
          var seats = c.intake || c.seats;
          var cardSpecs = Array.isArray(c.specialisations) ? c.specialisations : [];
          return (
            '<div class="ci-course-card">' +
            '  <div class="ci-course-card-head">' +
            '    <span class="ci-course-card-name">' + esc(c.name || c.course || c.title) + '</span>' +
            (c.programmes ? '<span class="ci-pill ci-pill-yellow">' + esc(c.programmes) + '</span>' : '') +
            '  </div>' +
            (c.degree_type ? '<div class="ci-course-card-meta"><strong>Degree:</strong> ' + esc(c.degree_type) + '</div>' : '') +
            (c.duration ? '<div class="ci-course-card-meta"><strong>Duration:</strong> ' + esc(c.duration) + '</div>' : '') +
            (c.entrance_exam ? '<div class="ci-course-card-meta"><strong>Entrance Exam:</strong> ' + esc(c.entrance_exam) + '</div>' : '') +
            (seats ? '<div class="ci-course-card-meta"><strong>Annual Intake:</strong> ' + esc(seats) + '</div>' : '') +
            (c.fees ? '<div class="ci-course-card-meta"><strong>Fees:</strong> ' + esc(c.fees) + '</div>' : '') +
            (c.total_fee ? '<div class="ci-course-card-meta"><strong>Total Fee:</strong> ' + esc(c.total_fee) + '</div>' : '') +
            (c.eligibility ? '<div class="ci-course-card-meta"><strong>Eligibility:</strong> ' + esc(c.eligibility) + '</div>' : '') +
            (cardSpecs.length
              ? '<div class="ci-course-card-meta" style="margin-top:4px;"><strong>Includes:</strong> ' +
                cardSpecs.map(function (s) { return esc(s); }).join(', ') +
                '</div>'
              : '') +
            (c.note ? '<div style="margin-top:4px;font-size:12px;color:#581C87;background:#FAF5FF;padding:6px 8px;border-radius:6px;border:1px solid #E9D5FF;">' + esc(c.note) + '</div>' : '') +
            '</div>'
          );
        }).join('') +
        '  </div>' +
        '</div>';
    });

    if (specs.length) {
      html +=
        '<div class="ci-course-group" style="margin-top:16px;">' +
        '  <h3 class="ci-course-group-title">Specialisations</h3>' +
        '  <div class="ci-spec-wrap">' +
        specs.map(function (sp) {
          var label = typeof sp === 'string' ? sp : (sp.name || sp.title || '');
          return label ? '<span class="ci-pill ci-pill-purple">' + esc(label) + '</span>' : '';
        }).join('') +
        '  </div>' +
        '</div>';
    }

    return html;
  }

  function renderCourseTable(coursesInfo) {
    return renderCoursesAndSpecializations(coursesInfo, []);
  }

  // 2. Seat Information
  function renderSeatMatrixTable(seatInfo) {
    if (!seatInfo || (typeof seatInfo === 'object' && Object.keys(seatInfo).length === 0)) {
      return '';
    }

    var quotas = Array.isArray(seatInfo.quotas) ? seatInfo.quotas : asArray(seatInfo);
    var progCounts = Array.isArray(seatInfo.programme_counts) ? seatInfo.programme_counts : [];
    var html = '';

    if (seatInfo.total_seats || seatInfo.summary) {
      html += '<div class="' + (seatInfo.total_seats && seatInfo.summary ? 'ci-info-grid-2' : '') + '" style="margin-bottom:14px;">';
      if (seatInfo.total_seats) {
        html +=
          '<div class="ci-subcard">' +
          '  <div class="ci-subcard-title">Total MBBS Intake</div>' +
          '  <div class="ci-subcard-val">' + esc(seatInfo.total_seats) + ' Seats</div>' +
          '</div>';
      }
      if (seatInfo.summary) {
        html +=
          '<div class="ci-subcard">' +
          '  <div class="ci-subcard-title">Counselling Seat Distribution</div>' +
          '  <div class="ci-subcard-val" style="font-size:14.5px;">' + esc(seatInfo.summary) + '</div>' +
          '</div>';
      }
      html += '</div>';
    }

    if (seatInfo.campus_note) {
      html +=
        '<div class="ci-subcard" style="margin-bottom:14px;background:#FAF5FF !important;border-color:#E9D5FF;">' +
        '  <div style="font-size:13.5px;color:#3B0764;font-weight:600;">' + esc(seatInfo.campus_note) + '</div>' +
        '</div>';
    }

    if (quotas.length) {
      html +=
        '<div class="ci-table-wrap" style="margin-bottom:16px;"><table class="ci-table">' +
        '<thead><tr><th>Quota</th><th>Counselling Authority</th><th>Seat Share</th></tr></thead>' +
        '<tbody>' +
        quotas.map(function (q) {
          return (
            '<tr>' +
            '<td><strong>' + esc(q.quota || q.course) + '</strong></td>' +
            '<td>' + esc(q.authority || q.category || '--') + '</td>' +
            '<td><strong>' + esc(q.seats || q.count || '--') + '</strong></td>' +
            '</tr>'
          );
        }).join('') +
        '</tbody></table></div>';
    }

    var simpleMatrix = Array.isArray(seatInfo.simple_seat_matrix) ? seatInfo.simple_seat_matrix : [];
    if (simpleMatrix.length) {
      var simpleTitle = seatInfo.seat_matrix_title || 'MBBS Seat Matrix';
      html +=
        '<h3 class="ci-course-group-title">' + esc(simpleTitle) + '</h3>' +
        '<div class="ci-table-wrap" style="margin-bottom:16px;"><table class="ci-table">' +
        '<thead><tr><th>Seat Quota</th><th>Number of Seats</th></tr></thead>' +
        '<tbody>' +
        simpleMatrix.map(function (row) {
          var rowStyle = row.is_total ? ' style="background:#FAF5FF;font-weight:700;"' : '';
          return (
            '<tr' + rowStyle + '>' +
            '<td><strong>' + esc(row.quota) + '</strong></td>' +
            '<td><strong>' + esc(row.seats) + '</strong></td>' +
            '</tr>'
          );
        }).join('') +
        '</tbody></table></div>';
    }

    if (progCounts.length) {
      html +=
        '<h3 class="ci-course-group-title">Programme & Campus Overview</h3>' +
        '<div class="ci-table-wrap"><table class="ci-table">' +
        '<thead><tr><th>Programme</th><th>Campus</th><th>Details</th></tr></thead>' +
        '<tbody>' +
        progCounts.map(function (p) {
          return (
            '<tr>' +
            '<td><strong>' + esc(p.programme) + '</strong></td>' +
            '<td>' + esc(p.campus) + '</td>' +
            '<td>' + esc(p.admission) + '</td>' +
            '</tr>'
          );
        }).join('') +
        '</tbody></table></div>';
    }

    // JIPMER-style full seat matrix table (seat_matrix_rows)
    var seatMatrixRows = Array.isArray(seatInfo.seat_matrix_rows) ? seatInfo.seat_matrix_rows : [];
    if (seatMatrixRows.length) {
      var matrixNote = seatInfo.seat_matrix_note || 'JIPMER MBBS Seat Matrix 2026';
      html +=
        '<h3 class="ci-course-group-title" style="margin-top:16px;">' + esc(matrixNote) + '</h3>' +
        '<div class="ci-table-wrap" style="margin-bottom:16px;overflow-x:auto;"><table class="ci-table" style="min-width:600px;">' +
        '<thead>' +
        '<tr>' +
        '<th rowspan="2">Category</th>' +
        '<th colspan="2" style="text-align:center;border-bottom:2px solid #E9D5FF;">JIPMER Karaikal</th>' +
        '<th colspan="2" style="text-align:center;border-bottom:2px solid #E9D5FF;">JIPMER Puducherry</th>' +
        '</tr>' +
        '<tr>' +
        '<th style="font-size:12px;font-weight:600;color:#581C87;">Open State Quota</th>' +
        '<th style="font-size:12px;font-weight:600;color:#D97706;">Internal Puducherry UT Domicile</th>' +
        '<th style="font-size:12px;font-weight:600;color:#581C87;">Open State Quota</th>' +
        '<th style="font-size:12px;font-weight:600;color:#D97706;">Internal Puducherry UT Domicile</th>' +
        '</tr>' +
        '</thead>' +
        '<tbody>' +
        seatMatrixRows.map(function (r) {
          var isTotal = r.category === 'Total seats';
          var tdStyle = isTotal ? ' style="font-weight:700;background:#FAF5FF;"' : '';
          var numStyle = isTotal ? ' style="font-weight:800;color:#581C87;background:#FAF5FF;"' : '';
          return (
            '<tr>' +
            '<td' + tdStyle + '><strong>' + esc(r.category) + '</strong></td>' +
            '<td' + numStyle + '>' + (isTotal ? '<strong>' : '') + esc(r.karaikal_open) + (isTotal ? '</strong>' : '') + '</td>' +
            '<td' + numStyle + '>' + (isTotal ? '<strong>' : '') + esc(r.karaikal_ut) + (isTotal ? '</strong>' : '') + '</td>' +
            '<td' + numStyle + '>' + (isTotal ? '<strong>' : '') + esc(r.puducherry_open) + (isTotal ? '</strong>' : '') + '</td>' +
            '<td' + numStyle + '>' + (isTotal ? '<strong>' : '') + esc(r.puducherry_ut) + (isTotal ? '</strong>' : '') + '</td>' +
            '</tr>'
          );
        }).join('') +
        '</tbody></table></div>';
    }

    // Campus totals summary table
    var campusTotals = Array.isArray(seatInfo.campus_totals) ? seatInfo.campus_totals : [];
    if (campusTotals.length) {
      html +=
        '<div class="ci-table-wrap" style="margin-bottom:16px;"><table class="ci-table">' +
        '<thead><tr><th>Campus</th><th>Total MBBS Seats</th></tr></thead>' +
        '<tbody>' +
        campusTotals.map(function (t) {
          var isGrandTotal = /Total JIPMER/i.test(t.campus);
          var rowStyle = isGrandTotal ? ' style="background:#FAF5FF;"' : '';
          return (
            '<tr' + rowStyle + '>' +
            '<td><strong>' + esc(t.campus) + '</strong></td>' +
            '<td><strong style="' + (isGrandTotal ? 'color:#581C87;font-size:16px;' : '') + '">' + esc(t.total) + '</strong></td>' +
            '</tr>'
          );
        }).join('') +
        '</tbody></table></div>';
    }

    return html;
  }

  // 3. Fee Structure (clean factual cards & tables, separates tuition from hostel)
  function renderFeeTable(feesInfo) {
    if (!feesInfo || (typeof feesInfo === 'object' && Object.keys(feesInfo).length === 0)) {
      return '';
    }

    var tuitionRows = Array.isArray(feesInfo.tuition_rows) ? feesInfo.tuition_rows : asArray(feesInfo);
    var hostelOnetimeRows = Array.isArray(feesInfo.hostel_and_onetime_rows) ? feesInfo.hostel_and_onetime_rows : [];
    var otherCharges = Array.isArray(feesInfo.other_charges) ? feesInfo.other_charges : [];
    var hasTotalFeeCol = tuitionRows.some(function (f) { return Boolean(f.total_fee); });
    var html = '';

    if (feesInfo.mbbs_summary) {
      html +=
        '<div class="ci-subcard" style="margin-bottom:16px;background:#FAF5FF !important;border-color:#E9D5FF;">' +
        '  <div class="ci-subcard-title" style="color:#581C87 !important;">MBBS Course Fee Summary</div>' +
        '  <div class="ci-subcard-val" style="font-size:18px;color:#3B0764 !important;">' + esc(feesInfo.mbbs_summary) + '</div>' +
        '</div>';
    }

    if (tuitionRows.length) {
      html +=
        '<h3 class="ci-course-group-title" style="margin-top:4px;">Course-Wise Tuition & Total Fee</h3>' +
        '<div class="ci-table-wrap" style="margin-bottom:18px;"><table class="ci-table">' +
        '<thead><tr><th>Course</th><th>Tuition Fee</th><th>' + (hasTotalFeeCol ? 'Total Fee' : 'Details') + '</th></tr></thead>' +
        '<tbody>' +
        tuitionRows.map(function (f) {
          var feeText = f.fee || f.reported_fee || (f.annual_fee || f.amount ? formatCurrency(f.annual_fee || f.amount) : '');
          var thirdCol = hasTotalFeeCol ? '<strong>' + esc(f.total_fee || '--') + '</strong>' : '<span style="font-size:13px;color:#475569;">' + esc(f.notes || '') + '</span>';
          return (
            '<tr>' +
            '<td><strong>' + esc(f.course || f.title) + '</strong></td>' +
            '<td><strong>' + esc(feeText) + '</strong></td>' +
            '<td>' + thirdCol + '</td>' +
            '</tr>'
          );
        }).join('') +
        '</tbody></table></div>';
    }

    if (hostelOnetimeRows.length) {
      html +=
        '<h3 class="ci-course-group-title">Hostel & One-Time Fees (Separate from Tuition)</h3>' +
        '<div class="ci-table-wrap" style="margin-bottom:14px;"><table class="ci-table">' +
        '<thead><tr><th>Course</th><th>Hostel Fee</th><th>One-Time Fee</th></tr></thead>' +
        '<tbody>' +
        hostelOnetimeRows.map(function (h) {
          return (
            '<tr>' +
            '<td><strong>' + esc(h.course) + '</strong></td>' +
            '<td><strong>' + esc(h.hostel_fee) + '</strong></td>' +
            '<td><strong>' + esc(h.onetime_fee) + '</strong></td>' +
            '</tr>'
          );
        }).join('') +
        '</tbody></table></div>';
    }

    if (otherCharges.length) {
      html +=
        '<h3 class="ci-course-group-title">Hostel & Other Charges</h3>' +
        '<div class="ci-table-wrap"><table class="ci-table">' +
        '<thead><tr><th>Fee Component</th><th>Amount</th></tr></thead>' +
        '<tbody>' +
        otherCharges.map(function (c) {
          return (
            '<tr>' +
            '<td><strong>' + esc(c.component) + '</strong></td>' +
            '<td><strong>' + esc(c.amount) + '</strong></td>' +
            '</tr>'
          );
        }).join('') +
        '</tbody></table></div>';
    }

    if (feesInfo.fee_note) {
      html += '<p style="font-size:13px;color:#475569;margin:10px 0 0 0;line-height:1.5;">' + esc(feesInfo.fee_note) + '</p>';
    }

    return html;
  }

  // 4. NEET UG Final Closing AIR Comparison + SVG Chart (NO round-wise records, NO warning banners)
  function renderCutoffComparison(cutoffs, selectedQuota, selectedCategory, selectedYear) {
    var rows = Array.isArray(cutoffs) ? cutoffs : [];
    if (!rows.length) return '';

    var availableQuotas = [];
    rows.forEach(function (r) {
      if (r.quota && availableQuotas.indexOf(r.quota) === -1) availableQuotas.push(r.quota);
    });

    var quota = (selectedQuota && availableQuotas.indexOf(selectedQuota) !== -1)
      ? selectedQuota
      : availableQuotas[0];
    var catFilter = selectedCategory || 'All';
    var yearFilter = selectedYear || 'All';

    var filtered = rows.filter(function (r) { return r.quota === quota; });
    if (!filtered.length) return '';

    var allYears = [];
    filtered.forEach(function (r) {
      var y = Number(r.academic_year);
      if (y && allYears.indexOf(y) === -1) allYears.push(y);
    });
    allYears.sort(function (a, b) { return a - b; });
    if (!allYears.length) allYears = [2024, 2025, 2026];

    var visibleYears = yearFilter === 'All'
      ? allYears
      : allYears.filter(function (y) { return String(y) === String(yearFilter); });
    if (!visibleYears.length) visibleYears = allYears;

    var allCats = [];
    filtered.forEach(function (r) {
      if (r.category && allCats.indexOf(r.category) === -1) allCats.push(r.category);
    });
    if (!allCats.length) allCats = ['General', 'OBC', 'EWS', 'SC', 'ST'];
    var categories = catFilter === 'All' ? allCats : allCats.filter(function (c) { return c === catFilter; });

    var map = {};
    filtered.forEach(function (r) {
      map[r.category + '_' + r.academic_year] = r;
    });

    var noteGroups = [];
    filtered.forEach(function (r) {
      var g = r.notes || '';
      if (noteGroups.indexOf(g) === -1) noteGroups.push(g);
    });
    var hasMultiTableGroups = noteGroups.length > 1 && noteGroups.every(function (g) { return Boolean(g); });

    var controlsHtml =
      '<div class="ci-cutoff-controls">' +
      '  <div class="ci-quota-tabs" role="tablist" aria-label="Counselling Quota Selector">' +
      availableQuotas.map(function (q) {
        return '<button type="button" class="ci-quota-tab' + (q === quota ? ' active' : '') + '" data-quota="' + esc(q) + '">' + esc(q) + '</button>';
      }).join('') +
      '  </div>' +
      '  <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">' +
      '    <div style="display:flex;align-items:center;gap:8px;">' +
      '      <label for="ciCutoffYearSelect" style="font-size:12.5px;font-weight:600;color:#475569;">Year:</label>' +
      '      <select id="ciCutoffYearSelect" class="ci-select" style="width:auto;height:36px;min-width:130px;">' +
      '        <option value="All"' + (String(yearFilter) === 'All' ? ' selected' : '') + '>' + (allYears.length > 1 ? allYears[0] + '–' + allYears[allYears.length - 1] : allYears[0]) + '</option>' +
      allYears.map(function (yr) {
        return '<option value="' + yr + '"' + (String(yearFilter) === String(yr) ? ' selected' : '') + '>' + yr + '</option>';
      }).join('') +
      '      </select>' +
      '    </div>' +
      '    <div style="display:flex;align-items:center;gap:8px;">' +
      '      <label for="ciCutoffCatSelect" style="font-size:12.5px;font-weight:600;color:#475569;">Category:</label>' +
      '      <select id="ciCutoffCatSelect" class="ci-select" style="width:auto;height:36px;min-width:130px;">' +
      '        <option value="All"' + (catFilter === 'All' ? ' selected' : '') + '>All Categories</option>' +
      allCats.map(function (cat) {
        return '<option value="' + cat + '"' + (catFilter === cat ? ' selected' : '') + '>' + cat + '</option>';
      }).join('') +
      '      </select>' +
      '    </div>' +
      '  </div>' +
      '</div>';

    function buildCutoffTable(catsToRender) {
      return (
        '<div class="ci-table-wrap"><table class="ci-table">' +
        '<thead><tr>' +
        '<th>Category Allotted</th>' +
        visibleYears.map(function (yr) {
          return '<th' + (yr === 2026 ? ' class="ci-latest-year-col"' : '') + '>' + yr + ' Final Closing AIR</th>';
        }).join('') +
        '</tr></thead>' +
        '<tbody>' +
        catsToRender.map(function (cat) {
          return (
            '<tr>' +
            '<td><strong>' + esc(cat) + '</strong></td>' +
            visibleYears.map(function (yr) {
              var rec = map[cat + '_' + yr];
              var tdCls = yr === 2026 ? ' class="ci-latest-year-col"' : '';
              if (!rec || rec.final_closing_rank === null || rec.final_closing_rank === undefined) {
                return '<td' + tdCls + '><span style="color:#94A3B8;font-weight:600;">-</span></td>';
              }
              return '<td' + tdCls + '><strong>' + Number(rec.final_closing_rank).toLocaleString('en-IN') + '</strong></td>';
            }).join('') +
            '</tr>'
          );
        }).join('') +
        '</tbody></table></div>'
      );
    }

    var tableHtml = '';
    if (hasMultiTableGroups) {
      tableHtml = noteGroups.map(function (groupTitle, gIdx) {
        var groupCats = [];
        filtered.forEach(function (r) {
          if (r.notes === groupTitle && groupCats.indexOf(r.category) === -1) {
            if (catFilter === 'All' || r.category === catFilter) groupCats.push(r.category);
          }
        });
        if (!groupCats.length) return '';
        return (
          '<h3 class="ci-course-group-title" style="margin-top:' + (gIdx === 0 ? '4px' : '18px') + ';">' + esc(groupTitle) + '</h3>' +
          buildCutoffTable(groupCats)
        );
      }).join('');
    } else {
      tableHtml = buildCutoffTable(categories);
    }

    var chartHtml = renderCutoffSvgChart(categories, allYears, map);

    return controlsHtml + tableHtml + chartHtml;
  }

  function renderCutoffSvgChart(categories, years, map) {
    var maxRank = 0;
    categories.forEach(function (cat) {
      years.forEach(function (yr) {
        var rec = map[cat + '_' + yr];
        if (rec && rec.final_closing_rank && rec.final_closing_rank > maxRank) {
          maxRank = rec.final_closing_rank;
        }
      });
    });

    if (maxRank === 0) return '';

    var colors = { 2024: '#94A3B8', 2025: '#F59E0B', 2026: '#7B2FF7' };
    var svgW = 680;
    var svgH = 220;
    var padL = 58;
    var padB = 34;
    var padT = 18;
    var plotW = svgW - padL - 20;
    var plotH = svgH - padT - padB;
    var groupW = plotW / Math.max(1, categories.length);
    var barCount = Math.max(1, years.length);
    var barW = Math.min(26, (groupW - 24) / barCount);

    var barsSvg = '';
    categories.forEach(function (cat, idx) {
      var totalBarsW = barW * barCount + Math.max(0, barCount - 1) * 4;
      var gx = padL + idx * groupW + (groupW - totalBarsW) / 2;
      years.forEach(function (yr, yIdx) {
        var rec = map[cat + '_' + yr];
        var val = rec && rec.final_closing_rank ? rec.final_closing_rank : 0;
        var bh = val > 0 ? Math.max(4, Math.round((val / maxRank) * plotH)) : 0;
        var bx = gx + yIdx * (barW + 4);
        var by = padT + plotH - bh;
        if (val > 0) {
          barsSvg +=
            '<rect x="' + bx + '" y="' + by + '" width="' + barW + '" height="' + bh + '" rx="4" fill="' + colors[yr] + '">' +
            '<title>' + esc(cat) + ' ' + yr + ': AIR ' + val.toLocaleString('en-IN') + '</title>' +
            '</rect>';
        }
      });
      barsSvg +=
        '<text x="' + (padL + idx * groupW + groupW / 2) + '" y="' + (svgH - 10) + '" text-anchor="middle" font-size="12" font-weight="600" fill="#334155">' +
        esc(cat) +
        '</text>';
    });

    var gridSvg = '';
    [0, 0.5, 1].forEach(function (frac) {
      var y = Math.round(padT + plotH * (1 - frac));
      var label = Math.round(maxRank * frac).toLocaleString('en-IN');
      gridSvg +=
        '<line x1="' + padL + '" y1="' + y + '" x2="' + (svgW - 10) + '" y2="' + y + '" stroke="#E2E8F0" stroke-dasharray="3 3" />' +
        '<text x="' + (padL - 8) + '" y="' + (y + 4) + '" text-anchor="end" font-size="10.5" fill="#64748B">' + label + '</text>';
    });

    return (
      '<div class="ci-chart-card">' +
      '  <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">' +
      '    <strong style="font-size:13.5px;color:#3B0764;">NEET UG Final Closing AIR Comparison</strong>' +
      '    <div class="ci-chart-legend" style="margin:0;">' +
      '      <span><span class="ci-legend-dot" style="background:#94A3B8;"></span>2024</span>' +
      '      <span><span class="ci-legend-dot" style="background:#F59E0B;"></span>2025</span>' +
      '      <span><span class="ci-legend-dot" style="background:#7B2FF7;"></span>2026</span>' +
      '    </div>' +
      '  </div>' +
      '  <div style="width:100%;overflow-x:auto;">' +
      '    <svg viewBox="0 0 ' + svgW + ' ' + svgH + '" style="width:100%;min-width:440px;height:auto;display:block;" role="img" aria-label="NEET UG Final Closing AIR Chart">' +
      gridSvg + barsSvg +
      '    </svg>' +
      '  </div>' +
      '</div>'
    );
  }

  function renderCutoffTable(cutoffInfo) {
    var rows = asArray(cutoffInfo);
    if (!rows.length) return '';
    return renderCutoffComparison(rows, rows[0].quota || 'All India Quota (15%)', 'All');
  }

  // 5. Admission Process & Eligibility
  function renderAdmissionProcess(admissionInfo, eligibility) {
    var steps = admissionInfo && Array.isArray(admissionInfo.steps) ? admissionInfo.steps : [];
    var otherProgs = admissionInfo && Array.isArray(admissionInfo.other_programmes) ? admissionInfo.other_programmes : [];
    var docs = eligibility && Array.isArray(eligibility.required_documents) ? eligibility.required_documents : [];

    if (!steps.length && !otherProgs.length && !docs.length) return '';

    var html = '';
    if (steps.length) {
      html +=
        '<h3 class="ci-course-group-title">MBBS Admission Process</h3>' +
        '<div class="ci-stepper">' +
        steps.map(function (s, idx) {
          return (
            '<div class="ci-step-card">' +
            '  <div class="ci-step-num">' + esc(s.step || idx + 1) + '</div>' +
            '  <div><div style="font-weight:700;font-size:14px;color:#0F172A;margin-bottom:3px;">' + esc(s.title) + '</div>' +
            '  <div style="font-size:13px;color:#475569;line-height:1.5;">' + esc(s.detail) + '</div></div>' +
            '</div>'
          );
        }).join('') +
        '</div>';
    }

    if (admissionInfo && (admissionInfo.aiq_instructions || admissionInfo.state_instructions)) {
      html += '<div class="' + (admissionInfo.aiq_instructions && admissionInfo.state_instructions ? 'ci-info-grid-2' : '') + '" style="margin-bottom:18px;">';
      if (admissionInfo.aiq_instructions) {
        html += '<div class="ci-subcard"><div class="ci-subcard-title">All India Quota (MCC)</div><div style="font-size:13.5px;color:#334155;line-height:1.55;">' + esc(admissionInfo.aiq_instructions) + '</div></div>';
      }
      if (admissionInfo.state_instructions) {
        html += '<div class="ci-subcard"><div class="ci-subcard-title">Gujarat State Counselling (ACPUGMEC)</div><div style="font-size:13.5px;color:#334155;line-height:1.55;">' + esc(admissionInfo.state_instructions) + '</div></div>';
      }
      html += '</div>';
    }

    if (otherProgs.length) {
      html += '<div class="ci-info-grid-2" style="margin-bottom:18px;">' +
        otherProgs.map(function (prog) {
          var progSteps = Array.isArray(prog.steps) ? prog.steps : [];
          return (
            '<div class="ci-subcard">' +
            '  <div class="ci-subcard-title">' + esc(prog.title) + '</div>' +
            '  <ul style="margin:8px 0 0 0;padding-left:18px;display:flex;flex-direction:column;gap:6px;font-size:13.5px;color:#334155;">' +
            progSteps.map(function (st) {
              return '<li>' + esc(st) + '</li>';
            }).join('') +
            '  </ul>' +
            '</div>'
          );
        }).join('') +
        '</div>';
    }

    if (eligibility && (eligibility.eligibility_summary || docs.length)) {
      html +=
        '<h3 class="ci-course-group-title">Eligibility & Required Documents</h3>' +
        (eligibility.eligibility_summary ? '<p style="font-size:13.5px;color:#334155;margin:0 0 12px 0;line-height:1.6;">' + esc(eligibility.eligibility_summary) + '</p>' : '') +
        (docs.length
          ? '<ul class="ci-doc-list">' + docs.map(function (d) {
              return '<li><i class="fa-solid fa-file-circle-check" style="color:#581C87;margin-top:2px;"></i><span>' + esc(d) + '</span></li>';
            }).join('') + '</ul>'
          : '');
    }

    return html;
  }

  // 6. Campus Infrastructure & Hostels
  function renderInfrastructureAndHostel(infraInfo, hostelInfo, campusFacilities) {
    var items = infraInfo && Array.isArray(infraInfo.items) ? infraInfo.items : [];
    var facilities = Array.isArray(campusFacilities) ? campusFacilities : [];
    var hasHostel = hostelInfo && typeof hostelInfo === 'object' && Object.keys(hostelInfo).length > 0;

    if (!items.length && !facilities.length && !hasHostel) return '';

    var html = '';
    if (items.length) {
      html +=
        '<div class="ci-info-grid-3" style="margin-bottom:16px;">' +
        items.map(function (it) {
          return (
            '<div class="ci-subcard">' +
            (it.category ? '<div class="ci-subcard-title">' + esc(it.category) + '</div>' : '') +
            '  <div class="ci-subcard-val" style="font-size:15px;margin-bottom:4px;">' + esc(it.name) + '</div>' +
            (it.metric ? '<div style="display:inline-block;margin-bottom:6px;" class="ci-pill ci-pill-purple">' + esc(it.metric) + '</div>' : '') +
            (it.detail ? '<div style="font-size:12.5px;color:#475569;line-height:1.45;">' + esc(it.detail) + '</div>' : '') +
            '</div>'
          );
        }).join('') +
        '</div>';
    }

    if (hasHostel) {
      html += '<h3 class="ci-course-group-title">Hostel Details</h3><div class="ci-info-grid-2" style="margin-bottom:14px;">';
      if (hostelInfo.available) {
        html += '<div class="ci-subcard"><div class="ci-subcard-title">Hostels</div><div style="font-size:14px;font-weight:600;color:#0F172A;">' + esc(hostelInfo.available) + '</div></div>';
      }
      if (hostelInfo.capacity) {
        html += '<div class="ci-subcard"><div class="ci-subcard-title">Accommodation Capacity</div><div style="font-size:14px;font-weight:700;color:#581C87;">' + esc(hostelInfo.capacity) + '</div></div>';
      }
      if (hostelInfo.room_types) {
        html += '<div class="ci-subcard"><div class="ci-subcard-title">Room Options</div><div style="font-size:14px;font-weight:600;color:#0F172A;">' + esc(hostelInfo.room_types) + '</div></div>';
      }
      if (hostelInfo.annual_fee) {
        html += '<div class="ci-subcard"><div class="ci-subcard-title">Annual Hostel Fee</div><div style="font-size:14px;font-weight:700;color:#581C87;">' + formatCurrency(hostelInfo.annual_fee) + ' per year</div></div>';
      }
      if (hostelInfo.fee_summary) {
        html += '<div class="ci-subcard"><div class="ci-subcard-title">Course-Wise Hostel Fees</div><div style="font-size:13.5px;font-weight:600;color:#0F172A;">' + esc(hostelInfo.fee_summary) + '</div></div>';
      }
      if (hostelInfo.deposit) {
        html += '<div class="ci-subcard"><div class="ci-subcard-title">Hostel Deposit</div><div style="font-size:14px;font-weight:700;color:#0F172A;">' + esc(hostelInfo.deposit) + '</div></div>';
      }
      html += '</div>';
      if (hostelInfo.notes) {
        html += '<p style="font-size:13.5px;color:#475569;margin:0 0 12px 0;">' + esc(hostelInfo.notes) + '</p>';
      }
    }

    if (facilities.length && !items.length) {
      html += '<div class="ci-spec-wrap">' + facilities.map(function (f) {
        return '<span class="ci-pill ci-pill-muted"><i class="fa-solid fa-check" style="color:#16A34A;"></i> ' + esc(typeof f === 'string' ? f : f.name) + '</span>';
      }).join('') + '</div>';
    }

    return html;
  }

  // 7. Hospital Info Cards (omits missing fields cleanly)
  function renderHospitalCards(hospitalInfo) {
    if (!hospitalInfo || typeof hospitalInfo !== 'object' || Object.keys(hospitalInfo).length === 0) {
      return '';
    }

    var html = '';
    if (hospitalInfo.overview) {
      html += '<p style="font-size:14.5px;color:#334155;line-height:1.65;margin:0 0 14px 0;">' + esc(hospitalInfo.overview) + '</p>';
    }

    var cards = [
      { label: 'Associated Hospital', val: hospitalInfo.hospital_name },
      { label: 'Hospital Address', val: hospitalInfo.address },
      { label: 'Bed Capacity', val: hospitalInfo.bed_count },
      { label: 'Hospital Blocks', val: hospitalInfo.blocks_count },
      { label: 'Outpatient Visits', val: hospitalInfo.outpatient_visits },
      { label: 'Inpatient Admissions', val: hospitalInfo.inpatient_admissions },
      { label: 'Emergency Services', val: hospitalInfo.emergency_services },
      { label: 'OPD & Diagnostic Facilities', val: hospitalInfo.opd_facilities },
      { label: 'Clinical Exposure & Training', val: hospitalInfo.clinical_training || hospitalInfo.patient_exposure }
    ].filter(function (i) { return i.val !== null && i.val !== undefined && i.val !== ''; });

    if (cards.length) {
      html += '<div class="ci-info-grid-2">' +
        cards.map(function (i) {
          return '<div class="ci-subcard"><div class="ci-subcard-title">' + esc(i.label) + '</div><div style="font-size:14px;font-weight:500;color:#0F172A;line-height:1.5;">' + esc(i.val) + '</div></div>';
        }).join('') +
        '</div>';
    }

    if (Array.isArray(hospitalInfo.service_categories) && hospitalInfo.service_categories.length) {
      html +=
        '<h3 class="ci-course-group-title" style="margin-top:16px;">Available Service Categories</h3>' +
        '<div class="ci-spec-wrap">' +
        hospitalInfo.service_categories.map(function (s) {
          return '<span class="ci-pill ci-pill-purple"><i class="fa-solid fa-hospital-user"></i> ' + esc(s) + '</span>';
        }).join('') +
        '</div>';
    }

    if (Array.isArray(hospitalInfo.departments) && hospitalInfo.departments.length) {
      html +=
        '<h3 class="ci-course-group-title" style="margin-top:16px;">Hospital Clinical Departments</h3>' +
        '<div class="ci-spec-wrap">' +
        hospitalInfo.departments.map(function (d) { return '<span class="ci-pill ci-pill-purple">' + esc(d) + '</span>'; }).join('') +
        '</div>';
    }

    return html;
  }

  // 8. Placement & Career Data
  function renderPlacementChart(programmes) {
    if (!programmes || !programmes.length) return '';
    var maxTotal = 0;
    programmes.forEach(function (p) {
      var tot = Number(p.total_students) || 0;
      if (tot > maxTotal) maxTotal = tot;
    });
    if (!maxTotal) return '';

    var svgW = 680;
    var svgH = 220;
    var padL = 48;
    var padB = 34;
    var padT = 18;
    var plotW = svgW - padL - 20;
    var plotH = svgH - padT - padB;
    var groupW = plotW / programmes.length;
    var barW = Math.min(26, (groupW - 22) / 2);

    var barsSvg = '';
    programmes.forEach(function (p, idx) {
      var tot = Number(p.total_students) || 0;
      var pl = Number(p.placed) || 0;
      var gx = padL + idx * groupW + (groupW - barW * 2 - 6) / 2;
      var h1 = tot > 0 ? Math.max(4, Math.round((tot / maxTotal) * plotH)) : 0;
      var h2 = pl > 0 ? Math.max(4, Math.round((pl / maxTotal) * plotH)) : 0;
      barsSvg +=
        '<rect x="' + gx + '" y="' + (padT + plotH - h1) + '" width="' + barW + '" height="' + h1 + '" rx="4" fill="#CBD5E1">' +
        '<title>' + esc(p.programme) + ' Total Students: ' + tot + '</title></rect>' +
        '<rect x="' + (gx + barW + 6) + '" y="' + (padT + plotH - h2) + '" width="' + barW + '" height="' + h2 + '" rx="4" fill="#7B2FF7">' +
        '<title>' + esc(p.programme) + ' Placed: ' + pl + ' (' + esc(p.median_salary) + ')</title></rect>' +
        '<text x="' + (padL + idx * groupW + groupW / 2) + '" y="' + (svgH - 10) + '" text-anchor="middle" font-size="11.5" font-weight="600" fill="#334155">' +
        esc(p.programme) + '</text>';
    });

    var gridSvg = '';
    [0, 0.5, 1].forEach(function (frac) {
      var y = Math.round(padT + plotH * (1 - frac));
      var label = Math.round(maxTotal * frac);
      gridSvg +=
        '<line x1="' + padL + '" y1="' + y + '" x2="' + (svgW - 10) + '" y2="' + y + '" stroke="#E2E8F0" stroke-dasharray="3 3" />' +
        '<text x="' + (padL - 8) + '" y="' + (y + 4) + '" text-anchor="end" font-size="10.5" fill="#64748B">' + label + '</text>';
    });

    return (
      '<div class="ci-chart-card">' +
      '  <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">' +
      '    <strong style="font-size:13.5px;color:#3B0764;">Programme-Wise Placement Comparison (2025)</strong>' +
      '    <div class="ci-chart-legend" style="margin:0;">' +
      '      <span><span class="ci-legend-dot" style="background:#CBD5E1;"></span>Total Students</span>' +
      '      <span><span class="ci-legend-dot" style="background:#7B2FF7;"></span>Placed</span>' +
      '    </div>' +
      '  </div>' +
      '  <div style="width:100%;overflow-x:auto;">' +
      '    <svg viewBox="0 0 ' + svgW + ' ' + svgH + '" style="width:100%;min-width:440px;height:auto;display:block;" role="img" aria-label="Placement Comparison Chart">' +
      gridSvg + barsSvg +
      '    </svg>' +
      '  </div>' +
      '</div>'
    );
  }

  function renderPlacementSection(placementData) {
    if (!placementData || (!Array.isArray(placementData.rows) && !Array.isArray(placementData.programmes) && !placementData.internship_and_careers)) {
      return '';
    }

    var rows = Array.isArray(placementData.rows) ? placementData.rows : [];
    var programmes = Array.isArray(placementData.programmes) ? placementData.programmes : [];
    var html = '';

    if (placementData.label) {
      html += '<h3 class="ci-course-group-title">' + esc(placementData.label) + '</h3>';
    }

    if (programmes.length) {
      html +=
        '<div class="ci-info-grid-3" style="margin-bottom:16px;">' +
        programmes.map(function (p) {
          return (
            '<div class="ci-subcard" style="background:#FAF5FF !important;border-color:#E9D5FF;">' +
            '  <div class="ci-subcard-title" style="color:#581C87 !important;">' + esc(p.programme) + ' Median Salary</div>' +
            '  <div class="ci-subcard-val" style="font-size:20px;color:#3B0764 !important;">' + esc(p.median_salary) + '</div>' +
            '  <div style="font-size:12px;color:#475569;margin-top:4px;">Placed: <strong>' + esc(p.placed) + '</strong> / ' + esc(p.total_students) + '</div>' +
            '</div>'
          );
        }).join('') +
        '</div>' +
        '<div class="ci-table-wrap" style="margin-bottom:16px;"><table class="ci-table">' +
        '<thead><tr><th>Programme</th><th>Total Students</th><th>Placed</th><th>Median Salary</th></tr></thead>' +
        '<tbody>' +
        programmes.map(function (p) {
          return (
            '<tr>' +
            '<td><strong>' + esc(p.programme) + '</strong></td>' +
            '<td>' + esc(p.total_students) + '</td>' +
            '<td><strong>' + esc(p.placed) + '</strong></td>' +
            '<td><strong style="color:#581C87;">' + esc(p.median_salary) + '</strong></td>' +
            '</tr>'
          );
        }).join('') +
        '</tbody></table></div>' +
        renderPlacementChart(programmes);
    }

    if (rows.length) {
      html +=
        '<div class="ci-table-wrap" style="margin-bottom:16px;"><table class="ci-table">' +
        '<thead><tr><th>Academic Year</th><th>Median Salary</th><th>Students Placed</th><th>Placement %</th><th>Higher Studies</th><th>Graduated</th></tr></thead>' +
        '<tbody>' +
        rows.map(function (r) {
          return (
            '<tr>' +
            '<td><strong>' + esc(r.year) + '</strong></td>' +
            '<td><strong>' + esc(r.median_salary) + '</strong></td>' +
            '<td>' + esc(r.students_placed) + '</td>' +
            '<td>' + esc(r.placement_percentage) + '</td>' +
            '<td>' + esc(r.higher_studies) + '</td>' +
            '<td>' + esc(r.students_graduated) + '</td>' +
            '</tr>'
          );
        }).join('') +
        '</tbody></table></div>';
    }

    if (placementData.internship_and_careers) {
      html +=
        '<div class="ci-subcard" style="margin-top:16px;">' +
        '  <div class="ci-subcard-title">Placement & Career Notes</div>' +
        '  <div style="font-size:13.5px;color:#334155;line-height:1.6;">' + esc(placementData.internship_and_careers) + '</div>' +
        '</div>';
    }

    return html;
  }

  // 9. Ranking Cards
  function renderRankingCards(rankingInfo, recognition) {
    var recs = Array.isArray(recognition) ? recognition : [];
    var rankings = asArray(rankingInfo && rankingInfo.rankings ? rankingInfo.rankings : rankingInfo);
    var comparison = rankingInfo && Array.isArray(rankingInfo.comparison) ? rankingInfo.comparison : [];
    var nirfRank = rankingInfo && !Array.isArray(rankingInfo) ? rankingInfo.nirf_rank : null;

    if (!recs.length && !rankings.length && !nirfRank && !comparison.length) return '';

    var html = '<div class="ci-info-grid-3">';
    if (nirfRank) {
      html +=
        '<div class="ci-subcard">' +
        '<div class="ci-subcard-title">NIRF ' + esc(rankingInfo.nirf_category || 'Medical') + (rankingInfo.nirf_year ? ' (' + esc(rankingInfo.nirf_year) + ')' : '') + '</div>' +
        '<div class="ci-subcard-val" style="font-size:22px;color:#581C87;">Rank #' + esc(nirfRank) + '</div>' +
        '</div>';
    }
    rankings.forEach(function (r) {
      if (
        nirfRank &&
        /^nirf$/i.test(r.agency || '') &&
        String(r.category || '') === String(rankingInfo.nirf_category || 'Medical') &&
        String(r.year || '') === String(rankingInfo.nirf_year || '')
      ) {
        return;
      }
      html +=
        '<div class="ci-subcard">' +
        '<div class="ci-subcard-title">' + esc(r.agency || r.body || 'Ranking') + (r.category ? ' • ' + esc(r.category) : '') + (r.year ? ' (' + esc(r.year) + ')' : '') + '</div>' +
        '<div class="ci-subcard-val" style="font-size:20px;color:#581C87;">#' + esc(r.rank || r.value) + '</div>' +
        '</div>';
    });
    html += '</div>';

    if (comparison.length) {
      html +=
        '<div class="ci-subcard" style="margin-top:14px;background:#FAF5FF !important;border-color:#E9D5FF;">' +
        '  <div class="ci-subcard-title" style="color:#581C87 !important;margin-bottom:10px;">Ranking Comparison Summary</div>' +
        '  <div class="ci-table-wrap"><table class="ci-table">' +
        '    <thead><tr><th>Ranking Benchmark</th><th>2024</th><th>Latest (2025 / 2026)</th><th>Trend / Note</th></tr></thead>' +
        '    <tbody>' +
        comparison.map(function (c) {
          return (
            '<tr>' +
            '<td><strong>' + esc(c.label) + '</strong></td>' +
            '<td>' + esc(c.prev || '--') + '</td>' +
            '<td><strong style="color:#581C87;">' + esc(c.current) + '</strong></td>' +
            '<td style="font-size:13px;color:#475569;">' + esc(c.trend || '--') + '</td>' +
            '</tr>'
          );
        }).join('') +
        '    </tbody></table></div>' +
        '</div>';
    }

    if (recs.length) {
      html +=
        '<div style="margin-top:14px;display:flex;flex-wrap:wrap;gap:8px;">' +
        recs.map(function (rec) {
          var label = typeof rec === 'string' ? rec : (rec.name || rec.body || '');
          return label ? '<span class="ci-pill ci-pill-purple"><i class="fa-solid fa-certificate"></i> ' + esc(label) + '</span>' : '';
        }).join('') +
        '</div>';
    }

    return html;
  }

  function renderStarIcons(rating, outOf) {
    var score = Number(rating) || 0;
    var max = Number(outOf) || 5;
    var stars = '';
    for (var i = 1; i <= max; i++) {
      if (score >= i - 0.15) {
        stars += '<i class="fa-solid fa-star" style="color:#F59E0B;"></i>';
      } else if (score >= i - 0.65) {
        stars += '<i class="fa-solid fa-star-half-stroke" style="color:#F59E0B;"></i>';
      } else {
        stars += '<i class="fa-regular fa-star" style="color:#CBD5E1;"></i>';
      }
    }
    return '<span style="display:inline-flex;gap:3px;font-size:13px;" aria-label="' + esc(score + ' out of ' + max + ' stars') + '">' + stars + '</span>';
  }

  // 10. Student Ratings
  function renderReviewRatings(reviewsInfo) {
    var avg = reviewsInfo && !Array.isArray(reviewsInfo) ? reviewsInfo.average_rating : null;
    var totalReviews = reviewsInfo && !Array.isArray(reviewsInfo) ? reviewsInfo.total_reviews : null;
    var decimals = reviewsInfo && typeof reviewsInfo.decimal_places === 'number' ? reviewsInfo.decimal_places : 2;
    var useStarCards = Boolean(reviewsInfo && reviewsInfo.star_cards);
    var params = reviewsInfo && Array.isArray(reviewsInfo.parameters) ? reviewsInfo.parameters : [];
    var items = asArray(reviewsInfo && reviewsInfo.reviews ? reviewsInfo.reviews : reviewsInfo);

    if (!avg && !params.length && !items.length) return '';

    var html = '';
    if (reviewsInfo && reviewsInfo.label) {
      html += '<h3 class="ci-course-group-title">' + esc(reviewsInfo.label) + '</h3>';
    }

    if (avg && totalReviews) {
      html +=
        '<div class="ci-subcard" style="margin-bottom:16px;background:#FAF5FF !important;border-color:#E9D5FF;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;">' +
        '  <div style="display:flex;align-items:center;gap:14px;">' +
        '    <div style="font-size:32px;font-weight:800;color:#581C87;">' + Number(avg).toFixed(decimals) + '<span style="font-size:16px;color:#64748B;">/5</span></div>' +
        '    <div>' +
        '      <div>' + renderStarIcons(avg, 5) + '</div>' +
        '      <div style="font-size:13px;color:#475569;margin-top:3px;">Overall Student Rating' + (totalReviews ? ' • Based on ' + esc(totalReviews) + ' student reviews' : '') + '</div>' +
        '    </div>' +
        '  </div>' +
        '</div>';
    }

    if (params.length && useStarCards) {
      html +=
        '<div class="ci-info-grid-3" style="margin-bottom:14px;">' +
        params.map(function (p) {
          var val = Number(p.rating) || 0;
          var outOf = Number(p.out_of) || 5;
          var pct = Math.max(0, Math.min(100, (val / outOf) * 100));
          return (
            '<div class="ci-subcard">' +
            '  <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">' +
            '    <strong style="font-size:14px;color:#0F172A;">' + esc(p.name) + '</strong>' +
            '    <strong style="font-size:14px;color:#581C87;">' + val.toFixed(decimals) + '/' + outOf + '</strong>' +
            '  </div>' +
            '  <div style="margin-bottom:8px;">' + renderStarIcons(val, outOf) + '</div>' +
            '  <div class="ci-rating-track"><div class="ci-rating-fill" style="width:' + pct + '%;"></div></div>' +
            '</div>'
          );
        }).join('') +
        '</div>';
    } else if (params.length) {
      html +=
        '<div style="display:flex;flex-direction:column;gap:12px;margin-bottom:14px;">' +
        params.map(function (p) {
          var val = Number(p.rating) || 0;
          var pct = Math.max(0, Math.min(100, (val / (Number(p.out_of) || 5)) * 100));
          return (
            '<div class="ci-rating-row">' +
            '  <strong style="color:#0F172A;">' + esc(p.name) + '</strong>' +
            '  <div class="ci-rating-track"><div class="ci-rating-fill" style="width:' + pct + '%;"></div></div>' +
            '  <strong style="text-align:right;color:#581C87;">' + val.toFixed(decimals) + '/' + (p.out_of || 5) + '</strong>' +
            '</div>'
          );
        }).join('') +
        '</div>';
    } else if (avg) {
      html +=
        '<div class="ci-subcard" style="margin-bottom:14px;display:flex;align-items:center;gap:14px;">' +
        '<div style="font-size:28px;font-weight:800;color:#581C87;">' + esc(avg) + ' <span style="font-size:16px;color:#F59E0B;">★</span></div>' +
        '<div style="font-size:13.5px;color:#475569;">Student Rating</div>' +
        '</div>';
    }

    if (items.length) {
      html += '<div class="ci-info-grid-2">' +
        items.map(function (r) {
          return (
            '<div class="ci-subcard">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">' +
            '<strong>' + esc(r.author || 'Student') + '</strong>' +
            (r.rating ? '<span class="ci-pill ci-pill-yellow">★ ' + esc(r.rating) + '</span>' : '') +
            '</div>' +
            '<p style="margin:0;font-size:13.5px;color:#475569;line-height:1.55;">' + esc(r.comment || r.text) + '</p>' +
            '</div>'
          );
        }).join('') + '</div>';
    }

    return html;
  }

  // 11. Faculty & Departments (omits empty members card cleanly)
  function renderFacultyAndDepartments(facultyInfo) {
    if (!facultyInfo || typeof facultyInfo !== 'object' || Object.keys(facultyInfo).length === 0) {
      return '';
    }

    var acad = Array.isArray(facultyInfo.academic_departments) ? facultyInfo.academic_departments : [];
    var clin = Array.isArray(facultyInfo.clinical_departments) ? facultyInfo.clinical_departments : [];
    var members = Array.isArray(facultyInfo.members) ? facultyInfo.members : [];
    if (!acad.length && !clin.length && !members.length) return '';

    var html = '';
    if (acad.length || clin.length) {
      html += '<div class="ci-info-grid-2" style="margin-bottom:16px;">';
      if (acad.length) {
        html +=
          '<div class="ci-subcard">' +
          '<div class="ci-subcard-title">Academic Departments</div>' +
          '<div class="ci-spec-wrap">' + acad.map(function (d) { return '<span class="ci-pill ci-pill-muted">' + esc(d) + '</span>'; }).join('') + '</div>' +
          '</div>';
      }
      if (clin.length) {
        html +=
          '<div class="ci-subcard">' +
          '<div class="ci-subcard-title">Clinical Departments</div>' +
          '<div class="ci-spec-wrap">' + clin.map(function (d) { return '<span class="ci-pill ci-pill-purple">' + esc(d) + '</span>'; }).join('') + '</div>' +
          '</div>';
      }
      html += '</div>';
    }

    if (members.length) {
      html +=
        '<div class="ci-info-grid-3">' +
        members.map(function (m) {
          var photo = safeUrl(m.photo || m.image_url);
          return (
            '<div class="ci-subcard" style="display:flex;gap:12px;align-items:center;">' +
            (photo
              ? '<img src="' + esc(photo) + '" alt="' + esc(m.name || 'Faculty member') + '" style="width:52px;height:52px;border-radius:50%;object-fit:cover;flex-shrink:0;" />'
              : '<div style="width:52px;height:52px;border-radius:50%;background:#FAF5FF;color:#581C87;display:flex;align-items:center;justify-content:center;flex-shrink:0;"><i class="fa-solid fa-user-doctor"></i></div>') +
            '<div><div style="font-weight:700;font-size:14px;color:#0F172A;">' + esc(m.name) + '</div>' +
            (m.designation ? '<div style="font-size:12px;color:#581C87;font-weight:600;">' + esc(m.designation) + '</div>' : '') +
            (m.qualification ? '<div style="font-size:12px;color:#475569;">' + esc(m.qualification) + '</div>' : '') +
            (m.department ? '<div style="font-size:12px;color:#64748B;">' + esc(m.department) + '</div>' : '') +
            '</div></div>'
          );
        }).join('') +
        '</div>';
    }

    return html;
  }

  // 12. Gallery (only renders when images exist)
  function renderGallerySection(galleryInfo, activeCat) {
    var allImages = asArray(galleryInfo).filter(function (img) {
      var u = typeof img === 'string' ? img : (img && (img.url || img.image_url));
      return Boolean(safeUrl(u));
    });
    if (!allImages.length) return '';

    var cat = activeCat || 'All';
    var cats = ['All'];
    allImages.forEach(function (img) {
      var c = (typeof img === 'object' && img.category) ? img.category : 'Campus';
      if (cats.indexOf(c) === -1) cats.push(c);
    });

    var images = allImages.filter(function (img) {
      if (cat === 'All') return true;
      var imgCat = (typeof img === 'object' && img.category) ? img.category : 'Campus';
      return imgCat.toLowerCase() === cat.toLowerCase();
    });

    var tabsHtml = cats.length > 1
      ? '<div class="ci-gallery-tabs">' +
        cats.map(function (c) {
          return '<button type="button" class="ci-gallery-tab' + (c === cat ? ' active' : '') + '" data-gallery-cat="' + esc(c) + '">' + esc(c) + '</button>';
        }).join('') +
        '</div>'
      : '';

    return (
      tabsHtml +
      '<div class="ci-gallery-grid">' +
      images.map(function (img, idx) {
        var url = safeUrl(typeof img === 'string' ? img : (img.url || img.image_url));
        var caption = typeof img === 'object' && img.caption ? img.caption : 'College campus photograph ' + (idx + 1);
        return (
          '<div class="ci-gallery-item" data-lightbox-src="' + esc(url) + '" title="' + esc(caption) + '">' +
          '<img src="' + esc(url) + '" alt="' + esc(caption) + '" loading="lazy" />' +
          '</div>'
        );
      }).join('') +
      '</div>'
    );
  }

  // 13. Pros & Cons
  function renderProsCons(prosCons) {
    var pros = prosCons && Array.isArray(prosCons.pros) ? prosCons.pros : [];
    var cons = prosCons && Array.isArray(prosCons.cons) ? prosCons.cons : [];
    if (!pros.length && !cons.length) return '';
    return (
      '<div class="ci-pros-cons-grid">' +
      (pros.length
        ? '<div class="ci-pros-card">' +
          '  <h3 style="margin:0 0 12px 0;font-size:16px;font-weight:700;color:#166534;display:flex;align-items:center;gap:8px;"><i class="fa-solid fa-circle-check"></i> Advantages</h3>' +
          '  <ul class="ci-pros-cons-list">' + pros.map(function (p) { return '<li><i class="fa-solid fa-check" style="color:#16A34A;margin-top:3px;"></i><span>' + esc(p) + '</span></li>'; }).join('') + '</ul>' +
          '</div>'
        : '') +
      (cons.length
        ? '<div class="ci-cons-card">' +
          '  <h3 style="margin:0 0 12px 0;font-size:16px;font-weight:700;color:#92400E;display:flex;align-items:center;gap:8px;"><i class="fa-solid fa-circle-exclamation"></i> Considerations</h3>' +
          '  <ul class="ci-pros-cons-list">' + cons.map(function (c) { return '<li><i class="fa-solid fa-triangle-exclamation" style="color:#D97706;margin-top:3px;"></i><span>' + esc(c) + '</span></li>'; }).join('') + '</ul>' +
          '</div>'
        : '') +
      '</div>'
    );
  }

  // 14. FAQs
  function renderFaqAccordion(faqInfo) {
    var items = asArray(faqInfo);
    if (!items.length) return '';

    return (
      '<div class="ci-faq-list">' +
      items.map(function (f, idx) {
        return (
          '<div class="ci-faq-item' + (idx === 0 ? ' open' : '') + '">' +
          '<button type="button" class="ci-faq-q">' +
          '<span>' + esc(f.question || f.q) + '</span>' +
          '<i class="fa-solid fa-chevron-down" style="font-size:12px;color:#64748B;"></i>' +
          '</button>' +
          '<div class="ci-faq-a">' + esc(f.answer || f.a) + '</div>' +
          '</div>'
        );
      }).join('') +
      '</div>'
    );
  }

  function renderHostelCards(hostelInfo, campusFacilities) {
    return renderInfrastructureAndHostel({}, hostelInfo, campusFacilities);
  }

  function renderBondStipendCards(bondInfo, stipendInfo) {
    var hasBond = bondInfo && typeof bondInfo === 'object' && Object.keys(bondInfo).length > 0;
    var hasStipend = stipendInfo && typeof stipendInfo === 'object' && Object.keys(stipendInfo).length > 0;
    if (!hasBond && !hasStipend) return '';
    return (
      '<div class="ci-info-grid-2">' +
      (hasBond
        ? '<div class="ci-subcard"><div class="ci-subcard-title">Service Bond</div>' +
          '<div style="font-size:14px;color:#0F172A;line-height:1.55;">' +
          (bondInfo.duration ? '<strong>Duration:</strong> ' + esc(bondInfo.duration) + '<br/>' : '') +
          (bondInfo.penalty ? '<strong>Penalty:</strong> ' + formatCurrency(bondInfo.penalty) : '') +
          '</div></div>'
        : '') +
      (hasStipend
        ? '<div class="ci-subcard"><div class="ci-subcard-title">Stipend</div>' +
          '<div style="font-size:14px;color:#0F172A;">' + (stipendInfo.ug_stipend ? formatCurrency(stipendInfo.ug_stipend) : '') + '</div></div>'
        : '') +
      '</div>'
    );
  }

  return {
    esc: esc,
    safeUrl: safeUrl,
    formatVal: formatVal,
    formatCurrency: formatCurrency,
    emptyState: emptyState,
    asArray: asArray,
    renderCoursesAndSpecializations: renderCoursesAndSpecializations,
    renderCourseTable: renderCourseTable,
    renderSeatMatrixTable: renderSeatMatrixTable,
    renderFeeTable: renderFeeTable,
    renderCutoffComparison: renderCutoffComparison,
    renderCutoffTable: renderCutoffTable,
    renderAdmissionProcess: renderAdmissionProcess,
    renderInfrastructureAndHostel: renderInfrastructureAndHostel,
    renderRankingCards: renderRankingCards,
    renderHospitalCards: renderHospitalCards,
    renderHostelCards: renderHostelCards,
    renderPlacementSection: renderPlacementSection,
    renderBondStipendCards: renderBondStipendCards,
    renderFacultyAndDepartments: renderFacultyAndDepartments,
    renderGallerySection: renderGallerySection,
    renderReviewRatings: renderReviewRatings,
    renderProsCons: renderProsCons,
    renderFaqAccordion: renderFaqAccordion
  };
})();
