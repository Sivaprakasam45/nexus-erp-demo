/**
 * NDT Desk Module for NEXUS ERP
 * Implements all workflows, validations, reports, and asset/team/gauge tracking from NDT Desk.
 */

const NDT_LBL = {
  none: 'Not started',
  draft: 'In progress',
  submitted: 'Awaiting approval',
  approved: 'Approved'
};

const NDT_MGR_ROLE_KEYS = ['level3', 'operations_manager', 'administrator'];
const NDT_MGR_ROLE_TITLES = ['Level III', 'Operations Manager', 'Administrator'];

const NDT_PRE = [
  'Procedure and code followed',
  'Inspector certification valid',
  'Instrument calibration valid',
  'All joints covered and identified',
  'Indications recorded and evaluated',
  'Photos and sketches attached',
  'Radiation safety records complete (RT)',
  'Level III review complete',
  'Client requirements checked'
];

const NDT_SG = [
  {
    k: 'cost',
    n: 'Quotation',
    f: [
      ['rows', 'Priced items', 'r', ['Method:UT/MPI/HT/RT/Other', 'Description', 'Qty:n', 'Unit:Joint/Inch-dia/Hour/Day/Item/Sq ft', 'Rate:n']],
      ['dis', 'Discount', 'n'],
      ['val', 'Quote valid until', 'd'],
      ['resp', 'Customer response', 's', ['Pending', 'Approved', 'Discount requested', 'Rejected']]
    ]
  },
  {
    k: 'recv',
    n: 'Work order',
    f: [
      ['wo', 'Client PO or work order number', 'i'],
      ['loc', 'Work location', 's', ['Workshop', 'Client site']],
      ['code', 'Procedure and code', 's', ['ASME Section V', 'API 1104', 'AWS D1.1', 'ISO 17635', 'Client procedure', 'Other']],
      ['acc', 'Acceptance criteria', 't'],
      ['surf', 'Surface condition and preparation', 't']
    ]
  },
  {
    k: 'ut',
    m: 'UT',
    n: 'UT report',
    time: 1,
    f: [
      ['who', 'Inspector', 'p', 'UT'],
      ['inst', 'Flaw detector', 'q', 'UT'],
      ['probe', 'Probe and angle', 'i'],
      ['blk', 'Calibration block', 'i'],
      ['cpl', 'Couplant', 'i'],
      ['rows', 'UT readings', 'r', ['Joint or location', 'Thickness mm:n', 'Indication', 'Amplitude %', 'Result:Accept/Reject']]
    ]
  },
  {
    k: 'mpi',
    m: 'MPI',
    n: 'MPI report',
    time: 1,
    f: [
      ['who', 'Inspector', 'p', 'MPI'],
      ['inst', 'Yoke or equipment', 'q', 'MPI'],
      ['tech', 'Technique', 's', ['Yoke, wet visible', 'Yoke, wet fluorescent', 'Yoke, dry powder', 'Prods', 'Coil']],
      ['lift', 'Yoke lift test', 's', ['Passed', 'Failed']],
      ['lux', 'Light intensity (lux or UV)', 'i'],
      ['rows', 'MPI findings', 'r', ['Joint or location', 'Indication', 'Length mm:n', 'Orientation', 'Result:Accept/Reject']]
    ]
  },
  {
    k: 'ht',
    m: 'HT',
    n: 'Hardness test',
    time: 1,
    f: [
      ['who', 'Inspector', 'p', 'HT'],
      ['inst', 'Hardness tester', 'q', 'HT'],
      ['scale', 'Scale', 's', ['HB', 'HV', 'HRC', 'HRB', 'HL']],
      ['rows', 'Hardness readings', 'r', ['Location', 'Reading 1:n', 'Reading 2:n', 'Reading 3:n', 'Result:Accept/Reject']]
    ]
  },
  {
    k: 'rt',
    m: 'RT',
    n: 'RT report',
    time: 1,
    f: [
      ['who', 'Radiographer', 'p', 'RT'],
      ['inst', 'Source or X-ray unit', 'q', 'RT'],
      ['src', 'Source activity or kV', 'i'],
      ['sfd', 'Source to film distance mm', 'n'],
      ['iqi', 'IQI type and sensitivity', 'i'],
      ['tech', 'Exposure technique', 's', ['SWSI', 'DWSI', 'DWDI', 'Panoramic']],
      ['saf', 'Radiation survey, barricade and dose records', 't'],
      ['rows', 'Film interpretation', 'r', ['Weld ID', 'Film number', 'Density', 'Indication', 'Result:Accept/Reject/Repair']]
    ]
  },
  {
    k: 'pre',
    n: 'Release check',
    f: [['chk', 'Checklist', 'c']]
  },
  {
    k: 'del',
    n: 'Invoice',
    f: [
      ['rows', 'Invoice lines', 'r', ['Method:UT/MPI/HT/RT/Other', 'Description', 'Qty:n', 'Unit:Joint/Inch-dia/Hour/Day/Item/Sq ft', 'Rate:n']],
      ['dis', 'Discount', 'n'],
      ['date', 'Reports released on', 'd'],
      ['ack', 'Reports released to (client)', 'i'],
      ['tax', 'Tax %', 'n'],
      ['paid', 'Payment received', 'n']
    ]
  }
];

const NDT_NONE = { v: {}, ph: [], status: 'none' };

// Local UI state for NDT views
let ndtJid = 0;
let ndtCk = 'recv';
let ndtFlt = 'Active';
let ndtQuery = '';
let ndtSearchTimer = null;

function ndtDb() {
  if (!erpState) erpState = getERPData();
  if (!erpState.ndt) {
    erpState.ndt = { jobs: [], eq: [], res: [], jseq: 1, eseq: 1 };
  }
  if (!Array.isArray(erpState.ndt.jobs)) erpState.ndt.jobs = [];
  if (!Array.isArray(erpState.ndt.eq)) erpState.ndt.eq = [];
  if (!Array.isArray(erpState.ndt.res)) erpState.ndt.res = [];
  if (!erpState.ndt._seeded && erpState.ndt.jobs.length === 0 && erpState.ndt.res.length === 0) {
    erpState.ndt._seeded = true;
    ndtPopulateSampleData(erpState.ndt);
    saveERPData(erpState);
  }
  return erpState.ndt;
}

function ndtSave() {
  try {
    saveERPData(erpState);
    if (typeof updateTopbarNotifications === 'function') updateTopbarNotifications();
    if (typeof renderTodoList === 'function') renderTodoList();
    return true;
  } catch (e) {
    return false;
  }
}

function ndtEsc(s) {
  return String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

function ndtMoney(n) {
  return '₹' + Math.round(+n || 0).toLocaleString('en-IN');
}

function ndtFmt(t) {
  return t ? new Date(t).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '';
}

function ndtToday() {
  return new Date().toLocaleDateString('en-CA');
}

function ndtMe() {
  const u = (erpState && erpState.currentUser) || {};
  return {
    name: (u.name || '').trim(),
    role: u.role || 'Level II Inspector',
    roleKey: u.roleKey || 'level2_inspector'
  };
}

function ndtIsMgr() {
  const me = ndtMe();
  return NDT_MGR_ROLE_KEYS.includes(me.roleKey) || NDT_MGR_ROLE_TITLES.includes(me.role);
}

function ndtJ() {
  return ndtDb().jobs.find(j => j.id === ndtJid);
}

function ndtG(j, k) {
  return (j && j.st && j.st[k]) || NDT_NONE;
}

function ndtW(k, j = ndtJ()) {
  if (!j.st) j.st = {};
  return j.st[k] || (j.st[k] = { v: {}, ph: [], status: 'draft' });
}

function ndtDone(j) {
  return ndtG(j, 'del').status === 'approved';
}

function ndtOverdue(j) {
  return Boolean(j.due && j.due < ndtToday() && !ndtDone(j));
}

function ndtST(j) {
  return NDT_SG.filter(d => !d.m || (j.meth || []).includes(d.m));
}

function ndtCur(j) {
  return ndtST(j).find(d => ndtG(j, d.k).status !== 'approved');
}

function ndtCalc(j) {
  const rs = a => (a || []).reduce((t, r) => t + (+r[2] || 0) * (+r[4] || 0), 0);
  const q = ndtG(j, 'cost').v;
  const iv = ndtG(j, 'del').v;
  const sub = rs(q.rows);
  const dis = +q.dis || 0;
  const tot = Math.max(0, sub - dis);
  const base = Math.max(0, rs(iv.rows) - (+iv.dis || 0));
  const tax = base * (+iv.tax || 0) / 100;
  const inv = base + tax;
  const paid = +iv.paid || 0;
  return { sub, dis, tot, base, tax, inv, paid, out: inv - paid };
}

function ndtSumHTML(j) {
  const c = ndtCalc(j);
  return `
    <div class="ndt-sum-row"><span>Subtotal</span><span>${ndtMoney(c.sub)}</span></div>
    <div class="ndt-sum-row"><span>Discount</span><span>− ${ndtMoney(c.dis)}</span></div>
    <div class="ndt-sum-row ndt-sum-total"><span>Quotation value</span><span>${ndtMoney(c.tot)}</span></div>
  `;
}

function ndtInvSumHTML(j) {
  const c = ndtCalc(j);
  return `
    <div class="ndt-sum-row"><span>Work value</span><span>${ndtMoney(c.base)}</span></div>
    <div class="ndt-sum-row"><span>Tax</span><span>${ndtMoney(c.tax)}</span></div>
    <div class="ndt-sum-row ndt-sum-total"><span>Invoice total</span><span>${ndtMoney(c.inv)}</span></div>
    <div class="ndt-sum-row"><span>Payment received</span><span>${ndtMoney(c.paid)}</span></div>
    <div class="ndt-sum-row"><span>Outstanding</span><span>${ndtMoney(c.out)}</span></div>
  `;
}

function ndtJobRowHTML(j) {
  const c = ndtCur(j);
  const isDone = ndtDone(j);
  const isOv = ndtOverdue(j);
  const hasSub = ndtST(j).some(d => ndtG(j, d.k).status === 'submitted');
  const cls = isDone ? 'd' : (isOv || j.pri === 'Urgent') ? 'u' : hasSub ? 'a' : '';
  const statusLabel = isDone ? 'Closed' : isOv ? 'Overdue' : (c ? c.n : '');
  const statusPillCls = isDone ? 'approved' : isOv ? 'bad' : (hasSub ? 'submitted' : '');

  return `
    <div class="ndt-job-card ${cls}" onclick="ndtOpenJob(${j.id})">
      <div class="ndt-job-top">
        <div class="ndt-job-title">
          <span class="ndt-job-no">${ndtEsc(j.no || j.enq)}</span>
          <span class="ndt-job-cust">${ndtEsc(j.cust)}</span>
        </div>
        <div class="ndt-job-pills">
          ${j.pri && j.pri !== 'Normal' ? `<span class="ndt-pill bad">${ndtEsc(j.pri)}</span>` : ''}
          <span class="ndt-pill ${statusPillCls}">${ndtEsc(statusLabel)}</span>
        </div>
      </div>
      <div class="ndt-job-meta">
        ${ndtEsc(j.type)}${j.model ? ' · ' + ndtEsc(j.model) : ''}${j.serial ? ' · Tag ' + ndtEsc(j.serial) : ''} · Methods: <strong>${(j.meth || []).join(', ')}</strong>
        ${j.due ? ` · Due ${ndtEsc(j.due)}` : ''}
      </div>
      <div class="ndt-prog">
        ${ndtST(j).map(d => `<i class="${ndtG(j, d.k).status}" title="${ndtEsc(d.n)}: ${NDT_LBL[ndtG(j, d.k).status]}"></i>`).join('')}
      </div>
    </div>
  `;
}

// ==========================================
// 1. DASHBOARD TAB
// ==========================================
function renderNdtDashboardHTML() {
  const db = ndtDb();
  const me = ndtMe();
  const active = db.jobs.filter(j => !ndtDone(j));
  const awaiting = active.filter(j => ndtST(j).some(d => ndtG(j, d.k).status === 'submitted'));
  const ov = active.filter(ndtOverdue);
  const soonDate = new Date(Date.now() + 2592e6).toLocaleDateString('en-CA');
  const dueSoonCount = db.res.filter(r => r.exp && r.exp <= soonDate).length;

  return `
    <div class="page-header-row">
      <div>
        <h2 style="margin:0;">${me.name ? 'Hello, ' + ndtEsc(me.name) : 'Workshop today'}</h2>
        <p style="margin:4px 0 0; color: var(--text-muted); font-size: 13px;">
          NDT Desk Operations &amp; Certification Overview · Role: <strong>${ndtEsc(me.role)}</strong>
        </p>
      </div>
      <div style="display:flex; gap:8px; flex-wrap:wrap;">
        ${db.jobs.length === 0 ? `<button class="quick-action-btn btn-outline" onclick="ndtLoadSampleData()">⚡ Load Sample NDT Data</button>` : ''}
        <button class="quick-action-btn btn-primary" onclick="ndtEnqForm()">➕ New enquiry</button>
      </div>
    </div>

    ${db.jobs.length === 0 ? `
      <div class="ndt-hint" style="margin-bottom: 16px;">
        Start in <strong>Team &amp; Gauges</strong>: add inspectors with certificate expiry and instruments with calibration due.
        Then tap <strong>New enquiry</strong>. Each method report must be signed by a valid inspector using a calibrated instrument.
      </div>
    ` : ''}

    <div class="kpi-grid">
      <div class="kpi-card ndt-kpi blue" style="cursor:pointer;" onclick="ndtFlt='Active'; switchTab('jobs');">
        <div class="kpi-label">Active jobs</div>
        <div class="kpi-value">${active.length}</div>
        <div class="kpi-sub">Open enquiries &amp; inspections</div>
      </div>
      <div class="kpi-card ndt-kpi green" style="cursor:pointer;" onclick="ndtFlt='Needs approval'; switchTab('jobs');">
        <div class="kpi-label">Awaiting approval</div>
        <div class="kpi-value" style="color: #0284c7;">${awaiting.length}</div>
        <div class="kpi-sub">Submitted stages pending sign-off</div>
      </div>
      <div class="kpi-card ndt-kpi red" style="cursor:pointer;" onclick="ndtFlt='Overdue'; switchTab('jobs');">
        <div class="kpi-label">Overdue</div>
        <div class="kpi-value" style="color: #dc2626;">${ov.length}</div>
        <div class="kpi-sub">Past target completion date</div>
      </div>
      <div class="kpi-card ndt-kpi amber" style="cursor:pointer;" onclick="switchTab('team_gauges');">
        <div class="kpi-label">Certs or gauges due in 30 days</div>
        <div class="kpi-value" style="color: #ec6745;">${dueSoonCount}</div>
        <div class="kpi-sub">Personnel &amp; calibrated equipment</div>
      </div>
    </div>

    <div class="erp-card" style="margin-top: 16px;">
      <div class="card-header">
        <h3>⏳ Awaiting approval (${awaiting.length})</h3>
      </div>
      ${awaiting.map(ndtJobRowHTML).join('') || '<p class="ndt-empty">Nothing waiting for approval.</p>'}
    </div>

    <div class="erp-card" style="margin-top: 16px;">
      <div class="card-header">
        <h3>🚨 Overdue (${ov.length})</h3>
      </div>
      ${ov.map(ndtJobRowHTML).join('') || '<p class="ndt-empty">No overdue jobs.</p>'}
    </div>
  `;
}

// ==========================================
// 2. JOBS LIST TAB
// ==========================================
function renderNdtJobsHTML() {
  const db = ndtDb();
  const F = {
    Active: j => !ndtDone(j),
    'Needs approval': j => ndtST(j).some(d => ndtG(j, d.k).status === 'submitted'),
    Overdue: ndtOverdue,
    Closed: ndtDone,
    All: () => true
  };
  const filterFn = F[ndtFlt] || F.Active;
  const L = db.jobs
    .filter(filterFn)
    .filter(j => !ndtQuery || (j.cust + j.serial + j.enq + (j.no || '') + j.make + j.model).toLowerCase().includes(ndtQuery.toLowerCase()))
    .slice()
    .reverse();

  return `
    <div class="page-header-row">
      <div>
        <h2 style="margin:0;">Jobs</h2>
        <p style="margin:4px 0 0; color: var(--text-muted); font-size: 13px;">Manage enquiries, quotations, NDT method reports, release checks &amp; invoices</p>
      </div>
      <button class="quick-action-btn btn-primary" onclick="ndtEnqForm()">➕ New enquiry</button>
    </div>

    <div class="erp-card" style="margin-bottom: 14px;">
      <input type="text" class="erp-input" id="ndtJobsSearchInput"
             placeholder="Search customer, serial, job number..."
             value="${ndtEsc(ndtQuery)}"
             oninput="ndtOnSearchInput(this.value)"
             style="width:100%; margin-bottom: 12px;" />

      <div class="ndt-chips">
        ${Object.keys(F).map(s => `
          <button type="button" class="ndt-chip ${s === ndtFlt ? 'on' : ''}" onclick="ndtFlt='${s}'; renderCurrentTab();">${s}</button>
        `).join('')}
      </div>
    </div>

    <div>
      ${L.map(ndtJobRowHTML).join('') || '<div class="erp-card"><p class="ndt-empty">No jobs here yet.</p></div>'}
    </div>
  `;
}

function ndtOnSearchInput(val) {
  ndtQuery = val;
  clearTimeout(ndtSearchTimer);
  ndtSearchTimer = setTimeout(() => {
    renderCurrentTab();
    const el = document.getElementById('ndtJobsSearchInput') || document.getElementById('ndtAssetsSearchInput');
    if (el) {
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    }
  }, 250);
}

// ==========================================
// 3. NEW ENQUIRY MODAL
// ==========================================
function ndtEnqForm() {
  const me = ndtMe();
  const title = document.getElementById('modalTitle');
  const body = document.getElementById('modalBody');
  const footer = document.getElementById('modalFooter');

  title.textContent = 'New enquiry';
  body.innerHTML = `
    <div class="ndt-form-grid">
      <label class="ndt-field">Customer name *
        <input type="text" class="erp-input" id="e_c" placeholder="e.g. Apex Petrochemicals">
      </label>
      <label class="ndt-field">Contact number
        <input type="tel" class="erp-input" id="e_p" placeholder="+91 ...">
      </label>
      <label class="ndt-field">Salesperson
        <input type="text" class="erp-input" id="e_s" value="${me.role === 'Salesperson' ? ndtEsc(me.name) : ''}">
      </label>
      <label class="ndt-field">Priority
        <select class="erp-select" id="e_pr">
          <option>Normal</option>
          <option>High</option>
          <option>Urgent</option>
        </select>
      </label>
    </div>

    <label class="ndt-field">Tag or joint number
      <input type="text" class="erp-input" id="e_sn" oninput="ndtChkSerial(this.value)" placeholder="Enter tag / serial / joint ID to check asset history">
    </label>
    <div id="ndt_seen"></div>

    <div class="ndt-form-grid">
      <label class="ndt-field">Asset type
        <select class="erp-select" id="e_t">
          <option>Weld joint</option>
          <option>Pipe</option>
          <option>Pressure vessel</option>
          <option>Plate or structure</option>
          <option>Casting or forging</option>
          <option>Other</option>
        </select>
      </label>
      <label class="ndt-field">Material grade
        <input type="text" class="erp-input" id="e_m" placeholder="e.g. SA 516 Gr 70">
      </label>
    </div>

    <div class="ndt-form-grid">
      <label class="ndt-field">Size or thickness
        <input type="text" class="erp-input" id="e_mo" placeholder="e.g. 24 in / 18 mm">
      </label>
      <label class="ndt-field">Target completion date
        <input type="date" class="erp-input" id="e_d">
      </label>
    </div>

    <label class="ndt-field">Scope of inspection
      <textarea class="erp-input" id="e_cp" rows="3" placeholder="Describe joints, code requirements, or inspection scope..."></textarea>
    </label>

    <h4 style="margin: 14px 0 6px; font-size: 14px;">Methods required *</h4>
    <div class="ndt-meth-checks">
      ${['UT', 'MPI', 'HT', 'RT'].map(m => `
        <label class="ndt-chk-pill">
          <input type="checkbox" id="m_${m}"> <span>${m}</span>
        </label>
      `).join('')}
    </div>
  `;

  footer.innerHTML = `
    <button class="quick-action-btn btn-outline" onclick="closeModal()">Cancel</button>
    <button class="quick-action-btn btn-primary" onclick="ndtSaveEnq()">Create enquiry</button>
  `;

  openModal();
}

function ndtChkSerial(s) {
  const db = ndtDb();
  const box = document.getElementById('ndt_seen');
  if (!box) return;
  const e = s && db.eq.find(x => (x.serial || '').toLowerCase() === s.trim().toLowerCase());
  if (!e) {
    box.innerHTML = '';
    return;
  }
  const count = db.jobs.filter(j => j.eid === e.id).length;
  box.innerHTML = `
    <div class="ndt-hint" style="margin: 8px 0; display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap;">
      <span>Known asset <strong>${ndtEsc(e.id)}</strong>, ${count} earlier job(s).</span>
      <span style="display:flex; gap:6px;">
        <button type="button" class="quick-action-btn btn-outline" style="padding:4px 10px; font-size:12px;" onclick="ndtUseEq('${ndtEsc(e.id)}')">Use its details</button>
        <button type="button" class="quick-action-btn btn-outline" style="padding:4px 10px; font-size:12px;" onclick="ndtEqHist('${ndtEsc(e.id)}')">View history</button>
      </span>
    </div>
  `;
}

function ndtUseEq(id) {
  const e = ndtDb().eq.find(x => x.id === id);
  if (!e) return;
  document.getElementById('e_t').value = e.type || 'Weld joint';
  document.getElementById('e_m').value = e.make || '';
  document.getElementById('e_mo').value = e.model || '';
  if (!document.getElementById('e_c').value) document.getElementById('e_c').value = e.cust || '';
  showToast(`Loaded asset details from ${e.id}`, 'info');
}

function ndtSaveEnq() {
  const v = k => (document.getElementById('e_' + k)?.value || '').trim();
  if (!v('c')) {
    showToast('Enter the customer name.', 'warning');
    return;
  }
  const meth = ['UT', 'MPI', 'HT', 'RT'].filter(m => document.getElementById('m_' + m)?.checked);
  if (!meth.length) {
    showToast('Select at least one method.', 'warning');
    return;
  }

  const db = ndtDb();
  const sn = v('sn');
  let e = sn && db.eq.find(x => (x.serial || '').toLowerCase() === sn.toLowerCase());
  if (!e) {
    e = {
      id: 'EQ-' + String(db.eseq++).padStart(4, '0'),
      serial: sn,
      type: v('t'),
      make: v('m'),
      model: v('mo'),
      cust: v('c')
    };
    db.eq.push(e);
  }

  const j = {
    id: Date.now(),
    enq: 'ENQ-' + String(db.jseq++).padStart(4, '0'),
    date: ndtToday(),
    cust: v('c'),
    phone: v('p'),
    sales: v('s'),
    pri: v('pr'),
    type: v('t'),
    make: v('m'),
    model: v('mo'),
    serial: sn,
    eid: e.id,
    complaint: v('cp'),
    due: v('d'),
    st: {},
    meth
  };

  db.jobs.push(j);
  ndtSave();
  closeModal();
  showToast(`Created ${j.enq} for ${j.cust}`, 'success');
  ndtOpenJob(j.id);
}

// ==========================================
// 4. JOB DETAIL & STAGE EXECUTION
// ==========================================
function ndtOpenJob(id) {
  ndtJid = id;
  const j = ndtJ();
  if (!j) return;
  ndtCk = (ndtCur(j) || NDT_SG[0]).k;
  currentTab = 'job';
  renderCurrentTab();
}

function renderNdtJobDetailHTML() {
  const j = ndtJ();
  if (!j) {
    return `<div class="erp-card"><p class="ndt-empty">Job not found.</p><button class="quick-action-btn btn-outline" onclick="switchTab('jobs')">Back to jobs</button></div>`;
  }
  const stages = ndtST(j);
  if (!stages.some(d => d.k === ndtCk)) {
    ndtCk = (ndtCur(j) || stages[0]).k;
  }

  return `
    <div class="page-header-row">
      <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
        <button class="quick-action-btn btn-outline" onclick="switchTab('jobs')">← Back to jobs</button>
        <div>
          <h2 style="margin:0;">${j.no ? ndtEsc(j.no) + ' / ' : ''}${ndtEsc(j.enq)} · ${ndtEsc(j.cust)}</h2>
          <div style="font-size: 13px; color: var(--text-muted); margin-top: 2px;">
            ${ndtEsc(j.type)}${j.make ? ', ' + ndtEsc(j.make) : ''}${j.model ? ', ' + ndtEsc(j.model) : ''},
            tag ${ndtEsc(j.serial) || 'not recorded'}, asset <strong>${ndtEsc(j.eid)}</strong>.
            Methods: <strong>${(j.meth || []).join(', ')}</strong>. Priority: ${ndtEsc(j.pri)}${j.due ? ', due ' + ndtEsc(j.due) : ''}
          </div>
        </div>
      </div>
      <button class="quick-action-btn btn-outline" onclick="ndtFullRep()">🖨️ Full job report</button>
    </div>

    <div class="ndt-hint" style="margin-bottom: 12px;">
      <strong>Scope:</strong> ${ndtEsc(j.complaint) || 'Not recorded'}
    </div>

    <div class="ndt-stg-tabs">
      ${stages.map(d => {
        const st = ndtG(j, d.k).status;
        return `<button type="button" class="ndt-stg-btn ${st} ${d.k === ndtCk ? 'cur' : ''}" onclick="ndtCk='${d.k}'; renderCurrentTab();">${ndtEsc(d.n)}</button>`;
      }).join('')}
    </div>

    <div id="ndtStageContainer">
      ${ndtStageBoxHTML()}
    </div>
  `;
}

function ndtPc(c) {
  const [a, b] = c.split(':');
  return { n: a, t: b };
}

function ndtRowsHTML(k, f, v, dis) {
  const rows = v.rows || [];
  const cols = f[3];
  return `
    <h4 style="margin:14px 0 6px; font-size:14px;">${ndtEsc(f[1])}</h4>
    <div style="overflow-x:auto;">
      <table class="erp-table ndt-rt">
        <thead>
          <tr>
            ${cols.map(c => `<th>${ndtEsc(ndtPc(c).n)}</th>`).join('')}
            <th></th>
          </tr>
        </thead>
        <tbody>
          ${rows.map((r, i) => `
            <tr>
              ${cols.map((c, ci) => {
                const p = ndtPc(c);
                const ev = `onchange="ndtSr('${k}',${i},${ci},this.value)"`;
                if (p.t && p.t !== 'n') {
                  return `<td><select class="erp-select" ${dis} ${ev}><option value=""></option>${p.t.split('/').map(o => `<option ${r[ci] === o ? 'selected' : ''}>${ndtEsc(o)}</option>`).join('')}</select></td>`;
                }
                return `<td><input class="erp-input" ${dis} ${p.t === 'n' ? 'type="number" inputmode="decimal"' : ''} value="${ndtEsc(r[ci])}" ${ev}></td>`;
              }).join('')}
              <td>${dis ? '' : `<button type="button" class="quick-action-btn btn-outline" style="padding:4px 8px; font-size:12px;" onclick="ndtDr('${k}',${i})">Remove</button>`}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
    ${dis ? '' : `<button type="button" class="quick-action-btn btn-outline" style="margin-top:8px;" onclick="ndtAr('${k}')">+ Add row</button>`}
  `;
}

function ndtInpHTML(k, f, v, dis) {
  const [key, lab, t, x] = f;
  const val = v[key] == null ? '' : v[key];
  const ev = `onchange="ndtSv('${k}','${key}',this.value)"`;
  const db = ndtDb();

  if (t === 't') {
    return `<label class="ndt-field">${ndtEsc(lab)}<textarea class="erp-input" rows="3" ${dis} ${ev}>${ndtEsc(val)}</textarea></label>`;
  }
  if (t === 's') {
    return `<label class="ndt-field">${ndtEsc(lab)}<select class="erp-select" ${dis} ${ev}>${x.map(o => `<option ${val === o ? 'selected' : ''}>${ndtEsc(o)}</option>`).join('')}</select></label>`;
  }
  if (t === 'c') {
    return `<h4 style="margin:14px 0 6px; font-size:14px;">${ndtEsc(lab)}</h4>` +
      NDT_PRE.map((p, i) => `
        <label class="ndt-chk-row">
          <input type="checkbox" ${dis} ${(v.chk || {})[i] ? 'checked' : ''} onchange="ndtSc('${k}',${i},this.checked)">
          <span>${ndtEsc(p)}</span>
        </label>
      `).join('');
  }
  if (t === 'p' || t === 'q') {
    const L = db.res.filter(r => r.kind === t && (!x || (r.meth || []).includes(x)));
    return `
      <label class="ndt-field">${ndtEsc(lab)}
        <select class="erp-select" ${dis} ${ev}>
          <option value="">Select</option>
          ${L.map(r => `<option value="${r.id}" ${String(val) === String(r.id) ? 'selected' : ''}>${ndtEsc(r.name)} (${ndtEsc(r.no)}, valid to ${ndtEsc(r.exp)})</option>`).join('')}
        </select>
      </label>
    `;
  }
  if (t === 'r') {
    return ndtRowsHTML(k, f, v, dis);
  }
  return `<label class="ndt-field">${ndtEsc(lab)}<input class="erp-input" ${dis} ${t === 'n' ? 'type="number" inputmode="decimal"' : t === 'd' ? 'type="date"' : ''} value="${ndtEsc(val)}" ${ev}></label>`;
}

function ndtDurS(s) {
  if (!s.t0 || !s.t1) return '';
  const m = Math.round((new Date(s.t1) - new Date(s.t0)) / 60000);
  return ', duration ' + Math.floor(m / 60) + ' h ' + (m % 60) + ' min';
}

function ndtStageBoxHTML() {
  const j = ndtJ();
  const stages = ndtST(j);
  const d = NDT_SG.find(x => x.k === ndtCk);
  const s = ndtG(j, ndtCk);
  const lock = s.status === 'submitted' || s.status === 'approved';
  const dis = lock ? 'disabled' : '';
  const me = ndtMe();
  const isMgr = ndtIsMgr();

  let h = `
    <div class="erp-card" style="margin-top:10px;">
      <div style="font-size:12px; color:var(--text-muted); margin-bottom:4px;">Step ${stages.indexOf(d) + 1} of ${stages.length}</div>
      <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:12px;">
        <h3 style="margin:0;">${ndtEsc(d.n)}</h3>
        <span class="ndt-pill ${s.status}">${NDT_LBL[s.status]}</span>
        ${s.rev ? `<span class="ndt-pill">Revision ${s.rev}</span>` : ''}
      </div>
  `;

  if (d.time) {
    h += `
      <div class="ndt-form-grid" style="margin-bottom: 12px; padding:12px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px;">
        <div>
          <button type="button" class="quick-action-btn btn-outline" ${dis} onclick="ndtTm('t0')">▶ Start now</button>
          <div style="font-size:12px; color:var(--text-muted); margin-top:4px;">${s.t0 ? 'Started ' + ndtFmt(s.t0) : 'Not started'}</div>
        </div>
        <div>
          <button type="button" class="quick-action-btn btn-outline" ${dis} onclick="ndtTm('t1')">⏹ Finish now</button>
          <div style="font-size:12px; color:var(--text-muted); margin-top:4px;">${s.t1 ? 'Finished ' + ndtFmt(s.t1) + ndtDurS(s) : 'Not finished'}</div>
        </div>
      </div>
    `;
  }

  h += d.f.map(f => ndtInpHTML(ndtCk, f, s.v, dis)).join('');

  if (ndtCk === 'cost') {
    h += `<div class="ndt-sum" id="ndt_sum">${ndtSumHTML(j)}</div>`;
  }
  if (ndtCk === 'del') {
    h += `
      <div class="ndt-sum" id="ndt_sum">${ndtInvSumHTML(j)}</div>
      <div style="margin-top:10px;">
        <button type="button" class="quick-action-btn btn-outline" onclick="ndtInvRep()">🧾 Invoice</button>
      </div>
    `;
  }

  const photos = s.ph || [];
  h += `
    <h4 style="margin:16px 0 6px; font-size:14px;">Photos (${photos.length})</h4>
    <div class="ndt-photos">
      ${photos.map((p, i) => `
        <div class="ndt-photo-item">
          <img src="${p}" alt="Photo ${i + 1}" onclick="ndtZoom(${i})">
          ${lock ? '' : `<button type="button" class="ndt-photo-del" onclick="ndtDp(${i})">Delete</button>`}
        </div>
      `).join('')}
    </div>
    ${!lock ? `
      <label class="ndt-snap">
        📷 Take or add photos
        <input type="file" accept="image/*" multiple onchange="ndtAddPh(this)">
      </label>
    ` : ''}

    <label class="ndt-field">Technician remarks
      <textarea class="erp-input" rows="2" ${dis} onchange="ndtSx('rem', this.value)">${ndtEsc(s.rem)}</textarea>
    </label>
  `;

  if (s.status === 'submitted' || s.mc) {
    h += `
      <label class="ndt-field">Manager comments
        <textarea class="erp-input" rows="2" ${isMgr && s.status === 'submitted' ? '' : 'disabled'} onchange="ndtSx('mc', this.value)">${ndtEsc(s.mc)}</textarea>
      </label>
    `;
  }

  h += `<div class="ndt-acts">`;
  if (!lock) {
    h += `<button type="button" class="quick-action-btn btn-primary" onclick="ndtSubmitS()">✍️ Sign and submit</button>`;
  }
  if (s.status === 'submitted') {
    h += `<span style="font-size:12px; color:var(--text-muted);">Signed by ${ndtEsc(s.by.n)}, ${ndtEsc(s.by.r)}, ${ndtFmt(s.by.at)}</span><span style="flex:1;"></span>`;
    if (isMgr && me.name !== s.by.n) {
      h += `
        <button type="button" class="quick-action-btn btn-outline" onclick="ndtRetS()">↩ Return for correction</button>
        <button type="button" class="quick-action-btn btn-success" onclick="ndtApprS()">✓ Approve</button>
      `;
    } else {
      h += `<span style="font-size:12px; color:#fbbf24;">Waiting for a different manager to approve.</span>`;
    }
  }
  if (s.status === 'approved') {
    h += `<span style="font-size:12px; color:var(--text-muted);">Approved by ${ndtEsc(s.ap.n)}, ${ndtEsc(s.ap.r)}, ${ndtFmt(s.ap.at)}</span><span style="flex:1;"></span>`;
    if (isMgr) {
      h += `<button type="button" class="quick-action-btn btn-outline" onclick="ndtRevS()">Create revision</button>`;
    }
  }
  if (s.status !== 'none') {
    h += `<button type="button" class="quick-action-btn btn-outline" onclick="ndtStRep('${ndtCk}')">🖨️ Stage report</button>`;
  }

  h += `</div></div>`;
  return h;
}

function ndtSv(k, f, val) {
  ndtW(k).v[f] = val;
  ndtSave();
  const e = document.getElementById('ndt_sum');
  if (e && (k === 'cost' || k === 'del')) {
    e.innerHTML = k === 'del' ? ndtInvSumHTML(ndtJ()) : ndtSumHTML(ndtJ());
  }
}

function ndtSx(f, val) {
  ndtW(ndtCk)[f] = val;
  ndtSave();
}

function ndtSc(k, i, on) {
  const v = ndtW(k).v;
  (v.chk = v.chk || {})[i] = on;
  ndtSave();
}

function ndtSr(k, i, c, val) {
  ndtW(k).v.rows[i][c] = val;
  ndtSave();
  const e = document.getElementById('ndt_sum');
  if (e && (k === 'cost' || k === 'del')) {
    e.innerHTML = k === 'del' ? ndtInvSumHTML(ndtJ()) : ndtSumHTML(ndtJ());
  }
}

function ndtAr(k) {
  const v = ndtW(k).v;
  const n = NDT_SG.find(d => d.k === k).f.find(f => f[2] === 'r')[3].length;
  (v.rows = v.rows || []).push(Array(n).fill(''));
  ndtSave();
  renderCurrentTab();
}

function ndtDr(k, i) {
  ndtW(k).v.rows.splice(i, 1);
  ndtSave();
  renderCurrentTab();
}

function ndtTm(f) {
  ndtW(ndtCk)[f] = new Date().toISOString();
  ndtSave();
  renderCurrentTab();
}

function ndtDp(i) {
  ndtW(ndtCk).ph.splice(i, 1);
  ndtSave();
  renderCurrentTab();
}

function ndtZoom(i) {
  const p = ndtG(ndtJ(), ndtCk).ph[i];
  if (!p) return;
  document.getElementById('modalTitle').textContent = `Photo ${i + 1}`;
  document.getElementById('modalBody').innerHTML = `<img src="${p}" alt="Photo" style="width:100%; border-radius:8px;">`;
  document.getElementById('modalFooter').innerHTML = `<button class="quick-action-btn btn-outline" onclick="closeModal()">Close</button>`;
  openModal();
}

function ndtAddPh(inp) {
  const k = ndtCk;
  const jj = ndtJid;
  const files = [...inp.files];
  let n = files.length;
  if (!n) return;

  files.forEach(f => {
    const r = new FileReader();
    r.onload = () => {
      const im = new Image();
      im.onload = () => {
        const sc = Math.min(1, 900 / Math.max(im.width, im.height));
        const c = document.createElement('canvas');
        c.width = im.width * sc;
        c.height = im.height * sc;
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        const targetJob = ndtDb().jobs.find(x => x.id === jj);
        if (targetJob) {
          const s = ndtW(k, targetJob);
          s.ph.push(c.toDataURL('image/jpeg', 0.6));
          if (!ndtSave()) {
            s.ph.pop();
            showToast('Storage is full on this device. Print reports and delete old photos.', 'error');
          }
        }
        if (--n === 0 && ndtJid === jj && ndtCk === k) renderCurrentTab();
      };
      im.src = r.result;
    };
    r.readAsDataURL(f);
  });
}

function ndtSubmitS() {
  const me = ndtMe();
  if (!me.name) {
    if (typeof openDeviceUserModal === 'function') openDeviceUserModal();
    return;
  }
  const j = ndtJ();
  const s = ndtW(ndtCk);
  const db = ndtDb();
  const rf = NDT_SG.find(d => d.k === ndtCk).f.filter(f => f[2] === 'p' || f[2] === 'q');

  if (rf.some(f => !s.v[f[0]])) {
    showToast('Select the inspector and the instrument first.', 'warning');
    return;
  }
  const bad = rf.map(f => db.res.find(r => String(r.id) === String(s.v[f[0]]))).find(r => !r || r.exp < ndtToday());
  if (bad) {
    showToast('Certificate or calibration has expired.', 'error');
    return;
  }
  if (ndtCk === 'pre') {
    const c = s.v.chk || {};
    if (!NDT_PRE.every((p, i) => c[i])) {
      showToast('Tick every checklist item before submitting.', 'warning');
      return;
    }
    if (ndtST(j).some(d => d.m && ndtG(j, d.k).status !== 'approved')) {
      showToast('Approve all method reports first.', 'warning');
      return;
    }
  }
  if (ndtCk === 'del' && ndtG(j, 'pre').status !== 'approved') {
    showToast('The release check must be approved before invoicing.', 'warning');
    return;
  }

  s.status = 'submitted';
  s.by = { n: me.name, r: me.role, at: new Date().toISOString() };
  ndtSave();
  showToast('Signed and submitted for approval', 'success');
  renderCurrentTab();
}

function ndtApprS() {
  const me = ndtMe();
  const j = ndtJ();
  const s = ndtW(ndtCk);
  s.status = 'approved';
  s.ap = { n: me.name, r: me.role, at: new Date().toISOString() };
  if (ndtCk === 'cost' && s.v.resp === 'Approved' && !j.no) {
    const db = ndtDb();
    j.no = 'JOB-' + String(j.jseq || (j.jseq = db.jobs.filter(x => x.no).length + 1)).padStart(4, '0');
  }
  ndtSave();
  showToast('Approved and signed', 'success');
  renderCurrentTab();
}

function ndtRetS() {
  const s = ndtW(ndtCk);
  s.status = 'draft';
  ndtSave();
  showToast('Returned to technician', 'info');
  renderCurrentTab();
}

function ndtRevS() {
  const s = ndtW(ndtCk);
  s.status = 'draft';
  s.rev = (s.rev || 0) + 1;
  (s.hist = s.hist || []).push({ by: s.by, ap: s.ap });
  ndtSave();
  showToast(`Created revision ${s.rev}`, 'info');
  renderCurrentTab();
}

// ==========================================
// 5. ASSETS TAB & HISTORY MODAL
// ==========================================
function renderNdtAssetsHTML() {
  const db = ndtDb();
  const L = db.eq
    .filter(e => !ndtQuery || (e.serial + e.id + e.make + e.model + e.cust).toLowerCase().includes(ndtQuery.toLowerCase()))
    .slice()
    .reverse();

  return `
    <div class="page-header-row">
      <div>
        <h2 style="margin:0;">Asset history</h2>
        <p style="margin:4px 0 0; color: var(--text-muted); font-size: 13px;">Assets are added automatically when you create an enquiry. Search by tag number when it comes back for re-inspection.</p>
      </div>
    </div>

    <div class="erp-card" style="margin-bottom: 14px;">
      <input type="text" class="erp-input" id="ndtAssetsSearchInput"
             placeholder="Search tag number or asset ID..."
             value="${ndtEsc(ndtQuery)}"
             oninput="ndtOnSearchInput(this.value)"
             style="width:100%;" />
    </div>

    <div>
      ${L.map(e => `
        <div class="ndt-job-card" onclick="ndtEqHist('${ndtEsc(e.id)}')">
          <div class="ndt-job-top">
            <span class="ndt-job-no">${ndtEsc(e.id)}</span>
            <span style="font-size:12px; color:var(--text-muted);">${db.jobs.filter(j => j.eid === e.id).length} job(s)</span>
          </div>
          <div style="font-weight:600; margin:2px 0;">${ndtEsc(e.cust)}</div>
          <div class="ndt-job-meta">${ndtEsc(e.type)} ${ndtEsc(e.make)} ${ndtEsc(e.model)}, tag ${ndtEsc(e.serial) || 'not recorded'}</div>
        </div>
      `).join('') || '<div class="erp-card"><p class="ndt-empty">Assets are added automatically when you create an enquiry. Search by tag number when it comes back for re-inspection.</p></div>'}
    </div>
  `;
}

function ndtEqHist(id) {
  const db = ndtDb();
  const e = db.eq.find(x => x.id === id);
  if (!e) return;
  const js = db.jobs.filter(j => j.eid === id).reverse();

  document.getElementById('modalTitle').textContent = `${e.id} ${e.make || ''} ${e.model || ''}`.trim();
  document.getElementById('modalBody').innerHTML = `
    <div style="font-size:13px; color:var(--text-muted); margin-bottom:12px;">
      Tag ${ndtEsc(e.serial) || 'not recorded'} · ${ndtEsc(e.cust)}
    </div>
    ${js.map(j => `
      <div class="ndt-job-card" onclick="closeModal(); ndtOpenJob(${j.id});">
        <div class="ndt-job-top">
          <span class="ndt-job-no">${ndtEsc(j.no || j.enq)}</span>
          <span style="font-size:12px; color:var(--text-muted);">${ndtEsc(j.date)}</span>
        </div>
        <div style="margin:4px 0;">${ndtEsc(j.complaint) || 'No scope recorded'}</div>
        <div class="ndt-job-meta">Methods: ${(j.meth || []).join(', ')} · Quote ${ndtMoney(ndtCalc(j).tot)}</div>
      </div>
    `).join('') || '<p class="ndt-empty">No earlier jobs.</p>'}
  `;
  document.getElementById('modalFooter').innerHTML = `<button class="quick-action-btn btn-outline" onclick="closeModal()">Close</button>`;
  openModal();
}

// ==========================================
// 6. TEAM & GAUGES TAB
// ==========================================
function renderNdtTeamGaugesHTML() {
  const db = ndtDb();
  const t = ndtToday();
  const soon = new Date(Date.now() + 2592e6).toLocaleDateString('en-CA');

  const sec = (k, title) => `
    <div class="erp-card" style="margin-bottom: 16px;">
      <div class="card-header" style="display:flex; justify-content:space-between; align-items:center;">
        <h3 style="margin:0;">${title}</h3>
        <button class="quick-action-btn btn-primary" onclick="ndtResForm('${k}')">+ Add</button>
      </div>
      <div>
        ${db.res.filter(r => r.kind === k).map(r => {
          const isExp = r.exp < t;
          const isSoon = !isExp && r.exp <= soon;
          const pillCls = isExp ? 'bad' : isSoon ? 'draft' : 'approved';
          const pillTxt = isExp ? 'Expired' : isSoon ? 'Due soon, ' + r.exp : 'Valid to ' + r.exp;
          return `
            <div class="ndt-job-card ${isExp ? 'u' : ''}" onclick="ndtResForm('${k}', ${r.id})">
              <div class="ndt-job-top">
                <span class="ndt-job-no">${ndtEsc(r.name)}</span>
                <span class="ndt-pill ${pillCls}">${ndtEsc(pillTxt)}</span>
              </div>
              <div class="ndt-job-meta">
                ${r.level ? ndtEsc(r.level) + ', ' : ''}${ndtEsc(r.no)} · ${(r.meth || []).join(' ')}
              </div>
            </div>
          `;
        }).join('') || '<p class="ndt-empty">None added yet.</p>'}
      </div>
    </div>
  `;

  return `
    <div class="page-header-row">
      <div>
        <h2 style="margin:0;">Team and gauges</h2>
        <p style="margin:4px 0 0; color: var(--text-muted); font-size: 13px;">Certified NDT personnel and calibrated inspection instruments</p>
      </div>
    </div>
    ${sec('p', 'Certified personnel')}
    ${sec('q', 'Instruments and calibration')}
  `;
}

function ndtResForm(k, id) {
  const db = ndtDb();
  const r = id ? db.res.find(x => x.id === id) : { meth: [], level: 'Level II' };
  const P = k === 'p';

  document.getElementById('modalTitle').textContent = `${id ? 'Edit' : 'Add'} ${P ? 'team member' : 'instrument'}`;
  document.getElementById('modalBody').innerHTML = `
    <label class="ndt-field">${P ? 'Name' : 'Instrument name and model'} *
      <input type="text" class="erp-input" id="r_n" value="${ndtEsc(r.name)}">
    </label>
    ${P ? `
      <label class="ndt-field">Certification level
        <select class="erp-select" id="r_l">
          ${['Level I', 'Level II', 'Level III'].map(l => `<option ${l === r.level ? 'selected' : ''}>${l}</option>`).join('')}
        </select>
      </label>
    ` : ''}
    <label class="ndt-field">${P ? 'Certificate number' : 'Serial number'}
      <input type="text" class="erp-input" id="r_no" value="${ndtEsc(r.no)}">
    </label>
    <label class="ndt-field">${P ? 'Certificate expiry' : 'Calibration due'} *
      <input type="date" class="erp-input" id="r_e" value="${ndtEsc(r.exp)}">
    </label>
    <h4 style="margin:14px 0 6px; font-size:14px;">${P ? 'Certified methods' : 'Used for methods'}</h4>
    <div class="ndt-meth-checks">
      ${['UT', 'MPI', 'HT', 'RT'].map(m => `
        <label class="ndt-chk-pill">
          <input type="checkbox" id="r_${m}" ${(r.meth || []).includes(m) ? 'checked' : ''}> <span>${m}</span>
        </label>
      `).join('')}
    </div>
  `;
  document.getElementById('modalFooter').innerHTML = `
    <button class="quick-action-btn btn-outline" onclick="closeModal()">Cancel</button>
    <button class="quick-action-btn btn-primary" onclick="ndtSaveRes('${k}', ${id || 0})">Save</button>
  `;
  openModal();
}

function ndtSaveRes(k, id) {
  const n = (document.getElementById('r_n')?.value || '').trim();
  const e = document.getElementById('r_e')?.value || '';
  if (!n || !e) {
    showToast('Enter the name and the expiry date.', 'warning');
    return;
  }
  const db = ndtDb();
  const r = id ? db.res.find(x => x.id === id) : { id: Date.now(), kind: k };
  Object.assign(r, {
    name: n,
    no: (document.getElementById('r_no')?.value || '').trim(),
    exp: e,
    level: k === 'p' ? document.getElementById('r_l').value : '',
    meth: ['UT', 'MPI', 'HT', 'RT'].filter(m => document.getElementById('r_' + m)?.checked)
  });
  if (!id) db.res.push(r);
  ndtSave();
  closeModal();
  showToast('Saved successfully', 'success');
  renderCurrentTab();
}

// ==========================================
// 7. PRINTABLE REPORTS (STAGE, FULL JOB, INVOICE)
// ==========================================
function ndtValsHTML(d, s) {
  const db = ndtDb();
  const rows = [];
  d.f.forEach(f => {
    const [key, lab, t] = f;
    const v = s.v[key];
    if (t === 'r') {
      const cols = f[3];
      rows.push(`
        <tr>
          <th>${ndtEsc(lab)}</th>
          <td>
            <table>
              <tr>${cols.map(c => `<th style="width:auto">${ndtEsc(ndtPc(c).n)}</th>`).join('')}</tr>
              ${(v || []).map(r => `<tr>${cols.map((c, i) => `<td>${ndtEsc(r[i])}</td>`).join('')}</tr>`).join('')}
            </table>
          </td>
        </tr>
      `);
    } else if (t === 'c') {
      rows.push(`<tr><th>${ndtEsc(lab)}</th><td>${NDT_PRE.map((p, i) => (s.v.chk || {})[i] ? 'Done: ' + p : 'Not done: ' + p).join('<br>')}</td></tr>`);
    } else if (t === 'p' || t === 'q') {
      const r = db.res.find(x => String(x.id) === String(v));
      if (r) rows.push(`<tr><th>${ndtEsc(lab)}</th><td>${ndtEsc(r.name)}${r.level ? ', ' + ndtEsc(r.level) : ''}, no. ${ndtEsc(r.no)}, valid to ${ndtEsc(r.exp)}</td></tr>`);
    } else if (v) {
      rows.push(`<tr><th>${ndtEsc(lab)}</th><td>${ndtEsc(v)}</td></tr>`);
    }
  });
  return rows.join('');
}

function ndtSecHTML(j, d) {
  const s = ndtG(j, d.k);
  if (s.status === 'none') return '';
  return `
    <h4>${ndtEsc(d.n)}${s.rev ? ' (revision ' + s.rev + ')' : ''}</h4>
    <table>
      ${ndtValsHTML(d, s)}
      ${s.t0 ? `<tr><th>Started</th><td>${ndtFmt(s.t0)}</td></tr>` : ''}
      ${s.t1 ? `<tr><th>Finished</th><td>${ndtFmt(s.t1)}${ndtDurS(s)}</td></tr>` : ''}
      ${s.rem ? `<tr><th>Technician remarks</th><td>${ndtEsc(s.rem)}</td></tr>` : ''}
      ${s.mc ? `<tr><th>Manager comments</th><td>${ndtEsc(s.mc)}</td></tr>` : ''}
    </table>
    ${(s.ph || []).length ? `<div class="ph">${s.ph.map(p => `<img src="${p}" alt="">`).join('')}</div>` : ''}
    <p class="sig">
      ${s.by ? `Submitted and signed by ${ndtEsc(s.by.n)} (${ndtEsc(s.by.r)}) on ${ndtFmt(s.by.at)}. ` : ''}
      ${s.ap ? `Approved by ${ndtEsc(s.ap.n)} (${ndtEsc(s.ap.r)}) on ${ndtFmt(s.ap.at)}.` : s.status === 'submitted' ? 'Not yet approved.' : 'Draft, not signed.'}
    </p>
  `;
}

function ndtHeadHTML(j, t) {
  return `
    <h3>${ndtEsc(t)}</h3>
    <table>
      <tr><th>Enquiry / job</th><td>${ndtEsc(j.enq)}${j.no ? ' / ' + ndtEsc(j.no) : ''}</td></tr>
      <tr><th>Customer</th><td>${ndtEsc(j.cust)} ${ndtEsc(j.phone)}</td></tr>
      <tr><th>Asset</th><td>${ndtEsc(j.eid)}: ${ndtEsc(j.type)}, ${ndtEsc(j.make)}, ${ndtEsc(j.model)}, tag ${ndtEsc(j.serial)}</td></tr>
      <tr><th>Methods</th><td>${(j.meth || []).join(', ')}</td></tr>
      <tr><th>Scope</th><td>${ndtEsc(j.complaint)}</td></tr>
      <tr><th>Enquiry date</th><td>${ndtEsc(j.date)}</td></tr>
    </table>
  `;
}

function ndtShowRep(h, titleText = 'Report') {
  document.getElementById('modalTitle').textContent = titleText;
  document.getElementById('modalBody').innerHTML = `<div class="ndt-rep">${h}</div>`;
  document.getElementById('modalFooter').innerHTML = `
    <button class="quick-action-btn btn-outline noprint" onclick="closeModal()">Close</button>
    <button class="quick-action-btn btn-primary noprint" onclick="window.print()">🖨️ Print or save as PDF</button>
  `;
  openModal();
}

function ndtStRep(k) {
  const j = ndtJ();
  const d = NDT_SG.find(x => x.k === k);
  ndtShowRep(ndtHeadHTML(j, d.n + ' report') + ndtSecHTML(j, d), d.n + ' Report');
}

function ndtFullRep() {
  const j = ndtJ();
  const c = ndtCalc(j);
  ndtShowRep(
    ndtHeadHTML(j, 'Job report') +
    ndtST(j).map(d => ndtSecHTML(j, d)).join('') +
    (ndtG(j, 'cost').status !== 'none' ? `<h4>Quotation summary</h4><table><tr><th>Quotation value</th><td>${ndtMoney(c.tot)}</td></tr></table>` : ''),
    'Full Job Report'
  );
}

function ndtInvRep() {
  const j = ndtJ();
  const c = ndtCalc(j);
  const d = ndtG(j, 'del').v;
  const rows = (d.rows || []).map(r => `
    <tr>
      <td>${ndtEsc(r[0])}</td>
      <td>${ndtEsc(r[1])}</td>
      <td>${ndtEsc(r[2])} ${ndtEsc(r[3])}</td>
      <td>${ndtMoney(r[4])}</td>
      <td>${ndtMoney((+r[2] || 0) * (+r[4] || 0))}</td>
    </tr>
  `).join('');

  ndtShowRep(
    ndtHeadHTML(j, 'Invoice') + `
      <table>
        <tr><th>Reports released to</th><td>${ndtEsc(d.ack)}</td></tr>
        <tr><th>Release date</th><td>${ndtEsc(d.date)}</td></tr>
      </table>
      <h4>Invoice lines</h4>
      <div style="overflow-x:auto;">
        <table>
          <tr><th style="width:auto">Method</th><th style="width:auto">Description</th><th style="width:auto">Quantity</th><th style="width:auto">Rate</th><th style="width:auto">Amount</th></tr>
          ${rows}
        </table>
      </div>
      <table>
        <tr><th>Discount</th><td>${ndtMoney(d.dis)}</td></tr>
        <tr><th>Work value</th><td>${ndtMoney(c.base)}</td></tr>
        <tr><th>Tax</th><td>${ndtMoney(c.tax)}</td></tr>
        <tr><th>Total</th><td><b>${ndtMoney(c.inv)}</b></td></tr>
        <tr><th>Payment received</th><td>${ndtMoney(c.paid)}</td></tr>
        <tr><th>Outstanding</th><td>${ndtMoney(c.out)}</td></tr>
      </table>
    `,
    'Invoice'
  );
}

// ==========================================
// 8. OPTIONAL SAMPLE DATA LOADER
// ==========================================
function ndtPopulateSampleData(db) {
  const nextYear = new Date(Date.now() + 365 * 864e5).toLocaleDateString('en-CA');
  const soon14 = new Date(Date.now() + 14 * 864e5).toLocaleDateString('en-CA');
  const soon18 = new Date(Date.now() + 18 * 864e5).toLocaleDateString('en-CA');
  const past5 = new Date(Date.now() - 5 * 864e5).toLocaleDateString('en-CA');
  const past10 = new Date(Date.now() - 10 * 864e5).toLocaleDateString('en-CA');
  const due5 = new Date(Date.now() + 5 * 864e5).toLocaleDateString('en-CA');
  const dueMinus2 = new Date(Date.now() - 2 * 864e5).toLocaleDateString('en-CA');
  const nowIso = new Date().toISOString();
  const t0Iso = new Date(Date.now() - 95 * 60000).toISOString();

  db.res = [
    { id: 1001, kind: 'p', name: 'Raj Kumar', level: 'Level II', no: 'ASNT-L2-4418', exp: nextYear, meth: ['UT', 'MPI', 'HT'] },
    { id: 1002, kind: 'p', name: 'A. Chen', level: 'Level II', no: 'ASNT-L2-5102', exp: soon14, meth: ['RT', 'MPI'] },
    { id: 1003, kind: 'p', name: 'Dr. R. Nair', level: 'Level III', no: 'ASNT-L3-1094', exp: nextYear, meth: ['UT', 'MPI', 'HT', 'RT'] },
    { id: 1004, kind: 'p', name: 'V. Sharma', level: 'Level I', no: 'ASNT-L1-3309', exp: past10, meth: ['MPI'] },
    { id: 2001, kind: 'q', name: 'Olympus Epoch 650', level: '', no: 'UT-SN-8821', exp: nextYear, meth: ['UT'] },
    { id: 2002, kind: 'q', name: 'Magnaflux Y-7 Yoke', level: '', no: 'MPI-SN-3190', exp: nextYear, meth: ['MPI'] },
    { id: 2003, kind: 'q', name: 'Equotip 550 Leeb', level: '', no: 'HT-SN-1140', exp: nextYear, meth: ['HT'] },
    { id: 2004, kind: 'q', name: 'Sentinel 880 Delta', level: '', no: 'RT-SN-7704', exp: nextYear, meth: ['RT'] },
    { id: 2005, kind: 'q', name: 'Krautkramer USM 36', level: '', no: 'UT-SN-9042', exp: soon18, meth: ['UT'] }
  ];

  db.eq = [
    { id: 'EQ-0001', serial: 'PV-402-W12', type: 'Pressure vessel', make: 'SA 516 Gr 70', model: '24 in / 22 mm', cust: 'Apex Petrochemicals' },
    { id: 'EQ-0002', serial: 'LINE-88-J04', type: 'Pipe', make: 'API 5L X65', model: '16 in / 14.3 mm', cust: 'Bharat Heavy Plates' },
    { id: 'EQ-0003', serial: 'STRUCT-B14', type: 'Weld joint', make: 'IS 2062 E250', model: '300 mm / 16 mm', cust: 'Larsen Marine Yard' }
  ];

  const allPreChecked = {};
  NDT_PRE.forEach((_, idx) => { allPreChecked[idx] = true; });

  db.jobs = [
    {
      id: 1733900001,
      enq: 'ENQ-0001',
      no: 'JOB-0001',
      date: past5,
      cust: 'Apex Petrochemicals',
      phone: '+91 98201 44120',
      sales: 'Alex Turner',
      pri: 'High',
      type: 'Pressure vessel',
      make: 'SA 516 Gr 70',
      model: '24 in / 22 mm',
      serial: 'PV-402-W12',
      eid: 'EQ-0001',
      complaint: '100% UT & MPI on circumferential seam weld W12 per ASME Sec V',
      due: due5,
      meth: ['UT', 'MPI'],
      st: {
        cost: {
          status: 'approved',
          v: {
            rows: [['UT', 'Circumferential weld UT', '4', 'Joint', '3500'], ['MPI', 'Yoke MPI inspection', '4', 'Joint', '1500']],
            dis: '0',
            val: nextYear,
            resp: 'Approved'
          },
          ph: [],
          by: { n: 'Alex Turner', r: 'Salesperson', at: nowIso },
          ap: { n: 'S. Patel', r: 'Operations Manager', at: nowIso }
        },
        recv: {
          status: 'submitted',
          v: {
            wo: 'PO-APX-9921',
            loc: 'Client site',
            code: 'ASME Section V',
            acc: 'ASME Sec VIII Div 1 UW-53',
            surf: 'Wire brushed & degreased'
          },
          ph: [],
          rem: 'Work order verified at client bay',
          by: { n: 'Raj Kumar', r: 'Level II Inspector', at: nowIso }
        }
      }
    },
    {
      id: 1733900002,
      enq: 'ENQ-0002',
      date: past10,
      cust: 'Bharat Heavy Plates',
      phone: '+91 98112 77019',
      sales: 'Alex Turner',
      pri: 'Urgent',
      type: 'Pipe',
      make: 'API 5L X65',
      model: '16 in / 14.3 mm',
      serial: 'LINE-88-J04',
      eid: 'EQ-0002',
      complaint: 'Urgent RT & MPI on tie-in riser weld J04 before hydrotest',
      due: dueMinus2,
      meth: ['RT', 'MPI'],
      st: {
        cost: {
          status: 'draft',
          v: {
            rows: [['RT', 'Riser weld radiography', '2', 'Joint', '6500'], ['MPI', 'Root & cap MPI', '2', 'Joint', '1800']],
            dis: '500',
            val: nextYear,
            resp: 'Pending'
          },
          ph: []
        }
      }
    },
    {
      id: 1733900003,
      enq: 'ENQ-0003',
      no: 'JOB-0003',
      date: past5,
      cust: 'Larsen Marine Yard',
      phone: '+91 97654 22108',
      sales: 'Alex Turner',
      pri: 'Normal',
      type: 'Weld joint',
      make: 'IS 2062 E250',
      model: '300 mm / 16 mm',
      serial: 'STRUCT-B14',
      eid: 'EQ-0003',
      complaint: 'UT flaw detection and Leeb hardness check on crane girder butt weld B14',
      due: due5,
      meth: ['UT', 'HT'],
      st: {
        cost: {
          status: 'approved',
          v: { rows: [['UT', 'Butt weld UT', '3', 'Joint', '3200'], ['HT', 'HAZ Hardness test', '3', 'Joint', '1400']], dis: '0', val: nextYear, resp: 'Approved' },
          ph: [],
          by: { n: 'Alex Turner', r: 'Salesperson', at: nowIso },
          ap: { n: 'S. Patel', r: 'Operations Manager', at: nowIso }
        },
        recv: {
          status: 'approved',
          v: { wo: 'WO-LMY-410', loc: 'Workshop', code: 'AWS D1.1', acc: 'AWS D1.1 Table 8.2 Statically Loaded', surf: 'Ground flush' },
          ph: [],
          by: { n: 'Raj Kumar', r: 'Level II Inspector', at: nowIso },
          ap: { n: 'Dr. R. Nair', r: 'Level III', at: nowIso }
        },
        ut: {
          status: 'submitted',
          t0: t0Iso,
          t1: nowIso,
          v: {
            who: '1001',
            inst: '2001',
            probe: '2.25 MHz 60 deg',
            blk: 'IIW V1',
            cpl: 'Glycerine gel',
            rows: [['B14-L', '16', 'No reportable indication', '18', 'Accept'], ['B14-R', '16', 'Minor slag 2mm', '22', 'Accept']]
          },
          ph: [],
          rem: 'Full weld length scanned from both sides',
          by: { n: 'Raj Kumar', r: 'Level II Inspector', at: nowIso }
        }
      }
    },
    {
      id: 1733900004,
      enq: 'ENQ-0004',
      no: 'JOB-0004',
      date: past10,
      cust: 'Deccan Pipelines',
      phone: '+91 98450 90122',
      sales: 'Alex Turner',
      pri: 'Normal',
      type: 'Pressure vessel',
      make: 'SA 516 Gr 70',
      model: '24 in / 22 mm',
      serial: 'PV-402-W12',
      eid: 'EQ-0001',
      complaint: 'Baseline MPI re-inspection on nozzle N2',
      due: past5,
      meth: ['MPI'],
      st: {
        cost: { status: 'approved', v: { rows: [['MPI', 'Nozzle N2 MPI', '2', 'Joint', '1600']], dis: '0', val: nextYear, resp: 'Approved' }, ph: [], by: { n: 'Alex Turner', r: 'Salesperson', at: nowIso }, ap: { n: 'S. Patel', r: 'Operations Manager', at: nowIso } },
        recv: { status: 'approved', v: { wo: 'PO-DEC-118', loc: 'Client site', code: 'ASME Section V', acc: 'No linear indications > 1.5 mm', surf: 'White contrast paint applied' }, ph: [], by: { n: 'Raj Kumar', r: 'Level II Inspector', at: nowIso }, ap: { n: 'S. Patel', r: 'Operations Manager', at: nowIso } },
        mpi: { status: 'approved', t0: t0Iso, t1: nowIso, v: { who: '1001', inst: '2002', tech: 'Yoke, wet visible', lift: 'Passed', lux: '1200 lux', rows: [['Nozzle N2', 'None', '0', 'N/A', 'Accept']] }, ph: [], by: { n: 'Raj Kumar', r: 'Level II Inspector', at: nowIso }, ap: { n: 'Dr. R. Nair', r: 'Level III', at: nowIso } },
        pre: { status: 'approved', v: { chk: allPreChecked }, ph: [], by: { n: 'Raj Kumar', r: 'Level II Inspector', at: nowIso }, ap: { n: 'Dr. R. Nair', r: 'Level III', at: nowIso } },
        del: { status: 'approved', v: { rows: [['MPI', 'Nozzle N2 MPI', '2', 'Joint', '1600']], dis: '0', date: past5, ack: 'K. Rao (Deccan QC)', tax: '18', paid: '3776' }, ph: [], by: { n: 'Maya Lin', r: 'Accounts', at: nowIso }, ap: { n: 'S. Patel', r: 'Operations Manager', at: nowIso } }
      }
    }
  ];
  db.jseq = 5;
  db.eseq = 4;
}

function ndtLoadSampleData() {
  const db = ndtDb();
  ndtPopulateSampleData(db);
  ndtSave();
  showToast('Loaded sample NDT personnel, gauges, assets, and jobs!', 'success');
  renderCurrentTab();
}
