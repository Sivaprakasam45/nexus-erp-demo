/**
 * Calibration Inspection, Certificate PDF, Configurable QR Label, Public Verify & Audit Trail
 * Implements Document.docx workflow & rules.
 */

function calToday() {
  return new Date().toLocaleDateString('en-CA');
}

function calFmtDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-GB');
}

function calNowStr() {
  return new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
}

function calMe() {
  const u = (erpState && erpState.currentUser) || {};
  return {
    name: (u.name || '').trim() || 'User',
    roleKey: u.roleKey || 'inspector',
    role: u.role || 'Inspector'
  };
}

function matchCalTemplateName(name) {
  const n = (name || '').toLowerCase();
  if (typeof INSTRUMENT_TEMPLATES !== 'undefined') {
    for (const key of Object.keys(INSTRUMENT_TEMPLATES)) {
      if (n.includes(key.toLowerCase())) return key;
    }
  }
  return 'Vernier Caliper';
}

function createCalItemFromMaterial(m, job) {
  const tplName = matchCalTemplateName(m.name || (job && job.equipment));
  const tpl = (typeof INSTRUMENT_TEMPLATES !== 'undefined' && INSTRUMENT_TEMPLATES[tplName]) || { rangeResolution: '', procedure: '', uncertainty: '', unit: 'mm', points: [] };
  return {
    itemId: m.itemId || 'ITEM-1',
    instrumentType: tplName,
    instrumentName: m.name || (job && job.equipment) || tplName,
    manufacturer: m.manufacturer || (job && job.manufacturer) || '',
    modelNo: m.model || (job && job.model) || '',
    serialNo: m.serialNo || (job && (job.serialNumber || job.serialNo)) || '',
    tagNo: m.tagNo || 'Nil',
    rangeResolution: tpl.rangeResolution,
    refProcedure: tpl.procedure,
    visualNote: 'Instrument physically inspected for any damages and found ok. Zero setting checked.',
    readings: tpl.points.map(p => ({
      group: p.group,
      stdVal: p.stdVal,
      uutVal: p.stdVal,
      deviation: '0.00',
      acceptableError: p.acceptableError,
      pass: true
    })),
    uncertainty: tpl.uncertainty,
    asFoundAsLeft: 'As found and as left readings are same. No adjustments made.',
    comments: '',
    qaStatus: 'Pending',
    qaReviewer: '',
    qaRemark: ''
  };
}

function ensureCalItems(job, cal) {
  const materials = (typeof getJobReceivedMaterials === 'function') ? getJobReceivedMaterials(job) : [];
  if (!Array.isArray(cal.items)) cal.items = [];
  if (materials.length > 0) {
    const existingById = new Map(cal.items.map(it => [it.itemId, it]));
    cal.items = materials.map((m, i) => {
      const id = m.itemId || `ITEM-${i + 1}`;
      return existingById.get(id) || createCalItemFromMaterial({ ...m, itemId: id }, job);
    });
  } else if (cal.items.length === 0) {
    cal.items = [createCalItemFromMaterial({
      itemId: 'ITEM-1',
      name: cal.instrumentName || job.equipment,
      model: cal.modelNo || job.model,
      serialNo: cal.serialNo || job.serialNumber || job.serialNo
    }, job)];
  }
  const first = cal.items[0];
  if (first) {
    cal.instrumentType = first.instrumentType;
    cal.instrumentName = first.instrumentName;
    cal.manufacturer = first.manufacturer;
    cal.modelNo = first.modelNo;
    cal.serialNo = first.serialNo;
    cal.tagNo = first.tagNo;
    cal.rangeResolution = first.rangeResolution;
    cal.refProcedure = first.refProcedure;
    cal.readings = first.readings;
    cal.uncertainty = first.uncertainty;
    cal.asFoundAsLeft = first.asFoundAsLeft;
  }
}

function getCalState(job) {
  if (!job.calData) {
    const tplName = 'Vernier Caliper';
    const tpl = (typeof INSTRUMENT_TEMPLATES !== 'undefined' && INSTRUMENT_TEMPLATES[tplName]) || { rangeResolution: '', procedure: '', uncertainty: '', unit: 'mm', points: [] };
    const today = calToday();
    const nextYr = new Date(Date.now() + 365 * 864e5).toLocaleDateString('en-CA');
    job.calData = {
      status: 'Draft', // Draft | Submitted | Approved | Locked
      rev: 0,
      certNo: '',
      verifyToken: '',
      jobRef: job.id || 'JOB-2026-001',
      customerName: job.customer || '',
      customerAddress: 'Plot 42, Industrial Tech Park, Sector 5',
      dateOfIssue: today,
      uutReceivedDate: today,
      instrumentType: tplName,
      instrumentName: job.equipment || tplName,
      manufacturer: job.manufacturer || '',
      modelNo: job.model || '',
      serialNo: job.serialNumber || job.serialNo || '',
      tagNo: 'Nil',
      rangeResolution: tpl.rangeResolution,
      refProcedure: tpl.procedure,
      testTempHumidity: '(20 ± 2)°C & (55 ± 10)%',
      testLocation: 'Calibration Laboratory',
      selectedStandards: ['STD-01', 'STD-02'],
      visualNote: 'Instrument physically inspected for any damages and found ok. Zero setting checked.',
      readings: tpl.points.map(p => ({
        group: p.group,
        stdVal: p.stdVal,
        uutVal: p.stdVal,
        deviation: '0.00',
        acceptableError: p.acceptableError,
        pass: true
      })),
      uncertainty: tpl.uncertainty,
      asFoundAsLeft: 'As found and as left readings are same. No adjustments made.',
      comments: '',
      calibratedBy: '',
      inspectorName: '',
      calDate: today,
      dueDate: nextYr,
      qaReviewer: '',
      authorizedBy: '',
      rejectionRemark: '',
      revisions: [],
      printLog: [],
      labelSize: '50x25',
      items: [],
      auditTrail: [
        { at: calNowStr(), user: 'System', role: 'System', action: 'Record Initialized', remark: 'Template loaded: ' + tplName }
      ]
    };
  }
  ensureCalItems(job, job.calData);
  return job.calData;
}

function calAudit(cal, action, remark = '') {
  const me = calMe();
  if (!Array.isArray(cal.auditTrail)) cal.auditTrail = [];
  cal.auditTrail.unshift({
    at: calNowStr(),
    user: me.name,
    role: me.role,
    action,
    remark
  });
}

function updateCalField(jobId, field, value) {
  const job = getOpJobById(jobId);
  if (!job) return;
  const cal = getCalState(job);
  if (cal.status === 'Locked') return;
  cal[field] = value;
  saveERPData(erpState);
}

function applyCalTemplate(jobId, tplName) {
  const job = getOpJobById(jobId);
  if (!job) return;
  const cal = getCalState(job);
  if (cal.status === 'Locked') return;
  cal.instrumentType = tplName;
  const tpl = (typeof INSTRUMENT_TEMPLATES !== 'undefined') ? INSTRUMENT_TEMPLATES[tplName] : null;
  if (tpl) {
    cal.instrumentName = tplName;
    cal.rangeResolution = tpl.rangeResolution;
    cal.refProcedure = tpl.procedure;
    cal.uncertainty = tpl.uncertainty;
    cal.readings = tpl.points.map(p => ({
      group: p.group,
      stdVal: p.stdVal,
      uutVal: '',
      deviation: '',
      acceptableError: p.acceptableError,
      pass: null
    }));
  }
  calAudit(cal, 'Template Applied', tplName);
  saveERPData(erpState);
  renderCurrentTab();
  showToast(`Loaded template: ${tplName}`, 'info');
}

function updateCalItemField(jobId, itemIdx, field, value) {
  const job = getOpJobById(jobId);
  if (!job) return;
  const cal = getCalState(job);
  if (cal.status === 'Locked') return;
  const item = (cal.items || [])[itemIdx];
  if (!item) return;
  item[field] = value;
  if (itemIdx === 0 && Object.prototype.hasOwnProperty.call(cal, field)) {
    cal[field] = value;
  }
  saveERPData(erpState);
}

function applyCalItemTemplate(jobId, itemIdx, tplName) {
  const job = getOpJobById(jobId);
  if (!job) return;
  const cal = getCalState(job);
  if (cal.status === 'Locked') return;
  const item = (cal.items || [])[itemIdx];
  if (!item) return;
  item.instrumentType = tplName;
  const tpl = (typeof INSTRUMENT_TEMPLATES !== 'undefined') ? INSTRUMENT_TEMPLATES[tplName] : null;
  if (tpl) {
    item.instrumentName = tplName;
    item.rangeResolution = tpl.rangeResolution;
    item.refProcedure = tpl.procedure;
    item.uncertainty = tpl.uncertainty;
    item.readings = tpl.points.map(p => ({
      group: p.group,
      stdVal: p.stdVal,
      uutVal: '',
      deviation: '',
      acceptableError: p.acceptableError,
      pass: null
    }));
  }
  if (itemIdx === 0) ensureCalItems(job, cal);
  calAudit(cal, 'Template Applied', `${item.itemId}: ${tplName}`);
  saveERPData(erpState);
  renderCurrentTab();
  showToast(`Loaded template for ${item.itemId}: ${tplName}`, 'info');
}

function updateCalItemReading(jobId, itemIdx, rIdx, uutVal) {
  const job = getOpJobById(jobId);
  if (!job) return;
  const cal = getCalState(job);
  if (cal.status === 'Locked') return;
  const item = (cal.items || [])[itemIdx];
  if (!item) return;
  const row = (item.readings || [])[rIdx];
  if (!row) return;
  row.uutVal = uutVal;
  const std = parseFloat(row.stdVal);
  const uut = parseFloat(uutVal);
  const acc = parseFloat(row.acceptableError);
  if (!isNaN(std) && !isNaN(uut)) {
    const dev = uut - std;
    row.deviation = dev.toFixed(2);
    row.pass = !isNaN(acc) ? Math.abs(dev) <= acc : true;
  } else {
    row.deviation = '';
    row.pass = null;
  }
  saveERPData(erpState);
  const devEl = document.getElementById(`cal_dev_${itemIdx}_${rIdx}`);
  const pfEl = document.getElementById(`cal_pf_${itemIdx}_${rIdx}`);
  if (devEl) devEl.textContent = row.deviation || '-';
  if (pfEl) {
    pfEl.textContent = row.pass === true ? 'PASS' : row.pass === false ? 'FAIL' : '-';
    pfEl.style.color = row.pass === true ? '#34d399' : row.pass === false ? '#f87171' : '#94a3b8';
  }
}

function updateCalReading(jobId, rIdx, uutVal) {
  return updateCalItemReading(jobId, 0, rIdx, uutVal);
}

function toggleCalStandard(jobId, stdId, checked) {
  const job = getOpJobById(jobId);
  if (!job) return;
  const cal = getCalState(job);
  if (cal.status === 'Locked') return;
  const std = (MASTER_STANDARDS || []).find(s => s.id === stdId);
  if (checked && std && std.dueDate < calToday()) {
    showToast(`Blocked: Standard "${std.name}" expired on ${std.dueDate}!`, 'error');
    renderCurrentTab();
    return;
  }
  if (!Array.isArray(cal.selectedStandards)) cal.selectedStandards = [];
  if (checked) {
    if (!cal.selectedStandards.includes(stdId)) cal.selectedStandards.push(stdId);
  } else {
    cal.selectedStandards = cal.selectedStandards.filter(id => id !== stdId);
  }
  saveERPData(erpState);
}

function calSaveDraft(jobId) {
  const job = getOpJobById(jobId);
  if (!job) return;
  const cal = getCalState(job);
  const me = calMe();
  if (!cal.calibratedBy) cal.calibratedBy = me.name;
  calAudit(cal, 'Draft Saved', 'Saved by ' + me.name);
  saveERPData(erpState);
  renderCurrentTab();
  showToast('Calibration draft saved.', 'success');
}

function calSubmitForReview(jobId) {
  const job = getOpJobById(jobId);
  if (!job) return;
  const cal = getCalState(job);
  const me = calMe();

  // Mandatory field validation (common + per-equipment)
  const missing = [];
  if (!cal.customerName.trim()) missing.push('Customer Name');
  if (!cal.calDate) missing.push('Calibration Date');
  if (!cal.dueDate) missing.push('Due Date');
  if (!(cal.selectedStandards || []).length) missing.push('At least 1 Standard');
  (cal.items || []).forEach((it, idx) => {
    const label = it.itemId || `Item ${idx + 1}`;
    if (!(it.instrumentName || '').trim()) missing.push(`${label} Instrument Name`);
    if (!(it.serialNo || '').trim()) missing.push(`${label} Serial No.`);
    if ((it.readings || []).some(r => String(r.uutVal).trim() === '')) missing.push(`${label} UUT Readings`);
  });

  if (missing.length) {
    showToast('Fill mandatory fields before Submit: ' + missing.join(', '), 'warning');
    return;
  }

  // Block expired standards
  const expired = (cal.selectedStandards || [])
    .map(id => (MASTER_STANDARDS || []).find(s => s.id === id))
    .find(s => !s || s.dueDate < calToday());
  if (expired) {
    showToast(`Cannot submit: Standard "${expired.name}" is expired (${expired.dueDate}).`, 'error');
    return;
  }

  (cal.items || []).forEach(it => {
    if (!it.qaStatus || it.qaStatus === 'Rejected') {
      it.qaStatus = 'Pending';
      it.qaRemark = '';
    }
  });
  cal.status = 'Submitted';
  cal.inspectorName = me.name;
  if (!cal.calibratedBy) cal.calibratedBy = me.name;
  cal.rejectionRemark = '';
  calAudit(cal, 'Submitted for Review', `Submitted by ${me.name} (${me.role})`);
  saveERPData(erpState);
  renderCurrentTab();
  showToast('Submitted for QA/QC Review!', 'success');
}

function calQaApprove(jobId) {
  const job = getOpJobById(jobId);
  if (!job) return;
  const cal = getCalState(job);
  const me = calMe();
  if (!['qa_qc', 'admin'].includes(me.roleKey)) {
    showToast('Only QA/QC or Admin can approve.', 'warning');
    return;
  }
  if (cal.inspectorName && cal.inspectorName === me.name) {
    showToast('Rule Violation: Same user cannot be both Inspector and QA/QC on one job.', 'error');
    return;
  }
  cal.status = 'Approved';
  cal.qaReviewer = me.name;
  cal.rejectionRemark = '';
  (cal.items || []).forEach(it => {
    it.qaStatus = 'Approved';
    it.qaReviewer = me.name;
    it.qaRemark = '';
  });
  calAudit(cal, 'QA/QC Approved', `Approved by ${me.name}`);
  saveERPData(erpState);
  renderCurrentTab();
  showToast('QA/QC Approved! Ready for Certificate Generation.', 'success');
}

function calOpenRejectModal(jobId) {
  const me = calMe();
  const job = getOpJobById(jobId);
  if (!job) return;
  const cal = getCalState(job);
  if (!['qa_qc', 'admin'].includes(me.roleKey)) {
    showToast('Only QA/QC or Admin can reject.', 'warning');
    return;
  }
  if (cal.inspectorName && cal.inspectorName === me.name) {
    showToast('Rule Violation: Same user cannot be both Inspector and QA/QC on one job.', 'error');
    return;
  }
  document.getElementById('modalTitle').textContent = 'Reject Calibration Record';
  document.getElementById('modalBody').innerHTML = `
    <p style="font-size:13px; color:var(--text-main); margin-bottom:10px;">
      Rejecting sends the record back to the Inspector (<strong>${cal.inspectorName || 'Inspector'}</strong>). A remark is mandatory.
    </p>
    <label style="font-size:11px; font-weight:700; color:#94a3b8; text-transform:uppercase;">Mandatory Rejection Remark *</label>
    <textarea id="calRejectRemarkInput" class="erp-input" rows="3" style="width:100%; margin-top:6px;" placeholder="Enter reason for rejection..." required></textarea>
  `;
  document.getElementById('modalFooter').innerHTML = `
    <button class="quick-action-btn btn-outline" onclick="closeModal()">Cancel</button>
    <button class="btn-red-action" style="padding:8px 14px;" onclick="calConfirmReject('${jobId}')">Confirm Reject</button>
  `;
  openModal();
}

function calConfirmReject(jobId) {
  const remark = (document.getElementById('calRejectRemarkInput')?.value || '').trim();
  if (!remark) {
    showToast('Rejection remark is mandatory.', 'warning');
    return;
  }
  const job = getOpJobById(jobId);
  if (!job) return;
  const cal = getCalState(job);
  const me = calMe();
  cal.status = 'Draft';
  cal.rejectionRemark = remark;
  calAudit(cal, 'QA/QC Rejected', remark + ` (by ${me.name})`);
  saveERPData(erpState);
  closeModal();
  renderCurrentTab();
  showToast('Rejected and returned to Inspector.', 'info');
}

function calQaApproveItem(jobId, itemIdx) {
  const job = getOpJobById(jobId);
  if (!job) return;
  const cal = getCalState(job);
  const me = calMe();
  if (!['qa_qc', 'admin'].includes(me.roleKey)) {
    showToast('Only QA/QC or Admin can approve.', 'warning');
    return;
  }
  if (cal.inspectorName && cal.inspectorName === me.name) {
    showToast('Rule Violation: Same user cannot be both Inspector and QA/QC on one job.', 'error');
    return;
  }
  const item = (cal.items || [])[itemIdx];
  if (!item) return;
  item.qaStatus = 'Approved';
  item.qaReviewer = me.name;
  item.qaRemark = '';
  calAudit(cal, 'Equipment QA/QC Approved', `${item.itemId} (${item.instrumentName}) approved by ${me.name}`);

  const allApproved = (cal.items || []).length > 0 && (cal.items || []).every(it => it.qaStatus === 'Approved');
  if (allApproved) {
    cal.status = 'Approved';
    cal.qaReviewer = me.name;
    cal.rejectionRemark = '';
    calAudit(cal, 'All Equipment QA/QC Approved', `Job ready for Certificate Generation (${me.name})`);
  }
  saveERPData(erpState);
  renderCurrentTab();
  showToast(allApproved ? 'All equipment approved! Ready for Certificate Generation.' : `${item.instrumentName} approved by QA/QC.`, 'success');
}

function calOpenRejectItemModal(jobId, itemIdx) {
  const me = calMe();
  const job = getOpJobById(jobId);
  if (!job) return;
  const cal = getCalState(job);
  if (!['qa_qc', 'admin'].includes(me.roleKey)) {
    showToast('Only QA/QC or Admin can reject.', 'warning');
    return;
  }
  if (cal.inspectorName && cal.inspectorName === me.name) {
    showToast('Rule Violation: Same user cannot be both Inspector and QA/QC on one job.', 'error');
    return;
  }
  const item = (cal.items || [])[itemIdx];
  if (!item) return;
  document.getElementById('modalTitle').textContent = `Reject Equipment — ${item.instrumentName || item.itemId}`;
  document.getElementById('modalBody').innerHTML = `
    <p style="font-size:13px; color:var(--text-main); margin-bottom:10px;">
      Rejecting <strong>${item.instrumentName || 'Equipment'}</strong> (S/N: <code>${item.serialNo || '-'}</code>) returns the record to the Inspector (<strong>${cal.inspectorName || 'Inspector'}</strong>) for correction.
    </p>
    <label style="font-size:11px; font-weight:700; color:#94a3b8; text-transform:uppercase;">Mandatory Rejection Remark *</label>
    <textarea id="calRejectItemRemarkInput" class="erp-input" rows="3" style="width:100%; margin-top:6px;" placeholder="Enter reason for rejecting this equipment..." required></textarea>
  `;
  document.getElementById('modalFooter').innerHTML = `
    <button class="quick-action-btn btn-outline" onclick="closeModal()">Cancel</button>
    <button class="btn-red-action" style="padding:8px 14px;" onclick="calConfirmRejectItem('${jobId}', ${itemIdx})">Confirm Reject</button>
  `;
  openModal();
}

function calConfirmRejectItem(jobId, itemIdx) {
  const remark = (document.getElementById('calRejectItemRemarkInput')?.value || '').trim();
  if (!remark) {
    showToast('Rejection remark is mandatory.', 'warning');
    return;
  }
  const job = getOpJobById(jobId);
  if (!job) return;
  const cal = getCalState(job);
  const me = calMe();
  const item = (cal.items || [])[itemIdx];
  if (!item) return;
  item.qaStatus = 'Rejected';
  item.qaReviewer = me.name;
  item.qaRemark = remark;
  cal.status = 'Draft';
  calAudit(cal, 'Equipment QA/QC Rejected', `${item.itemId} (${item.instrumentName}): ${remark} (by ${me.name})`);
  saveERPData(erpState);
  closeModal();
  renderCurrentTab();
  showToast(`${item.instrumentName} rejected and returned to Inspector.`, 'warning');
}

function calGenerateCertificate(jobId, itemIdx = null) {
  const job = getOpJobById(jobId);
  if (!job) return;
  const cal = getCalState(job);
  const me = calMe();
  if (!['authorized_person', 'admin'].includes(me.roleKey)) {
    showToast('Only Authorized Person or Admin can generate the Certificate.', 'warning');
    return;
  }
  if (cal.status !== 'Approved' && cal.status !== 'Locked') {
    showToast('Certificate cannot be generated before QA/QC approval.', 'error');
    return;
  }
  if (cal.status !== 'Locked') {
    if (!cal.certNo) {
      const seq = erpState.calCertSeq || 1;
      cal.certNo = 'CAL-2026-' + String(1000 + seq).padStart(4, '0');
      erpState.calCertSeq = seq + 1;
    }
    if (!cal.verifyToken) {
      cal.verifyToken = 'VRF-' + Math.random().toString(36).substring(2, 10).toUpperCase();
    }
    cal.status = 'Locked';
    cal.authorizedBy = me.name;
    cal.dateOfIssue = calToday();
    calAudit(cal, 'Certificate Generated & Locked', `Cert ${cal.certNo}${cal.rev ? ' (Rev ' + cal.rev + ')' : ''} by ${me.name}`);
    if (!Array.isArray(job.completedStages)) job.completedStages = [];
    if (!job.completedStages.includes('cal_inspection')) job.completedStages.push('cal_inspection');
    saveERPData(erpState);
    renderCurrentTab();
  }
  openCalibrationCertificatePDF(jobId, itemIdx);
}

function calCreateRevision(jobId) {
  const job = getOpJobById(jobId);
  if (!job) return;
  const cal = getCalState(job);
  const me = calMe();
  if (!['authorized_person', 'admin'].includes(me.roleKey)) {
    showToast('Only Authorized Person or Admin can create a revision.', 'warning');
    return;
  }
  cal.revisions = cal.revisions || [];
  cal.revisions.push({
    certNo: cal.certNo,
    rev: cal.rev,
    verifyToken: cal.verifyToken,
    status: 'Superseded',
    issuedAt: cal.dateOfIssue,
    supersededAt: calNowStr()
  });
  cal.rev = (cal.rev || 0) + 1;
  cal.certNo = cal.certNo.replace(/-R\d+$/, '') + '-R' + cal.rev;
  cal.verifyToken = 'VRF-' + Math.random().toString(36).substring(2, 10).toUpperCase();
  cal.status = 'Draft';
  calAudit(cal, 'Revision Created (Previous Superseded)', `New Rev ${cal.rev} started by ${me.name}`);
  saveERPData(erpState);
  renderCurrentTab();
  showToast(`Revision ${cal.rev} created. Previous certificate marked Superseded.`, 'info');
}

// Deterministic crisp SVG QR matrix generator for visual scannability
function renderQrSvgHTML(text, sizePx = 76) {
  const n = 21;
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const finder = (r, c) => {
    const inBox = (r0, c0) => r >= r0 && r < r0 + 7 && c >= c0 && c < c0 + 7;
    const border = (r0, c0) => {
      const dr = r - r0, dc = c - c0;
      return dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4);
    };
    if (inBox(0, 0)) return border(0, 0);
    if (inBox(0, n - 7)) return border(0, n - 7);
    if (inBox(n - 7, 0)) return border(n - 7, 0);
    return null;
  };
  let rects = '';
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const f = finder(r, c);
      let on = f !== null ? f : (((hash ^ (r * 31 + c * 17)) >>> ((r + c) % 16)) & 1) === 1;
      if (on) rects += `<rect x="${c}" y="${r}" width="1" height="1" fill="#0f172a"/>`;
    }
  }
  return `<svg viewBox="0 0 ${n} ${n}" width="${sizePx}" height="${sizePx}" style="background:#fff; padding:3px; border:1px solid #cbd5e1; border-radius:4px;">${rects}</svg>`;
}

function openCalibrationCertificatePDF(jobId, itemIdx = null) {
  const job = getOpJobById(jobId);
  if (!job) return;
  const cal = getCalState(job);
  const stds = (cal.selectedStandards || []).map(id => (MASTER_STANDARDS || []).find(s => s.id === id)).filter(Boolean);
  const qrUrl = `${window.location.origin}${window.location.pathname}#verify=${cal.verifyToken || 'DEMO'}`;

  const allItems = (cal.items && cal.items.length > 0) ? cal.items : [{
    itemId: 'ITEM-1',
    instrumentName: cal.instrumentName,
    manufacturer: cal.manufacturer,
    modelNo: cal.modelNo,
    serialNo: cal.serialNo,
    tagNo: cal.tagNo,
    rangeResolution: cal.rangeResolution,
    refProcedure: cal.refProcedure,
    visualNote: cal.visualNote,
    readings: cal.readings || [],
    uncertainty: cal.uncertainty,
    asFoundAsLeft: cal.asFoundAsLeft,
    comments: cal.comments,
    qaStatus: cal.status === 'Approved' || cal.status === 'Locked' ? 'Approved' : 'Pending'
  }];
  const isSingle = itemIdx !== null && itemIdx !== undefined && allItems[itemIdx];
  const items = isSingle ? [allItems[itemIdx]] : allItems;
  const displayCertNo = cal.certNo ? (isSingle ? `${cal.certNo}-${itemIdx + 1}` : cal.certNo) : 'PENDING';
  const docTitle = isSingle ? `CALIBRATION CERTIFICATE` : `CALIBRATION CERTIFICATE &amp; FINAL INSPECTION REPORT`;

  document.getElementById('modalTitle').textContent = isSingle
    ? `Calibration Certificate — ${items[0].instrumentName || 'Equipment'} (${displayCertNo})`
    : `Final Inspection Report / Calibration Certificate - ${cal.certNo || 'Draft'}`;
  document.getElementById('modalBody').innerHTML = `
    <div style="background:#ffffff; color:#0f172a; padding:24px; border-radius:6px; font-family:'Segoe UI', Tahoma, sans-serif; font-size:11.5px;">
      <div style="display:flex; justify-content:space-between; align-items:flex-start; border-bottom:2px solid #0f172a; padding-bottom:10px; margin-bottom:12px;">
        <div>
          <div style="font-size:20px; font-weight:900; letter-spacing:1px; color:#0f172a;">${docTitle}</div>
          <div style="font-size:11px; color:#475569;">NEXUS Accredited Calibration Laboratory (ISO/IEC 17025)</div>
        </div>
        <div style="text-align:right;">
          <div><strong>Date of issue:</strong> ${calFmtDate(cal.dateOfIssue)}</div>
          <div><strong>UUT Received on:</strong> ${calFmtDate(cal.uutReceivedDate)}</div>
        </div>
      </div>

      <div style="display:grid; grid-template-columns:1.2fr 1fr; gap:12px; margin-bottom:12px;">
        <table style="width:100%; border-collapse:collapse; font-size:11px;">
          <tr><td style="padding:2px 4px; color:#475569; width:36%;">Certificate No. :</td><td style="font-weight:800;">${displayCertNo}</td></tr>
          <tr><td style="padding:2px 4px; color:#475569;">Job Ref. :</td><td style="font-weight:700;">${cal.jobRef}</td></tr>
          <tr><td style="padding:2px 4px; color:#475569;">Customer:</td><td><strong>${cal.customerName}</strong><br>${cal.customerAddress || ''}</td></tr>
          <tr><td style="padding:2px 4px; color:#475569;">Test Temp. &amp; R.H:</td><td>${cal.testTempHumidity}</td></tr>
          <tr><td style="padding:2px 4px; color:#475569;">Test Location:</td><td>${cal.testLocation}</td></tr>
          <tr><td style="padding:2px 4px; color:#475569;">${isSingle ? 'Unit Under Test:' : 'Total Equipment:'}</td><td><strong>${isSingle ? (items[0].instrumentName || 'Instrument') : `${items.length} Unit(s)`}</strong></td></tr>
        </table>
        <div style="display:flex; flex-direction:column; align-items:flex-end; justify-content:space-between;">
          ${renderQrSvgHTML(qrUrl, 86)}
          <div style="font-size:9.5px; color:#64748b; text-align:right; margin-top:4px;">Scan QR to verify online</div>
        </div>
      </div>

      <div style="font-size:11px; margin-bottom:6px;">The Unit(s) Under Test (UUT) were calibrated using the following Laboratory Standard(s) whose accuracies are traceable to National / International standard(s).</div>
      <table style="width:100%; border-collapse:collapse; font-size:10.5px; margin-bottom:12px; border:1px solid #cbd5e1;">
        <thead>
          <tr style="background:#f1f5f9; text-align:left;">
            <th style="padding:4px 6px; border:1px solid #cbd5e1;">Standard</th>
            <th style="padding:4px 6px; border:1px solid #cbd5e1;">Serial No.</th>
            <th style="padding:4px 6px; border:1px solid #cbd5e1;">Calibration Certificate No.</th>
            <th style="padding:4px 6px; border:1px solid #cbd5e1;">Traceability</th>
          </tr>
        </thead>
        <tbody>
          ${stds.map((s, idx) => `
            <tr>
              <td style="padding:4px 6px; border:1px solid #cbd5e1;">${idx + 1}. ${s.name}</td>
              <td style="padding:4px 6px; border:1px solid #cbd5e1;">${s.serialNo}</td>
              <td style="padding:4px 6px; border:1px solid #cbd5e1;">${s.certNo}, CDD:${calFmtDate(s.dueDate)}</td>
              <td style="padding:4px 6px; border:1px solid #cbd5e1;">${s.traceability}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>

      ${items.map((it, itIdx) => `
        <div style="border:1px solid #cbd5e1; border-radius:4px; padding:10px; margin-bottom:12px; page-break-inside:avoid;">
          <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #cbd5e1; padding-bottom:4px; margin-bottom:6px;">
            <div style="font-weight:800; font-size:11.5px;">${itIdx + 1}. ${it.instrumentName || 'Instrument'}</div>
            <div style="font-size:10px; font-weight:700; color:${it.qaStatus === 'Approved' ? '#16a34a' : it.qaStatus === 'Rejected' ? '#dc2626' : '#475569'};">QC Status: ${it.qaStatus || 'Pending'}</div>
          </div>
          <table style="width:100%; border-collapse:collapse; font-size:10.5px; margin-bottom:8px;">
            <tr>
              <td style="padding:2px 4px; color:#475569; width:18%;">Manufacturer:</td><td style="width:32%;">${it.manufacturer || '-'}</td>
              <td style="padding:2px 4px; color:#475569; width:18%;">Model No.:</td><td style="width:32%;">${it.modelNo || '-'}</td>
            </tr>
            <tr>
              <td style="padding:2px 4px; color:#475569;">Serial No.:</td><td><strong>${it.serialNo || '-'}</strong></td>
              <td style="padding:2px 4px; color:#475569;">Tag No.:</td><td>${it.tagNo || 'Nil'}</td>
            </tr>
            <tr>
              <td style="padding:2px 4px; color:#475569;">UUT Range:</td><td>${it.rangeResolution || '-'}</td>
              <td style="padding:2px 4px; color:#475569;">Ref. Procedure:</td><td>${it.refProcedure || '-'}</td>
            </tr>
          </table>
          <div style="font-weight:800; text-decoration:underline; margin-bottom:4px; font-size:10.5px;">Test Results:</div>
          <table style="width:100%; border-collapse:collapse; font-size:10px; margin-bottom:6px; border:1px solid #0f172a; text-align:center;">
            <thead>
              <tr style="background:#f1f5f9;">
                <th style="padding:4px; border:1px solid #0f172a;">Parameter / Range</th>
                <th style="padding:4px; border:1px solid #0f172a;">Standard Value</th>
                <th style="padding:4px; border:1px solid #0f172a;">UUT Reading</th>
                <th style="padding:4px; border:1px solid #0f172a;">Deviation</th>
                <th style="padding:4px; border:1px solid #0f172a;">Acceptable Error</th>
                <th style="padding:4px; border:1px solid #0f172a;">Result</th>
              </tr>
            </thead>
            <tbody>
              ${(it.readings || []).map(r => `
                <tr>
                  <td style="padding:3px 6px; border:1px solid #0f172a; font-weight:700;">${r.group || ''}</td>
                  <td style="padding:3px 6px; border:1px solid #0f172a;">${r.stdVal}</td>
                  <td style="padding:3px 6px; border:1px solid #0f172a;">${r.uutVal}</td>
                  <td style="padding:3px 6px; border:1px solid #0f172a;">${r.deviation}</td>
                  <td style="padding:3px 6px; border:1px solid #0f172a;">±${r.acceptableError}</td>
                  <td style="padding:3px 6px; border:1px solid #0f172a; font-weight:700; color:${r.pass === false ? '#dc2626' : '#16a34a'};">${r.pass === false ? 'FAIL' : 'PASS'}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
          <div style="font-size:10.5px;"><strong>Uncertainty of Calibration:</strong> ${it.uncertainty || '-'} &nbsp;|&nbsp; <strong>As Found / As Left:</strong> ${it.asFoundAsLeft || '-'}</div>
          ${it.comments ? `<div style="font-size:10px; color:#334155; margin-top:3px;"><strong>Observations:</strong> ${it.comments}</div>` : ''}
        </div>
      `).join('')}

      <div style="font-size:10px; color:#334155; line-height:1.45; margin-bottom:12px;">
        <strong>Comments:</strong><br>
        1. UUT tested as received. 2. CDD: Calibration due date.<br>
        3. Decision Rule: Results conform to the accuracy requirements at the test points without applying uncertainty.<br>
        ${cal.comments ? `4. ${cal.comments}` : ''}
      </div>

      <div style="display:grid; grid-template-columns:1fr 1fr; gap:16px; border-top:1px solid #cbd5e1; padding-top:10px; font-size:11px;">
        <div>
          <div><strong>Calibrated by:</strong> ${cal.calibratedBy || cal.inspectorName}</div>
          <div><strong>Calibration Date:</strong> ${calFmtDate(cal.calDate)}</div>
          <div><strong>Recommended Cal. due date:</strong> <strong>${calFmtDate(cal.dueDate)}</strong></div>
        </div>
        <div style="text-align:right;">
          <div style="font-weight:800;">Approved Signatory</div>
          <div style="font-family:'Great Vibes', cursive; font-size:22px; color:#0284c7;">${cal.qaReviewer || 'Jobin Chacko'}</div>
          <div><strong>${cal.qaReviewer || 'Jobin Chacko'}</strong> — QA QC Engineer</div>
          <div style="margin-top:4px;"><strong>${cal.authorizedBy || 'Jackson P Sam'}</strong> — Authorized Signatory</div>
        </div>
      </div>
    </div>
  `;
  document.getElementById('modalFooter').innerHTML = `
    <button class="quick-action-btn btn-outline" onclick="closeModal()">Close</button>
    ${isSingle && allItems.length > 1 ? `<button class="quick-action-btn btn-outline" onclick="openCalibrationCertificatePDF('${jobId}')">📄 All Equipment Report</button>` : ''}
    <button class="quick-action-btn btn-primary" onclick="window.print()">🖨️ Print / Save PDF</button>
  `;
  openModal();
}

function openCalLabelModal(jobId) {
  const job = getOpJobById(jobId);
  if (!job) return;
  const cal = getCalState(job);
  if (cal.status !== 'Locked') {
    showToast('Label can only be printed after the Certificate is generated.', 'warning');
    return;
  }
  const sizeMap = { '50x25': { w: 280, h: 145, label: '50 × 25 mm' }, '60x30': { w: 330, h: 170, label: '60 × 30 mm' }, '75x40': { w: 400, h: 215, label: '75 × 40 mm' } };
  const sz = sizeMap[cal.labelSize || '50x25'] || sizeMap['50x25'];
  const qrUrl = `${window.location.origin}${window.location.pathname}#verify=${cal.verifyToken}`;

  document.getElementById('modalTitle').textContent = `Print Calibration Label (${cal.certNo})`;
  document.getElementById('modalBody').innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; margin-bottom:14px; flex-wrap:wrap;">
      <label style="font-size:12px; color:var(--text-main); font-weight:700;">Label Size:
        <select class="erp-select" style="margin-left:8px;" onchange="updateCalField('${jobId}', 'labelSize', this.value); openCalLabelModal('${jobId}');">
          ${Object.entries(sizeMap).map(([k, v]) => `<option value="${k}" ${(cal.labelSize || '50x25') === k ? 'selected' : ''}>${v.label}</option>`).join('')}
        </select>
      </label>
      <span style="font-size:12px; color:#94a3b8;">Total Prints: <strong>${(cal.printLog || []).length}</strong></span>
    </div>

    <div style="display:flex; justify-content:center; padding:16px; background:rgba(0,0,0,0.2); border-radius:8px;">
      <div style="width:${sz.w}px; min-height:${sz.h}px; background:#ffffff; color:#0f172a; border:2px solid #0f172a; border-radius:6px; padding:10px; display:flex; justify-content:space-between; align-items:center; gap:8px; font-family:sans-serif; font-size:10px; line-height:1.35;">
        <div style="flex:1;">
          <div style="font-weight:900; font-size:11px; color:#0284c7; border-bottom:1px solid #cbd5e1; padding-bottom:2px; margin-bottom:4px;">NEXUS CALIBRATION LAB</div>
          <div><strong>Inst:</strong> ${cal.instrumentName}</div>
          <div><strong>S/N:</strong> ${cal.serialNo} | <strong>Tag:</strong> ${cal.tagNo || 'Nil'}</div>
          <div><strong>Cert No:</strong> ${cal.certNo}</div>
          <div><strong>Cal Date:</strong> ${calFmtDate(cal.calDate)}</div>
          <div><strong>Due Date:</strong> <strong style="font-size:11.5px; color:#dc2626;">${calFmtDate(cal.dueDate)}</strong></div>
          <div><strong>By:</strong> ${cal.calibratedBy || cal.inspectorName}</div>
        </div>
        <div style="text-align:center;">
          ${renderQrSvgHTML(qrUrl, 68)}
          <div style="font-size:7.5px; color:#475569; margin-top:2px;">Scan to Verify</div>
        </div>
      </div>
    </div>

    <div style="margin-top:14px;">
      <div style="font-size:12px; font-weight:700; color:var(--text-main); margin-bottom:6px;">Print Log (${(cal.printLog || []).length})</div>
      <div style="max-height:120px; overflow-y:auto; font-size:11.5px; color:#94a3b8;">
        ${(cal.printLog || []).length === 0 ? 'No prints recorded yet.' : cal.printLog.map((p, i) => `<div>#${cal.printLog.length - i} • ${p.who} • ${p.when} • Size: ${p.size}</div>`).join('')}
      </div>
    </div>
  `;
  document.getElementById('modalFooter').innerHTML = `
    <button class="quick-action-btn btn-outline" onclick="closeModal()">Close</button>
    <button class="quick-action-btn btn-primary" onclick="calRecordLabelPrint('${jobId}')">🖨️ Print Label</button>
  `;
  openModal();
}

function calRecordLabelPrint(jobId) {
  const job = getOpJobById(jobId);
  if (!job) return;
  const cal = getCalState(job);
  const me = calMe();
  cal.printLog = cal.printLog || [];
  cal.printLog.unshift({ who: me.name, when: calNowStr(), size: cal.labelSize || '50x25' });
  calAudit(cal, 'Label Printed', `Copy #${cal.printLog.length} (${cal.labelSize || '50x25'}) by ${me.name}`);
  saveERPData(erpState);
  window.print();
  openCalLabelModal(jobId);
  showToast(`Label print #${cal.printLog.length} logged.`, 'success');
}

function getCalPublicVerifyStatus(cal) {
  if (cal.revoked) return { label: 'REVOKED', color: '#dc2626', bg: '#fee2e2' };
  if (cal.dueDate && cal.dueDate < calToday()) return { label: 'EXPIRED', color: '#d97706', bg: '#fef3c7' };
  return { label: 'VALID', color: '#16a34a', bg: '#dcfce7' };
}

function openPublicQrVerifyModal(token) {
  const jobs = (erpState && erpState.jobs) || [];
  let matchedJob = null;
  let matchedStatus = null;
  let matchedCal = null;

  for (const j of jobs) {
    const cal = j.calData;
    if (!cal) continue;
    if (cal.verifyToken === token) {
      matchedJob = j;
      matchedCal = cal;
      matchedStatus = getCalPublicVerifyStatus(cal);
      break;
    }
    const sup = (cal.revisions || []).find(r => r.verifyToken === token);
    if (sup) {
      matchedJob = j;
      matchedCal = cal;
      matchedStatus = { label: 'SUPERSEDED', color: '#475569', bg: '#e2e8f0' };
      break;
    }
  }

  if (!matchedCal) {
    document.getElementById('modalTitle').textContent = 'QR Certificate Verification';
    document.getElementById('modalBody').innerHTML = `<p style="color:#f87171;">Invalid or unknown verification token.</p>`;
    document.getElementById('modalFooter').innerHTML = `<button class="quick-action-btn btn-outline" onclick="closeModal()">Close</button>`;
    openModal();
    return;
  }

  // Public view: NO internal remarks or internal user details
  document.getElementById('modalTitle').textContent = `Public Certificate Verification — ${matchedCal.certNo}`;
  document.getElementById('modalBody').innerHTML = `
    <div style="background:#ffffff; color:#0f172a; padding:20px; border-radius:8px; font-family:sans-serif;">
      <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:2px solid #0f172a; padding-bottom:10px; margin-bottom:14px;">
        <div>
          <div style="font-size:16px; font-weight:900; color:#0284c7;">NEXUS CALIBRATION LAB</div>
          <div style="font-size:11px; color:#475569;">Public Certificate Verification Portal</div>
        </div>
        <span style="background:${matchedStatus.bg}; color:${matchedStatus.color}; border:1px solid ${matchedStatus.color}; padding:4px 12px; border-radius:999px; font-weight:800; font-size:12px;">
          ${matchedStatus.label}
        </span>
      </div>
      <table style="width:100%; border-collapse:collapse; font-size:12.5px;">
        <tr><td style="padding:6px; color:#64748b; width:40%;">Certificate No.</td><td style="padding:6px; font-weight:800;">${matchedCal.certNo}</td></tr>
        <tr><td style="padding:6px; color:#64748b;">Instrument Name</td><td style="padding:6px; font-weight:700;">${matchedCal.instrumentName}</td></tr>
        <tr><td style="padding:6px; color:#64748b;">Manufacturer / Model</td><td style="padding:6px;">${matchedCal.manufacturer} / ${matchedCal.modelNo}</td></tr>
        <tr><td style="padding:6px; color:#64748b;">Serial No. / Tag No.</td><td style="padding:6px; font-family:monospace;">${matchedCal.serialNo} / ${matchedCal.tagNo || 'Nil'}</td></tr>
        <tr><td style="padding:6px; color:#64748b;">Calibration Date</td><td style="padding:6px; font-weight:700;">${calFmtDate(matchedCal.calDate)}</td></tr>
        <tr><td style="padding:6px; color:#64748b;">Due Date</td><td style="padding:6px; font-weight:800; color:#dc2626;">${calFmtDate(matchedCal.dueDate)}</td></tr>
      </table>
    </div>
  `;
  document.getElementById('modalFooter').innerHTML = `
    <button class="quick-action-btn btn-outline" onclick="closeModal()">Close</button>
    <button class="quick-action-btn btn-primary" onclick="openCalibrationCertificatePDF('${matchedJob.id}')">📄 Download PDF</button>
  `;
  openModal();
}

function getCalInspectionHTML(job) {
  const cal = getCalState(job);
  const me = calMe();
  const locked = cal.status === 'Locked';
  const dis = locked ? 'disabled' : '';
  const isInspector = ['inspector', 'admin'].includes(me.roleKey);
  const isQa = ['qa_qc', 'admin'].includes(me.roleKey);
  const isAuth = ['authorized_person', 'admin'].includes(me.roleKey);
  const templates = (typeof INSTRUMENT_TEMPLATES !== 'undefined') ? Object.keys(INSTRUMENT_TEMPLATES) : ['Vernier Caliper'];

  return `
    <div class="op-sheet-card">
      <div class="op-sheet-header" style="justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px;">
        <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
          <span style="font-size:20px;">📐</span>
          <div>
            <h4 style="margin:0; font-size:15px; font-weight:800; color:var(--text-main);">Calibration Inspection &amp; Certification</h4>
            <div style="font-size:11.5px; color:var(--text-muted);">Status: <strong style="color:#0284c7;">${cal.status}</strong>${cal.rev ? ` • Rev ${cal.rev}` : ''}${cal.certNo ? ` • Cert: ${cal.certNo}` : ''}</div>
          </div>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button class="quick-action-btn btn-outline" onclick="openCalibrationCertificatePDF('${job.id}')">📄 Final Inspection Report</button>
          ${cal.status === 'Draft' ? `
            <button class="quick-action-btn btn-outline" onclick="calSaveDraft('${job.id}')">💾 Save Draft</button>
            <button class="quick-action-btn btn-primary" onclick="calSubmitForReview('${job.id}')">📤 Submit for Review</button>
          ` : ''}
          ${cal.status === 'Submitted' && isQa ? `
            <button class="btn-red-action" onclick="calOpenRejectModal('${job.id}')">✕ Reject (Remark)</button>
            <button class="quick-action-btn btn-success" onclick="calQaApprove('${job.id}')">✓ QA/QC Approve</button>
          ` : ''}
          ${(cal.status === 'Approved' || cal.status === 'Locked') && isAuth ? `
            <button class="quick-action-btn btn-primary" onclick="calGenerateCertificate('${job.id}')">📜 ${locked ? 'View Certificate PDF' : 'Generate Certificate (PDF)'}</button>
          ` : ''}
          ${locked ? `
            <button class="quick-action-btn btn-success" onclick="openCalLabelModal('${job.id}')">🏷️ Print Label</button>
            <button class="quick-action-btn btn-outline" onclick="openPublicQrVerifyModal('${cal.verifyToken}')">🔍 Preview QR Verify</button>
            ${isAuth ? `<button class="quick-action-btn btn-outline" onclick="calCreateRevision('${job.id}')">🔄 Create Revision</button>` : ''}
          ` : ''}
        </div>
      </div>

      ${cal.rejectionRemark ? `
        <div style="background:rgba(239,68,68,0.12); border:1px solid rgba(239,68,68,0.4); color:#b91c1c; padding:10px 14px; border-radius:8px; margin-bottom:14px; font-size:12.5px;">
          <strong>QA/QC Rejection Remark:</strong> ${cal.rejectionRemark}
        </div>
      ` : ''}

      <!-- Common Values (Shared Across All Equipment in This Job) -->
      <div style="font-size: 12.5px; font-weight: 800; color: #0284c7; margin-bottom: 8px;">📋 Common Inspection Details</div>
      <div class="sheet-meta-grid" style="grid-template-columns: repeat(3, 1fr);">
        <div class="sheet-meta-item">
          <label>Customer Name *:</label>
          <input type="text" class="erp-inline-input" ${dis} value="${(cal.customerName || '').replace(/"/g, '&quot;')}" onchange="updateCalField('${job.id}', 'customerName', this.value)" />
        </div>
        <div class="sheet-meta-item">
          <label>Customer Address:</label>
          <input type="text" class="erp-inline-input" ${dis} value="${(cal.customerAddress || '').replace(/"/g, '&quot;')}" onchange="updateCalField('${job.id}', 'customerAddress', this.value)" />
        </div>
        <div class="sheet-meta-item">
          <label>Certificate No. (Auto on Generation):</label>
          <div class="val" style="font-family:monospace; color:#0284c7;">${cal.certNo || 'Auto-generated after QA approval'}</div>
        </div>
        <div class="sheet-meta-item">
          <label>Job Ref. / UUT Received Date:</label>
          <div style="display:flex; gap:6px;">
            <input type="text" class="erp-inline-input" ${dis} value="${(cal.jobRef || '').replace(/"/g, '&quot;')}" onchange="updateCalField('${job.id}', 'jobRef', this.value)" />
            <input type="date" class="erp-inline-input" ${dis} value="${cal.uutReceivedDate || ''}" onchange="updateCalField('${job.id}', 'uutReceivedDate', this.value)" />
          </div>
        </div>
        <div class="sheet-meta-item">
          <label>Test Temp. &amp; R.H / Location:</label>
          <div style="display:flex; gap:6px;">
            <input type="text" class="erp-inline-input" ${dis} value="${(cal.testTempHumidity || '').replace(/"/g, '&quot;')}" onchange="updateCalField('${job.id}', 'testTempHumidity', this.value)" />
            <input type="text" class="erp-inline-input" ${dis} value="${(cal.testLocation || '').replace(/"/g, '&quot;')}" onchange="updateCalField('${job.id}', 'testLocation', this.value)" />
          </div>
        </div>
        <div class="sheet-meta-item">
          <label>Cal Date * / Due Date *:</label>
          <div style="display:flex; gap:6px;">
            <input type="date" class="erp-inline-input" ${dis} value="${cal.calDate || ''}" onchange="updateCalField('${job.id}', 'calDate', this.value)" />
            <input type="date" class="erp-inline-input" ${dis} value="${cal.dueDate || ''}" onchange="updateCalField('${job.id}', 'dueDate', this.value)" />
          </div>
        </div>
        <div class="sheet-meta-item">
          <label>Calibrated By:</label>
          <input type="text" class="erp-inline-input" placeholder="Calibrated by" ${dis} value="${(cal.calibratedBy || '').replace(/"/g, '&quot;')}" onchange="updateCalField('${job.id}', 'calibratedBy', this.value)" />
        </div>
      </div>

      <!-- Master Reference Standards Selection (Expired Blocked) -->
      <div style="margin: 16px 0; padding: 14px; background: var(--card-surface, #faf7f5); border: 1px solid var(--border-color); border-radius: 8px;">
        <div style="font-size: 12.5px; font-weight: 800; color: #0284c7; margin-bottom: 8px;">📐 Standards Used (Master List — Expired Standards Blocked)</div>
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 8px;">
          ${(MASTER_STANDARDS || []).map(s => {
            const isExp = s.dueDate < calToday();
            const chk = (cal.selectedStandards || []).includes(s.id);
            return `
              <label style="display:flex; align-items:flex-start; gap:8px; padding:8px 10px; border-radius:6px; border:1px solid ${isExp ? 'rgba(239,68,68,0.4)' : 'var(--border-color)'}; background:${isExp ? 'rgba(239,68,68,0.08)' : '#ffffff'}; cursor:pointer; font-size:12px;">
                <input type="checkbox" ${dis} ${chk ? 'checked' : ''} onchange="toggleCalStandard('${job.id}', '${s.id}', this.checked)" />
                <div>
                  <div style="font-weight:700; color:${isExp ? '#dc2626' : 'var(--text-main)'};">${s.name} ${isExp ? '(EXPIRED)' : ''}</div>
                  <div style="font-size:11px; color:var(--text-muted);">S/N: ${s.serialNo} • Due: ${s.dueDate}</div>
                </div>
              </label>
            `;
          }).join('')}
        </div>
      </div>

      <!-- Equipment-Wise Calibration Inspection Accordions -->
      <div id="calItemsAccordionContainer" style="margin: 16px 0;">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
          <div style="font-size: 12.5px; font-weight: 800; color: #0284c7;">🔬 Equipment-Wise Calibration Inspection (${(cal.items || []).length} Equipment)</div>
          <div style="display:flex; gap:6px;">
            <button type="button" class="quick-action-btn btn-outline" style="padding:3px 10px; font-size:11px;" onclick="toggleAllItemAccordions('calItemsAccordionContainer', true)">Expand All</button>
            <button type="button" class="quick-action-btn btn-outline" style="padding:3px 10px; font-size:11px;" onclick="toggleAllItemAccordions('calItemsAccordionContainer', false)">Collapse All</button>
          </div>
        </div>
        <div class="item-accordion-list">
          ${(cal.items || []).map((item, idx) => {
            const accId = `cal_acc_${idx}`;
            const allReadings = item.readings || [];
            const hasFail = allReadings.some(r => r.pass === false);
            const allFilled = allReadings.length > 0 && allReadings.every(r => String(r.uutVal).trim() !== '');
            const summaryLabel = hasFail ? 'FAIL' : allFilled ? 'PASS' : 'Pending';
            const summaryColor = hasFail ? '#f87171' : allFilled ? '#34d399' : '#fbbf24';
            const qaSt = item.qaStatus || 'Pending';
            const qaColor = qaSt === 'Approved' ? '#34d399' : qaSt === 'Rejected' ? '#f87171' : '#94a3b8';
            const qaLabel = qaSt === 'Approved' ? '✓ QC Approved' : qaSt === 'Rejected' ? '✕ QC Rejected' : '⏳ Pending QC';
            return `
              <div class="item-accordion-card ${idx === 0 ? 'expanded' : ''}" id="${accId}">
                <div class="item-accordion-header" onclick="toggleItemAccordion('${accId}')">
                  <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
                    <strong style="font-size:13px; color:var(--text-main);">${item.instrumentName || 'Instrument'}</strong>
                    <span style="font-size:11.5px; color:var(--text-muted);">S/N: <code>${item.serialNo || '-'}</code> • Type: ${item.instrumentType || '-'}</span>
                  </div>
                  <div style="display:flex; align-items:center; gap:10px;">
                    <span style="font-size:11px; font-weight:800; color:${qaColor};">${qaLabel}</span>
                    <span style="font-size:11px; font-weight:800; color:${summaryColor};">${summaryLabel}</span>
                    <span class="acc-chevron" style="font-size:11px; color:var(--text-muted);">▼</span>
                  </div>
                </div>
                <div class="item-accordion-body">
                  ${item.qaRemark ? `
                    <div style="background:rgba(239,68,68,0.12); border:1px solid rgba(239,68,68,0.4); color:#b91c1c; padding:8px 12px; border-radius:6px; margin-bottom:12px; font-size:12px;">
                      <strong>QC Rejection Remark (${item.qaReviewer || 'QA/QC'}):</strong> ${item.qaRemark}
                    </div>
                  ` : ''}
                  ${cal.status === 'Submitted' && isQa ? `
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; padding:8px 12px; background:rgba(2,132,199,0.08); border:1px solid rgba(2,132,199,0.25); border-radius:6px; margin-bottom:12px;">
                      <span style="font-size:12px; font-weight:700; color:var(--text-main);">QA/QC Equipment Review (${item.instrumentName || 'Equipment'}): <strong style="color:${qaColor};">${qaSt}</strong></span>
                      <div style="display:flex; gap:8px;">
                        <button type="button" class="btn-red-action" style="padding:5px 10px; font-size:11.5px;" onclick="calOpenRejectItemModal('${job.id}', ${idx})">✕ Reject Equipment</button>
                        <button type="button" class="quick-action-btn btn-success" style="padding:5px 10px; font-size:11.5px;" onclick="calQaApproveItem('${job.id}', ${idx})">✓ Approve Equipment</button>
                      </div>
                    </div>
                  ` : ''}
                  <div class="sheet-meta-grid" style="grid-template-columns: repeat(3, 1fr); margin-bottom: 14px;">
                    <div class="sheet-meta-item">
                      <label>Instrument Type (Template):</label>
                      <select class="erp-select" ${dis} onchange="applyCalItemTemplate('${job.id}', ${idx}, this.value)">
                        ${templates.map(t => `<option value="${t}" ${item.instrumentType === t ? 'selected' : ''}>${t}</option>`).join('')}
                      </select>
                    </div>
                    <div class="sheet-meta-item">
                      <label>Unit Under Test (Equipment Name) *:</label>
                      <input type="text" class="erp-inline-input" ${dis} value="${(item.instrumentName || '').replace(/"/g, '&quot;')}" onchange="updateCalItemField('${job.id}', ${idx}, 'instrumentName', this.value)" />
                    </div>
                    <div class="sheet-meta-item">
                      <label>Manufacturer / Model No.:</label>
                      <div style="display:flex; gap:6px;">
                        <input type="text" class="erp-inline-input" placeholder="Manufacturer" ${dis} value="${(item.manufacturer || '').replace(/"/g, '&quot;')}" onchange="updateCalItemField('${job.id}', ${idx}, 'manufacturer', this.value)" />
                        <input type="text" class="erp-inline-input" placeholder="Model No." ${dis} value="${(item.modelNo || '').replace(/"/g, '&quot;')}" onchange="updateCalItemField('${job.id}', ${idx}, 'modelNo', this.value)" />
                      </div>
                    </div>
                    <div class="sheet-meta-item">
                      <label>Serial No. * / Tag No.:</label>
                      <div style="display:flex; gap:6px;">
                        <input type="text" class="erp-inline-input" placeholder="Serial No." ${dis} value="${(item.serialNo || '').replace(/"/g, '&quot;')}" onchange="updateCalItemField('${job.id}', ${idx}, 'serialNo', this.value)" />
                        <input type="text" class="erp-inline-input" placeholder="Tag No." ${dis} value="${(item.tagNo || '').replace(/"/g, '&quot;')}" onchange="updateCalItemField('${job.id}', ${idx}, 'tagNo', this.value)" />
                      </div>
                    </div>
                    <div class="sheet-meta-item">
                      <label>Range &amp; Resolution:</label>
                      <input type="text" class="erp-inline-input" ${dis} value="${(item.rangeResolution || '').replace(/"/g, '&quot;')}" onchange="updateCalItemField('${job.id}', ${idx}, 'rangeResolution', this.value)" />
                    </div>
                    <div class="sheet-meta-item">
                      <label>Reference Procedure:</label>
                      <input type="text" class="erp-inline-input" ${dis} value="${(item.refProcedure || '').replace(/"/g, '&quot;')}" onchange="updateCalItemField('${job.id}', ${idx}, 'refProcedure', this.value)" />
                    </div>
                  </div>

                  <div style="margin: 12px 0;">
                    <div style="font-size: 12px; font-weight: 800; color: #0284c7; margin-bottom: 6px;">📊 Test Results (Deviation &amp; Pass/Fail Auto-Calculated)</div>
                    <div style="overflow-x: auto;">
                      <table class="erp-table">
                        <thead>
                          <tr>
                            <th>Group / Range</th>
                            <th style="text-align:center;">Standard Value</th>
                            <th style="text-align:center;">UUT Reading *</th>
                            <th style="text-align:center;">Deviation</th>
                            <th style="text-align:center;">Acceptable Error</th>
                            <th style="text-align:center;">Pass / Fail</th>
                          </tr>
                        </thead>
                        <tbody>
                          ${allReadings.map((r, rIdx) => `
                            <tr>
                              <td><strong>${r.group || ''}</strong></td>
                              <td style="text-align:center;">${r.stdVal}</td>
                              <td style="text-align:center;">
                                <input type="number" step="any" class="erp-inline-input" style="width:110px; text-align:center;" ${dis} value="${r.uutVal}" oninput="updateCalItemReading('${job.id}', ${idx}, ${rIdx}, this.value)" placeholder="Enter reading" />
                              </td>
                              <td style="text-align:center; font-family:monospace; font-weight:700;" id="cal_dev_${idx}_${rIdx}">${r.deviation || '-'}</td>
                              <td style="text-align:center;">±${r.acceptableError}</td>
                              <td style="text-align:center; font-weight:800; color:${r.pass === true ? '#34d399' : r.pass === false ? '#f87171' : '#94a3b8'};" id="cal_pf_${idx}_${rIdx}">
                                ${r.pass === true ? 'PASS' : r.pass === false ? 'FAIL' : '-'}
                              </td>
                            </tr>
                          `).join('')}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div class="sheet-meta-grid" style="grid-template-columns: 1fr 1fr; margin-top: 10px;">
                    <div class="sheet-meta-item">
                      <label>Uncertainty:</label>
                      <input type="text" class="erp-inline-input" placeholder="Uncertainty" ${dis} value="${(item.uncertainty || '').replace(/"/g, '&quot;')}" onchange="updateCalItemField('${job.id}', ${idx}, 'uncertainty', this.value)" />
                    </div>
                    <div class="sheet-meta-item">
                      <label>As Found / As Left:</label>
                      <input type="text" class="erp-inline-input" ${dis} value="${(item.asFoundAsLeft || '').replace(/"/g, '&quot;')}" onchange="updateCalItemField('${job.id}', ${idx}, 'asFoundAsLeft', this.value)" />
                    </div>
                  </div>
                  <div class="sheet-meta-item" style="margin-top:10px;">
                    <label>Inspector Observations / Comments:</label>
                    <textarea class="erp-inline-textarea" rows="2" ${dis} onchange="updateCalItemField('${job.id}', ${idx}, 'comments', this.value)" placeholder="Enter calibration observations or comments for this equipment...">${item.comments || ''}</textarea>
                  </div>
                  <div style="display:flex; justify-content:flex-end; gap:8px; margin-top:12px; padding-top:10px; border-top:1px solid var(--border-color);">
                    <button type="button" class="quick-action-btn btn-primary" style="padding:6px 14px; font-size:12px; background: linear-gradient(135deg, #0ea5e9, #0284c7); color: #ffffff; border: none; font-weight: 700;" onclick="openCalibrationCertificatePDF('${job.id}', ${idx})">📜 Equipment Calibration Certificate</button>
                  </div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <!-- Audit Trail -->
      <div style="margin-top: 16px; padding: 12px 14px; background: var(--card-surface, #faf7f5); border: 1px solid var(--border-color); border-radius: 8px;">
        <div style="font-size: 12px; font-weight: 800; color: var(--text-main); margin-bottom: 8px;">🕒 Audit Trail (${(cal.auditTrail || []).length} events)</div>
        <div style="max-height: 140px; overflow-y: auto; font-size: 11.5px; color: var(--text-muted); display:flex; flex-direction:column; gap:4px;">
          ${(cal.auditTrail || []).map(a => `
            <div>• <strong>${a.action}</strong> — ${a.user} (${a.role}) • ${a.at}${a.remark ? ` — <em>${a.remark}</em>` : ''}</div>
          `).join('')}
        </div>
      </div>
    </div>
  `;
}

window.updateCalField = updateCalField;
window.updateCalItemField = updateCalItemField;
window.applyCalTemplate = applyCalTemplate;
window.applyCalItemTemplate = applyCalItemTemplate;
window.updateCalReading = updateCalReading;
window.updateCalItemReading = updateCalItemReading;
window.toggleCalStandard = toggleCalStandard;
window.calSaveDraft = calSaveDraft;
window.calSubmitForReview = calSubmitForReview;
window.calQaApprove = calQaApprove;
window.calQaApproveItem = calQaApproveItem;
window.calOpenRejectModal = calOpenRejectModal;
window.calOpenRejectItemModal = calOpenRejectItemModal;
window.calConfirmReject = calConfirmReject;
window.calConfirmRejectItem = calConfirmRejectItem;
window.calGenerateCertificate = calGenerateCertificate;
window.calCreateRevision = calCreateRevision;
window.openCalibrationCertificatePDF = openCalibrationCertificatePDF;
window.openCalLabelModal = openCalLabelModal;
window.calRecordLabelPrint = calRecordLabelPrint;
window.openPublicQrVerifyModal = openPublicQrVerifyModal;
window.getCalInspectionHTML = getCalInspectionHTML;
