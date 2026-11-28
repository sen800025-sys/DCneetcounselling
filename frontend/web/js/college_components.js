/**
 * Reusable College Profile Data Display Components
 * Renders structured cards, tables, charts, galleries, ratings, FAQs, and verification badges.
 * All helpers escape untrusted strings via window.sanitizeHTML and handle empty states gracefully.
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
    if (val === null || val === undefined || val === '') return fallback || '--';
    return esc(val);
  }

  function formatCurrency(val) {
    if (val === null || val === undefined || val === '') return '--';
    if (typeof val === 'number' || /^\d+$/.test(String(val).trim())) {
      return '₹' + Number(val).toLocaleString('en-IN');
    }
    return esc(val);
  }

  function emptyState(message, icon) {
    return (
      '<div class="ci-empty-section">' +
      '<i class="fa-solid ' + (icon || 'fa-circle-info') + '" style="margin-right:6px;color:#7B2FF7;"></i>' +
      esc(message || 'Information has not been added yet.') +
      '</div>'
    );
  }

  function asArray(val) {
    if (Array.isArray(val)) return val;
    if (val && Array.isArray(val.rows)) return val.rows;
    if (val && Array.isArray(val.items)) return val.items;
    return [];
  }

  function statusBadge(status) {
    var st = String(status || '').toLowerCase();
    if (st === 'verified' || st === 'confirmed') {
      return '<span class="ci-pill ci-pill-govt"><i class="fa-solid fa-circle-check"></i> Verified</span>';
    }
    if (st === 'reported' || st === 'reported_unverified') {
      return '<span class="ci-pill ci-pill-yellow"><i class="fa-solid fa-clock"></i> Reported (Verify)</span>';
    }
    if (st === 'pending_verification' || st === 'pending') {
      return '<span class="ci-pill ci-pill-yellow"><i class="fa-solid fa-triangle-exclamation"></i> Pending Verification</span>';
    }
    return '<span class="ci-pill ci-pill-muted">Pending Verification</span>';
  }

  // 1. Courses Cards & Specializations
  function renderCoursesAndSpecializations(coursesInfo, specializations) {
    var rows = asArray(coursesInfo);
    var specs = Array.isArray(specializations) ? specializations : [];

    if (!rows.length && !specs.length) {
      return emptyState('Course and specialisation details will appear here once updated.', 'fa-book-medical');
    }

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
          return (
            '<div class="ci-course-card">' +
            '  <div class="ci-course-card-head">' +
            '    <span class="ci-course-card-name">' + formatVal(c.name || c.course || c.title) + '</span>' +
            (c.verification_status ? statusBadge(c.verification_status) : '') +
            '  </div>' +
            (c.degree_type ? '<div class="ci-course-card-meta"><strong>Degree:</strong> ' + esc(c.degree_type) + '</div>' : '') +
            '<div class="ci-course-card-meta"><strong>Duration:</strong> ' + formatVal(c.duration) + '</div>' +
            '<div class="ci-course-card-meta"><strong>Seats / Intake:</strong> ' + formatVal(c.intake || c.seats) + '</div>' +
            '<div class="ci-course-card-meta"><strong>Eligibility:</strong> ' + formatVal(c.eligibility) + '</div>' +
            '</div>'
          );
        }).join('') +
        '  </div>' +
        '</div>';
    });

    if (specs.length) {
      html +=
        '<div class="ci-course-group" style="margin-top:16px;">' +
        '  <h3 class="ci-course-group-title">Available Specialisations & Departments</h3>' +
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

  // Backward-compatible course table alias
  function renderCourseTable(coursesInfo) {
    return renderCoursesAndSpecializations(coursesInfo, []);
  }

  // 2. Seat Information
  function renderSeatMatrixTable(seatInfo) {
    if (!seatInfo || (typeof seatInfo === 'object' && Object.keys(seatInfo).length === 0)) {
      return emptyState('Seat matrix details will appear here once updated.', 'fa-chair');
    }

    var quotas = Array.isArray(seatInfo.quotas) ? seatInfo.quotas : asArray(seatInfo);
    var html = '';

    if (seatInfo.intake_note || seatInfo.total_seats) {
      html +=
        '<div class="ci-info-grid-2" style="margin-bottom:14px;">' +
        '  <div class="ci-subcard">' +
        '    <div class="ci-subcard-title">Total MBBS Intake</div>' +
        '    <div class="ci-subcard-val">' + formatVal(seatInfo.total_seats) + ' Seats</div>' +
        (seatInfo.intake_note ? '<div style="font-size:12.5px;color:#64748B;margin-top:4px;">' + esc(seatInfo.intake_note) + '</div>' : '') +
        '  </div>' +
        '  <div class="ci-subcard">' +
        '    <div class="ci-subcard-title">Counselling Seat Split</div>' +
        '    <div class="ci-subcard-val" style="font-size:14.5px;">' + formatVal(seatInfo.summary) + '</div>' +
        '  </div>' +
        '</div>';
    }

    if (quotas.length) {
      html +=
        '<div class="ci-table-wrap"><table class="ci-table">' +
        '<thead><tr><th>Quota / Category</th><th>Counselling Authority</th><th>Seats / Share</th><th>Verification</th><th>Notes</th></tr></thead>' +
        '<tbody>' +
        quotas.map(function (q) {
          return (
            '<tr>' +
            '<td><strong>' + formatVal(q.quota || q.course) + '</strong></td>' +
            '<td>' + formatVal(q.authority || q.category) + '</td>' +
            '<td><strong>' + formatVal(q.seats || q.count) + '</strong></td>' +
            '<td>' + statusBadge(q.verification_status || 'pending_verification') + '</td>' +
            '<td style="font-size:12.5px;color:#475569;">' + formatVal(q.notes) + '</td>' +
            '</tr>'
          );
        }).join('') +
        '</tbody></table></div>';
    }

    if (seatInfo.category_distribution_note) {
      html +=
        '<div class="ci-warning-banner" style="margin-top:14px;margin-bottom:0;">' +
        '<i class="fa-solid fa-circle-info"></i>' +
        '<div><strong>Category-wise & PwD Reservation Notice:</strong> ' + esc(seatInfo.category_distribution_note) + '</div>' +
        '</div>';
    }

    return html || emptyState('Seat matrix details will appear here once updated.', 'fa-chair');
  }

  // 3. Fee Structure (Pending Verification & Separate Charges)
  function renderFeeTable(feesInfo) {
    if (!feesInfo || (typeof feesInfo === 'object' && Object.keys(feesInfo).length === 0)) {
      return emptyState('Fee structure details will appear here once updated.', 'fa-indian-rupee-sign');
    }

    var tuitionRows = Array.isArray(feesInfo.tuition_rows) ? feesInfo.tuition_rows : asArray(feesInfo);
    var otherCharges = Array.isArray(feesInfo.other_charges) ? feesInfo.other_charges : [];
    var html = '';

    if (feesInfo.academic_year) {
      html += '<div style="margin-bottom:12px;"><span class="ci-pill ci-pill-purple"><i class="fa-solid fa-calendar"></i> Academic Cycle: ' + esc(feesInfo.academic_year) + '</span></div>';
    }

    if (feesInfo.verification_warning) {
      html +=
        '<div class="ci-warning-banner">' +
        '<i class="fa-solid fa-triangle-exclamation"></i>' +
        '<div><strong>Verification Notice:</strong> ' + esc(feesInfo.verification_warning) + '</div>' +
        '</div>';
    }

    if (tuitionRows.length) {
      html +=
        '<h3 class="ci-course-group-title" style="margin-top:4px;">Reported Tuition Fee by Course</h3>' +
        '<div class="ci-table-wrap" style="margin-bottom:16px;"><table class="ci-table">' +
        '<thead><tr><th>Course</th><th>Reported Tuition Fee</th><th>Status</th><th>Remarks</th></tr></thead>' +
        '<tbody>' +
        tuitionRows.map(function (f) {
          var feeText = f.reported_fee || (f.annual_fee || f.amount || f.fee ? formatCurrency(f.annual_fee || f.amount || f.fee) : '--');
          return (
            '<tr>' +
            '<td><strong>' + formatVal(f.course || f.title) + '</strong></td>' +
            '<td><strong>' + (f.reported_fee ? esc(f.reported_fee) : feeText) + '</strong></td>' +
            '<td>' + statusBadge(f.status || f.verification_status || 'pending_verification') + '</td>' +
            '<td style="font-size:12.5px;color:#475569;">' + formatVal(f.notes) + '</td>' +
            '</tr>'
          );
        }).join('') +
        '</tbody></table></div>';
    }

    if (otherCharges.length) {
      html +=
        '<h3 class="ci-course-group-title">Admission, Hostel & Other Charges</h3>' +
        '<div class="ci-table-wrap"><table class="ci-table">' +
        '<thead><tr><th>Fee Component</th><th>Amount</th><th>Notes</th></tr></thead>' +
        '<tbody>' +
        otherCharges.map(function (c) {
          return (
            '<tr>' +
            '<td><strong>' + formatVal(c.component) + '</strong></td>' +
            '<td>' + statusBadge(c.amount === 'Pending Verification' ? 'pending_verification' : 'reported') + ' <span style="margin-left:6px;font-weight:600;">' + formatVal(c.amount) + '</span></td>' +
            '<td style="font-size:12.5px;color:#475569;">' + formatVal(c.notes) + '</td>' +
            '</tr>'
          );
        }).join('') +
        '</tbody></table></div>';
    }

    return html || emptyState('Fee structure details will appear here once updated.', 'fa-indian-rupee-sign');
  }

  // 4. NEET UG Final Closing AIR Comparison + SVG Chart (NO round-wise records)
  function renderCutoffComparison(cutoffs, selectedQuota, selectedCategory) {
    var rows = Array.isArray(cutoffs) ? cutoffs : [];
    var quota = selectedQuota || 'All India Quota (15%)';
    var catFilter = selectedCategory || 'All';

    var filtered = rows.filter(function (r) {
      return r.quota === quota;
    });

    var years = [2024, 2025, 2026];
    var categories = ['General', 'EWS', 'OBC', 'SC', 'ST'];
    if (catFilter !== 'All') {
      categories = categories.filter(function (c) { return c === catFilter; });
    }

    var map = {};
    var lastUpdated = null;
    filtered.forEach(function (r) {
      map[r.category + '_' + r.academic_year] = r;
      var ts = r.verified_at || r.updated_at;
      if (ts && (!lastUpdated || new Date(ts) > new Date(lastUpdated))) {
        lastUpdated = ts;
      }
    });

    var controlsHtml =
      '<div class="ci-cutoff-controls">' +
      '  <div class="ci-quota-tabs" role="tablist" aria-label="Counselling Quota Selector">' +
      '    <button type="button" class="ci-quota-tab' + (quota === 'All India Quota (15%)' ? ' active' : '') + '" data-quota="All India Quota (15%)">AIQ (15% MCC)</button>' +
      '    <button type="button" class="ci-quota-tab' + (quota === 'Gujarat State Quota (85%)' ? ' active' : '') + '" data-quota="Gujarat State Quota (85%)">Gujarat State Quota (85% ACPUGMEC)</button>' +
      '  </div>' +
      '  <div style="display:flex;align-items:center;gap:8px;">' +
      '    <label for="ciCutoffCatSelect" style="font-size:12.5px;font-weight:600;color:#475569;">Category:</label>' +
      '    <select id="ciCutoffCatSelect" class="ci-select" style="width:auto;height:36px;min-width:130px;">' +
      '      <option value="All"' + (catFilter === 'All' ? ' selected' : '') + '>All Categories</option>' +
      ['General', 'EWS', 'OBC', 'SC', 'ST'].map(function (cat) {
        return '<option value="' + cat + '"' + (catFilter === cat ? ' selected' : '') + '>' + cat + '</option>';
      }).join('') +
      '    </select>' +
      '  </div>' +
      '</div>';

    var noticeHtml =
      '<div class="ci-warning-banner">' +
      '  <i class="fa-solid fa-circle-info"></i>' +
      '  <div><strong>NEET UG Final Closing AIR Only:</strong> Values below show reported final closing All India Rank (AIR) by academic year. Pending figures display <strong>-</strong> and require verification against completed counselling records. AIQ and Gujarat State Quota are kept strictly separate.</div>' +
      '</div>';

    if (!filtered.length) {
      return (
        controlsHtml +
        noticeHtml +
        emptyState('Final closing AIR records for ' + quota + ' are currently Pending Verification and will appear once verified.', 'fa-chart-line')
      );
    }

    var tableHtml =
      '<div class="ci-table-wrap"><table class="ci-table">' +
      '<thead><tr>' +
      '<th>Category</th>' +
      '<th>2024 Final Closing AIR</th>' +
      '<th>2025 Final Closing AIR</th>' +
      '<th class="ci-latest-year-col">2026 Final Closing AIR (Latest)</th>' +
      '</tr></thead>' +
      '<tbody>' +
      categories.map(function (cat) {
        return (
          '<tr>' +
          '<td><strong>' + esc(cat) + '</strong></td>' +
          years.map(function (yr) {
            var rec = map[cat + '_' + yr];
            var isLatest = yr === 2026;
            var tdCls = isLatest ? ' class="ci-latest-year-col"' : '';
            if (!rec || rec.final_closing_rank === null || rec.final_closing_rank === undefined) {
              return '<td' + tdCls + '><span style="font-weight:700;color:#64748B;">-</span> <span class="ci-pill ci-pill-muted" style="margin-left:6px;font-size:10px;">Pending</span></td>';
            }
            var verifiedTag = rec.verification_status === 'verified'
              ? '<span class="ci-pill ci-pill-govt" style="margin-left:6px;font-size:10px;">Confirmed</span>'
              : '<span class="ci-pill ci-pill-yellow" style="margin-left:6px;font-size:10px;">Reported</span>';
            return '<td' + tdCls + '><strong>AIR ' + Number(rec.final_closing_rank).toLocaleString('en-IN') + '</strong>' + verifiedTag + '</td>';
          }).join('') +
          '</tr>'
        );
      }).join('') +
      '</tbody></table></div>' +
      '<div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-top:10px;font-size:12px;color:#64748B;">' +
      '  <span>Counselling Quota: <strong>' + esc(quota) + '</strong></span>' +
      '  <span>Last Updated / Verified: <strong>' + (lastUpdated ? esc(new Date(lastUpdated).toLocaleDateString('en-IN')) : '--') + '</strong></span>' +
      '</div>';

    var chartHtml = renderCutoffSvgChart(categories, years, map);

    return controlsHtml + noticeHtml + tableHtml + chartHtml;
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

    // Horizontal grid lines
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
      '    <strong style="font-size:13.5px;color:#3B0764;">Historical Final Closing AIR Trend (Lower Rank = Higher Merit)</strong>' +
      '    <div class="ci-chart-legend" style="margin:0;">' +
      '      <span><span class="ci-legend-dot" style="background:#94A3B8;"></span>2024</span>' +
      '      <span><span class="ci-legend-dot" style="background:#F59E0B;"></span>2025</span>' +
      '      <span><span class="ci-legend-dot" style="background:#7B2FF7;"></span>2026 (Latest)</span>' +
      '    </div>' +
      '  </div>' +
      '  <div style="width:100%;overflow-x:auto;">' +
      '    <svg viewBox="0 0 ' + svgW + ' ' + svgH + '" style="width:100%;min-width:440px;height:auto;display:block;" role="img" aria-label="Historical NEET UG Final Closing AIR Chart">' +
      gridSvg + barsSvg +
      '    </svg>' +
      '  </div>' +
      '</div>'
    );
  }

  // Fallback for legacy JSONB cutoffs if college_cutoffs table is empty
  function renderCutoffTable(cutoffInfo) {
    var rows = asArray(cutoffInfo);
    if (!rows.length) {
      return emptyState('Cutoff ranks and closing scores will appear here once updated.', 'fa-chart-line');
    }
    return renderCutoffComparison(rows, rows[0].quota || 'All India Quota (15%)', 'All');
  }

  // 5. Admission Process & Eligibility
  function renderAdmissionProcess(admissionInfo, eligibility) {
    var steps = admissionInfo && Array.isArray(admissionInfo.steps) ? admissionInfo.steps : [];
    var docs = eligibility && Array.isArray(eligibility.required_documents) ? eligibility.required_documents : [];

    if (!steps.length && !docs.length) {
      return emptyState('Admission steps and document checklist will appear here once updated.', 'fa-clipboard-check');
    }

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
      html +=
        '<div class="ci-info-grid-2" style="margin-bottom:18px;">' +
        '  <div class="ci-subcard"><div class="ci-subcard-title">All India Quota (MCC)</div><div style="font-size:13.5px;color:#334155;line-height:1.55;">' + formatVal(admissionInfo.aiq_instructions) + '</div></div>' +
        '  <div class="ci-subcard"><div class="ci-subcard-title">Gujarat State Counselling (ACPUGMEC)</div><div style="font-size:13.5px;color:#334155;line-height:1.55;">' + formatVal(admissionInfo.state_instructions) + '</div></div>' +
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

    if (!items.length && !facilities.length && !hasHostel) {
      return emptyState('Campus infrastructure and hostel details will appear here once updated.', 'fa-building');
    }

    var html = '';
    if (infraInfo && infraInfo.verification_note) {
      html += '<div class="ci-warning-banner"><i class="fa-solid fa-circle-info"></i><div>' + esc(infraInfo.verification_note) + '</div></div>';
    }

    if (items.length) {
      html +=
        '<div class="ci-info-grid-3" style="margin-bottom:16px;">' +
        items.map(function (it) {
          return (
            '<div class="ci-subcard">' +
            '  <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:6px;">' +
            '    <span class="ci-subcard-title" style="margin:0;">' + formatVal(it.category || 'Facility') + '</span>' +
            '    <span class="ci-pill ci-pill-purple" style="font-size:10.5px;">' + formatVal(it.status, 'Reported') + '</span>' +
            '  </div>' +
            '  <div class="ci-subcard-val" style="font-size:15px;margin-bottom:4px;">' + formatVal(it.name) + '</div>' +
            '  <div style="font-size:12.5px;color:#475569;line-height:1.45;">' + formatVal(it.detail) + '</div>' +
            '</div>'
          );
        }).join('') +
        '</div>';
    }

    if (hasHostel) {
      html +=
        '<h3 class="ci-course-group-title">Hostel Accommodation</h3>' +
        '<div class="ci-info-grid-2" style="margin-bottom:14px;">' +
        '  <div class="ci-subcard"><div class="ci-subcard-title">Hostel Status</div><div style="font-size:14px;font-weight:600;color:#0F172A;">' + formatVal(hostelInfo.available) + '</div></div>' +
        '  <div class="ci-subcard"><div class="ci-subcard-title">Room Options</div><div style="font-size:14px;font-weight:600;color:#0F172A;">' + formatVal(hostelInfo.room_types) + '</div></div>' +
        '</div>' +
        (hostelInfo.notes ? '<p style="font-size:13px;color:#475569;margin:0 0 12px 0;">' + esc(hostelInfo.notes) + '</p>' : '');
    }

    if (facilities.length && !items.length) {
      html += '<div class="ci-spec-wrap">' + facilities.map(function (f) {
        return '<span class="ci-pill ci-pill-muted"><i class="fa-solid fa-check" style="color:#16A34A;"></i> ' + esc(typeof f === 'string' ? f : f.name) + '</span>';
      }).join('') + '</div>';
    }

    return html;
  }

  // 7. Hospital Info Cards
  function renderHospitalCards(hospitalInfo) {
    if (!hospitalInfo || typeof hospitalInfo !== 'object' || Object.keys(hospitalInfo).length === 0) {
      return emptyState('Hospital & clinical exposure details will appear here once updated.', 'fa-hospital');
    }

    var html = '';
    if (hospitalInfo.verification_note) {
      html += '<div class="ci-warning-banner"><i class="fa-solid fa-circle-info"></i><div>' + esc(hospitalInfo.verification_note) + '</div></div>';
    }

    if (hospitalInfo.overview) {
      html += '<p style="font-size:14.5px;color:#334155;line-height:1.65;margin:0 0 14px 0;">' + esc(hospitalInfo.overview) + '</p>';
    }

    var cards = [
      { label: 'Associated Hospital', val: hospitalInfo.hospital_name },
      { label: 'Hospital Address', val: hospitalInfo.address },
      { label: 'Bed Capacity', val: hospitalInfo.bed_count },
      { label: 'Emergency Services', val: hospitalInfo.emergency_services },
      { label: 'OPD Facilities', val: hospitalInfo.opd_facilities },
      { label: 'Clinical Training & Patient Exposure', val: hospitalInfo.clinical_training || hospitalInfo.patient_exposure }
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
        '<h3 class="ci-course-group-title" style="margin-top:16px;">Hospital Clinical & Speciality Departments</h3>' +
        '<div class="ci-spec-wrap">' +
        hospitalInfo.departments.map(function (d) { return '<span class="ci-pill ci-pill-purple">' + esc(d) + '</span>'; }).join('') +
        '</div>';
    }

    return html || emptyState('Hospital & clinical exposure details will appear here once updated.', 'fa-hospital');
  }

  // 8. Placement & Career Data
  function renderPlacementSection(placementData) {
    if (!placementData || (!Array.isArray(placementData.rows) && !placementData.internship_and_careers)) {
      return emptyState('Historical placement and career information will appear here once updated.', 'fa-briefcase-medical');
    }

    var rows = Array.isArray(placementData.rows) ? placementData.rows : [];
    var html = '';

    if (placementData.label) {
      html += '<div class="ci-warning-banner"><i class="fa-solid fa-circle-info"></i><div>' + esc(placementData.label) + '</div></div>';
    }

    if (rows.length) {
      html +=
        '<div class="ci-table-wrap" style="margin-bottom:16px;"><table class="ci-table">' +
        '<thead><tr><th>Academic Year</th><th>Median Salary</th><th>Students Placed</th><th>Placement %</th><th>Higher Studies</th><th>Graduated</th></tr></thead>' +
        '<tbody>' +
        rows.map(function (r) {
          return (
            '<tr>' +
            '<td><strong>' + formatVal(r.year) + '</strong></td>' +
            '<td><strong>' + formatVal(r.median_salary) + '</strong></td>' +
            '<td>' + formatVal(r.students_placed) + '</td>' +
            '<td>' + formatVal(r.placement_percentage) + '</td>' +
            '<td>' + formatVal(r.higher_studies) + '</td>' +
            '<td>' + formatVal(r.students_graduated) + '</td>' +
            '</tr>'
          );
        }).join('') +
        '</tbody></table></div>';
    }

    if (placementData.internship_and_careers) {
      html +=
        '<div class="ci-subcard">' +
        '  <div class="ci-subcard-title">MBBS Internship & Future Career Pathways</div>' +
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

    if (!recs.length && !rankings.length && !nirfRank) {
      return emptyState('Ranking and recognition details will appear here once updated.', 'fa-award');
    }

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
        '<div class="ci-subcard-title">' + formatVal(r.agency || r.body || 'Ranking') + (r.category ? ' • ' + esc(r.category) : '') + (r.year ? ' (' + esc(r.year) + ')' : '') + '</div>' +
        '<div class="ci-subcard-val">#' + formatVal(r.rank || r.value) + '</div>' +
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

  // 10. Student Feedback Ratings
  function renderReviewRatings(reviewsInfo) {
    var avg = reviewsInfo && !Array.isArray(reviewsInfo) ? reviewsInfo.average_rating : null;
    var params = reviewsInfo && Array.isArray(reviewsInfo.parameters) ? reviewsInfo.parameters : [];
    var items = asArray(reviewsInfo && reviewsInfo.reviews ? reviewsInfo.reviews : reviewsInfo);

    if (!avg && !params.length && !items.length) {
      return emptyState('Student feedback ratings will appear here once added.', 'fa-star');
    }

    var html = '';
    if (reviewsInfo && reviewsInfo.label) {
      html += '<div class="ci-warning-banner"><i class="fa-solid fa-star"></i><div>' + esc(reviewsInfo.label) + '</div></div>';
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
        '<div style="font-size:13.5px;color:#475569;">Student Feedback Rating</div>' +
        '</div>';
    }

    if (items.length) {
      html += '<div class="ci-info-grid-2">' +
        items.map(function (r) {
          return (
            '<div class="ci-subcard">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">' +
            '<strong>' + formatVal(r.author || 'Student') + '</strong>' +
            (r.rating ? '<span class="ci-pill ci-pill-yellow">★ ' + esc(r.rating) + '</span>' : '') +
            '</div>' +
            '<p style="margin:0;font-size:13.5px;color:#475569;line-height:1.55;">' + formatVal(r.comment || r.text) + '</p>' +
            '</div>'
          );
        }).join('') + '</div>';
    }

    return html;
  }

  // 11. Faculty & Departments
  function renderFacultyAndDepartments(facultyInfo) {
    if (!facultyInfo || typeof facultyInfo !== 'object' || Object.keys(facultyInfo).length === 0) {
      return emptyState('Faculty profiles and departments will appear here once updated.', 'fa-chalkboard-user');
    }

    var acad = Array.isArray(facultyInfo.academic_departments) ? facultyInfo.academic_departments : [];
    var clin = Array.isArray(facultyInfo.clinical_departments) ? facultyInfo.clinical_departments : [];
    var members = Array.isArray(facultyInfo.members) ? facultyInfo.members : [];
    var html = '';

    if (acad.length || clin.length) {
      html += '<div class="ci-info-grid-2" style="margin-bottom:16px;">';
      if (acad.length) {
        html +=
          '<div class="ci-subcard">' +
          '<div class="ci-subcard-title">Academic & Pre/Para-Clinical Departments</div>' +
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
            '<div><div style="font-weight:700;font-size:14px;color:#0F172A;">' + formatVal(m.name) + '</div>' +
            '<div style="font-size:12px;color:#581C87;font-weight:600;">' + formatVal(m.designation) + '</div>' +
            '<div style="font-size:12px;color:#64748B;">' + formatVal(m.department) + '</div></div>' +
            '</div>'
          );
        }).join('') +
        '</div>';
    } else {
      html += emptyState('Faculty profiles will appear here once verified names and designations are added by an administrator.', 'fa-user-doctor');
    }

    return html;
  }

  // 12. Gallery with Category Filter Tabs
  function renderGallerySection(galleryInfo, activeCat) {
    var categories = ['All', 'Campus', 'Academic Buildings', 'Classrooms', 'Laboratories', 'Library', 'Hostels', 'Hospital', 'Student Activities'];
    var cat = activeCat || 'All';
    var images = asArray(galleryInfo).filter(function (img) {
      var u = typeof img === 'string' ? img : (img && (img.url || img.image_url));
      if (!safeUrl(u)) return false;
      if (cat === 'All') return true;
      var imgCat = (typeof img === 'object' && img.category) ? img.category : 'Campus';
      return imgCat.toLowerCase() === cat.toLowerCase();
    });

    var tabsHtml =
      '<div class="ci-gallery-tabs">' +
      categories.map(function (c) {
        return '<button type="button" class="ci-gallery-tab' + (c === cat ? ' active' : '') + '" data-gallery-cat="' + esc(c) + '">' + esc(c) + '</button>';
      }).join('') +
      '</div>';

    if (!images.length) {
      return tabsHtml + emptyState('Authentic campus photographs will appear here once uploaded by an administrator.', 'fa-images');
    }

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
    if (!pros.length && !cons.length) {
      return emptyState('Advantages and considerations will appear here once added.', 'fa-scale-balanced');
    }
    return (
      '<div class="ci-pros-cons-grid">' +
      '  <div class="ci-pros-card">' +
      '    <h3 style="margin:0 0 12px 0;font-size:16px;font-weight:700;color:#166534;display:flex;align-items:center;gap:8px;"><i class="fa-solid fa-circle-check"></i> Advantages</h3>' +
      '    <ul class="ci-pros-cons-list">' + pros.map(function (p) { return '<li><i class="fa-solid fa-check" style="color:#16A34A;margin-top:3px;"></i><span>' + esc(p) + '</span></li>'; }).join('') + '</ul>' +
      '  </div>' +
      '  <div class="ci-cons-card">' +
      '    <h3 style="margin:0 0 12px 0;font-size:16px;font-weight:700;color:#92400E;display:flex;align-items:center;gap:8px;"><i class="fa-solid fa-circle-exclamation"></i> Considerations</h3>' +
      '    <ul class="ci-pros-cons-list">' + cons.map(function (c) { return '<li><i class="fa-solid fa-triangle-exclamation" style="color:#D97706;margin-top:3px;"></i><span>' + esc(c) + '</span></li>'; }).join('') + '</ul>' +
      '  </div>' +
      '</div>'
    );
  }

  // 14. FAQs
  function renderFaqAccordion(faqInfo) {
    var items = asArray(faqInfo);
    if (!items.length) {
      return emptyState('Frequently asked questions will appear here once added.', 'fa-circle-question');
    }

    return (
      '<div class="ci-faq-list">' +
      items.map(function (f, idx) {
        return (
          '<div class="ci-faq-item' + (idx === 0 ? ' open' : '') + '">' +
          '<button type="button" class="ci-faq-q">' +
          '<span>' + formatVal(f.question || f.q) + '</span>' +
          '<i class="fa-solid fa-chevron-down" style="font-size:12px;color:#64748B;"></i>' +
          '</button>' +
          '<div class="ci-faq-a">' + formatVal(f.answer || f.a) + '</div>' +
          '</div>'
        );
      }).join('') +
      '</div>'
    );
  }

  // 15. Sources & Verification
  function renderSourceVerificationLabels(sourceInfo, verificationStatus, updatedAt) {
    var sources = asArray(sourceInfo);
    var statusMap = {
      verified: { label: 'Verified', cls: 'ci-pill-govt', icon: 'fa-circle-check' },
      pending_review: { label: 'Pending Verification (Items Marked)', cls: 'ci-pill-yellow', icon: 'fa-clock' },
      needs_update: { label: 'Needs Update', cls: 'ci-pill-yellow', icon: 'fa-triangle-exclamation' },
      unverified: { label: 'Pending Verification', cls: 'ci-pill-muted', icon: 'fa-circle-info' }
    };
    var st = statusMap[verificationStatus] || statusMap.unverified;

    var header =
      '<div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-bottom:14px;">' +
      '<span class="ci-pill ' + st.cls + '"><i class="fa-solid ' + st.icon + '"></i> Verification Status: ' + esc(st.label) + '</span>' +
      '<span style="font-size:12.5px;color:#64748B;">Last Updated: ' + (updatedAt ? esc(new Date(updatedAt).toLocaleDateString('en-IN')) : '--') + '</span>' +
      '</div>';

    if (!sources.length) {
      return header + emptyState('Official sources and verification references will appear here once added.', 'fa-shield-check');
    }

    return (
      header +
      '<div class="ci-info-grid-2">' +
      sources.map(function (s) {
        var url = safeUrl(typeof s === 'string' ? s : s.url);
        var label = typeof s === 'string' ? s : (s.name || s.title || s.source || 'Official Source');
        return (
          '<div class="ci-subcard">' +
          '<div class="ci-subcard-title">' + formatVal(s.type || 'Reference') + '</div>' +
          '<div class="ci-subcard-val" style="font-size:14px;">' +
          (url ? '<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer" style="color:#7B2FF7;">' + esc(label) + ' <i class="fa-solid fa-arrow-up-right-from-square" style="font-size:11px;"></i></a>' : esc(label)) +
          '</div>' +
          '</div>'
        );
      }).join('') +
      '</div>'
    );
  }

  // Backward-compatible wrappers
  function renderHostelCards(hostelInfo, campusFacilities) {
    return renderInfrastructureAndHostel({}, hostelInfo, campusFacilities);
  }

  function renderBondStipendCards(bondInfo, stipendInfo) {
    var hasBond = bondInfo && typeof bondInfo === 'object' && Object.keys(bondInfo).length > 0;
    var hasStipend = stipendInfo && typeof stipendInfo === 'object' && Object.keys(stipendInfo).length > 0;
    if (!hasBond && !hasStipend) {
      return emptyState('Service bond and stipend details will appear here once updated.', 'fa-file-contract');
    }
    return (
      '<div class="ci-info-grid-2">' +
      '<div class="ci-subcard"><div class="ci-subcard-title">Service Bond</div>' +
      (hasBond
        ? '<div style="font-size:14px;color:#0F172A;line-height:1.55;"><strong>Duration:</strong> ' + formatVal(bondInfo.duration) + '<br/><strong>Penalty:</strong> ' + (bondInfo.penalty ? formatCurrency(bondInfo.penalty) : '--') + (bondInfo.notes ? '<br/><span style="font-size:12.5px;color:#475569;">' + esc(bondInfo.notes) + '</span>' : '') + '</div>'
        : '<div style="color:#64748B;">Not specified</div>') +
      '</div>' +
      '<div class="ci-subcard"><div class="ci-subcard-title">Internship / PG Stipend</div>' +
      (hasStipend
        ? '<div style="font-size:14px;color:#0F172A;line-height:1.55;"><strong>UG:</strong> ' + (stipendInfo.ug_stipend ? formatCurrency(stipendInfo.ug_stipend) : 'Pending Verification') + '</div>'
        : '<div style="color:#64748B;">Pending Verification</div>') +
      '</div>' +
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
    statusBadge: statusBadge,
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
    renderFaqAccordion: renderFaqAccordion,
    renderSourceVerificationLabels: renderSourceVerificationLabels
  };
})();
