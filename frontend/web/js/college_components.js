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

    var groups = {
      Undergraduate: [],
      Postgraduate: [],
      'Super-speciality': [],
      Other: []
    };

    rows.forEach(function (c) {
      if (typeof c === 'string') {
        groups.Other.push({ name: c });
        return;
      }
      var lvl = c.level || c.degree_type || 'Other';
      if (/undergraduate|ug/i.test(lvl)) groups.Undergraduate.push(c);
      else if (/postgraduate|pg/i.test(lvl)) groups.Postgraduate.push(c);
      else if (/super/i.test(lvl)) groups['Super-speciality'].push(c);
      else groups.Other.push(c);
    });

    var html = '';
    ['Undergraduate', 'Postgraduate', 'Super-speciality', 'Other'].forEach(function (groupName) {
      var list = groups[groupName];
      if (!list.length) return;
      html +=
        '<div class="ci-course-group">' +
        '  <h3 class="ci-course-group-title">' + esc(groupName) + ' Programmes</h3>' +
        '  <div class="ci-course-cards-grid">' +
        list.map(function (c) {
          var seats = c.intake || c.seats;
          return (
            '<div class="ci-course-card">' +
            '  <div class="ci-course-card-head">' +
            '    <span class="ci-course-card-name">' + esc(c.name || c.course || c.title) + '</span>' +
            '  </div>' +
            (c.degree_type ? '<div class="ci-course-card-meta"><strong>Degree:</strong> ' + esc(c.degree_type) + '</div>' : '') +
            (c.duration ? '<div class="ci-course-card-meta"><strong>Duration:</strong> ' + esc(c.duration) + '</div>' : '') +
            (seats ? '<div class="ci-course-card-meta"><strong>Annual Intake:</strong> ' + esc(seats) + '</div>' : '') +
            (c.eligibility ? '<div class="ci-course-card-meta"><strong>Eligibility:</strong> ' + esc(c.eligibility) + '</div>' : '') +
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
    var html = '';

    if (seatInfo.total_seats || seatInfo.summary) {
      html += '<div class="ci-info-grid-2" style="margin-bottom:14px;">';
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

    if (quotas.length) {
      html +=
        '<div class="ci-table-wrap"><table class="ci-table">' +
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

    return html;
  }

  // 3. Fee Structure (clean factual cards & tables, no warning labels)
  function renderFeeTable(feesInfo) {
    if (!feesInfo || (typeof feesInfo === 'object' && Object.keys(feesInfo).length === 0)) {
      return '';
    }

    var tuitionRows = Array.isArray(feesInfo.tuition_rows) ? feesInfo.tuition_rows : asArray(feesInfo);
    var otherCharges = Array.isArray(feesInfo.other_charges) ? feesInfo.other_charges : [];
    var html = '';

    if (feesInfo.mbbs_summary) {
      html +=
        '<div class="ci-subcard" style="margin-bottom:16px;background:#FAF5FF !important;border-color:#E9D5FF;">' +
        '  <div class="ci-subcard-title" style="color:#581C87 !important;">MBBS Course Fee Summary</div>' +
        '  <div class="ci-subcard-val" style="font-size:20px;color:#3B0764 !important;">' + esc(feesInfo.mbbs_summary) + '</div>' +
        '</div>';
    }

    if (tuitionRows.length) {
      html +=
        '<h3 class="ci-course-group-title" style="margin-top:4px;">Course-Wise Tuition Fee</h3>' +
        '<div class="ci-table-wrap" style="margin-bottom:16px;"><table class="ci-table">' +
        '<thead><tr><th>Course</th><th>Tuition Fee</th><th>Details</th></tr></thead>' +
        '<tbody>' +
        tuitionRows.map(function (f) {
          var feeText = f.fee || f.reported_fee || (f.annual_fee || f.amount ? formatCurrency(f.annual_fee || f.amount) : '');
          return (
            '<tr>' +
            '<td><strong>' + esc(f.course || f.title) + '</strong></td>' +
            '<td><strong>' + esc(feeText) + '</strong></td>' +
            '<td style="font-size:13px;color:#475569;">' + esc(f.notes || '') + '</td>' +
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

    return html;
  }

  // 4. NEET UG Final Closing AIR Comparison + SVG Chart (NO round-wise records, NO warning banners)
  function renderCutoffComparison(cutoffs, selectedQuota, selectedCategory) {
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

    var filtered = rows.filter(function (r) { return r.quota === quota; });
    if (!filtered.length) return '';

    var years = [2024, 2025, 2026];
    var allCats = ['General', 'EWS', 'OBC', 'SC', 'ST'];
    var categories = catFilter === 'All' ? allCats : allCats.filter(function (c) { return c === catFilter; });

    var map = {};
    filtered.forEach(function (r) {
      map[r.category + '_' + r.academic_year] = r;
    });

    var controlsHtml =
      '<div class="ci-cutoff-controls">' +
      '  <div class="ci-quota-tabs" role="tablist" aria-label="Counselling Quota Selector">' +
      availableQuotas.map(function (q) {
        return '<button type="button" class="ci-quota-tab' + (q === quota ? ' active' : '') + '" data-quota="' + esc(q) + '">' + esc(q) + '</button>';
      }).join('') +
      '  </div>' +
      '  <div style="display:flex;align-items:center;gap:8px;">' +
      '    <label for="ciCutoffCatSelect" style="font-size:12.5px;font-weight:600;color:#475569;">Category:</label>' +
      '    <select id="ciCutoffCatSelect" class="ci-select" style="width:auto;height:36px;min-width:130px;">' +
      '      <option value="All"' + (catFilter === 'All' ? ' selected' : '') + '>All Categories</option>' +
      allCats.map(function (cat) {
        return '<option value="' + cat + '"' + (catFilter === cat ? ' selected' : '') + '>' + cat + '</option>';
      }).join('') +
      '    </select>' +
      '  </div>' +
      '</div>';

    var tableHtml =
      '<div class="ci-table-wrap"><table class="ci-table">' +
      '<thead><tr>' +
      '<th>Category</th>' +
      '<th>2024 Final Closing AIR</th>' +
      '<th>2025 Final Closing AIR</th>' +
      '<th class="ci-latest-year-col">2026 Final Closing AIR</th>' +
      '</tr></thead>' +
      '<tbody>' +
      categories.map(function (cat) {
        return (
          '<tr>' +
          '<td><strong>' + esc(cat) + '</strong></td>' +
          years.map(function (yr) {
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
      '</tbody></table></div>';

    var chartHtml = renderCutoffSvgChart(categories, years, map);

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
    var groupW = plotW / categories.length;
    var barW = Math.min(22, (groupW - 24) / 3);

    var barsSvg = '';
    categories.forEach(function (cat, idx) {
      var gx = padL + idx * groupW + (groupW - barW * 3 - 8) / 2;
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
    var docs = eligibility && Array.isArray(eligibility.required_documents) ? eligibility.required_documents : [];

    if (!steps.length && !docs.length) return '';

    var html = '';
    if (steps.length) {
      html +=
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
      html += '<div class="ci-info-grid-2" style="margin-bottom:18px;">';
      if (admissionInfo.aiq_instructions) {
        html += '<div class="ci-subcard"><div class="ci-subcard-title">All India Quota (MCC)</div><div style="font-size:13.5px;color:#334155;line-height:1.55;">' + esc(admissionInfo.aiq_instructions) + '</div></div>';
      }
      if (admissionInfo.state_instructions) {
        html += '<div class="ci-subcard"><div class="ci-subcard-title">Gujarat State Counselling (ACPUGMEC)</div><div style="font-size:13.5px;color:#334155;line-height:1.55;">' + esc(admissionInfo.state_instructions) + '</div></div>';
      }
      html += '</div>';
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
      if (hostelInfo.room_types) {
        html += '<div class="ci-subcard"><div class="ci-subcard-title">Room Options</div><div style="font-size:14px;font-weight:600;color:#0F172A;">' + esc(hostelInfo.room_types) + '</div></div>';
      }
      if (hostelInfo.annual_fee) {
        html += '<div class="ci-subcard"><div class="ci-subcard-title">Annual Hostel Fee</div><div style="font-size:14px;font-weight:700;color:#581C87;">' + formatCurrency(hostelInfo.annual_fee) + ' per year</div></div>';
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
      { label: 'Emergency Services', val: hospitalInfo.emergency_services },
      { label: 'OPD Facilities', val: hospitalInfo.opd_facilities },
      { label: 'Clinical Training', val: hospitalInfo.clinical_training || hospitalInfo.patient_exposure }
    ].filter(function (i) { return i.val !== null && i.val !== undefined && i.val !== ''; });

    if (cards.length) {
      html += '<div class="ci-info-grid-2">' +
        cards.map(function (i) {
          return '<div class="ci-subcard"><div class="ci-subcard-title">' + esc(i.label) + '</div><div style="font-size:14px;font-weight:500;color:#0F172A;line-height:1.5;">' + esc(i.val) + '</div></div>';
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
  function renderPlacementSection(placementData) {
    if (!placementData || (!Array.isArray(placementData.rows) && !placementData.internship_and_careers)) {
      return '';
    }

    var rows = Array.isArray(placementData.rows) ? placementData.rows : [];
    var html = '';

    if (placementData.label) {
      html += '<h3 class="ci-course-group-title">' + esc(placementData.label) + '</h3>';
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
        '<div class="ci-subcard">' +
        '  <div class="ci-subcard-title">Internship & Career Opportunities</div>' +
        '  <div style="font-size:13.5px;color:#334155;line-height:1.6;">' + esc(placementData.internship_and_careers) + '</div>' +
        '</div>';
    }

    return html;
  }

  // 9. Ranking Cards
  function renderRankingCards(rankingInfo, recognition) {
    var recs = Array.isArray(recognition) ? recognition : [];
    var rankings = asArray(rankingInfo && rankingInfo.rankings ? rankingInfo.rankings : rankingInfo);
    var nirfRank = rankingInfo && !Array.isArray(rankingInfo) ? rankingInfo.nirf_rank : null;

    if (!recs.length && !rankings.length && !nirfRank) return '';

    var html = '<div class="ci-info-grid-3">';
    if (nirfRank) {
      html +=
        '<div class="ci-subcard">' +
        '<div class="ci-subcard-title">NIRF ' + esc(rankingInfo.nirf_category || 'Medical') + (rankingInfo.nirf_year ? ' (' + esc(rankingInfo.nirf_year) + ')' : '') + '</div>' +
        '<div class="ci-subcard-val" style="font-size:22px;color:#581C87;">Rank #' + esc(nirfRank) + '</div>' +
        '</div>';
    }
    rankings.forEach(function (r) {
      if (nirfRank && /nirf/i.test(r.agency || '')) return;
      html +=
        '<div class="ci-subcard">' +
        '<div class="ci-subcard-title">' + esc(r.agency || r.body || 'Ranking') + (r.category ? ' • ' + esc(r.category) : '') + (r.year ? ' (' + esc(r.year) + ')' : '') + '</div>' +
        '<div class="ci-subcard-val">#' + esc(r.rank || r.value) + '</div>' +
        '</div>';
    });
    html += '</div>';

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

  // 10. Student Ratings
  function renderReviewRatings(reviewsInfo) {
    var avg = reviewsInfo && !Array.isArray(reviewsInfo) ? reviewsInfo.average_rating : null;
    var params = reviewsInfo && Array.isArray(reviewsInfo.parameters) ? reviewsInfo.parameters : [];
    var items = asArray(reviewsInfo && reviewsInfo.reviews ? reviewsInfo.reviews : reviewsInfo);

    if (!avg && !params.length && !items.length) return '';

    var html = '';
    if (reviewsInfo && reviewsInfo.label) {
      html += '<h3 class="ci-course-group-title">' + esc(reviewsInfo.label) + '</h3>';
    }

    if (params.length) {
      html +=
        '<div style="display:flex;flex-direction:column;gap:12px;margin-bottom:14px;">' +
        params.map(function (p) {
          var val = Number(p.rating) || 0;
          var pct = Math.max(0, Math.min(100, (val / (Number(p.out_of) || 5)) * 100));
          return (
            '<div class="ci-rating-row">' +
            '  <strong style="color:#0F172A;">' + esc(p.name) + '</strong>' +
            '  <div class="ci-rating-track"><div class="ci-rating-fill" style="width:' + pct + '%;"></div></div>' +
            '  <strong style="text-align:right;color:#581C87;">' + val.toFixed(2) + '/' + (p.out_of || 5) + '</strong>' +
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
              ? '<img src="' + esc(photo) + '" alt="' + esc(m.name || 'Faculty member') + '" style="width:48px;height:48px;border-radius:50%;object-fit:cover;flex-shrink:0;" />'
              : '<div style="width:48px;height:48px;border-radius:50%;background:#FAF5FF;color:#581C87;display:flex;align-items:center;justify-content:center;flex-shrink:0;"><i class="fa-solid fa-user-doctor"></i></div>') +
            '<div><div style="font-weight:700;font-size:14px;color:#0F172A;">' + esc(m.name) + '</div>' +
            (m.designation ? '<div style="font-size:12px;color:#581C87;font-weight:600;">' + esc(m.designation) + '</div>' : '') +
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
