/**
 * NEXUS Industrial Overhaul & Service ERP - Operations Workflow & Execution Module
 * Implements:
 * 1. 10-Step Operations Workflow matching Excel sheets:
 *    1. Receiving (Pic intake, Inward DN upload, Equipment details)
 *    2. Initial Inspection & 2.1 Assessment (Findings, proofing photos, PDF generation, Authenticated Digital Signatures)
 *    2.2 Cost Estimations (BOM costing table, 18% margin, Email to Sales Person)
 *    3. Assign Job (Technician assignment, bay scheduling, PO status)
 *    4. Assembly Checklist (Wrench time tracking, 8-point assembly checks)
 *    5. Test Report (350-bar rig test parameters, pass/fail certification)
 *    5.1 3rd Party Certificates (Bureau Veritas, DNV, ABS)
 *    6. Pre-dispatch Inspection (QA cleaning, painting, tagging)
 *    7. Delivery Note & 8. Invoice (Outward DN & commercial invoice)
 * 2. Service Desk Job Execution Cards matching Video (WhatsApp_Video_2026-11-27_at_23.43.29.mp4):
 *    Bore, Rod, Stroke, Test Pressure, Problem, Seal Kit, Labour Charge, Parts used from stock, Stage filters
 * 3. Quick Action Operations To-Do Queue Drawer (Marked in user screenshot)
 */

// ==========================================
// 1. OPERATIONS MODULE ROOT RENDERER
// ==========================================
// ==========================================
// 1. STAGE & SUB-TAB ARCHITECTURE (ISSUE 5)
// ==========================================
const NDT_METHOD_STAGES = [
  { id: 'ut_inspection', code: 'UT', title: 'UT', fullTitle: 'Ultrasonic Testing (UT)', icon: '📡' },
  { id: 'mpi_inspection', code: 'MPI', title: 'MPI', fullTitle: 'Magnetic Particle Inspection (MPI)', icon: '🧲' },
  { id: 'lpt_inspection', code: 'LPT', title: 'LPT', fullTitle: 'Liquid Penetrant Testing (LPT)', icon: '🧪' },
  { id: 'ht_inspection', code: 'HT', title: 'HT', fullTitle: 'Hardness Testing (HT)', icon: '🔨' },
  { id: 'rt_inspection', code: 'RT', title: 'RT', fullTitle: 'Radiographic Testing (RT)', icon: '☢️' }
];

function isNdtInspectionStage(stageKey) {
  return NDT_METHOD_STAGES.some(m => m.id === stageKey);
}

function getNdtMethodMeta(stageKey) {
  return NDT_METHOD_STAGES.find(m => m.id === stageKey) || NDT_METHOD_STAGES[0];
}

const OP_STAGE_GROUPS = NDT_METHOD_STAGES.map(m => ({
  id: m.id,
  title: m.title,
  icon: m.icon,
  defaultStep: m.id,
  steps: [m.id],
  subTabs: [
    { id: m.id, icon: m.icon, title: m.fullTitle }
  ]
}));

function normalizeStageLabel(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/^\d+(\.\d+)?\s*/, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function isRepeatingSubTab(stageTitle, subTabTitle) {
  const s = normalizeStageLabel(stageTitle);
  const t = normalizeStageLabel(subTabTitle);
  if (!s || !t) return false;
  if (s === t) return true;
  if (s === 'inspection' && t.includes('initial inspection')) return true;
  if (s === 'pre dispatch' && t.includes('pre dispatch')) return true;
  return false;
}

function getActiveStageGroup(stepId) {
  const step = stepId || 'ut_inspection';
  return OP_STAGE_GROUPS.find(g => g.steps.includes(step)) || OP_STAGE_GROUPS[0];
}

function getStageSubTabs(stageGroup) {
  return [];
}

function getJobCompletedStages(job) {
  const completed = new Set(Array.isArray(job && job.completedStages) ? job.completedStages : []);
  if (!job) return completed;
  const wf = Number(job.workflowStep || 0);
  if (job.receivingSigned || wf >= 2) completed.add('receiving');
  if (job.dismantlingSigned || wf >= 2) completed.add('dismantling');
  if (job.cleaningSigned || wf >= 3) completed.add('cleaning');
  if (job.inspectionSigned === true || wf >= 4) completed.add('inspection');
  if (job.costingSigned || job.assignmentSaved || (job.costing && job.costing.status && job.costing.status.includes('Approved')) || wf >= 5) completed.add('repair_quote');
  if (job.assemblySigned || wf >= 7) completed.add('repair');
  if (job.testPassed || wf >= 9) completed.add('testing');
  if (job.preDispatchSigned || wf >= 10) completed.add('pre_dispatch');
  if (job.dnGenerated || job.invoiceGenerated || wf >= 11) completed.add('delivery_billing');
  return completed;
}

function isStepCompletedForJob(job, stepId) {
  const group = getActiveStageGroup(stepId);
  return getJobCompletedStages(job).has(group.id);
}

function markCurrentStageCompleted(stageGroupId, nextStepId) {
  const job = erpState.jobs.find(j => j.id === (selectedOpJobId || 'J000248')) || erpState.jobs[0];
  if (job) {
    if (!Array.isArray(job.completedStages)) {
      job.completedStages = Array.from(getJobCompletedStages(job));
    }
    if (!job.completedStages.includes(stageGroupId)) {
      job.completedStages.push(stageGroupId);
    }
    saveERPData(erpState);
  }
  if (nextStepId) {
    switchOpStep(nextStepId);
  } else {
    renderCurrentTab();
    showToast('Stage marked as completed!', 'success');
  }
}
window.markCurrentStageCompleted = markCurrentStageCompleted;

function getOperationsModuleHTML() {
  const activeJobId = selectedOpJobId || (erpState.jobs[0] ? erpState.jobs[0].id : 'J000248');
  const job = erpState.jobs.find(j => j.id === activeJobId) || erpState.jobs[0];
  const activeStep = currentOpStep || 'receiving';
  const activeGroup = getActiveStageGroup(activeStep);
  const completedStages = getJobCompletedStages(job);
  const visibleSubTabs = getStageSubTabs(activeGroup);

  const pendingTodos = (erpState.todoList || []).filter(t => !t.completed).length;

  return `
    <!-- Top Operations Header -->
    <div class="page-header" style="flex-wrap: wrap; gap: 16px; margin-bottom: 20px;">
      <div>
        <div style="display: flex; align-items: center; gap: 10px;">
          <span style="font-size: 26px;">⚙️</span>
          <div>
            <h2 style="margin: 0; font-size: 22px; font-weight: 800; color: var(--text-main);">Operations &amp; Workshop Execution</h2>
            <p style="margin: 2px 0 0; font-size: 13px; color: var(--text-muted);">
              NDT Inspection Workflow: Ultrasonic (UT) ➔ Magnetic Particle (MPI) ➔ Liquid Penetrant (LPT) ➔ Hardness (HT) ➔ Radiographic (RT)
            </p>
          </div>
        </div>
      </div>
      
      <!-- Right Controls: Job Selector & Action Buttons -->
      <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
        <!-- Active Job Selector -->
        <div style="display: flex; align-items: center; gap: 8px; background: #ffffff; border: 1px solid var(--border-color); padding: 4px 12px; border-radius: 8px; box-shadow: var(--shadow-sm);">
          <span style="font-size: 11px; text-transform: uppercase; color: var(--text-muted); font-weight: 700;">Active Job:</span>
          <select class="erp-select" style="background: transparent; border: none; color: #234e4b; font-weight: 700; font-size: 13px; cursor: pointer; padding: 4px 0; box-shadow: none;" onchange="selectOpJob(this.value)">
            ${erpState.jobs.map(j => `
              <option value="${j.id}" ${j.id === activeJobId ? 'selected' : ''} style="background: #ffffff; color: #1b3533;">
                ${j.id} - ${j.customer} (${j.equipment})
              </option>
            `).join('')}
          </select>
        </div>
      </div>
    </div>

    <!-- Job Context Summary Banner -->
    <div class="content-card" style="padding: 14px 18px; margin-bottom: 20px; background: #ffffff; border: 1px solid var(--border-color); border-left: 4px solid #234e4b; box-shadow: var(--shadow-sm);">
      <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px;">
        <div style="display: flex; align-items: center; gap: 16px; flex-wrap: wrap;">
          <div>
            <span style="font-size: 11px; color: var(--text-muted); text-transform: uppercase; font-weight: 700;">Job Number</span>
            <div style="font-size: 15px;">${typeof idLinkHTML === 'function' ? idLinkHTML(job.id, 'job') : `<span style="font-weight: 800; color: #234e4b;">${job.id}</span>`}</div>
          </div>
          <div style="height: 24px; width: 1px; background: var(--border-color);"></div>
          <div>
            <span style="font-size: 11px; color: var(--text-muted); text-transform: uppercase; font-weight: 700;">Customer</span>
            <div style="font-size: 14px; font-weight: 700; color: var(--text-main);">${job.customer}</div>
          </div>
          <div style="height: 24px; width: 1px; background: var(--border-color);"></div>
          <div>
            <span style="font-size: 11px; color: var(--text-muted); text-transform: uppercase; font-weight: 700;">Equipment &amp; Model</span>
            <div style="font-size: 14px; font-weight: 700; color: var(--text-main);">${job.equipment} <span style="font-size: 12px; color: var(--text-muted);">(${job.model || 'Heavy-Duty'})</span></div>
          </div>
          <div style="height: 24px; width: 1px; background: var(--border-color);"></div>
          <div>
            <span style="font-size: 11px; color: var(--text-muted); text-transform: uppercase; font-weight: 700;">Serial Number</span>
            <div style="font-size: 13px; font-family: monospace; font-weight: 700; color: #234e4b;">${job.serialNumber || job.serialNo || '2026-HC-8912'}</div>
          </div>
        </div>

        <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
          <span style="font-size: 12px; color: var(--text-muted);">Assigned: <strong style="color: var(--text-main);">${job.technician || job.leadTechnician || 'Raj Kumar'}</strong></span>
          <span class="badge ${(job.status || '').includes('Completed') ? 'badge-success' : 'badge-info'}" style="padding: 5px 12px; font-size: 12px;">
            ${job.status || 'In Progress'}
          </span>
          ${job.status !== 'Workshop Inprogress' ? `
            <button class="quick-action-btn btn-accent" onclick="startWorkshopInprogress('${job.id}')" style="padding: 5px 10px; font-size: 11.5px;">
              ▶ Set Workshop Inprogress
            </button>
          ` : ''}
          <button class="quick-action-btn btn-primary" onclick="openFullJobReportModal('${job.id}')" style="padding: 5px 12px; font-size: 12px;">
            <span>📄</span> Full Job Report
          </button>
        </div>
      </div>
    </div>

    <!-- Stages Strip (Covers All Activities, Completed Highlighted Green & Revisitable) -->
    <div class="stage-strip-wrapper">
      <button type="button" class="stepper-scroll-btn" onclick="scrollStageStripLeft()" title="Scroll Left">‹</button>
      <div class="stage-strip-container" id="stageStripContainer">
        <span style="font-size: 11px; text-transform: uppercase; color: #64748b; font-weight: 800; align-self: center; margin-right: 6px; white-space: nowrap;">
          STAGES:
        </span>
        ${OP_STAGE_GROUPS.map(stg => {
    const isActive = activeGroup.id === stg.id;
    const isCompleted = completedStages.has(stg.id);
    return `
            <button class="stage-strip-pill ${isCompleted ? 'completed' : ''} ${isActive ? 'active' : ''}"
                    onclick="switchOpStep('${stg.defaultStep}')"
                    title="${isCompleted ? 'Completed stage — click to revisit' : stg.title}">
              <span>${stg.icon}</span>
              <span>${stg.title}</span>
              ${isCompleted ? '<span style="font-weight: 900; margin-left: 2px;">✓</span>' : ''}
            </button>
          `;
  }).join('')}
      </div>
      <button type="button" class="stepper-scroll-btn" onclick="scrollStageStripRight()" title="Scroll Right">›</button>
    </div>

    <!-- Context-Aware Sub-Tabs (Only rendered if active stage has distinct non-repeating sub-tabs) -->
    ${visibleSubTabs.length > 0 ? `
      <div class="stepper-scroll-wrapper" id="opSubTabsWrapper">
        <button type="button" class="stepper-scroll-btn" onclick="scrollStepperLeft()" title="Scroll Left">‹</button>
        <div class="operations-stepper-container" id="opStepperContainer">
          <div class="operations-stepper-bar" id="opStepperBar">
            ${visibleSubTabs.map(step => {
    const isActive = activeStep === step.id;
    const isStepDone = completedStages.has(activeGroup.id);
    return `
                <button class="stepper-btn ${isStepDone ? 'completed' : ''} ${isActive ? 'active' : ''}" onclick="switchOpStep('${step.id}')">
                  <span class="step-icon">${step.icon || '📌'}</span>
                  <span class="step-title">${step.title}</span>
                </button>
              `;
  }).join('')}
          </div>
        </div>
        <button type="button" class="stepper-scroll-btn" onclick="scrollStepperRight()" title="Scroll Right">›</button>
      </div>
    ` : ''}

    <!-- Active Step Work Area -->
    <div id="opStepWorkArea">
      ${getOpStepContentHTML(activeStep, job)}
    </div>

    <!-- Separator -->
    <div style="margin: 40px 0 24px; border-bottom: 1px solid #e2d8d3;"></div>

    <!-- Service Desk Job Execution Cards Section (From Video Demonstration) -->
    <div class="section-title-wrap" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
      <div>
        <h3 style="margin: 0; font-size: 17px; font-weight: 800; color: var(--text-main);">
          📱 Service Desk Job Execution Cards
        </h3>
        <p style="margin: 2px 0 0; font-size: 12px; color: #94a3b8;">
          Live workshop job cards with mechanical dimensions (Bore, Rod, Stroke, Pressure), parts consumed from stock & stage tracking.
        </p>
      </div>

      <!-- Stage Filters Matching Video Bar -->
      <div class="job-stages-bar" style="margin-bottom: 0;">
        ${['all', 'Received', 'Inspection', 'Repair', 'Testing', 'Delivered'].map(stage => {
    const isActive = (currentJobStageFilter || 'all') === stage.toLowerCase();
    return `
            <button class="job-stage-pill ${isActive ? 'active' : ''}" onclick="filterJobStage('${stage.toLowerCase()}')">
              ${stage === 'all' ? 'All Jobs' : stage}
            </button>
          `;
  }).join('')}
      </div>
    </div>

    <!-- Job Cards Grid (Video Flow) -->
    <div class="job-cards-grid">
      ${getVideoJobCardsHTML(currentJobStageFilter || 'all')}
    </div>
  `;
}

// Switch between the Operations Steps & Stages
function switchOpStep(stepId) {
  currentOpStep = stepId;
  // Re-render current tab cleanly so conditional sub-tabs & stage green indicators always stay in sync
  renderCurrentTab();
  setTimeout(() => {
    const activePill = document.querySelector('.stage-strip-container .stage-strip-pill.active');
    if (activePill) {
      try { activePill.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' }); } catch (e) { }
    }
    attachHorizontalWheelListeners();
  }, 30);
}

// Horizontal Scroll Helpers for Stepper & Stage Strips
function scrollStepperLeft() {
  const el = document.getElementById('opStepperContainer');
  if (el) el.scrollBy({ left: -260, behavior: 'smooth' });
}
function scrollStepperRight() {
  const el = document.getElementById('opStepperContainer');
  if (el) el.scrollBy({ left: 260, behavior: 'smooth' });
}
function scrollStageStripLeft() {
  const el = document.getElementById('stageStripContainer');
  if (el) el.scrollBy({ left: -220, behavior: 'smooth' });
}
function scrollStageStripRight() {
  const el = document.getElementById('stageStripContainer');
  if (el) el.scrollBy({ left: 220, behavior: 'smooth' });
}

window.scrollStepperLeft = scrollStepperLeft;
window.scrollStepperRight = scrollStepperRight;
window.scrollStageStripLeft = scrollStageStripLeft;
window.scrollStageStripRight = scrollStageStripRight;

// Interactive Checklist Row Toggle for Assembly & Pre-Dispatch Checklists
function toggleChecklistRow(checkbox) {
  const tr = checkbox.closest('tr');
  if (!tr) return;
  const statusCell = tr.querySelector('.status-cell');
  if (statusCell) {
    if (checkbox.checked) {
      statusCell.innerHTML = '<span class="badge badge-success">✓ PASS</span>';
      tr.style.opacity = '1';
    } else {
      statusCell.innerHTML = '<span class="badge badge-warning" style="background: rgba(245, 158, 11, 0.2); color: #fbbf24; border: 1px solid rgba(245, 158, 11, 0.4);">⏳ PENDING</span>';
      tr.style.opacity = '0.7';
    }
  }
}
window.toggleChecklistRow = toggleChecklistRow;

// Auto-attach wheel horizontal scroll on render
function attachHorizontalWheelListeners() {
  ['opStepperContainer', 'stageStripContainer'].forEach(id => {
    const el = document.getElementById(id);
    if (el && !el.dataset.wheelBound) {
      el.dataset.wheelBound = 'true';
      el.addEventListener('wheel', (e) => {
        if (e.deltaY !== 0) {
          e.preventDefault();
          el.scrollLeft += e.deltaY;
        }
      }, { passive: false });
    }
  });
}
setTimeout(attachHorizontalWheelListeners, 300);

// Select Active Job in Operations View
function selectOpJob(jobId) {
  selectedOpJobId = jobId;
  if (erpState) {
    erpState.selectedOpJobId = jobId;
    saveERPData(erpState);
  }
  renderCurrentTab();
  showToast(`Switched active context to Job #${jobId}`, 'info');
}

// Filter Job Cards by Stage (from video demonstration)
function filterJobStage(stageKey) {
  currentJobStageFilter = stageKey;
  renderCurrentTab();
}

// ==========================================
// 2. DISPATCHER FOR THE 10 OPERATIONS STEPS
// ==========================================
function getOpStepContentHTML(stepId, job) {
  if (isNdtInspectionStage(stepId)) {
    return getOpStepInspectionHTML(job, stepId);
  }
  return getOpStepInspectionHTML(job, 'ut_inspection');
}

// ==========================================
// DATA-DRIVEN STAGE HELPERS (ISSUES 6, 7, 9, 10, 14, 18)
// ==========================================
function getOpJobById(jobId) {
  if (!erpState || !erpState.jobs) return null;
  return erpState.jobs.find(j => j.id === jobId) || erpState.jobs[0];
}

function updateJobField(jobId, field, value) {
  const job = getOpJobById(jobId);
  if (!job) return;
  job[field] = value;
  saveERPData(erpState);
}
window.updateJobField = updateJobField;

// Issue 7: Multiple Materials / Equipment in Receiving (with continuous item-wise stage traceability)
function getJobReceivedMaterials(job) {
  if (!job) return [];
  if (!Array.isArray(job.receivedMaterials) || job.receivedMaterials.length === 0) {
    job.receivedMaterials = [
      { itemId: 'ITEM-1', name: 'Hydraulic Cylinder (Double-acting)', serialNo: job.serialNumber || job.serialNo || '#2026-HC-8912', model: job.model || 'HC-350-D', qty: '1', uom: 'EA', condition: 'Verified & Logged', stageStatuses: {} },
      { itemId: 'ITEM-2', name: 'Piston Rod Assembly (Dia 80mm x 1200mm)', serialNo: '#PR-8812-B', model: 'ROD-80X1200', qty: '1', uom: 'EA', condition: 'Verified & Logged', stageStatuses: {} },
      { itemId: 'ITEM-3', name: 'Cylinder Barrel Tube (Bore 180mm x 1400mm)', serialNo: '#BT-9901-C', model: 'BR-180X1400', qty: '1', uom: 'EA', condition: 'Verified & Logged', stageStatuses: {} }
    ];
  }
  job.receivedMaterials.forEach((m, i) => {
    if (!m.itemId) m.itemId = `ITEM-${i + 1}`;
    if (!m.stageStatuses || typeof m.stageStatuses !== 'object') m.stageStatuses = {};
  });
  return job.receivedMaterials;
}

function getItemStageState(item, stageKey) {
  if (!item.stageStatuses) item.stageStatuses = {};
  if (!item.stageStatuses[stageKey]) {
    item.stageStatuses[stageKey] = {
      status: 'Pending',
      remark: '',
      details: {},
      updatedAt: ''
    };
  }
  if (!item.stageStatuses[stageKey].details) item.stageStatuses[stageKey].details = {};
  return item.stageStatuses[stageKey];
}

function getStageItemSummaryCounts(job, stageKey) {
  const items = getJobReceivedMaterials(job);
  const counts = {
    total: items.length,
    completed: 0,
    passed: 0,
    failed: 0,
    rejected: 0,
    pending: 0
  };
  items.forEach(item => {
    const st = (getItemStageState(item, stageKey).status || 'Pending').toLowerCase();
    if (st === 'completed') counts.completed++;
    else if (st === 'passed') counts.passed++;
    else if (st === 'failed') counts.failed++;
    else if (st === 'rejected') counts.rejected++;
    else counts.pending++;
  });
  return counts;
}

function updateItemStageStatus(jobId, idx, stageKey, field, value) {
  const job = getOpJobById(jobId);
  if (!job) return;
  const list = getJobReceivedMaterials(job);
  const item = list[idx];
  if (!item) return;
  const st = getItemStageState(item, stageKey);
  st[field] = value;
  st.updatedAt = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  saveERPData(erpState);
  if (field === 'status') {
    renderCurrentTab();
  }
}

function updateItemStageDetail(jobId, idx, stageKey, detailKey, value) {
  const job = getOpJobById(jobId);
  if (!job) return;
  const list = getJobReceivedMaterials(job);
  const item = list[idx];
  if (!item) return;
  const st = getItemStageState(item, stageKey);
  st.details[detailKey] = value;
  st.updatedAt = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  saveERPData(erpState);
}

function toggleItemAccordion(accId) {
  const card = document.getElementById(accId);
  if (!card) return;
  card.classList.toggle('expanded');
  const arrow = card.querySelector('.acc-arrow');
  if (arrow) arrow.textContent = card.classList.contains('expanded') ? '▾' : '▸';
}

function toggleAllItemAccordions(containerId, expand) {
  const wrap = document.getElementById(containerId);
  if (!wrap) return;
  wrap.querySelectorAll('.item-accordion-card').forEach(card => {
    if (expand) card.classList.add('expanded');
    else card.classList.remove('expanded');
    const arrow = card.querySelector('.acc-arrow');
    if (arrow) arrow.textContent = expand ? '▾' : '▸';
  });
}

function getItemStatusColor(status) {
  const s = (status || 'Pending').toLowerCase();
  if (s === 'completed') return '#38bdf8';
  if (s === 'passed') return '#34d399';
  if (s === 'failed') return '#f87171';
  if (s === 'rejected') return '#ef4444';
  return '#fbbf24';
}

function getDefaultNdtObservations(stageKey) {
  const m = getNdtMethodMeta(stageKey);
  const defaults = {
    ut_inspection: [
      { part: 'Weld Seam / Parent Plate (UT)', findings: 'Scanned with 2.25 MHz 60° angle beam probe on IIW V1 calibration block. No reportable planar defects; max echo 18% DAC.', recType: 'REUSE', recDetail: 'Accept per ASME V' }
    ],
    mpi_inspection: [
      { part: 'Weld Cap & HAZ (MPI)', findings: 'AC/DC electromagnetic yoke lift test passed (4.5 kg). Wet fluorescent suspension under 1200 lux UV; zero linear indications.', recType: 'REUSE', recDetail: 'Accept' }
    ],
    lpt_inspection: [
      { part: 'Machined Surface & Nozzle Weld (LPT)', findings: 'Solvent-removable visible dye penetrant applied; 15 min dwell time. No bleed-out or linear surface cracks observed.', recType: 'REUSE', recDetail: 'Accept' }
    ],
    ht_inspection: [
      { part: 'Weld Metal / HAZ / Base Metal (HT)', findings: 'Leeb / Brinell hardness readings: 168 HB, 172 HB, 170 HB (avg 170 HB). Within permissible 225 HB limit.', recType: 'REUSE', recDetail: 'Accept' }
    ],
    rt_inspection: [
      { part: 'Circumferential Butt Weld (RT)', findings: 'SWSI X-ray exposure, IQI sensitivity 2-2T achieved, film density 2.45. Minor isolated porosity within ASME Sec VIII limit.', recType: 'REUSE', recDetail: 'Accept' }
    ]
  };
  return (defaults[stageKey] || defaults.ut_inspection).map(r => ({ ...r }));
}

function getItemObservations(job, itemIdx, stageKey = 'ut_inspection') {
  const list = getJobReceivedMaterials(job);
  const item = list[itemIdx];
  if (!item) return [];
  const sk = isNdtInspectionStage(stageKey) ? stageKey : 'ut_inspection';
  const st = getItemStageState(item, sk);
  if (!Array.isArray(st.observations) || st.observations.length === 0) {
    st.observations = getDefaultNdtObservations(sk);
  }
  return st.observations;
}

function addItemObservationRow(jobId, itemIdx, stageKey = 'ut_inspection') {
  const job = getOpJobById(jobId);
  if (!job) return;
  const obs = getItemObservations(job, itemIdx, stageKey);
  obs.push({ part: '', findings: '', recType: 'INSPECT', recDetail: '' });
  saveERPData(erpState);
  renderCurrentTab();
  showToast('Added new observation row.', 'info');
}

function updateItemObservationField(jobId, itemIdx, rowIdx, field, value, stageKey = 'ut_inspection') {
  const job = getOpJobById(jobId);
  if (!job) return;
  const obs = getItemObservations(job, itemIdx, stageKey);
  if (obs[rowIdx]) {
    obs[rowIdx][field] = value;
    saveERPData(erpState);
  }
}

function removeItemObservationRow(jobId, itemIdx, rowIdx, stageKey = 'ut_inspection') {
  const job = getOpJobById(jobId);
  if (!job) return;
  const obs = getItemObservations(job, itemIdx, stageKey);
  if (obs.length <= 1) {
    showToast('At least one observation row is required.', 'warning');
    return;
  }
  obs.splice(rowIdx, 1);
  saveERPData(erpState);
  renderCurrentTab();
}

function openAddNdtMaterialModal(jobId) {
  const job = getOpJobById(jobId);
  if (!job) return;
  document.getElementById('modalTitle').textContent = `Add Material / Item to ${job.id}`;
  document.getElementById('modalBody').innerHTML = `
    <form id="addNdtMaterialForm" onsubmit="saveNewNdtMaterial(event, '${job.id}')">
      <div style="display:flex; flex-direction:column; gap:12px;">
        <label style="font-size:12px; font-weight:700; color:var(--text-muted);">Material / Item Name *
          <input type="text" id="ndtMatName" class="erp-input" style="width:100%; margin-top:4px;" placeholder="e.g. SA 516 Gr 70 Shell Weld Seam W-04" required />
        </label>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
          <label style="font-size:12px; font-weight:700; color:var(--text-muted);">Serial / Tag / Heat No.
            <input type="text" id="ndtMatSerial" class="erp-input" style="width:100%; margin-top:4px;" placeholder="e.g. #TAG-402-W04" />
          </label>
          <label style="font-size:12px; font-weight:700; color:var(--text-muted);">Model / Size / Thickness
            <input type="text" id="ndtMatModel" class="erp-input" style="width:100%; margin-top:4px;" placeholder="e.g. 24 in x 18 mm" />
          </label>
        </div>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
          <label style="font-size:12px; font-weight:700; color:var(--text-muted);">Qty
            <input type="number" id="ndtMatQty" class="erp-input" style="width:100%; margin-top:4px;" value="1" min="1" />
          </label>
          <label style="font-size:12px; font-weight:700; color:var(--text-muted);">UOM
            <select id="ndtMatUom" class="erp-select" style="width:100%; margin-top:4px;">
              <option value="EA">EA</option>
              <option value="Joint">Joint</option>
              <option value="Meter">Meter</option>
              <option value="Lot">Lot</option>
              <option value="Set">Set</option>
            </select>
          </label>
        </div>
      </div>
    </form>
  `;
  document.getElementById('modalFooter').innerHTML = `
    <button type="button" class="quick-action-btn btn-outline" onclick="closeModal()">Cancel</button>
    <button type="submit" form="addNdtMaterialForm" class="quick-action-btn btn-primary">+ Add Material</button>
  `;
  openModal();
}

function saveNewNdtMaterial(e, jobId) {
  e.preventDefault();
  const job = getOpJobById(jobId);
  if (!job) return;
  const list = getJobReceivedMaterials(job);
  const name = (document.getElementById('ndtMatName')?.value || '').trim();
  if (!name) return;
  list.push({
    itemId: `ITEM-${list.length + 1}`,
    name,
    serialNo: (document.getElementById('ndtMatSerial')?.value || '').trim() || `#MAT-${100 + list.length + 1}`,
    model: (document.getElementById('ndtMatModel')?.value || '').trim() || 'STD',
    qty: document.getElementById('ndtMatQty')?.value || '1',
    uom: document.getElementById('ndtMatUom')?.value || 'EA',
    condition: 'Verified & Logged',
    stageStatuses: {}
  });
  saveERPData(erpState);
  closeModal();
  renderCurrentTab();
  showToast(`Added material "${name}" to ${job.id}`, 'success');
}
window.openAddNdtMaterialModal = openAddNdtMaterialModal;
window.saveNewNdtMaterial = saveNewNdtMaterial;

function getItemCostingBOM(job, itemIdx) {
  const list = getJobReceivedMaterials(job);
  const item = list[itemIdx];
  if (!item) return [];
  const st = getItemStageState(item, 'cost_estimations');
  if (!Array.isArray(st.bomRows) || st.bomRows.length === 0) {
    st.bomRows = getCostEstimationData(job).bomRows.map(r => ({ ...r }));
  }
  return st.bomRows;
}

function getItemChecklist(job, itemIdx, stageKey) {
  const list = getJobReceivedMaterials(job);
  const item = list[itemIdx];
  if (!item) return [];
  const st = getItemStageState(item, stageKey);
  if (!Array.isArray(st.checklist) || st.checklist.length === 0) {
    if (stageKey === 'assembly_checklist') {
      st.checklist = [
        { checked: true, activity: 'Internal Barrel Degreasing & Ultrasonic Cleaning', spec: 'Zero particulate matter, Ra < 0.2 µm', observed: 'Degreased with safety solvent, air dried' },
        { checked: true, activity: 'Viton Rod Seals & Piston Chevron Packing', spec: 'ISO VG 46 hydraulic lubrication', observed: 'Lubricated and seated in groove without twist' },
        { checked: true, activity: 'Piston Rod Torque Specification', spec: '850 Nm ± 25 Nm (Calibrated wrench #CW-09)', observed: 'Torqued to 855 Nm with Loctite 270 threadlock' },
        { checked: true, activity: 'End Gland Bushing Radial Alignment', spec: 'Concentricity runout < 0.03 mm', observed: 'Dial indicator recorded 0.018 mm' },
        { checked: true, activity: 'Tie Rod Nuts Cross-Torque Pattern', spec: '1,200 Nm across 4-bolt pattern', observed: 'Achieved 1,200 Nm in 3 staged increments' },
        { checked: true, activity: 'Manual Stroke Smoothness Check', spec: 'Free movement without binding or notchiness', observed: 'Full 1200mm stroke travel verified smooth' }
      ];
    } else {
      st.checklist = [
        { checked: true, activity: '1. Surface Cleaning & Degreasing', spec: 'Free of workshop dust, grease, moisture, and cutting fluid', observed: 'Ultrasonic washed, solvent wiped & pressurized air dried' },
        { checked: true, activity: '2. Industrial Polyurethane Paint Application', spec: 'RAL 5015 Sky Blue topcoat cured (120 ± 10 µm DFT)', observed: 'Smooth gloss finish, no pinholes, DFT gauge verified 124 µm' },
        { checked: true, activity: '3. Hydraulic Port Blanking Plugs Installation', spec: 'Heavy-duty threaded polymer plugs installed on all A/B ports', observed: 'Threaded port plugs installed with O-rings hand-tightened' },
        { checked: true, activity: '4. QA Passed & Warranty Metal Tag Affixation', spec: 'Stainless steel stamped tag affixed to cylinder barrel', observed: 'Serial #2026-HC-8912 & warranty period permanently riveted' },
        { checked: true, activity: '5. Chrome Rod Protective Wrapping & Impact Sleeve', spec: 'Heavy-duty corrosion-inhibiting VCI wax paper & spiral sleeve', observed: 'Wrapped in VCI wax film with rigid corrugated impact sleeve' },
        { checked: true, activity: '6. Wooden Transport Cradle & High-Tensile Strapping', spec: 'ISPM-15 heat-treated timber cradle with steel strapping', observed: 'Crated with high-tensile steel straps & cushion blocks verified' }
      ];
    }
  }
  return st.checklist;
}

function toggleItemChecklistRow(jobId, itemIdx, stageKey, rowIdx, checked) {
  const job = getOpJobById(jobId);
  if (!job) return;
  const rows = getItemChecklist(job, itemIdx, stageKey);
  if (rows[rowIdx]) {
    rows[rowIdx].checked = !!checked;
    saveERPData(erpState);
    renderCurrentTab();
  }
}

window.addItemObservationRow = addItemObservationRow;
window.updateItemObservationField = updateItemObservationField;
window.removeItemObservationRow = removeItemObservationRow;
window.toggleItemChecklistRow = toggleItemChecklistRow;

function getItemStageMajorFieldsConfig(stageKey, item) {
  switch (stageKey) {
    case 'dismantling':
      return {
        sectionTitle: 'Teardown Activities & Micrometer Measurements',
        withPhotos: true,
        photoLabel: 'Dismantling Proof Photos',
        remarkLabel: 'Technician Remarks',
        defaultRemark: 'Piston rod scored at 450mm mark. Honing and new induction hardened rod required.',
        fields: [
          { key: 'glandRemoval', label: 'Rod Gland & Wiper Seal Removal', defaultVal: 'Extracted with brass drift; zero scoring to gland housing.' },
          { key: 'breakoutTorque', label: 'Piston Nut Breakout Torque', defaultVal: 'Required 1,450 Nm with induction heat assist.', color: '#38bdf8' },
          { key: 'shaftRunout', label: 'Shaft TIR Runout (Dial Indicator)', defaultVal: '0.42 mm (Exceeds permissible 0.05 mm).', color: '#f87171' }
        ]
      };
    case 'cleaning':
      return {
        sectionTitle: 'Cleaning & Surface Degreasing Protocol',
        withPhotos: true,
        photoLabel: 'Cleaning & Surface Proof Photos',
        remarkLabel: 'Cleaning Remarks',
        defaultRemark: 'Cleaned and inspected with zero residual particulate.',
        fields: [
          { key: 'ultrasonicCycle', label: 'Ultrasonic Tank Degreasing Cycle', defaultVal: '45 Min @ 65°C (Alkaline solvent bath)', color: '#34d399' },
          { key: 'particulateCode', label: 'Residual Particulate Inspection', defaultVal: 'ISO 4406 Cleanliness Code 16/14/11 Achieved', color: '#38bdf8' },
          { key: 'inhibitorOil', label: 'Hot Air Drying & Inhibitor Oil', defaultVal: 'De-watered and misted with ISO VG 10 protective oil.' }
        ]
      };
    case 'test_report':
      return {
        sectionTitle: 'Hydrostatic / Bench Test Rig Readings',
        withPhotos: true,
        photoLabel: 'Testing Rig Proofing Pictures',
        remarkLabel: 'QA Test Remarks',
        defaultRemark: 'Zero pressure decay and dry rod surface verified.',
        fields: [
          { key: 'testPressure', label: 'Test Pressure (Bar)', defaultVal: '350 Bar (Required 310 - 350 Bar)', color: '#38bdf8' },
          { key: 'holdTime', label: 'Pressure Holding Time', defaultVal: '15 Min (Zero pressure decay)', color: '#34d399' },
          { key: 'leakageCheck', label: 'Permissible Leakage & Cycle Count', defaultVal: '0 Drops • 10 Cycles Smooth', color: '#34d399' }
        ]
      };
    default:
      return {
        sectionTitle: 'Stage Execution Details',
        withPhotos: false,
        remarkLabel: 'Remarks',
        defaultRemark: '',
        fields: []
      };
  }
}

function getNdtReportMeta(job, stageKey) {
  const activeKey = isNdtInspectionStage(stageKey) ? stageKey : 'ut_inspection';
  if (!job.ndtReportMeta) job.ndtReportMeta = {};
  if (!job.ndtReportMeta[activeKey]) {
    const isUt = activeKey === 'ut_inspection';
    const m = getNdtMethodMeta(activeKey);
    job.ndtReportMeta[activeKey] = {
      rig: job.rig || 'ADM-655',
      location: job.location || 'Saab Energy Facility - DMM',
      reportDate: '27-Jan-25',
      reportNo: isUt ? 'C/OL/UTG/25/03216' : `C/OL/${m.code}/25/03217`,
      jobOrderNo: job.id || 'JO/24-446 / Seq25021',
      customerPo: job.clientReference || 'Saab Energy J/O: RC25002',
      probeType: 'TR Probe - Straight Beam',
      probeModel: 'OLYMPUS, D7906-SM (Thru-Coat)',
      std: isUt ? 'API RP 574/ASTME 797' : 'ASTM E 709 / API RP 574',
      cat: 'N/A',
      accStd: isUt ? 'ACT/MWT/FINS/001/2014-15/Rev: 2' : 'API RP 574 / API RP 577',
      procNo: isUt ? 'N/A' : 'DWO-DOE&CD-SWIM-002-R0, Sec:36',
      eqItem: isUt ? 'UT (G)' : (m.code === 'MPI' ? 'AC Yoke' : `${m.code} Gauge`),
      eqMake: isUt ? 'OLYMPUS' : 'Parker',
      eqSn: isUt ? '130075601' : '27010',
      eqCalDue: isUt ? '14-Dec-25' : '10-Mar-25',
      typeMpi: m.code === 'MPI',
      typeDim: false,
      typeVis: true,
      typeOther: m.code !== 'MPI',
      consPaintMake: 'ZChek-WP',
      consPaintBatch: '221120',
      consPaintExp: 'October-25',
      consInkMake: 'ZChek-9E Black',
      consInkBatch: '220704',
      consInkExp: 'June-25',
      mfi: 'Burmah Castrol Strip',
      surfaceCond: 'Clean, Dry & Free of Contaminants.',
      technique: m.code === 'MPI' ? 'Wet visible continuous magnetization' : `${m.fullTitle} Standard Procedure`,
      inspectedAreas: `${m.code} Done on Hammer union, Weld Joints, Male & Female End Critical Areas, Integral Threads etc. Full body visual inspection Done.`,
      resultSummary: isUt
        ? 'ACCEPTED. All measured values are above the minimum required wall thickness.'
        : 'ACCEPTED. The above mentioned item inspected and no relevant indications found at the time of inspection.',
      customerSignName: 'Tamilselvan',
      customerPosition: 'Recertification Engineer'
    };
  }
  return job.ndtReportMeta[activeKey];
}

function updateNdtReportMeta(jobId, stageKey, field, value) {
  const job = getOpJobById(jobId);
  if (!job) return;
  const meta = getNdtReportMeta(job, stageKey);
  meta[field] = value;
  saveERPData(erpState);
}
window.updateNdtReportMeta = updateNdtReportMeta;

function getUtThicknessRows(job, itemIdx) {
  const list = getJobReceivedMaterials(job);
  const item = list[itemIdx];
  if (!item) return [];
  const st = getItemStageState(item, 'ut_inspection');
  if (!Array.isArray(st.utRows) || st.utRows.length === 0) {
    st.utRows = [
      { loc: '1', a: '0.333', b: '0.340', c: '0.342', d: '0.344', top: '...', bottom: '...', minT: '0.333', origT: '', dim: '-', pctDim: '-', comment: 'T min = 0.178 Inches' },
      { loc: '2', a: '0.341', b: '0.336', c: '0.332', d: '0.331', top: '...', bottom: '...', minT: '0.331', origT: '', dim: '-', pctDim: '-', comment: 'T min = 0.178 Inches' },
      { loc: '3', a: '0.327', b: '0.340', c: '0.330', d: '0.328', top: '...', bottom: '...', minT: '0.327', origT: '', dim: '-', pctDim: '-', comment: 'T min = 0.178 Inches' },
      { loc: '4', a: '0.527', b: '0.541', c: '0.532', d: '...', top: '...', bottom: '...', minT: '0.527', origT: '', dim: '-', pctDim: '-', comment: 'T min = 0.255 Inches' },
      { loc: '5', a: '0.560', b: '0.542', c: '0.570', d: '...', top: '...', bottom: '...', minT: '0.542', origT: '', dim: '-', pctDim: '-', comment: 'T min = 0.255 Inches' }
    ];
  }
  return st.utRows;
}

function addUtThicknessRow(jobId, itemIdx) {
  const job = getOpJobById(jobId);
  if (!job) return;
  const rows = getUtThicknessRows(job, itemIdx);
  rows.push({ loc: String(rows.length + 1), a: '', b: '', c: '', d: '', top: '...', bottom: '...', minT: '', origT: '', dim: '-', pctDim: '-', comment: '' });
  saveERPData(erpState);
  renderCurrentTab();
}

function updateUtThicknessField(jobId, itemIdx, rowIdx, field, value) {
  const job = getOpJobById(jobId);
  if (!job) return;
  const rows = getUtThicknessRows(job, itemIdx);
  const row = rows[rowIdx];
  if (!row) return;
  row[field] = value;
  if (['a', 'b', 'c', 'd', 'top', 'bottom'].includes(field)) {
    const nums = ['a', 'b', 'c', 'd', 'top', 'bottom']
      .map(k => parseFloat(row[k]))
      .filter(n => !isNaN(n) && n > 0);
    if (nums.length) row.minT = Math.min(...nums).toFixed(3);
  }
  saveERPData(erpState);
}

function removeUtThicknessRow(jobId, itemIdx, rowIdx) {
  const job = getOpJobById(jobId);
  if (!job) return;
  const rows = getUtThicknessRows(job, itemIdx);
  if (rows.length <= 1) {
    showToast('At least one gauged location row is required.', 'warning');
    return;
  }
  rows.splice(rowIdx, 1);
  saveERPData(erpState);
  renderCurrentTab();
}

function getRigInspectionRows(job, itemIdx, stageKey) {
  const list = getJobReceivedMaterials(job);
  const item = list[itemIdx];
  if (!item) return [];
  const sk = isNdtInspectionStage(stageKey) ? stageKey : 'mpi_inspection';
  const st = getItemStageState(item, sk);
  if (!Array.isArray(st.rigRows) || st.rigRows.length === 0) {
    st.rigRows = [
      { data: 'Hammer Union Lug Height to Wing ID', measured: 'N/A', limit: 'N/A', result: 'N/A' }
    ];
  }
  return st.rigRows;
}

function addRigInspectionRow(jobId, itemIdx, stageKey) {
  const job = getOpJobById(jobId);
  if (!job) return;
  const rows = getRigInspectionRows(job, itemIdx, stageKey);
  rows.push({ data: '', measured: '', limit: '', result: 'Accepted' });
  saveERPData(erpState);
  renderCurrentTab();
}

function updateRigInspectionField(jobId, itemIdx, rowIdx, field, value, stageKey) {
  const job = getOpJobById(jobId);
  if (!job) return;
  const rows = getRigInspectionRows(job, itemIdx, stageKey);
  if (rows[rowIdx]) {
    rows[rowIdx][field] = value;
    saveERPData(erpState);
  }
}

function removeRigInspectionRow(jobId, itemIdx, rowIdx, stageKey) {
  const job = getOpJobById(jobId);
  if (!job) return;
  const rows = getRigInspectionRows(job, itemIdx, stageKey);
  if (rows.length <= 1) {
    showToast('At least one inspection data row is required.', 'warning');
    return;
  }
  rows.splice(rowIdx, 1);
  saveERPData(erpState);
  renderCurrentTab();
}

window.addUtThicknessRow = addUtThicknessRow;
window.updateUtThicknessField = updateUtThicknessField;
window.removeUtThicknessRow = removeUtThicknessRow;
window.addRigInspectionRow = addRigInspectionRow;
window.updateRigInspectionField = updateRigInspectionField;
window.removeRigInspectionRow = removeRigInspectionRow;

function renderItemStageSpecificBodyHTML(stageKey, job, item, idx) {
  const st = getItemStageState(item, stageKey);
  const cfg = getItemStageMajorFieldsConfig(stageKey, item);

  // UT Thickness Gauging Table (matching FOR NDT R0.docx image1.png)
  if (stageKey === 'ut_inspection') {
    const utRows = getUtThicknessRows(job, idx);
    return `
      <div style="display: flex; justify-content: space-between; align-items: center; margin: 4px 0 8px; flex-wrap: wrap; gap: 8px;">
        <div style="font-size: 12px; font-weight: 800; color: var(--cyan);">📡 Ultrasonic Thickness Gauging — ${item.name || 'Material'} (ID: ${item.serialNo || '-'})</div>
        <div style="display: flex; gap: 8px; flex-wrap: wrap;">
          <button type="button" class="quick-action-btn btn-outline" style="padding: 4px 10px; font-size: 11px;" onclick="addUtThicknessRow('${job.id}', ${idx})">
            + Add Location Row
          </button>
          <button type="button" class="btn-red-action" style="padding: 4px 10px; font-size: 11px;" onclick="generateInspectionReportPDF('${job.id}', ${idx}, 'ut_inspection')">
            📄 UT Report PDF
          </button>
        </div>
      </div>
      <div style="overflow-x: auto; margin-bottom: 12px;">
        <table class="erp-table">
          <thead>
            <tr>
              <th>Loc</th>
              <th>Pos A</th>
              <th>Pos B</th>
              <th>Pos C</th>
              <th>Pos D</th>
              <th>TOP</th>
              <th>BOTTOM</th>
              <th>Min Thick.</th>
              <th>Orig Thick.</th>
              <th>Diminution</th>
              <th>% Dim</th>
              <th>Comment</th>
              <th>Del</th>
            </tr>
          </thead>
          <tbody>
            ${utRows.map((r, rIdx) => `
              <tr>
                <td><input type="text" class="erp-inline-input" style="width:42px; text-align:center;" value="${(r.loc || '').replace(/"/g, '&quot;')}" oninput="updateUtThicknessField('${job.id}', ${idx}, ${rIdx}, 'loc', this.value)" /></td>
                <td><input type="text" class="erp-inline-input" style="width:58px;" value="${(r.a || '').replace(/"/g, '&quot;')}" oninput="updateUtThicknessField('${job.id}', ${idx}, ${rIdx}, 'a', this.value)" /></td>
                <td><input type="text" class="erp-inline-input" style="width:58px;" value="${(r.b || '').replace(/"/g, '&quot;')}" oninput="updateUtThicknessField('${job.id}', ${idx}, ${rIdx}, 'b', this.value)" /></td>
                <td><input type="text" class="erp-inline-input" style="width:58px;" value="${(r.c || '').replace(/"/g, '&quot;')}" oninput="updateUtThicknessField('${job.id}', ${idx}, ${rIdx}, 'c', this.value)" /></td>
                <td><input type="text" class="erp-inline-input" style="width:58px;" value="${(r.d || '').replace(/"/g, '&quot;')}" oninput="updateUtThicknessField('${job.id}', ${idx}, ${rIdx}, 'd', this.value)" /></td>
                <td><input type="text" class="erp-inline-input" style="width:52px;" value="${(r.top || '').replace(/"/g, '&quot;')}" oninput="updateUtThicknessField('${job.id}', ${idx}, ${rIdx}, 'top', this.value)" /></td>
                <td><input type="text" class="erp-inline-input" style="width:52px;" value="${(r.bottom || '').replace(/"/g, '&quot;')}" oninput="updateUtThicknessField('${job.id}', ${idx}, ${rIdx}, 'bottom', this.value)" /></td>
                <td><input type="text" class="erp-inline-input" style="width:62px; font-weight:700;" value="${(r.minT || '').replace(/"/g, '&quot;')}" oninput="updateUtThicknessField('${job.id}', ${idx}, ${rIdx}, 'minT', this.value)" /></td>
                <td><input type="text" class="erp-inline-input" style="width:58px;" value="${(r.origT || '').replace(/"/g, '&quot;')}" oninput="updateUtThicknessField('${job.id}', ${idx}, ${rIdx}, 'origT', this.value)" /></td>
                <td><input type="text" class="erp-inline-input" style="width:54px;" value="${(r.dim || '').replace(/"/g, '&quot;')}" oninput="updateUtThicknessField('${job.id}', ${idx}, ${rIdx}, 'dim', this.value)" /></td>
                <td><input type="text" class="erp-inline-input" style="width:50px;" value="${(r.pctDim || '').replace(/"/g, '&quot;')}" oninput="updateUtThicknessField('${job.id}', ${idx}, ${rIdx}, 'pctDim', this.value)" /></td>
                <td><input type="text" class="erp-inline-input" style="min-width:120px;" value="${(r.comment || '').replace(/"/g, '&quot;')}" oninput="updateUtThicknessField('${job.id}', ${idx}, ${rIdx}, 'comment', this.value)" /></td>
                <td style="text-align:center;">
                  <button type="button" onclick="removeUtThicknessRow('${job.id}', ${idx}, ${rIdx})" style="background: rgba(239,68,68,0.15); border: 1px solid rgba(239,68,68,0.35); color: #f87171; border-radius: 4px; padding: 4px 8px; cursor: pointer; font-size: 11px;">✕</button>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
      ${renderStagePhotosManagerHTML(`ut_inspection_item_${idx}`, job, `Reference Images / Gauging Photo (UT) — ${item.name || 'Material'}`)}
    `;
  }

  // MPI / LPT / HT / RT Rig Equipment Inspection Table (matching FOR NDT R0.docx image2.png)
  if (stageKey === 'initial_inspection' || isNdtInspectionStage(stageKey)) {
    const activeKey = isNdtInspectionStage(stageKey) ? stageKey : 'mpi_inspection';
    const methodMeta = getNdtMethodMeta(activeKey);
    const rigRows = getRigInspectionRows(job, idx, activeKey);
    return `
      <div style="display: flex; justify-content: space-between; align-items: center; margin: 4px 0 8px; flex-wrap: wrap; gap: 8px;">
        <div style="font-size: 12px; font-weight: 800; color: var(--cyan);">${methodMeta.icon} ${methodMeta.fullTitle} — Data &amp; Dimensional / Visual Findings</div>
        <div style="display: flex; gap: 8px; flex-wrap: wrap;">
          <button type="button" class="quick-action-btn btn-outline" style="padding: 4px 10px; font-size: 11px;" onclick="addRigInspectionRow('${job.id}', ${idx}, '${activeKey}')">
            + Add Data Row
          </button>
          <button type="button" class="btn-red-action" style="padding: 4px 10px; font-size: 11px;" onclick="generateInspectionReportPDF('${job.id}', ${idx}, '${activeKey}')">
            📄 ${methodMeta.code} Report PDF
          </button>
        </div>
      </div>
      <div style="overflow-x: auto; margin-bottom: 12px;">
        <table class="erp-table">
          <thead>
            <tr>
              <th style="width: 34%;">Data / Inspection Parameter</th>
              <th>Measured Value</th>
              <th>Acceptance Limit (Min / Max)</th>
              <th>Result / Comment (Dimensional Insp)</th>
              <th style="text-align: center; width: 45px;">Del</th>
            </tr>
          </thead>
          <tbody>
            ${rigRows.map((r, rIdx) => `
              <tr>
                <td><input type="text" class="erp-inline-input" style="font-weight: 700;" value="${(r.data || '').replace(/"/g, '&quot;')}" oninput="updateRigInspectionField('${job.id}', ${idx}, ${rIdx}, 'data', this.value, '${activeKey}')" placeholder="Inspection Parameter" /></td>
                <td><input type="text" class="erp-inline-input" value="${(r.measured || '').replace(/"/g, '&quot;')}" oninput="updateRigInspectionField('${job.id}', ${idx}, ${rIdx}, 'measured', this.value, '${activeKey}')" placeholder="Measured Value" /></td>
                <td><input type="text" class="erp-inline-input" value="${(r.limit || '').replace(/"/g, '&quot;')}" oninput="updateRigInspectionField('${job.id}', ${idx}, ${rIdx}, 'limit', this.value, '${activeKey}')" placeholder="Min / Max Limit" /></td>
                <td><input type="text" class="erp-inline-input" value="${(r.result || '').replace(/"/g, '&quot;')}" oninput="updateRigInspectionField('${job.id}', ${idx}, ${rIdx}, 'result', this.value, '${activeKey}')" placeholder="Result / Comment" /></td>
                <td style="text-align: center;">
                  <button type="button" onclick="removeRigInspectionRow('${job.id}', ${idx}, ${rIdx}, '${activeKey}')" style="background: rgba(239,68,68,0.15); border: 1px solid rgba(239,68,68,0.35); color: #f87171; border-radius: 4px; padding: 4px 8px; cursor: pointer; font-size: 11px;">✕</button>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
      ${renderStagePhotosManagerHTML(`${activeKey}_item_${idx}`, job, `Reference Images / Proofing (${methodMeta.code}) — ${item.name || 'Material'}`)}
    `;
  }

  // Point 3: Costing per-item BOM & Overhaul Cost Formulation table
  if (stageKey === 'cost_estimations') {
    const bomRows = getItemCostingBOM(job, idx);
    return `
      <div style="font-size: 12px; font-weight: 800; color: #234e4b; margin-bottom: 8px;">💰 Bill of Materials (BOM) &amp; Overhaul Cost Formulation — ${item.name || 'Item'}</div>
      <div style="overflow-x: auto; margin-bottom: 12px;">
        <table class="erp-table">
          <thead>
            <tr>
              <th style="width: 40px;">S.No</th>
              <th>Description</th>
              <th style="text-align: center;">Qty</th>
              <th style="text-align: center;">UOM</th>
              <th style="text-align: right;">Unit Price</th>
              <th style="text-align: right;">Total Cost</th>
              <th style="text-align: center;">Gross Margin (%)</th>
              <th style="text-align: right;">Selling Price</th>
              <th style="text-align: right;">Total Selling Price</th>
              <th>Remark</th>
            </tr>
          </thead>
          <tbody>
            ${bomRows.map(r => `
              <tr>
                <td>${r.sno}</td>
                <td><strong>${r.desc}</strong></td>
                <td style="text-align: center;">${r.qty}</td>
                <td style="text-align: center;">${r.uom}</td>
                <td style="text-align: right;">${r.unitPrice}</td>
                <td style="text-align: right;">${r.totalCost}</td>
                <td style="text-align: center;"><span style="color: #34d399; font-weight: 700;">${r.margin}</span></td>
                <td style="text-align: right;">${r.sellingPrice}</td>
                <td style="text-align: right; font-weight: 700; color: #234e4b;">${r.totalSelling}</td>
                <td style="font-size: 11.5px; color: #94a3b8;">${r.remark}</td>
              </tr>
            `).join('')}
          </tbody>
          <tfoot>
            <tr style="background: rgba(16, 185, 129, 0.15); border-top: 2px solid #10b981;">
              <td colspan="7" style="text-align: right; font-weight: 700; color: var(--text-muted);">Selling Price:</td>
              <td colspan="3" style="font-weight: 800; color: #34d399;">$4,863.88</td>
            </tr>
            <tr style="background: rgba(16, 185, 129, 0.25);">
              <td colspan="7" style="text-align: right; font-weight: 800; color: var(--text-main);">Total Selling Price:</td>
              <td colspan="3" style="font-weight: 900; color: #10b981;">$5,376.74</td>
            </tr>
          </tfoot>
        </table>
      </div>
    `;
  }

  // Point 4 & 6: Assembly Checklist (Repair) & Pre-dispatch per-item checklist tables
  if (stageKey === 'assembly_checklist' || stageKey === 'pre_dispatch') {
    const rows = getItemChecklist(job, idx, stageKey);
    const isPredispatch = stageKey === 'pre_dispatch';
    const photoLabel = isPredispatch ? 'Pre-Dispatch & Packaging Proofing Pictures' : 'Assembly Proofing Pictures';
    return `
      <div style="font-size: 12px; font-weight: 800; color: #234e4b; margin-bottom: 8px;">
        ${isPredispatch ? '📋 Pre-Dispatch Inspection Activity & Criteria' : '🔧 Assembly Activity & Inspection Criteria'} — ${item.name || 'Item'}
      </div>
      <div style="overflow-x: auto; margin-bottom: 12px;">
        <table class="erp-table">
          <thead>
            <tr>
              <th style="width: 50px; text-align: center;">Check</th>
              <th style="width: 45px; text-align: center;">S.No</th>
              <th>Activity &amp; Inspection Criteria</th>
              <th>Specification</th>
              <th>Actual Observed</th>
              <th style="text-align: center; width: 95px;">Status</th>
            </tr>
          </thead>
          <tbody>
            ${rows.map((r, rIdx) => `
              <tr>
                <td style="text-align: center;">
                  <input type="checkbox" ${r.checked ? 'checked' : ''} class="erp-checkbox-custom" onchange="toggleItemChecklistRow('${job.id}', ${idx}, '${stageKey}', ${rIdx}, this.checked)" />
                </td>
                <td style="text-align: center; font-weight: 800; color: #234e4b;">${rIdx + 1}</td>
                <td><strong>${r.activity}</strong></td>
                <td>${r.spec}</td>
                <td>${r.observed}</td>
                <td style="text-align: center;"><span class="badge ${r.checked ? 'badge-success' : 'badge-warning'}">${r.checked ? '✓ PASS' : 'PENDING'}</span></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
      ${renderStagePhotosManagerHTML(`${stageKey}_item_${idx}`, job, `${photoLabel} — ${item.name || 'Item'}`)}
    `;
  }

  // Point 5 & Dismantling/Cleaning: Major Fields + Proof Photos (+ per-item Test Cert PDF in Testing)
  return `
    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; flex-wrap: wrap; gap: 8px;">
      <div style="font-size: 12px; font-weight: 800; color: #234e4b;">${cfg.sectionTitle}:</div>
      ${stageKey === 'test_report' ? `
        <button type="button" class="btn-red-action" style="padding: 4px 10px; font-size: 11px;" onclick="generateTestCertificatePDF('${job.id}', ${idx})">
          ⚡ Test Certificate PDF
        </button>
      ` : ''}
    </div>
    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 10px; margin-bottom: 12px;">
      ${cfg.fields.map(f => {
        const val = (st.details && st.details[f.key] !== undefined) ? st.details[f.key] : f.defaultVal;
        return `
          <div style="background: rgba(255, 255, 255, 0.025); border: 1px solid #e2d8d3; padding: 10px; border-radius: 6px;">
            <label style="display:block; font-size: 10px; color: #94a3b8; font-weight: 700; text-transform: uppercase; margin-bottom: 4px;">${f.label}:</label>
            <input type="text" class="erp-inline-input" style="${f.color ? `color: ${f.color}; font-weight: 600;` : ''}" value="${String(val || '').replace(/"/g, '&quot;')}" oninput="updateItemStageDetail('${job.id}', ${idx}, '${stageKey}', '${f.key}', this.value)" />
          </div>
        `;
      }).join('')}
    </div>
    ${cfg.withPhotos ? renderStagePhotosManagerHTML(`${stageKey}_item_${idx}`, job, `${cfg.photoLabel} — ${item.name || 'Equipment'}`) : ''}
  `;
}

function renderItemWiseStageTrackerHTML(stageKey, job) {
  const items = getJobReceivedMaterials(job);
  const counts = getStageItemSummaryCounts(job, stageKey);
  const containerId = `itemTracker_${stageKey}_${job.id}`;
  const stageLabels = {
    ut_inspection: 'UT Inspection',
    mpi_inspection: 'MPI Inspection',
    lpt_inspection: 'LPT Inspection',
    ht_inspection: 'HT Inspection',
    rt_inspection: 'RT Inspection',
    dismantling: 'Dismantling',
    cleaning: 'Cleaning',
    initial_inspection: 'Initial Inspection',
    cost_estimations: 'Costing',
    assembly_checklist: 'Assembly Check list',
    test_report: 'Testing',
    pre_dispatch: 'Final Inspection'
  };
  const stageTitle = stageLabels[stageKey] || stageKey.replace(/_/g, ' ');
  const remarkLabels = {
    ut_inspection: 'UT Engineering Evaluation / Remarks',
    mpi_inspection: 'MPI Engineering Evaluation / Remarks',
    lpt_inspection: 'LPT Engineering Evaluation / Remarks',
    ht_inspection: 'HT Engineering Evaluation / Remarks',
    rt_inspection: 'RT Radiation & Evaluation Remarks',
    dismantling: 'Technician Remarks',
    cleaning: 'Cleaning Remarks',
    initial_inspection: 'Remarks / Engineering Evaluation',
    cost_estimations: 'Costing Remark',
    assembly_checklist: 'Assembly Remarks',
    test_report: 'QA Test Remarks',
    pre_dispatch: 'Pre-Dispatch QA Remarks'
  };
  const remarkLabel = remarkLabels[stageKey] || 'Remarks';

  return `
    <div class="item-tracker-wrap" id="${containerId}">
      <div class="item-tracker-header">
        <div>
          <h4 style="margin: 0; font-size: 13.5px; font-weight: 800; color: var(--cyan); display: flex; align-items: center; gap: 8px;">
            <span>🔗</span> ${stageTitle} — Material / Item-Wise Execution &amp; Traceability (${counts.total} Materials)
          </h4>
          <span style="font-size: 11px; color: var(--text-muted);">Add materials below and generate individual single-material PDF reports with attached proofing photos</span>
        </div>
        <div style="display: flex; gap: 6px; flex-wrap: wrap;">
          <button type="button" class="quick-action-btn btn-primary" style="padding: 4px 10px; font-size: 11px;" onclick="openAddNdtMaterialModal('${job.id}')">+ Add Material</button>
          <button type="button" class="quick-action-btn btn-outline" style="padding: 3px 9px; font-size: 11px;" onclick="toggleAllItemAccordions('${containerId}', true)">Expand All</button>
          <button type="button" class="quick-action-btn btn-outline" style="padding: 3px 9px; font-size: 11px;" onclick="toggleAllItemAccordions('${containerId}', false)">Collapse All</button>
        </div>
      </div>

      <!-- Live Item-Wise Summary Counts -->
      <div class="item-tracker-summary">
        <div class="item-tracker-stat">
          <div class="stat-lbl">Total Received</div>
          <div class="stat-val" style="color: var(--text-main);">${counts.total}</div>
        </div>
        <div class="item-tracker-stat">
          <div class="stat-lbl">Completed</div>
          <div class="stat-val" style="color: #234e4b;">${counts.completed}</div>
        </div>
        <div class="item-tracker-stat">
          <div class="stat-lbl">Passed</div>
          <div class="stat-val" style="color: #34d399;">${counts.passed}</div>
        </div>
        <div class="item-tracker-stat">
          <div class="stat-lbl">Failed</div>
          <div class="stat-val" style="color: #f87171;">${counts.failed}</div>
        </div>
        <div class="item-tracker-stat">
          <div class="stat-lbl">Rejected</div>
          <div class="stat-val" style="color: #ef4444;">${counts.rejected}</div>
        </div>
        <div class="item-tracker-stat">
          <div class="stat-lbl">Pending</div>
          <div class="stat-val" style="color: #fbbf24;">${counts.pending}</div>
        </div>
      </div>

      <!-- Expandable / Collapsible Accordions per Line Item (Title Only) -->
      <div class="item-accordion-list">
        ${items.map((item, idx) => {
          const st = getItemStageState(item, stageKey);
          const color = getItemStatusColor(st.status);
          const accId = `${containerId}_item_${idx}`;
          return `
            <div class="item-accordion-card ${idx === 0 ? 'expanded' : ''}" id="${accId}">
              <div class="item-accordion-header" onclick="toggleItemAccordion('${accId}')">
                <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
                  <span class="acc-arrow" style="color: #234e4b; font-weight: 800;">${idx === 0 ? '▾' : '▸'}</span>
                  <strong style="font-size: 13.5px; color: var(--text-main);">${item.name || 'Unnamed Equipment'}</strong>
                  <code style="font-size: 11px; color: #234e4b;">${item.serialNo || '-'}</code>
                  <span style="font-size: 11.5px; color: var(--text-muted);">Model: <strong>${item.model || '-'}</strong> • Qty: <strong>${item.qty || '1'} ${item.uom || 'EA'}</strong></span>
                </div>
                <div style="display: flex; align-items: center; gap: 8px;">
                  <span style="font-size: 11px; font-weight: 800; color: ${color}; border: 1px solid ${color}55; background: ${color}1a; padding: 2px 9px; border-radius: 99px;">
                    ${st.status}
                  </span>
                </div>
              </div>
              <div class="item-accordion-body">
                <!-- Original Inward Details (Preserved) -->
                <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 12px; padding-bottom: 10px; border-bottom: 1px solid #e2d8d3; font-size: 11.5px;">
                  <div><span style="color:#64748b; font-weight:700; text-transform:uppercase; font-size:10px;">Equipment / Material</span><div style="color: var(--text-muted); font-weight:600; margin-top:2px;">${item.name || '-'}</div></div>
                  <div><span style="color:#64748b; font-weight:700; text-transform:uppercase; font-size:10px;">Serial Number</span><div style="color: #234e4b; font-family:monospace; margin-top:2px;">${item.serialNo || '-'}</div></div>
                  <div><span style="color:#64748b; font-weight:700; text-transform:uppercase; font-size:10px;">Model</span><div style="color: var(--text-muted); margin-top:2px;">${item.model || '-'}</div></div>
                  <div><span style="color:#64748b; font-weight:700; text-transform:uppercase; font-size:10px;">Received Qty / UOM</span><div style="color:#34d399; font-weight:700; margin-top:2px;">${item.qty || '1'} ${item.uom || 'EA'}</div></div>
                </div>

                ${renderItemStageSpecificBodyHTML(stageKey, job, item, idx)}

                <!-- Item Status & Remarks -->
                <div style="display: grid; grid-template-columns: 200px 1fr; gap: 12px; align-items: start; margin-top: 12px;">
                  <div>
                    <label style="display:block; font-size: 10.5px; color: #94a3b8; font-weight: 700; text-transform: uppercase; margin-bottom: 4px;">${stageTitle} Status:</label>
                    <select class="erp-inline-select" style="color: ${color}; font-weight: 700;" onchange="updateItemStageStatus('${job.id}', ${idx}, '${stageKey}', 'status', this.value)">
                      ${['Pending', 'Completed', 'Passed', 'Failed', 'Rejected'].map(opt => `<option value="${opt}" ${st.status === opt ? 'selected' : ''}>${opt}</option>`).join('')}
                    </select>
                  </div>
                  <div>
                    <label style="display:block; font-size: 10.5px; color: #94a3b8; font-weight: 700; text-transform: uppercase; margin-bottom: 4px;">${remarkLabel}:</label>
                    <input type="text" class="erp-inline-input" value="${String(st.remark || '').replace(/"/g, '&quot;')}" placeholder="Enter ${stageTitle.toLowerCase()} note..." oninput="updateItemStageStatus('${job.id}', ${idx}, '${stageKey}', 'remark', this.value)" />
                  </div>
                </div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

window.updateItemStageStatus = updateItemStageStatus;
window.updateItemStageDetail = updateItemStageDetail;
window.toggleItemAccordion = toggleItemAccordion;
window.toggleAllItemAccordions = toggleAllItemAccordions;

function addJobMaterialRow(jobId) {
  const job = getOpJobById(jobId);
  if (!job) return;
  const list = getJobReceivedMaterials(job);
  list.push({
    name: '',
    serialNo: `#MAT-${Date.now().toString().slice(-4)}`,
    model: 'STD-HYD',
    qty: '1',
    uom: 'EA',
    condition: 'Pending Check'
  });
  saveERPData(erpState);
  renderCurrentTab();
  showToast('Added new material line item.', 'info');
}
window.addJobMaterialRow = addJobMaterialRow;

function updateJobMaterialField(jobId, idx, field, value) {
  const job = getOpJobById(jobId);
  if (!job) return;
  const list = getJobReceivedMaterials(job);
  if (list[idx]) {
    list[idx][field] = value;
    saveERPData(erpState);
  }
}
window.updateJobMaterialField = updateJobMaterialField;

function removeJobMaterialRow(jobId, idx) {
  const job = getOpJobById(jobId);
  if (!job) return;
  const list = getJobReceivedMaterials(job);
  if (list.length <= 1) {
    showToast('At least one material item is required.', 'warning');
    return;
  }
  list.splice(idx, 1);
  saveERPData(erpState);
  renderCurrentTab();
  showToast('Material item removed.', 'info');
}
window.removeJobMaterialRow = removeJobMaterialRow;

// Issue 9: Completed Unit, In Progress, Pending Unit per Stage
function getStageUnitProgress(job, stageKey) {
  if (!job) return { completed: '0', inProgress: '1', pending: '0' };
  if (!job.unitProgress) job.unitProgress = {};
  if (!job.unitProgress[stageKey]) {
    job.unitProgress[stageKey] = {
      completed: job[stageKey + 'Signed'] ? (job.quantityReceived || '1') : '0',
      inProgress: job[stageKey + 'Signed'] ? '0' : '1',
      pending: '0'
    };
  }
  return job.unitProgress[stageKey];
}

function updateStageUnitProgress(jobId, stageKey, field, value) {
  const job = getOpJobById(jobId);
  if (!job) return;
  const prog = getStageUnitProgress(job, stageKey);
  prog[field] = value;
  saveERPData(erpState);
}
window.updateStageUnitProgress = updateStageUnitProgress;

function renderUnitProgressInputsHTML(stageKey, job) {
  const prog = getStageUnitProgress(job, stageKey);
  const totalReceived = (job && job.quantityReceived) ? job.quantityReceived : '8 Units';
  const stageActionVerbs = {
    dismantling: 'dismantled',
    cleaning: 'cleaned',
    assembly_checklist: 'assembled',
    test_report: 'tested',
    pre_dispatch: 'cleared for dispatch'
  };
  const verb = stageActionVerbs[stageKey] || 'processed';

  return `
    <div style="margin-top: 14px; padding: 12px; background: rgba(255, 255, 255, 0.025); border: 1px solid #e2d8d3; border-radius: 8px;">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; flex-wrap: wrap; gap: 6px;">
        <span style="font-size: 11px; color: #234e4b; text-transform: uppercase; font-weight: 800; letter-spacing: 0.4px;">
          📊 Equipment Activity Count (Out of ${totalReceived} Received — ${verb} so far)
        </span>
      </div>
      <div class="unit-progress-grid" style="margin-top: 0; padding: 0; border: none; background: transparent;">
        <div>
          <label style="display:block; font-size: 11px; color: #34d399; text-transform: uppercase; font-weight: 700; margin-bottom: 4px;">Completed Unit:</label>
          <input type="text" class="erp-input" value="${prog.completed}" oninput="updateStageUnitProgress('${job.id}', '${stageKey}', 'completed', this.value)" placeholder="e.g. 5 / ${totalReceived}" style="width: 100%;" />
        </div>
        <div>
          <label style="display:block; font-size: 11px; color: #234e4b; text-transform: uppercase; font-weight: 700; margin-bottom: 4px;">In Progress:</label>
          <input type="text" class="erp-input" value="${prog.inProgress}" oninput="updateStageUnitProgress('${job.id}', '${stageKey}', 'inProgress', this.value)" placeholder="e.g. 2" style="width: 100%;" />
        </div>
        <div>
          <label style="display:block; font-size: 11px; color: #fbbf24; text-transform: uppercase; font-weight: 700; margin-bottom: 4px;">Pending Unit:</label>
          <input type="text" class="erp-input" value="${prog.pending}" oninput="updateStageUnitProgress('${job.id}', '${stageKey}', 'pending', this.value)" placeholder="e.g. 1" style="width: 100%;" />
        </div>
      </div>
    </div>
  `;
}

// Issue 10: Editable Dismantling Observations & Recommendations
function getInspectionObservations(job) {
  if (!job) return [];
  if (!Array.isArray(job.inspectionObservations) || job.inspectionObservations.length === 0) {
    job.inspectionObservations = [
      {
        part: 'Cylinder Barrel & Internal Bore',
        findings: 'Scored internal bore surface; pitting near rod gland section (0.35mm depth). Micrometer runout 0.08mm.',
        recType: 'REPAIR',
        recDetail: 'Honing'
      },
      {
        part: 'Piston Rod (Induction Hard Chrome)',
        findings: 'Hard chrome plating flaked off at 450mm stroke position; severe longitudinal scoring. Straightness runout 0.42mm exceeds permissible tolerance.',
        recType: 'REPLACE',
        recDetail: 'New Rod'
      },
      {
        part: 'Seal Gland Bushing & Guide Bearings',
        findings: 'Excessive radial play (0.45mm); bronze material degradation and embedded micro-debris. Viton/PTFE backup seals decomposed.',
        recType: 'REPLACE',
        recDetail: 'Bronze Bush'
      },
      {
        part: 'End Cap, Port Flanges & Tie Rods',
        findings: 'Minor external surface oxidation only; internal port threads dimensionally sound and gauge verified. No structural cracking detected.',
        recType: 'REUSE',
        recDetail: 'Clean & Polish'
      }
    ];
  }
  return job.inspectionObservations;
}

function updateObservationField(jobId, idx, field, value) {
  const job = getOpJobById(jobId);
  if (!job) return;
  const obs = getInspectionObservations(job);
  if (obs[idx]) {
    obs[idx][field] = value;
    saveERPData(erpState);
  }
}
window.updateObservationField = updateObservationField;

function addObservationRow(jobId) {
  const job = getOpJobById(jobId);
  if (!job) return;
  const obs = getInspectionObservations(job);
  obs.push({
    part: 'Hydraulic Component / Sub-assembly',
    findings: 'Enter micrometer measurement & visual inspection findings...',
    recType: 'REPAIR',
    recDetail: 'Inspect / Refurbish'
  });
  saveERPData(erpState);
  renderCurrentTab();
  showToast('Added new observation row.', 'info');
}
window.addObservationRow = addObservationRow;

function removeObservationRow(jobId, idx) {
  const job = getOpJobById(jobId);
  if (!job) return;
  const obs = getInspectionObservations(job);
  if (obs.length <= 1) {
    showToast('At least one inspection observation row is required.', 'warning');
    return;
  }
  obs.splice(idx, 1);
  saveERPData(erpState);
  renderCurrentTab();
  showToast('Observation row removed.', 'info');
}
window.removeObservationRow = removeObservationRow;

// Issue 14 & 18: Per-Stage Proofing Pictures with Editable Name & Description + Real Upload
function getStagePhotos(job, stageKey) {
  if (!job) return [];
  if (!job.stagePhotos) {
    job.stagePhotos = {
      receiving: (Array.isArray(job.photos) && job.photos.length)
        ? job.photos.map((p, i) => ({
          name: p.name || `Pic-${i + 1}`,
          description: p.description || 'Intake verification image',
          url: p.url || '',
          icon: p.icon || '📷',
          timestamp: p.timestamp || '24-Nov-2026 09:15'
        }))
        : [
          { name: 'Pic-1: Full Unit Inward Condition', description: 'Complete cylinder assembly on transit skid', url: '', icon: '📷', timestamp: '24-Nov-2026 09:15' },
          { name: 'Pic-2: Port Flange & Rod Gland', description: 'Port flange and gland collar condition', url: '', icon: '📷', timestamp: '24-Nov-2026 09:16' },
          { name: 'Pic-3: Nameplate & Serial Stamp', description: 'Stamped manufacturer nameplate and S/N', url: '', icon: '📷', timestamp: '24-Nov-2026 09:18' }
        ],
      dismantling: [
        { name: 'Rod Teardown', description: 'Piston rod unbolted from barrel casing', url: '', icon: '📷', timestamp: '24-Nov-2026 14:10' },
        { name: 'Piston Chevron Wear', description: 'Scored piston seal & wear bands observed', url: '', icon: '📷', timestamp: '24-Nov-2026 14:22' }
      ],
      cleaning: [
        { name: 'Ultrasonic Bath Output', description: 'Barrel and piston parts post-ultrasonic degreasing', url: '', icon: '🧼', timestamp: '25-Nov-2026 09:05' }
      ],
      initial_inspection: [
        { name: 'Item Name-1: Cylinder Barrel', description: 'Internal Bore Scoring (0.35mm pitting)', url: '', icon: '🔬', timestamp: '25-Nov-2026 11:30' },
        { name: 'Item Name-2: Piston Rod', description: 'Rod Chrome Flaking at 450mm stroke', url: '', icon: '🔬', timestamp: '25-Nov-2026 11:32' },
        { name: 'Item Name-3: Bushing / Seals', description: 'Gland Bush Play & Bronze Wear', url: '', icon: '🔬', timestamp: '25-Nov-2026 11:35' },
        { name: 'Item Name-4: End Cap', description: 'End Cap Thread Gauge Verification', url: '', icon: '🔬', timestamp: '25-Nov-2026 11:40' }
      ],
      assembly_checklist: [
        { name: 'Torqued Assembly Check', description: 'Piston rod torqued to 855 Nm with Loctite 270', url: '', icon: '🔧', timestamp: '27-Nov-2026 11:15' }
      ],
      test_report: [
        { name: '350-Bar Hydrostatic Gauge', description: '15-min pressure hold with zero decay', url: '', icon: '⚡', timestamp: '27-Nov-2026 16:00' }
      ],
      pre_dispatch: [
        { name: 'Final Painted & Crated Unit', description: 'RAL 5015 coat, port plugs, and metal warranty tag', url: '', icon: '📦', timestamp: '28-Nov-2026 10:15' }
      ]
    };
  }
  if (!job.stagePhotos[stageKey]) {
    job.stagePhotos[stageKey] = [];
  }
  return job.stagePhotos[stageKey];
}

function updateStagePhotoMeta(jobId, stageKey, idx, field, value) {
  const job = getOpJobById(jobId);
  if (!job) return;
  const list = getStagePhotos(job, stageKey);
  if (list[idx]) {
    list[idx][field] = value;
    saveERPData(erpState);
  }
}
window.updateStagePhotoMeta = updateStagePhotoMeta;

function triggerUploadStagePhoto(stageKey, jobId) {
  const input = document.getElementById(`photoUploadInput_${stageKey}_${jobId}`);
  if (input) input.click();
}
window.triggerUploadStagePhoto = triggerUploadStagePhoto;

function handlePhotoFileUpload(event, stageKey, jobId) {
  const files = event.target && event.target.files;
  if (!files || !files.length) return;
  const job = getOpJobById(jobId);
  if (!job) return;
  const list = getStagePhotos(job, stageKey);

  Array.from(files).forEach(file => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      list.push({
        name: file.name.replace(/\.[^/.]+$/, ''),
        description: `Uploaded ${stageKey.replace(/_/g, ' ')} proofing picture`,
        url: ev.target.result,
        icon: '📷',
        timestamp: new Date().toLocaleString()
      });
      saveERPData(erpState);
      renderCurrentTab();
      showToast(`Uploaded & attached image "${file.name}". Add description below.`, 'success');
    };
    reader.readAsDataURL(file);
  });
}
window.handlePhotoFileUpload = handlePhotoFileUpload;

function renderStagePhotosManagerHTML(stageKey, job, sectionTitle) {
  const photos = getStagePhotos(job, stageKey);
  const label = sectionTitle || 'Proofing & Reference Pictures';
  return `
    <div style="margin-top: 16px;">
      <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; margin-bottom: 8px;">
        <label style="font-size: 11px; color: #94a3b8; text-transform: uppercase; font-weight: 700;">
          📸 ${label} (${photos.length}):
        </label>
        <div style="display: flex; gap: 8px; flex-wrap: wrap;">
          <input type="file" id="photoUploadInput_${stageKey}_${job.id}" accept="image/*" multiple style="display:none;" onchange="handlePhotoFileUpload(event, '${stageKey}', '${job.id}')" />
          <button type="button" class="quick-action-btn btn-outline" style="padding: 4px 10px; font-size: 11px; border-color: rgba(56, 189, 248, 0.4); color: #234e4b;" onclick="triggerUploadStagePhoto('${stageKey}', '${job.id}')">
            <span>📁</span> Upload Image File
          </button>
          <button type="button" class="quick-action-btn btn-outline" style="padding: 4px 10px; font-size: 11px;" onclick="addPhotoToStage('${stageKey}', '${job.id}')">
            <span>📷</span> + Quick Capture Photo
          </button>
        </div>
      </div>

      <div class="stage-photo-gallery">
        ${photos.map((p, idx) => `
          <div class="stage-photo-card">
            <button type="button" class="photo-delete-btn" onclick="removePhotoFromStage('${stageKey}', '${job.id}', ${idx})" title="Delete Photo">✕</button>
            <div class="photo-thumb-wrap" onclick="showToast('Viewing ${p.name || 'Pic-' + (idx + 1)}: ${p.description || ''}', 'info')">
              ${p.url ? `<img src="${p.url}" alt="${p.name || 'Proofing Photo'}" />` : `<div class="photo-icon">${p.icon || '📷'}</div>`}
            </div>
            <input type="text" class="photo-meta-input" value="${(p.name || '').replace(/"/g, '&quot;')}" placeholder="Image Name (e.g. Pic-${idx + 1})" oninput="updateStagePhotoMeta('${job.id}', '${stageKey}', ${idx}, 'name', this.value)" title="Image Name" />
            <input type="text" class="photo-meta-input photo-meta-desc" value="${(p.description || '').replace(/"/g, '&quot;')}" placeholder="Add description / item note..." oninput="updateStagePhotoMeta('${job.id}', '${stageKey}', ${idx}, 'description', this.value)" title="Image Description" />
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

function getAllJobPhotosWithStage(job) {
  const stageLabels = {
    receiving: '1. Receiving',
    dismantling: 'Dismantling',
    cleaning: 'Cleaning',
    initial_inspection: '2. Initial Inspection',
    cost_estimations: '2.2 Costing',
    assign_job: '3. Assign Job',
    assembly_checklist: '4. Assembly',
    test_report: '5. Test Report',
    third_party_certs: '5.1 3rd Party',
    pre_dispatch: '6. Pre-dispatch'
  };
  const all = [];
  Object.keys(stageLabels).forEach(sk => {
    const arr = getStagePhotos(job, sk);
    arr.forEach(p => {
      all.push({ ...p, stageLabel: stageLabels[sk], stageKey: sk });
    });
  });
  return all;
}

function renderReportProofingPicturesHTML(job, stageKey) {
  const photos = stageKey ? getStagePhotos(job, stageKey) : getAllJobPhotosWithStage(job);
  const displayPhotos = photos.length > 0 ? photos : getAllJobPhotosWithStage(job);

  if (!displayPhotos || displayPhotos.length === 0) {
    return `<div style="font-size: 11.5px; color: #64748b; padding: 8px 0;">No proofing pictures attached yet.</div>`;
  }

  return `
    <div style="margin-top: 14px;">
      <div style="font-size: 12.5px; font-weight: 800; color: #0f172a; margin-bottom: 6px; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px;">
        📸 ATTACHED PROOFING PICTURES (${displayPhotos.length}):
      </div>
      <div class="report-proofing-grid">
        ${displayPhotos.map((p, idx) => `
          <div class="report-proofing-card">
            <div class="report-proofing-thumb">
              ${p.url
      ? `<img src="${p.url}" alt="${p.name || 'Proofing Photo'}" />`
      : `<div style="text-align:center;"><div style="font-size: 26px;">${p.icon || '📷'}</div><div style="font-size: 9.5px; color: #64748b; font-weight:700;">PIC-${idx + 1}</div></div>`
    }
            </div>
            <div class="report-proofing-name">${p.name || ('Photo #' + (idx + 1))}</div>
            <div class="report-proofing-desc">${p.description || 'Verified workshop proofing photo'}</div>
            ${p.stageLabel ? `<div style="font-size: 9.5px; color: #0284c7; font-weight: 700; margin-top: 3px;">${p.stageLabel}</div>` : ''}
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

// ==========================================
// 2A. STEP 1: RECEIVING (Image: ffff5d2e)
// ==========================================
function getOpStepReceivingHTML(job) {
  const materials = getJobReceivedMaterials(job);
  const isDone = getJobCompletedStages(job).has('receiving');
  return `
    <div class="op-sheet-card">
      <div class="op-sheet-header" style="justify-content: flex-end; align-items: center;">
        <div style="display: flex; gap: 10px; flex-wrap: wrap;">
          <button class="quick-action-btn btn-primary" onclick="openStageReportModal('receiving', '${job.id}')">
            <span>📑</span> Stage Report
          </button>
          <button class="quick-action-btn btn-outline" onclick="showToast('Inward Receiving Slip printed!', 'info')">
            <span>🖨️</span> Print Slip
          </button>
          <button class="quick-action-btn btn-success" onclick="handoverToWorkshop('${job.enquiryId || 'ENQ-2026-088'}')">
            <span>🤝</span> Digital Handover to Workshop
          </button>
          <button class="quick-action-btn ${isDone ? 'btn-success' : 'btn-outline'}" onclick="markCurrentStageCompleted('receiving')">
            <span>${isDone ? '✓' : '○'}</span> ${isDone ? 'Stage Completed' : 'Mark Complete'}
          </button>
        </div>
      </div>

      <!-- Top Metadata Grid matching uploaded Excel Sheet -->
      <div class="sheet-meta-grid">
        <div class="sheet-meta-item">
          <label>Job/Enquiry Number:</label>
          <div class="val">${typeof idLinkHTML === 'function' ? `${idLinkHTML(job.id, 'job')} / ${idLinkHTML(job.enquiryId || 'ENQ-2026-089', 'enquiry')}` : `${job.id} / ${job.enquiryId || 'ENQ-2026-089'}`}</div>
        </div>
        <div class="sheet-meta-item">
          <label>Receiving Date:</label>
          <div class="val">24-Nov-2026 09:15 AM</div>
        </div>
        <div class="sheet-meta-item">
          <label>Client Receipt No:</label>
          <div class="val">CRN-88219</div>
        </div>
        <div class="sheet-meta-item">
          <label>Sales Person:</label>
          <div class="val">${job.salesPerson || 'David Miller'}</div>
        </div>
        <div class="sheet-meta-item">
          <label>Client Name:</label>
          <div class="val">${job.customer}</div>
        </div>
        <div class="sheet-meta-item">
          <label>Client Reference:</label>
          <div class="val">PO-REF-2026-991</div>
        </div>
        <div class="sheet-meta-item">
          <label>Job Description:</label>
          <div class="val">${job.equipment} Overhaul & Precision Honing</div>
        </div>
        <div class="sheet-meta-item">
          <label>Scope:</label>
          <div class="val">Complete overhaul, barrel hone, hard chrome rod replacement, Viton seal kit, 350-bar hydro test.</div>
        </div>
        <div class="sheet-meta-item">
          <label>Job Completion (Target):</label>
          <div class="val">02-Dec-2026 (Scheduled)</div>
        </div>
        <div class="sheet-meta-item">
          <label>Manpower Details:</label>
          <div class="val">1 Lead Tech (Raj Kumar), 1 Lathe Machinist, 1 QA Inspector</div>
        </div>
      </div>

      <!-- Equipment Details Table (Classic Receiving Table Format) -->
      <h4 style="margin: 20px 0 10px; font-size: 14px; font-weight: 800; color: var(--text-muted); display: flex; align-items: center; gap: 8px;">
        <span>📋</span> Equipment &amp; Customer Materials Inward Specifications
      </h4>
      <div style="overflow-x: auto; margin-bottom: 10px;">
        <table class="erp-table">
          <thead>
            <tr>
              <th style="width: 50px;">S.No</th>
              <th>Equipment / Material Details</th>
              <th>Serial Number</th>
              <th>Model</th>
              <th style="text-align: center; width: 75px;">Qty</th>
              <th style="text-align: center; width: 100px;">UOM</th>
              <th style="text-align: center; width: 145px;">Status</th>
              <th style="text-align: center; width: 55px;">Action</th>
            </tr>
          </thead>
          <tbody>
            ${materials.map((m, idx) => `
              <tr>
                <td>${idx + 1}</td>
                <td>
                  <input type="text" class="erp-inline-input" value="${(m.name || '').replace(/"/g, '&quot;')}" placeholder="Enter equipment / material name..." oninput="updateJobMaterialField('${job.id}', ${idx}, 'name', this.value)" />
                </td>
                <td>
                  <input type="text" class="erp-inline-input" style="font-family: monospace; color: #234e4b;" value="${(m.serialNo || '').replace(/"/g, '&quot;')}" placeholder="Serial No" oninput="updateJobMaterialField('${job.id}', ${idx}, 'serialNo', this.value)" />
                </td>
                <td>
                  <input type="text" class="erp-inline-input" value="${(m.model || '').replace(/"/g, '&quot;')}" placeholder="Model" oninput="updateJobMaterialField('${job.id}', ${idx}, 'model', this.value)" />
                </td>
                <td style="text-align: center;">
                  <input type="text" class="erp-inline-input" style="text-align: center;" value="${(m.qty || '1').replace(/"/g, '&quot;')}" oninput="updateJobMaterialField('${job.id}', ${idx}, 'qty', this.value)" />
                </td>
                <td style="text-align: center;">
                  <select class="erp-inline-select" onchange="updateJobMaterialField('${job.id}', ${idx}, 'uom', this.value)">
                    ${['EA', 'Set', 'Kit', 'Pcs', 'Unit', 'Kg', 'Lot'].map(u => `<option value="${u}" ${m.uom === u ? 'selected' : ''}>${u}</option>`).join('')}
                  </select>
                </td>
                <td style="text-align: center;">
                  <span class="badge badge-success">✓ ${m.condition || 'Verified'}</span>
                </td>
                <td style="text-align: center;">
                  <button type="button" onclick="removeJobMaterialRow('${job.id}', ${idx})" style="background: rgba(239,68,68,0.15); border: 1px solid rgba(239,68,68,0.35); color: #f87171; border-radius: 4px; padding: 3px 7px; cursor: pointer; font-size: 11px;" title="Remove Material">✕</button>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
      <div style="display: flex; justify-content: flex-start; margin-bottom: 20px;">
        <button type="button" class="btn-add-more" onclick="addJobMaterialRow('${job.id}')">
          <span>Add more</span>
          <span class="add-plus-badge">+</span>
        </button>
      </div>

      <!-- Sign-off Block: Received By & Approved By -->
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 20px;">
        <div style="background: rgba(255, 255, 255, 0.02); border: 1px solid #e2d8d3; padding: 12px 16px; border-radius: 8px;">
          <span style="font-size: 11px; color: #64748b; text-transform: uppercase; font-weight: 700;">Received By:</span>
          <div style="display: flex; align-items: center; justify-content: space-between; margin-top: 6px;">
            <div>
              <div style="font-size: 14px; font-weight: 700; color: var(--text-main);">${(erpState.currentUser && erpState.currentUser.roleKey === 'technician') ? erpState.currentUser.name : (job.leadTechnician || 'Raj Kumar')} (Lead Technician)</div>
              <div style="font-size: 11px; color: #94a3b8;">Emp ID: EMP-TK-802 • Logged: ${job.date || '24-Nov-2026'}</div>
            </div>
            <span class="badge badge-success">✓ Inward Verified</span>
          </div>
        </div>

        <div style="background: rgba(255, 255, 255, 0.02); border: 1px solid #e2d8d3; padding: 12px 16px; border-radius: 8px;">
          <span style="font-size: 11px; color: #64748b; text-transform: uppercase; font-weight: 700;">Approved By:</span>
          <div style="display: flex; align-items: center; justify-content: space-between; margin-top: 6px;">
            <div>
              <div style="font-size: 14px; font-weight: 700; color: var(--text-main);">David Miller (Workshop Manager)</div>
              <div style="font-size: 11px; color: #94a3b8;">Emp ID: EMP-WM-002 • Approved: 24-Nov-2026 10:30</div>
            </div>
            <span class="badge badge-success">✓ Intake Approved</span>
          </div>
        </div>
      </div>

      <!-- Receiving Inward Parameters & Customer Materials Provision (Issue 7) -->
      <div style="background: #faf7f5; border: 1px solid #e2d8d3; border-radius: 8px; padding: 18px; margin: 20px 0;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; flex-wrap: wrap; gap: 10px;">
          <h4 style="margin: 0; font-size: 14px; font-weight: 800; color: #234e4b; display: flex; align-items: center; gap: 8px;">
            <span>📦</span> Inward Registration Parameters
          </h4>
          <div style="display: flex; gap: 8px;">
            <button type="button" class="quick-action-btn btn-outline" style="padding: 4px 10px; font-size: 11px;" onclick="openStageReportModal('receiving', '${job.id}')">
              <span>📑</span> Stage Report
            </button>
          </div>
        </div>

        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 14px;">
          <div>
            <label style="font-size: 11px; color: #64748b; text-transform: uppercase; font-weight: 700;">Customer Delivery Note Number:</label>
            <input type="text" id="recDnNo" class="erp-input" value="${job.customerDnNo || 'Thabk / DN-CRN-88219'}" oninput="updateJobField('${job.id}', 'customerDnNo', this.value)" style="width: 100%; margin-top: 4px;" />
          </div>

          <div>
            <label style="font-size: 11px; color: #64748b; text-transform: uppercase; font-weight: 700;">Quantity Received:</label>
            <input type="text" id="recQty" class="erp-input" value="${job.quantityReceived || '8 Units'}" oninput="updateJobField('${job.id}', 'quantityReceived', this.value)" style="width: 100%; margin-top: 4px;" />
          </div>

          <div>
            <label style="font-size: 11px; color: #64748b; text-transform: uppercase; font-weight: 700;">Condition at Receiving:</label>
            <input type="text" id="recCondition" class="erp-input" value="${job.conditionAtReceiving || 'Right'}" oninput="updateJobField('${job.id}', 'conditionAtReceiving', this.value)" style="width: 100%; margin-top: 4px;" />
          </div>

          <div>
            <label style="font-size: 11px; color: #64748b; text-transform: uppercase; font-weight: 700;">Accessories Received:</label>
            <input type="text" id="recAccessories" class="erp-input" value="${job.accessoriesReceived || 'Ghjjb / Port Plugs & Bolts'}" oninput="updateJobField('${job.id}', 'accessoriesReceived', this.value)" style="width: 100%; margin-top: 4px;" />
          </div>

          <div>
            <label style="font-size: 11px; color: #64748b; text-transform: uppercase; font-weight: 700;">Missing or Damaged Accessories:</label>
            <input type="text" id="recMissingAcc" class="erp-input" value="${job.missingAccessories || '-NA-'}" oninput="updateJobField('${job.id}', 'missingAccessories', this.value)" style="width: 100%; margin-top: 4px;" />
          </div>
        </div>

        <!-- Received Intake & Proofing Photos with Editable Name & Description (Issues 14 & 18) -->
        ${renderStagePhotosManagerHTML('receiving', job, 'Received Items Intake & Proofing Photos')}

        <!-- Technician Remarks -->
        <div style="margin-top: 14px;">
          <label style="font-size: 11px; color: #64748b; text-transform: uppercase; font-weight: 700;">Technician Remarks:</label>
          <textarea id="recTechRemarks" class="erp-input" rows="2" oninput="updateJobField('${job.id}', 'technicianRemarks', this.value)" style="width: 100%; margin-top: 4px;">${job.technicianRemarks || 'Need approval'}</textarea>
        </div>

        <!-- Sign and Submit Flow -->
        <div style="margin-top: 16px;">
          ${job.receivingSigned ? `
            <div class="signed-status-banner">
              <span class="signed-status-text">
                ✓ Signed: <strong>${job.receivingSigner || '123 (Technician)'}</strong> on ${job.receivingSignedDate || '27 Nov 2026 at 10:28 AM'}. Waiting for a different manager to approve.
              </span>
              <button class="quick-action-btn btn-outline" style="padding: 4px 10px; font-size: 11px;" onclick="openStageReportModal('receiving', '${job.id}')">
                <span>📑</span> Stage Report
              </button>
            </div>
          ` : `
            <div style="display: flex; justify-content: flex-end; gap: 10px;">
              <button class="quick-action-btn btn-success" onclick="signAndSubmitStage('receiving', '${job.id}')" style="padding: 9px 18px; font-size: 13px;">
                <span>✍️</span> Sign and submit
              </button>
            </div>
          `}
        </div>
      </div>

      <!-- Upload Document Box matching Excel Sheet -->
      <div style="background: #faf7f5; border: 2px dashed #e2d8d3; border-radius: 8px; padding: 20px; text-align: center; margin-top: 16px;">
        <span style="font-size: 32px;">📄</span>
        <h4 style="margin: 8px 0 4px; font-size: 14px; color: var(--text-main);">Customer Inward Delivery Note (Signed Copy)</h4>
        <p style="font-size: 12px; color: #94a3b8; margin-bottom: 12px;">
          Uploaded File: <strong style="color: #234e4b;">Inward_DN_CRN-88219_Signed.pdf</strong> (1.8 MB • Timestamped 24-Nov-2026 09:18 AM)
        </p>
        <div style="display: flex; justify-content: center; gap: 10px;">
          <button class="quick-action-btn btn-primary" onclick="showToast('Displaying Customer Inward Delivery Note PDF...', 'info')">
            <span>👁️</span> View Attached Document
          </button>
          <button class="quick-action-btn btn-outline" onclick="showToast('Upload dialog opened: select updated scanned document.', 'info')">
            <span>📤</span> Upload Revised Copy
          </button>
        </div>
      </div>

      <!-- Bottom Step Progression -->
      <div style="display: flex; justify-content: flex-end; margin-top: 24px;">
        <button class="quick-action-btn btn-primary" onclick="markCurrentStageCompleted('receiving', 'dismantling')" style="padding: 10px 20px; font-size: 13.5px;">
          Proceed to Dismantling ➔
        </button>
      </div>
    </div>
  `;
}

// ==========================================
// 2A.1 STAGE 1: DISMANTLING (Video Flow)
// ==========================================
function getOpStepDismantlingHTML(job) {
  const isDone = getJobCompletedStages(job).has('dismantling');
  return `
    <div class="op-sheet-card">
      <div class="op-sheet-header" style="justify-content: flex-end; align-items: center;">
        <div style="display: flex; gap: 10px;">
          <button class="quick-action-btn btn-primary" onclick="openStageReportModal('dismantling', '${job.id}')">
            <span>📑</span> Stage Report
          </button>
          <button class="quick-action-btn ${isDone ? 'btn-success' : 'btn-outline'}" onclick="markCurrentStageCompleted('dismantling')">
            <span>${isDone ? '✓' : '○'}</span> ${isDone ? 'Stage Completed' : 'Mark Complete'}
          </button>
        </div>
      </div>

      <!-- Item-Wise Accordions containing full Teardown Activities & Micrometer Measurements per item -->
      <div style="background: #faf7f5; border: 1px solid #e2d8d3; border-radius: 8px; padding: 18px; margin-bottom: 20px;">
        ${renderItemWiseStageTrackerHTML('dismantling', job)}

        <div style="margin-top: 16px;">
          ${job.dismantlingSigned ? `
            <div class="signed-status-banner">
              <span class="signed-status-text">✓ Signed: <strong>${job.dismantlingSigner || 'Raj Kumar (Technician)'}</strong>. Waiting for manager approval.</span>
              <button class="quick-action-btn btn-outline" style="padding: 4px 10px; font-size: 11px;" onclick="openStageReportModal('dismantling', '${job.id}')"><span>📑</span> Stage Report</button>
            </div>
          ` : `
            <div style="display: flex; justify-content: flex-end;">
              <button class="quick-action-btn btn-success" onclick="signAndSubmitStage('dismantling', '${job.id}')"><span>✍️</span> Sign and submit</button>
            </div>
          `}
        </div>
      </div>

      <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 24px;">
        <button class="quick-action-btn btn-outline" onclick="switchOpStep('receiving')">⬅ Back to Receiving</button>
        <button class="quick-action-btn btn-primary" onclick="markCurrentStageCompleted('dismantling', 'cleaning')">Proceed to Cleaning ➔</button>
      </div>
    </div>
  `;
}

// ==========================================
// 2A.2 STAGE 2: CLEANING (Video Flow)
// ==========================================
function getOpStepCleaningHTML(job) {
  const isDone = getJobCompletedStages(job).has('cleaning');
  return `
    <div class="op-sheet-card">
      <div class="op-sheet-header" style="justify-content: flex-end; align-items: center;">
        <div style="display: flex; gap: 10px;">
          <button class="quick-action-btn btn-primary" onclick="openStageReportModal('cleaning', '${job.id}')">
            <span>📑</span> Stage Report
          </button>
          <button class="quick-action-btn ${isDone ? 'btn-success' : 'btn-outline'}" onclick="markCurrentStageCompleted('cleaning')">
            <span>${isDone ? '✓' : '○'}</span> ${isDone ? 'Stage Completed' : 'Mark Complete'}
          </button>
        </div>
      </div>

      <div style="background: #faf7f5; border: 1px solid #e2d8d3; border-radius: 8px; padding: 18px; margin-bottom: 20px;">
        ${renderItemWiseStageTrackerHTML('cleaning', job)}

        <div style="margin-top: 16px;">
          ${job.cleaningSigned ? `
            <div class="signed-status-banner">
              <span class="signed-status-text">✓ Signed: <strong>${job.cleaningSigner || 'Raj Kumar (Technician)'}</strong>. Waiting for manager approval.</span>
              <button class="quick-action-btn btn-outline" style="padding: 4px 10px; font-size: 11px;" onclick="openStageReportModal('cleaning', '${job.id}')"><span>📑</span> Stage Report</button>
            </div>
          ` : `
            <div style="display: flex; justify-content: flex-end;">
              <button class="quick-action-btn btn-success" onclick="signAndSubmitStage('cleaning', '${job.id}')"><span>✍️</span> Sign and submit</button>
            </div>
          `}
        </div>
      </div>

      <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 24px;">
        <button class="quick-action-btn btn-outline" onclick="switchOpStep('dismantling')">⬅ Back to Dismantling</button>
        <button class="quick-action-btn btn-primary" onclick="markCurrentStageCompleted('cleaning', 'initial_inspection')">Proceed to Inspection ➔</button>
      </div>
    </div>
  `;
}

// ==========================================
// 2B. STEP 2: INITIAL INSPECTION (Image: 4f8a234b)
// ==========================================
function getOpStepInspectionHTML(job, stageKey = 'ut_inspection') {
  const activeKey = isNdtInspectionStage(stageKey) ? stageKey : 'ut_inspection';
  const methodMeta = getNdtMethodMeta(activeKey);
  const methodIdx = NDT_METHOD_STAGES.findIndex(m => m.id === activeKey);
  const nextMethod = NDT_METHOD_STAGES[methodIdx + 1] || null;
  const prevMethod = NDT_METHOD_STAGES[methodIdx - 1] || null;
  const isSigned = job.inspectionSigned !== false;
  const isDone = getJobCompletedStages(job).has(activeKey);
  const meta = getNdtReportMeta(job, activeKey);
  const isUt = activeKey === 'ut_inspection';

  return `
    <div class="op-sheet-card">
      <div class="op-sheet-header" style="justify-content: space-between; align-items: center;">
        <div style="display:flex; align-items:center; gap:8px;">
          <span style="font-size:18px;">${methodMeta.icon}</span>
          <h4 style="margin:0; font-size:15px; font-weight:800; color:var(--text-main);">${isUt ? 'Ultrasonic Thickness Gauging (UT)' : methodMeta.fullTitle}</h4>
        </div>
        <div style="display: flex; gap: 10px; flex-wrap: wrap;">
          <button class="quick-action-btn btn-primary" onclick="openAddNdtMaterialModal('${job.id}')">
            <span>➕</span> Add Material
          </button>
          <button class="btn-red-action" onclick="generateInspectionReportPDF('${job.id}', 0, '${activeKey}')">
            <span style="font-size: 16px;">📄</span> ${methodMeta.code} Report PDF
          </button>
          <button class="quick-action-btn ${isDone ? 'btn-success' : 'btn-outline'}" onclick="markCurrentStageCompleted('${activeKey}')">
            <span>${isDone ? '✓' : '○'}</span> ${isDone ? 'Stage Completed' : 'Mark Complete'}
          </button>
        </div>
      </div>

      <!-- Editable Report Header & Technical Details (Matching FOR NDT R0.docx) -->
      <div class="sheet-meta-grid" style="grid-template-columns: repeat(3, 1fr);">
        <div class="sheet-meta-item">
          <label>Customer:</label>
          <div class="val">${job.customer}</div>
        </div>
        <div class="sheet-meta-item">
          <label>Rig:</label>
          <input type="text" class="erp-inline-input" value="${(meta.rig || '').replace(/"/g, '&quot;')}" oninput="updateNdtReportMeta('${job.id}', '${activeKey}', 'rig', this.value)" />
        </div>
        <div class="sheet-meta-item">
          <label>Location:</label>
          <input type="text" class="erp-inline-input" value="${(meta.location || '').replace(/"/g, '&quot;')}" oninput="updateNdtReportMeta('${job.id}', '${activeKey}', 'location', this.value)" />
        </div>
        <div class="sheet-meta-item">
          <label>Report No:</label>
          <input type="text" class="erp-inline-input" style="font-family:monospace; font-weight:700;" value="${(meta.reportNo || '').replace(/"/g, '&quot;')}" oninput="updateNdtReportMeta('${job.id}', '${activeKey}', 'reportNo', this.value)" />
        </div>
        <div class="sheet-meta-item">
          <label>Job Order No:</label>
          <input type="text" class="erp-inline-input" value="${(meta.jobOrderNo || '').replace(/"/g, '&quot;')}" oninput="updateNdtReportMeta('${job.id}', '${activeKey}', 'jobOrderNo', this.value)" />
        </div>
        <div class="sheet-meta-item">
          <label>Customer PO:</label>
          <input type="text" class="erp-inline-input" value="${(meta.customerPo || '').replace(/"/g, '&quot;')}" oninput="updateNdtReportMeta('${job.id}', '${activeKey}', 'customerPo', this.value)" />
        </div>
        <div class="sheet-meta-item">
          <label>Inspection Standard:</label>
          <input type="text" class="erp-inline-input" value="${(meta.std || '').replace(/"/g, '&quot;')}" oninput="updateNdtReportMeta('${job.id}', '${activeKey}', 'std', this.value)" />
        </div>
        <div class="sheet-meta-item">
          <label>Acceptance Standards:</label>
          <input type="text" class="erp-inline-input" value="${(meta.accStd || '').replace(/"/g, '&quot;')}" oninput="updateNdtReportMeta('${job.id}', '${activeKey}', 'accStd', this.value)" />
        </div>
        <div class="sheet-meta-item">
          <label>OEM / Client Procedure No:</label>
          <input type="text" class="erp-inline-input" value="${(meta.procNo || '').replace(/"/g, '&quot;')}" oninput="updateNdtReportMeta('${job.id}', '${activeKey}', 'procNo', this.value)" />
        </div>
        ${isUt ? `
          <div class="sheet-meta-item">
            <label>Type of Probe Used:</label>
            <input type="text" class="erp-inline-input" value="${(meta.probeType || '').replace(/"/g, '&quot;')}" oninput="updateNdtReportMeta('${job.id}', '${activeKey}', 'probeType', this.value)" />
          </div>
          <div class="sheet-meta-item">
            <label>Probe Model:</label>
            <input type="text" class="erp-inline-input" value="${(meta.probeModel || '').replace(/"/g, '&quot;')}" oninput="updateNdtReportMeta('${job.id}', '${activeKey}', 'probeModel', this.value)" />
          </div>
          <div class="sheet-meta-item">
            <label>UT Equipment (Make / S/N / Cal Due):</label>
            <div style="display:flex; gap:4px;">
              <input type="text" class="erp-inline-input" placeholder="Make" value="${(meta.eqMake || '').replace(/"/g, '&quot;')}" oninput="updateNdtReportMeta('${job.id}', '${activeKey}', 'eqMake', this.value)" />
              <input type="text" class="erp-inline-input" placeholder="S/N" value="${(meta.eqSn || '').replace(/"/g, '&quot;')}" oninput="updateNdtReportMeta('${job.id}', '${activeKey}', 'eqSn', this.value)" />
              <input type="text" class="erp-inline-input" placeholder="Cal Due" value="${(meta.eqCalDue || '').replace(/"/g, '&quot;')}" oninput="updateNdtReportMeta('${job.id}', '${activeKey}', 'eqCalDue', this.value)" />
            </div>
          </div>
        ` : `
          <div class="sheet-meta-item">
            <label>Equipment (Item / Make / S/N / Cal Due):</label>
            <div style="display:flex; gap:4px;">
              <input type="text" class="erp-inline-input" placeholder="Item" value="${(meta.eqItem || '').replace(/"/g, '&quot;')}" oninput="updateNdtReportMeta('${job.id}', '${activeKey}', 'eqItem', this.value)" />
              <input type="text" class="erp-inline-input" placeholder="Make" value="${(meta.eqMake || '').replace(/"/g, '&quot;')}" oninput="updateNdtReportMeta('${job.id}', '${activeKey}', 'eqMake', this.value)" />
              <input type="text" class="erp-inline-input" placeholder="S/N" value="${(meta.eqSn || '').replace(/"/g, '&quot;')}" oninput="updateNdtReportMeta('${job.id}', '${activeKey}', 'eqSn', this.value)" />
              <input type="text" class="erp-inline-input" placeholder="Cal Due" value="${(meta.eqCalDue || '').replace(/"/g, '&quot;')}" oninput="updateNdtReportMeta('${job.id}', '${activeKey}', 'eqCalDue', this.value)" />
            </div>
          </div>
          <div class="sheet-meta-item">
            <label>MFI &amp; Surface Condition:</label>
            <div style="display:flex; gap:4px;">
              <input type="text" class="erp-inline-input" placeholder="MFI" value="${(meta.mfi || '').replace(/"/g, '&quot;')}" oninput="updateNdtReportMeta('${job.id}', '${activeKey}', 'mfi', this.value)" />
              <input type="text" class="erp-inline-input" placeholder="Surface Condition" value="${(meta.surfaceCond || '').replace(/"/g, '&quot;')}" oninput="updateNdtReportMeta('${job.id}', '${activeKey}', 'surfaceCond', this.value)" />
            </div>
          </div>
          <div class="sheet-meta-item">
            <label>Inspection Technique:</label>
            <input type="text" class="erp-inline-input" value="${(meta.technique || '').replace(/"/g, '&quot;')}" oninput="updateNdtReportMeta('${job.id}', '${activeKey}', 'technique', this.value)" />
          </div>
        `}
      </div>

      <!-- Per-Material NDT Inspection Accordions (Observations, Proof Images, Remarks & Separate Material PDF) -->
      ${renderItemWiseStageTrackerHTML(activeKey, job)}

      <!-- Digital Signature Card (Common for all items) -->
      <div class="digital-sign-card">
        <div class="sign-box">
          <span style="font-size: 11px; color: #64748b; text-transform: uppercase; font-weight: 700;">Inspected By:</span>
          <div style="margin-top: 6px;">
            <div style="font-size: 14px; font-weight: 700; color: var(--text-main);">Raj Kumar (Lead Technician)</div>
            <div class="sign-stamp">Raj Kumar</div>
            <div style="font-size: 11px; color: #234e4b; font-family: monospace;">🔒 Digital Sign ID: TK-802-9982</div>
            <div style="font-size: 11px; color: #94a3b8;">Date: 25-Nov-2026 14:30 UTC</div>
          </div>
        </div>

        <div class="sign-box">
          <span style="font-size: 11px; color: #64748b; text-transform: uppercase; font-weight: 700;">Approved By (Workshop Manager):</span>
          <div style="margin-top: 6px;">
            <div style="font-size: 14px; font-weight: 700; color: var(--text-main);">David Miller (Workshop Manager)</div>
            ${isSigned ? `
              <div class="sign-stamp">David Miller</div>
              <div style="font-size: 11px; color: #234e4b; font-family: monospace;">🔒 Cryptographic Sign: WM-002-7718 (SHA-256 Verified)</div>
              <div style="font-size: 11px; color: #94a3b8;">Date: 25-Nov-2026 16:45 UTC</div>
            ` : `
              <div style="margin: 12px 0;">
                <button class="quick-action-btn btn-primary" onclick="openDigitalSignModal('workshop_manager', 'initial_inspection')">
                  <span>✍️</span> Authenticate & Digitally Sign
                </button>
              </div>
            `}
          </div>
        </div>
      </div>

      <!-- Blue Callout Arrow from User's Excel Sheet Note -->
      <div style="background: rgba(14, 165, 233, 0.1); border: 1px solid rgba(14, 165, 233, 0.3); border-radius: 8px; padding: 12px 16px; margin-top: 14px; display: flex; align-items: center; gap: 12px;">
        <span style="font-size: 22px;">💡</span>
        <div style="font-size: 12px; color: #234e4b;">
          <strong>Automatic Electronic Signature Policy:</strong> Entering the authorized user's login ID and password automatically stamps this authenticated cryptographic electronic signature and PDF report.
        </div>
      </div>

      <!-- Digital Signature Card -->
      <div class="digital-sign-card">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 24px; flex-wrap: wrap; gap: 10px;">
        ${prevMethod ? `
          <button class="quick-action-btn btn-outline" onclick="switchOpStep('${prevMethod.id}')">
            ⬅ Back to ${prevMethod.title}
          </button>
        ` : '<span></span>'}
        <div style="display: flex; gap: 10px; flex-wrap: wrap;">
          <button class="quick-action-btn btn-success" onclick="submitInspectionToManager('${job.id}')" style="padding: 10px 18px; font-size: 13px;">
            📤 Submit ${methodMeta.code} Report to Manager
          </button>
          ${nextMethod ? `
            <button class="quick-action-btn btn-primary" onclick="markCurrentStageCompleted('${activeKey}', '${nextMethod.id}')" style="padding: 10px 20px; font-size: 13.5px;">
              Proceed to ${nextMethod.title} ➔
            </button>
          ` : `
            <button class="quick-action-btn btn-primary" onclick="markCurrentStageCompleted('${activeKey}')" style="padding: 10px 20px; font-size: 13.5px;">
              ✓ Complete ${methodMeta.code} Inspection
            </button>
          `}
        </div>
      </div>
    </div>
  `;
}

// ==========================================
// 2C. STEP 2.2: COST ESTIMATIONS (Image: 82ed5bd4)
// ==========================================
function getCostEstimationData(job) {
  const safeJob = job || {};
  return {
    reportNo: `CER-${safeJob.id || 'J000248'}`,
    reportDate: '25-Nov-2026',
    meta: [
      { label: 'Job/Enquiry Number:', value: safeJob.id || 'J000248', highlight: '#0284c7', darkHighlight: '#38bdf8' },
      { label: 'Receiving Date:', value: '24-Nov-2026' },
      { label: 'Client Receipt No:', value: safeJob.customerReceiptNo || 'CRN-88219' },
      { label: 'Sales Person:', value: safeJob.salesPerson || 'David Miller' },
      { label: 'Client Name:', value: safeJob.customer || 'Riverside Plant' },
      { label: 'Client Reference:', value: safeJob.clientReference || 'PO-REF-2026-991' },
      { label: 'Job Description:', value: safeJob.jobDescription || 'Heavy Duty Hydraulic Cylinder 350-Bar Overhaul' },
      { label: 'Scope:', value: safeJob.scope || 'Overhaul, hard chroming, rod replacement, precision honing & hydro-testing' },
      { label: 'Job Completion:', value: safeJob.targetDate || '02-Dec-2026' },
      { label: 'Manpower Details:', value: '18 Tech Hours + 8 Lathe Hours' }
    ],
    bomRows: [
      { sno: 1, desc: 'High-Precision Rod Honing & Micro-finishing', qty: '1', uom: 'Lot', unitPrice: '$1,200.00', totalCost: '$1,200.00', margin: '18%', sellingPrice: '$1,463.41', totalSelling: '$1,463.41', remark: 'In-house Bay Lathe 3' },
      { sno: 2, desc: 'Induction Hardened Chrome Rod (Dia 80mm x 1200mm)', qty: '1', uom: 'Pc', unitPrice: '$1,450.00', totalCost: '$1,450.00', margin: '20%', sellingPrice: '$1,812.50', totalSelling: '$1,812.50', remark: 'Hard Chrome International' },
      { sno: 3, desc: 'Heavy Duty Viton/PTFE Hydraulic Seal Kit', qty: '1', uom: 'Kit', unitPrice: '$480.00', totalCost: '$480.00', margin: '25%', sellingPrice: '$640.00', totalSelling: '$640.00', remark: 'Parker Authorized Stock' },
      { sno: 4, desc: 'Phosphor Bronze Gland Bushing Machining', qty: '1', uom: 'Pc', unitPrice: '$320.00', totalCost: '$320.00', margin: '18%', sellingPrice: '$390.24', totalSelling: '$390.24', remark: 'Precision CNC Turning' },
      { sno: 5, desc: 'Disassembly, Degreasing & Ultrasonic Cleaning', qty: '8', uom: 'Hrs', unitPrice: '$45.00', totalCost: '$360.00', margin: '15%', sellingPrice: '$52.94', totalSelling: '$423.53', remark: 'Lead Tech Manpower' },
      { sno: 6, desc: 'Assembly, Torquing & 350-Bar Hydrostatic Testing', qty: '10', uom: 'Hrs', unitPrice: '$55.00', totalCost: '$550.00', margin: '15%', sellingPrice: '$64.71', totalSelling: '$647.06', remark: 'QA Certified Test Bay' }
    ],
    summary: {
      sellingPrice: '$4,863.88',
      totalJobQty: '1 Unit',
      totalSellingPrice: '$5,376.74'
    },
    preparedBy: {
      title: 'Service Manager (S. Patel)',
      subtitle: 'Costing Formulated: 25-Nov-2026 15:45'
    },
    approvedBy: {
      title: 'Manager (Marcus Sterling)',
      subtitle: '✓ Approved & Submitted to Country Management'
    },
    taxNote: "Note: The above mentioned price we're not including TAX"
  };
}

function getOpStepCostingHTML(job) {
  const isDone = getJobCompletedStages(job).has('repair_quote');
  const costData = getCostEstimationData(job);
  return `
    <div class="op-sheet-card">
      <div class="op-sheet-header" style="justify-content: flex-end; align-items: center;">
        <div style="display: flex; gap: 10px; flex-wrap: wrap;">
          <button class="quick-action-btn btn-primary" onclick="openCostEstimationReportModal('${job.id}')">
            <span>📑</span> Cost Estimation Report
          </button>
          <button class="btn-red-action" onclick="sendCostingEmailToSales('${job.id}')">
            <span style="font-size: 16px;">✉️</span> Click here for send mail to Sales person
          </button>
          <button class="quick-action-btn ${isDone ? 'btn-success' : 'btn-outline'}" onclick="markCurrentStageCompleted('repair_quote')">
            <span>${isDone ? '✓' : '○'}</span> ${isDone ? 'Stage Completed' : 'Mark Complete'}
          </button>
        </div>
      </div>

      <!-- Top Metadata Grid matching uploaded Excel Sheet -->
      <div class="sheet-meta-grid">
        ${costData.meta.map((m, idx) => `
          <div class="sheet-meta-item">
            <label>${m.label}</label>
            <div class="val" style="${m.darkHighlight ? `color: ${m.darkHighlight}; font-weight: 800;` : ''}">${idx === 0 && typeof idLinkHTML === 'function' ? idLinkHTML(m.value, 'job') : m.value}</div>
          </div>
        `).join('')}
      </div>

      <!-- Prepared By / Approved By & Tax Note matching Excel Sheet -->
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 12px;">
        <div style="background: rgba(255, 255, 255, 0.02); border: 1px solid #e2d8d3; padding: 12px 16px; border-radius: 8px;">
          <span style="font-size: 11px; color: #234e4b; text-transform: uppercase; font-weight: 700; letter-spacing: 0.5px;">Prepared By:</span>
          <div style="font-size: 14px; font-weight: 700; color: var(--text-main); margin-top: 4px;">${costData.preparedBy.title}</div>
          <div style="font-size: 11px; color: #94a3b8;">${costData.preparedBy.subtitle}</div>
        </div>

        <div style="background: rgba(255, 255, 255, 0.02); border: 1px solid #e2d8d3; padding: 12px 16px; border-radius: 8px;">
          <span style="font-size: 11px; color: #34d399; text-transform: uppercase; font-weight: 700; letter-spacing: 0.5px;">Approved By:</span>
          <div style="font-size: 14px; font-weight: 700; color: var(--text-main); margin-top: 4px;">${costData.approvedBy.title}</div>
          <div style="font-size: 11px; color: #34d399; font-weight: 700;">${costData.approvedBy.subtitle}</div>
        </div>
      </div>

      <!-- Mandatory Tax Note explicitly written on the user's Excel sheet -->
      <div style="font-size: 12px; color: #94a3b8; font-style: italic; margin-top: 8px;">
        ${costData.taxNote}
      </div>

      ${renderItemWiseStageTrackerHTML('cost_estimations', job)}

      <!-- Bottom Step Progression -->
      <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 24px;">
        <button class="quick-action-btn btn-outline" onclick="switchOpStep('initial_inspection')">
          ⬅ Back to 2. Initial Inspection
        </button>
        <button class="quick-action-btn btn-primary" onclick="markCurrentStageCompleted('repair_quote', 'assign_job')" style="padding: 10px 20px; font-size: 13.5px;">
          Proceed to 3. Assign Job ➔
        </button>
      </div>
    </div>
  `;
}

// ==========================================
// 2D. STEP 3: ASSIGN JOB (Image: 1ae0a764)
// ==========================================
function getOpStepAssignHTML(job) {
  const isDone = getJobCompletedStages(job).has('repair_quote');
  return `
    <div class="op-sheet-card">
      <div class="op-sheet-header" style="justify-content: flex-end; align-items: center;">
        <div style="display: flex; gap: 10px; flex-wrap: wrap;">
          <button class="quick-action-btn btn-primary" onclick="openStageReportModal('assign_job', '${job.id}')">
            <span>📑</span> Stage Report
          </button>
          <button class="quick-action-btn btn-success" onclick="showToast('Work order dispatched to technician terminal!', 'success')">
            <span>📨</span> Dispatch Work Order
          </button>
          <button class="quick-action-btn ${isDone ? 'btn-success' : 'btn-outline'}" onclick="markCurrentStageCompleted('repair_quote')">
            <span>${isDone ? '✓' : '○'}</span> ${isDone ? 'Stage Completed' : 'Mark Complete'}
          </button>
        </div>
      </div>

      <!-- Top Metadata Grid matching uploaded Excel Sheet -->
      <div class="sheet-meta-grid">
        <div class="sheet-meta-item">
          <label>Job/Enquiry Number:</label>
          <div class="val">${typeof idLinkHTML === 'function' ? idLinkHTML(job.id, 'job') : job.id}</div>
        </div>
        <div class="sheet-meta-item">
          <label>Receiving Date:</label>
          <div class="val">24-Nov-2026</div>
        </div>
        <div class="sheet-meta-item">
          <label>Client Receipt No:</label>
          <div class="val">CRN-88219</div>
        </div>
        <div class="sheet-meta-item">
          <label>Sales Person:</label>
          <div class="val">${job.salesPerson || 'David Miller'}</div>
        </div>
        <div class="sheet-meta-item">
          <label>Client Name:</label>
          <div class="val">${job.customer}</div>
        </div>
        <div class="sheet-meta-item">
          <label>Client Reference:</label>
          <div class="val">PO-REF-2026-991</div>
        </div>
        <div class="sheet-meta-item">
          <label>Job Description:</label>
          <div class="val">Hydraulic Cylinder 350-Bar Overhaul</div>
        </div>
        <div class="sheet-meta-item">
          <label>Scope:</label>
          <div class="val">Overhaul, hard chroming, rod replacement, precision honing & hydro-testing</div>
        </div>
        <div class="sheet-meta-item">
          <label>Job Completion (Target):</label>
          <div class="val">02-Dec-2026 17:00</div>
        </div>
        <div class="sheet-meta-item">
          <label>Manpower Details:</label>
          <div class="val">Lead Technician (18 hrs) + Assembly Assistant (10 hrs)</div>
        </div>
        <div class="sheet-meta-item">
          <label>PO Status:</label>
          <div class="val"><span class="badge badge-success">✓ Approved (PO-77189-REV2)</span></div>
        </div>
        <div class="sheet-meta-item">
          <label>Technician Name to be assigned:</label>
          <div class="val" style="color: #234e4b; font-weight: 800;">${job.leadTechnician || job.technician || 'Raj Kumar'} (Lead Hydraulic Specialist)</div>
        </div>
      </div>

      <!-- Assignment Configuration Card -->
      <h4 style="margin: 20px 0 10px; font-size: 14px; font-weight: 800; color: var(--text-muted);">
        👷 Technician & Bay Scheduling
      </h4>
      <div style="background: #faf7f5; border: 1px solid #e2d8d3; border-radius: 8px; padding: 20px;">
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px;">
          <div>
            <label style="font-size: 11px; color: #64748b; text-transform: uppercase; font-weight: 700;">Assign Lead Technician:</label>
            <select class="erp-select" style="width: 100%; margin-top: 6px;" onchange="updateJobField('${job.id}', 'leadTechnician', this.value); updateJobField('${job.id}', 'technician', this.value);">
              <option value="Raj Kumar" selected>Raj Kumar (Lead Hydraulic Specialist - Bay 3)</option>
              <option value="Vikram Patel">Vikram Patel (Machinist & Precision Honing)</option>
              <option value="Sarah Jenkins">Sarah Jenkins (Senior Assembly Technician)</option>
              <option value="Elena Rostova">Elena Rostova (QA & Pressure Testing Specialist)</option>
            </select>
          </div>

          <div>
            <label style="font-size: 11px; color: #64748b; text-transform: uppercase; font-weight: 700;">Workshop Work Bay:</label>
            <select class="erp-select" style="width: 100%; margin-top: 6px;">
              <option selected>Bay Lathe #3 (Heavy Rig & Honing)</option>
              <option>Bay Assembly #1 (Cleanroom)</option>
              <option>Bay Testing #2 (350-Bar Hydro Rig)</option>
            </select>
          </div>

          <div>
            <label style="font-size: 11px; color: #64748b; text-transform: uppercase; font-weight: 700;">Estimated Labour Hours:</label>
            <input type="number" class="erp-input" value="18" style="width: 100%; margin-top: 6px;" />
          </div>

          <div>
            <label style="font-size: 11px; color: #64748b; text-transform: uppercase; font-weight: 700;">Target Completion Date:</label>
            <input type="date" class="erp-input" value="2026-12-02" style="width: 100%; margin-top: 6px;" />
          </div>
        </div>

        <div style="display: flex; justify-content: flex-end; margin-top: 20px; gap: 10px;">
          <button class="quick-action-btn btn-primary" onclick="updateJobField('${job.id}', 'assignmentSaved', true); showToast('Job assignment saved and notification sent to technician!', 'success')">
            <span>💾</span> Save & Confirm Assignment
          </button>
        </div>
      </div>

      <!-- Bottom Step Progression -->
      <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 24px;">
        <button class="quick-action-btn btn-outline" onclick="switchOpStep('cost_estimations')">
          ⬅ Back to 2.2 Cost Estimations
        </button>
        <button class="quick-action-btn btn-primary" onclick="markCurrentStageCompleted('repair_quote', 'assembly_checklist')" style="padding: 10px 20px; font-size: 13.5px;">
          Proceed to 4. Assembly Checklist ➔
        </button>
      </div>
    </div>
  `;
}

// ==========================================
// 2E. STEP 4: ASSEMBLY CHECKLIST
// ==========================================
function getOpStepAssemblyHTML(job) {
  const isDone = getJobCompletedStages(job).has('repair');
  return `
    <div class="op-sheet-card">
      <div class="op-sheet-header" style="justify-content: flex-end; align-items: center;">
        <div style="display: flex; gap: 10px; align-items: center; flex-wrap: wrap;">
          <div style="font-size: 12px; color: var(--text-muted); background: rgba(16, 185, 129, 0.1); border: 1px solid rgba(16, 185, 129, 0.3); padding: 6px 12px; border-radius: 6px;">
            ⏱️ Wrench Time: <strong style="color: #34d399;">4.5 Hrs (Active)</strong>
          </div>
          <button class="quick-action-btn btn-outline" onclick="openStageReportModal('assembly_checklist', '${job.id}')">
            <span>📑</span> Stage Report
          </button>
          <button class="quick-action-btn btn-primary" onclick="signAndSubmitStage('assembly_checklist', '${job.id}')">
            <span>✓</span> Sign Assembly
          </button>
          <button class="quick-action-btn ${isDone ? 'btn-success' : 'btn-outline'}" onclick="markCurrentStageCompleted('repair')">
            <span>${isDone ? '✓' : '○'}</span> ${isDone ? 'Stage Completed' : 'Mark Complete'}
          </button>
        </div>
      </div>

      <!-- Item-Wise Assembly Checklist Accordions -->
      ${renderItemWiseStageTrackerHTML('assembly_checklist', job)}

      <!-- Bottom Step Progression -->
      <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 24px;">
        <button class="quick-action-btn btn-outline" onclick="switchOpStep('assign_job')">
          ⬅ Back to 3. Assign Job
        </button>
        <button class="quick-action-btn btn-primary" onclick="switchOpStep('consume_spare')" style="padding: 10px 20px; font-size: 13.5px;">
          Proceed to Consume Spare ➔
        </button>
      </div>
    </div>
  `;
}

// ==========================================
// 2E-2. REPAIR SUB-STAGE: CONSUME SPARE
// ==========================================
function getJobConsumedSpares(job) {
  if (!job) return [];
  if (!Array.isArray(job.consumedSpares) || job.consumedSpares.length === 0) {
    const reqItems = (job.materialRequest && Array.isArray(job.materialRequest.items) && job.materialRequest.items.length > 0)
      ? job.materialRequest.items.map((it, idx) => ({
          partCode: `SP-${(idx + 101)}`,
          desc: it.desc || 'Spare Component',
          issuedQty: String(it.issuedQty ?? it.requestedQty ?? '1'),
          consumedQty: String(it.consumedQty ?? it.issuedQty ?? '1'),
          returnedQty: '0',
          uom: 'EA',
          remark: it.status || 'Consumed during assembly'
        }))
      : [
          { partCode: 'SP-HYD-01', desc: 'Heavy Duty Viton/PTFE Hydraulic Seal Kit', issuedQty: '1', consumedQty: '1', returnedQty: '0', uom: 'Kit', remark: 'Installed on main rod & piston gland' },
          { partCode: 'SP-ROD-02', desc: 'Induction Hardened Chrome Rod (Dia 80mm x 1200mm)', issuedQty: '1', consumedQty: '1', returnedQty: '0', uom: 'Pc', remark: 'Precision fitted & torqued' },
          { partCode: 'SP-BRG-03', desc: 'Phosphor Bronze Gland Bushing', issuedQty: '2', consumedQty: '1', returnedQty: '1', uom: 'Pcs', remark: '1 unit returned to Warehouse' }
        ];
    job.consumedSpares = reqItems;
  }
  return job.consumedSpares;
}

function addJobConsumeSpareRow(jobId) {
  const job = getOpJobById(jobId);
  if (!job) return;
  const list = getJobConsumedSpares(job);
  list.push({
    partCode: `SP-${Date.now().toString().slice(-4)}`,
    desc: '',
    issuedQty: '1',
    consumedQty: '1',
    returnedQty: '0',
    uom: 'EA',
    remark: ''
  });
  saveERPData(erpState);
  renderCurrentTab();
  showToast('Added spare consumption line item.', 'info');
}

function updateJobConsumeSpareField(jobId, idx, field, value) {
  const job = getOpJobById(jobId);
  if (!job) return;
  const list = getJobConsumedSpares(job);
  if (list[idx]) {
    list[idx][field] = value;
    saveERPData(erpState);
  }
}

function removeJobConsumeSpareRow(jobId, idx) {
  const job = getOpJobById(jobId);
  if (!job) return;
  const list = getJobConsumedSpares(job);
  if (list.length <= 1) {
    showToast('At least one spare item is required.', 'warning');
    return;
  }
  list.splice(idx, 1);
  saveERPData(erpState);
  renderCurrentTab();
  showToast('Spare item removed.', 'info');
}

window.addJobConsumeSpareRow = addJobConsumeSpareRow;
window.updateJobConsumeSpareField = updateJobConsumeSpareField;
window.removeJobConsumeSpareRow = removeJobConsumeSpareRow;

function getOpStepConsumeSpareHTML(job) {
  const isDone = getJobCompletedStages(job).has('repair');
  const spares = getJobConsumedSpares(job);
  const isSigned = !!job.consume_spareSigned;

  return `
    <div class="op-sheet-card">
      <div class="op-sheet-header" style="justify-content: flex-end; align-items: center;">
        <div style="display: flex; gap: 10px; align-items: center; flex-wrap: wrap;">
          <button class="quick-action-btn btn-outline" onclick="openStageReportModal('consume_spare', '${job.id}')">
            <span>📑</span> Stage Report
          </button>
          <button class="quick-action-btn btn-primary" onclick="signAndSubmitStage('consume_spare', '${job.id}')">
            <span>✓</span> ${isSigned ? 'Signed' : 'Sign Consume Spare'}
          </button>
          <button class="quick-action-btn ${isDone ? 'btn-success' : 'btn-outline'}" onclick="markCurrentStageCompleted('repair')">
            <span>${isDone ? '✓' : '○'}</span> ${isDone ? 'Stage Completed' : 'Mark Complete'}
          </button>
        </div>
      </div>

      <h4 style="margin: 0 0 12px; font-size: 14px; font-weight: 800; color: #234e4b; display: flex; align-items: center; gap: 8px;">
        <span>🧩</span> Spare Parts Consumption &amp; Warehouse Return Log
      </h4>

      <div style="overflow-x: auto; margin-bottom: 12px;">
        <table class="erp-table">
          <thead>
            <tr>
              <th style="width: 45px; text-align: center;">S.No</th>
              <th style="width: 115px;">Part Code</th>
              <th>Spare Description</th>
              <th style="width: 85px; text-align: center;">Issued</th>
              <th style="width: 90px; text-align: center;">Consumed</th>
              <th style="width: 85px; text-align: center;">Returned</th>
              <th style="width: 70px; text-align: center;">UOM</th>
              <th>Remark</th>
              <th style="width: 42px; text-align: center;">Del</th>
            </tr>
          </thead>
          <tbody>
            ${spares.map((sp, idx) => `
              <tr>
                <td style="text-align: center; font-weight: 700; color: #94a3b8;">${idx + 1}</td>
                <td><input type="text" class="erp-inline-input" style="font-family: monospace; color: #234e4b;" value="${(sp.partCode || '').replace(/"/g, '&quot;')}" oninput="updateJobConsumeSpareField('${job.id}', ${idx}, 'partCode', this.value)" /></td>
                <td><input type="text" class="erp-inline-input" style="font-weight: 700;" value="${(sp.desc || '').replace(/"/g, '&quot;')}" placeholder="Spare part description..." oninput="updateJobConsumeSpareField('${job.id}', ${idx}, 'desc', this.value)" /></td>
                <td><input type="text" class="erp-inline-input" style="text-align: center;" value="${(sp.issuedQty || '1').replace(/"/g, '&quot;')}" oninput="updateJobConsumeSpareField('${job.id}', ${idx}, 'issuedQty', this.value)" /></td>
                <td><input type="text" class="erp-inline-input" style="text-align: center; color: #34d399; font-weight: 700;" value="${(sp.consumedQty || '1').replace(/"/g, '&quot;')}" oninput="updateJobConsumeSpareField('${job.id}', ${idx}, 'consumedQty', this.value)" /></td>
                <td><input type="text" class="erp-inline-input" style="text-align: center; color: #fbbf24;" value="${(sp.returnedQty || '0').replace(/"/g, '&quot;')}" oninput="updateJobConsumeSpareField('${job.id}', ${idx}, 'returnedQty', this.value)" /></td>
                <td><input type="text" class="erp-inline-input" style="text-align: center;" value="${(sp.uom || 'EA').replace(/"/g, '&quot;')}" oninput="updateJobConsumeSpareField('${job.id}', ${idx}, 'uom', this.value)" /></td>
                <td><input type="text" class="erp-inline-input" value="${(sp.remark || '').replace(/"/g, '&quot;')}" placeholder="Usage / return note..." oninput="updateJobConsumeSpareField('${job.id}', ${idx}, 'remark', this.value)" /></td>
                <td style="text-align: center;">
                  <button type="button" onclick="removeJobConsumeSpareRow('${job.id}', ${idx})" style="background: rgba(239,68,68,0.15); border: 1px solid rgba(239,68,68,0.35); color: #f87171; border-radius: 4px; padding: 3px 7px; cursor: pointer; font-size: 11px;" title="Remove">✕</button>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>

      <div style="display: flex; justify-content: flex-start; margin-bottom: 18px;">
        <button type="button" class="btn-add-more" onclick="addJobConsumeSpareRow('${job.id}')">
          <span>Add more</span>
          <span class="add-plus-badge">+</span>
        </button>
      </div>

      ${renderStagePhotosManagerHTML('consume_spare', job, 'Replaced & Consumed Spares Proofing Pictures')}

      <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 24px;">
        <button class="quick-action-btn btn-outline" onclick="switchOpStep('assembly_checklist')">
          ⬅ Back to Assembly Check list
        </button>
        <button class="quick-action-btn btn-primary" onclick="markCurrentStageCompleted('repair', 'test_report')" style="padding: 10px 20px; font-size: 13.5px;">
          Proceed to 5. Test Report ➔
        </button>
      </div>
    </div>
  `;
}

// ==========================================
// 2F. STEP 5: TEST REPORT
// ==========================================
function getOpStepTestHTML(job) {
  const isDone = getJobCompletedStages(job).has('testing');
  return `
    <div class="op-sheet-card">
      <div class="op-sheet-header" style="justify-content: flex-end; align-items: center;">
        <div style="display: flex; gap: 10px; flex-wrap: wrap;">
          <button class="quick-action-btn btn-primary" onclick="openStageReportModal('test_report', '${job.id}')">
            <span>📑</span> Stage Report
          </button>
          <button class="btn-red-action" onclick="generateTestCertificatePDF('${job.id}')">
            <span style="font-size: 16px;">⚡</span> Click Here for Test Certificate PDF
          </button>
          <button class="quick-action-btn ${isDone ? 'btn-success' : 'btn-outline'}" onclick="markCurrentStageCompleted('testing')">
            <span>${isDone ? '✓' : '○'}</span> ${isDone ? 'Stage Completed' : 'Mark Complete'}
          </button>
        </div>
      </div>

      <!-- Item-Wise Hydrostatic Testing Accordions (Each item has its own Test Readings, Photos & Test Cert PDF) -->
      ${renderItemWiseStageTrackerHTML('test_report', job)}

      <!-- Bottom Step Progression -->
      <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 24px;">
        <button class="quick-action-btn btn-outline" onclick="switchOpStep('assembly_checklist')">
          ⬅ Back to 4. Assembly Checklist
        </button>
        <button class="quick-action-btn btn-primary" onclick="markCurrentStageCompleted('testing', 'third_party_certs')" style="padding: 10px 20px; font-size: 13.5px;">
          Proceed to 5.1 3rd Party Certificates ➔
        </button>
      </div>
    </div>
  `;
}

// ==========================================
// 2G. STEP 5.1: 3RD PARTY CERTIFICATES
// ==========================================
function getOpStepThirdPartyHTML(job) {
  const isDone = getJobCompletedStages(job).has('testing');
  return `
    <div class="op-sheet-card">
      <div class="op-sheet-header" style="justify-content: flex-end; align-items: center;">
        <div style="display: flex; gap: 10px; flex-wrap: wrap;">
          <button class="quick-action-btn btn-outline" onclick="openStageReportModal('third_party_certs', '${job.id}')">
            <span>📑</span> Stage Report
          </button>
          <button class="quick-action-btn btn-primary" onclick="showToast('Upload 3rd-party certificate dialog opened!', 'info')">
            <span>📤</span> Upload External Certificate
          </button>
          <button class="quick-action-btn ${isDone ? 'btn-success' : 'btn-outline'}" onclick="markCurrentStageCompleted('testing')">
            <span>${isDone ? '✓' : '○'}</span> ${isDone ? 'Stage Completed' : 'Mark Complete'}
          </button>
        </div>
      </div>

      <div style="background: #faf7f5; border: 1px solid #e2d8d3; border-radius: 8px; padding: 20px;">
        <div style="display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12px;">
          <div style="display: flex; align-items: center; gap: 14px;">
            <span style="font-size: 32px;">📜</span>
            <div>
              <h4 style="margin: 0; font-size: 14px; color: var(--text-main); font-weight: 700;">Witness Certificate #BV-2026-9912</h4>
              <p style="margin: 2px 0 0; font-size: 12px; color: #94a3b8;">
                Surveyor: R. Dupont • Verified 350-bar holding pressure and NDT liquid penetrant testing records.
              </p>
            </div>
          </div>
          <div style="display: flex; gap: 8px;">
            <button class="quick-action-btn btn-outline" onclick="showToast('Displaying BV Witness Certificate PDF...', 'info')">
              <span>👁️</span> View PDF
            </button>
            <span class="badge badge-success" style="align-self: center;">✓ Endorsed</span>
          </div>
        </div>
      </div>

      <!-- Bottom Step Progression -->
      <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 24px;">
        <button class="quick-action-btn btn-outline" onclick="switchOpStep('test_report')">
          ⬅ Back to 5. Test Report
        </button>
        <button class="quick-action-btn btn-primary" onclick="markCurrentStageCompleted('testing', 'pre_dispatch')" style="padding: 10px 20px; font-size: 13.5px;">
          Proceed to 6. Pre-dispatch Inspection ➔
        </button>
      </div>
    </div>
  `;
}

// ==========================================
// 2H. STEP 6: PRE-DISPATCH INSPECTION
// ==========================================
function getOpStepPreDispatchHTML(job) {
  const isDone = getJobCompletedStages(job).has('pre_dispatch');
  return `
    <div class="op-sheet-card">
      <div class="op-sheet-header" style="justify-content: flex-end; align-items: center;">
        <div style="display: flex; gap: 10px; flex-wrap: wrap;">
          <button class="quick-action-btn btn-outline" onclick="openStageReportModal('pre_dispatch', '${job.id}')">
            <span>📑</span> Stage Report
          </button>
          <button class="quick-action-btn btn-success" onclick="signAndSubmitStage('pre_dispatch', '${job.id}')">
            <span>✓</span> Authorize for Dispatch
          </button>
          <button class="quick-action-btn ${isDone ? 'btn-success' : 'btn-outline'}" onclick="markCurrentStageCompleted('pre_dispatch')">
            <span>${isDone ? '✓' : '○'}</span> ${isDone ? 'Stage Completed' : 'Mark Complete'}
          </button>
        </div>
      </div>

      <!-- Item-Wise Pre-Dispatch Inspection Accordions -->
      ${renderItemWiseStageTrackerHTML('pre_dispatch', job)}

      <!-- Bottom Step Progression -->
      <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 24px;">
        <button class="quick-action-btn btn-outline" onclick="switchOpStep('third_party_certs')">
          ⬅ Back to 5.1 3rd Party Certs
        </button>
        <button class="quick-action-btn btn-primary" onclick="markCurrentStageCompleted('pre_dispatch', 'delivery_note')" style="padding: 10px 20px; font-size: 13.5px;">
          Proceed to 7. Delivery Note ➔
        </button>
      </div>
    </div>
  `;
}

// ==========================================
// 2I. STEP 7 & 8: DELIVERY NOTE & INVOICE
// ==========================================
function getOpStepDeliveryNoteHTML(job) {
  const isDone = getJobCompletedStages(job).has('delivery_billing');
  const materials = getJobReceivedMaterials(job);
  return `
    <div class="op-sheet-card">
      <div class="op-sheet-header" style="justify-content: flex-end; align-items: center;">
        <div style="display: flex; gap: 10px;">
          <button class="quick-action-btn btn-primary" onclick="showToast('Outward Delivery Note PDF generated!', 'info')">
            <span>📄</span> Print Delivery Note
          </button>
          <button class="quick-action-btn ${isDone ? 'btn-success' : 'btn-outline'}" onclick="markCurrentStageCompleted('delivery_billing')">
            <span>${isDone ? '✓' : '○'}</span> ${isDone ? 'Stage Completed' : 'Mark Complete'}
          </button>
        </div>
      </div>

      <div style="background: #faf7f5; border: 1px solid #e2d8d3; border-radius: 8px; padding: 20px; margin-bottom: 20px;">
        <div class="sheet-meta-grid" style="margin-bottom: 0;">
          <div class="sheet-meta-item"><label>Delivery Note No:</label><div class="val" style="color: #234e4b;">DN-2026-0044</div></div>
          <div class="sheet-meta-item"><label>Dispatch Date:</label><div class="val">28-Nov-2026</div></div>
          <div class="sheet-meta-item"><label>Customer Delivery Address:</label><div class="val">${job.customer} • Central Workshop Gate 4</div></div>
          <div class="sheet-meta-item"><label>Carrier Vehicle:</label><div class="val">Flatbed Rig #TRK-8820 (Driver: Michael Green)</div></div>
        </div>
      </div>

      <!-- Dispatched Equipment & Customer Materials Table (Receiving Format) -->
      <h4 style="margin: 0 0 10px; font-size: 14px; font-weight: 800; color: var(--text-muted); display: flex; align-items: center; gap: 8px;">
        <span>🚚</span> Outward Delivery Items Specification (${materials.length} Items)
      </h4>
      <div style="overflow-x: auto; margin-bottom: 16px;">
        <table class="erp-table">
          <thead>
            <tr>
              <th style="width: 50px;">S.No</th>
              <th>Equipment / Material Details</th>
              <th>Serial Number</th>
              <th>Model</th>
              <th style="text-align: center; width: 75px;">Qty</th>
              <th style="text-align: center; width: 90px;">UOM</th>
              <th style="text-align: center; width: 155px;">Dispatch Status</th>
            </tr>
          </thead>
          <tbody>
            ${materials.map((m, idx) => {
              const delSt = getItemStageState(m, 'delivery_note').status || 'Ready for Dispatch';
              return `
                <tr>
                  <td>${idx + 1}</td>
                  <td><strong>${m.name || 'Equipment Item'}</strong></td>
                  <td><code style="color: #234e4b;">${m.serialNo || '-'}</code></td>
                  <td>${m.model || '-'}</td>
                  <td style="text-align: center; font-weight: 700;">${m.qty || '1'}</td>
                  <td style="text-align: center;">${m.uom || 'EA'}</td>
                  <td style="text-align: center;">
                    <select class="erp-inline-select" onchange="updateItemStageStatus('${job.id}', ${idx}, 'delivery_note', 'status', this.value)">
                      ${['Pending', 'Completed', 'Passed', 'Failed', 'Rejected'].map(opt => `<option value="${opt}" ${delSt === opt ? 'selected' : ''}>${opt}</option>`).join('')}
                    </select>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>

      <!-- Bottom Step Progression -->
      <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 24px;">
        <button class="quick-action-btn btn-outline" onclick="switchOpStep('pre_dispatch')">
          ⬅ Back to 6. Pre-dispatch
        </button>
        <button class="quick-action-btn btn-primary" onclick="switchOpStep('invoice')" style="padding: 10px 20px; font-size: 13.5px;">
          Proceed to 8. Commercial Invoice ➔
        </button>
      </div>
    </div>
  `;
}

function getOpStepInvoiceHTML(job) {
  const isDone = getJobCompletedStages(job).has('delivery_billing');
  return `
    <div class="op-sheet-card">
      <div class="op-sheet-header" style="justify-content: flex-end; align-items: center;">
        <div style="display: flex; gap: 10px;">
          <button class="quick-action-btn btn-primary" onclick="updateJobField('${job.id}', 'invoiceGenerated', true); markCurrentStageCompleted('delivery_billing'); showToast('Tax Invoice PDF generated and posted to Accounts Ledger!', 'success')">
            <span>🧾</span> Print Official Invoice
          </button>
          <button class="quick-action-btn ${isDone ? 'btn-success' : 'btn-outline'}" onclick="markCurrentStageCompleted('delivery_billing')">
            <span>${isDone ? '✓' : '○'}</span> ${isDone ? 'Stage Completed' : 'Mark Complete'}
          </button>
        </div>
      </div>

      <div style="background: #faf7f5; border: 1px solid #e2d8d3; border-radius: 8px; padding: 20px;">
        <div style="display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 16px; margin-bottom: 16px;">
          <div>
            <span style="font-size: 11px; color: #64748b; text-transform: uppercase; font-weight: 700;">Invoice Number</span>
            <div style="font-size: 20px; font-weight: 800; color: #234e4b;">INV-2026-0089</div>
          </div>
          <div>
            <span style="font-size: 11px; color: #64748b; text-transform: uppercase; font-weight: 700;">Total Invoiced Amount (Excl. Tax)</span>
            <div style="font-size: 22px; font-weight: 900; color: #10b981;">$5,376.74</div>
          </div>
        </div>

        <div class="sheet-meta-grid" style="margin-bottom: 0;">
          <div class="sheet-meta-item"><label>Payment Terms:</label><div class="val">Net 30 Days</div></div>
          <div class="sheet-meta-item"><label>Due Date:</label><div class="val">28-Dec-2026</div></div>
          <div class="sheet-meta-item"><label>Customer Account Status:</label><div class="val" style="color: #34d399;">Active • Verified Credit</div></div>
          <div class="sheet-meta-item"><label>General Ledger Sync:</label><div class="val" style="color: #234e4b;">✓ Posted to Receivables</div></div>
        </div>
      </div>

      <!-- Bottom Step Progression -->
      <div style="display: flex; justify-content: flex-start; align-items: center; margin-top: 24px;">
        <button class="quick-action-btn btn-outline" onclick="switchOpStep('delivery_note')">
          ⬅ Back to 7. Delivery Note
        </button>
      </div>
    </div>
  `;
}

// ==========================================
// 3. SERVICE DESK JOB CARDS (VIDEO FLOW)
// ==========================================
function getVideoJobCardsHTML(filterStage) {
  let list = erpState.jobs || [];
  if (filterStage && filterStage !== 'all') {
    list = list.filter(j => (j.stage || j.status || '').toLowerCase().includes(filterStage.toLowerCase()));
  }

  if (list.length === 0) {
    return `
      <div style="grid-column: 1 / -1; padding: 40px; text-align: center; color: #94a3b8; background: #0f172a; border-radius: 8px;">
        No service jobs matching the stage filter "<strong>${filterStage}</strong>".
      </div>
    `;
  }

  return list.map(j => {
    // Simulated mechanical specs from video demonstration if not explicitly set
    const bore = j.bore || '180 mm';
    const rod = j.rod || '80 mm';
    const stroke = j.stroke || '1,200 mm';
    const pressure = j.testPressure || '310 Bar';
    const problem = j.problem || 'Received for repair & seal replacement';
    const sealKit = j.sealKit || 'Need new (Viton heavy-duty)';
    const labour = j.labourCharge || '$1,530.00';
    const partsUsed = j.partsUsed || [
      { name: 'Parker PVP333 Rotary Group Kit', qty: '1 Set' },
      { name: 'Parker PVP Viton Seal Kit', qty: '1 Kit' },
      { name: 'FAG High-Load Shaft Bearing', qty: '2 Pcs' }
    ];

    return `
      <div class="video-job-card">
        <!-- Top Row: Job ID & Status -->
        <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 12px;">
          <div>
            <div style="font-size: 16px;">${typeof idLinkHTML === 'function' ? idLinkHTML(j.id, 'job') : `<span style="font-weight: 800; color: #234e4b;">${j.id}</span>`}</div>
            <div style="font-size: 13.5px; font-weight: 700; color: var(--text-main); margin-top: 2px;">${j.customer}</div>
            <div style="font-size: 12px; color: #94a3b8;">${j.equipment} • <span style="color: var(--text-muted);">${j.model || 'Heavy-Duty'}</span></div>
          </div>
          <span class="badge ${j.status.includes('Completed') ? 'badge-success' : 'badge-info'}" style="font-size: 11px;">
            ${j.stage || j.status}
          </span>
        </div>

        <!-- Mechanical Specs from Video Demo (Bore, Rod, Stroke, Pressure) -->
        <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; background: rgba(255, 255, 255, 0.03); border: 1px solid #e2d8d3; border-radius: 6px; padding: 8px 10px; margin-bottom: 12px; text-align: center;">
          <div>
            <div style="font-size: 10px; color: #64748b; font-weight: 700;">BORE</div>
            <div style="font-size: 12px; font-weight: 700; color: var(--text-main);">${bore}</div>
          </div>
          <div>
            <div style="font-size: 10px; color: #64748b; font-weight: 700;">ROD</div>
            <div style="font-size: 12px; font-weight: 700; color: var(--text-main);">${rod}</div>
          </div>
          <div>
            <div style="font-size: 10px; color: #64748b; font-weight: 700;">STROKE</div>
            <div style="font-size: 12px; font-weight: 700; color: var(--text-main);">${stroke}</div>
          </div>
          <div>
            <div style="font-size: 10px; color: #64748b; font-weight: 700;">TEST BAR</div>
            <div style="font-size: 12px; font-weight: 700; color: #234e4b;">${pressure}</div>
          </div>
        </div>

        <!-- Problem & Seal Kit info from Video -->
        <div style="font-size: 11.5px; color: var(--text-muted); margin-bottom: 8px;">
          <strong style="color: #94a3b8;">Problem:</strong> ${problem}
        </div>
        <div style="display: flex; justify-content: space-between; font-size: 11.5px; color: var(--text-muted); margin-bottom: 10px;">
          <span><strong style="color: #94a3b8;">Seal Kit:</strong> ${sealKit}</span>
          <span><strong style="color: #94a3b8;">Labour:</strong> <strong style="color: #34d399;">${labour}</strong></span>
        </div>

        <!-- Parts Used from Stock (from Video) -->
        <div style="border-top: 1px solid #e2d8d3; padding-top: 8px; margin-bottom: 12px;">
          <div style="font-size: 10.5px; color: #64748b; text-transform: uppercase; font-weight: 700; margin-bottom: 4px;">
            Parts Consumed from Stock:
          </div>
          ${partsUsed.map(p => `
            <div style="display: flex; justify-content: space-between; font-size: 11px; color: #94a3b8; margin-bottom: 2px;">
              <span>• ${p.name}</span>
              <strong style="color: var(--text-muted);">${p.qty}</strong>
            </div>
          `).join('')}
        </div>

        <!-- Card Action: Open in Operations Stepper -->
        <div style="display: flex; justify-content: space-between; align-items: center; border-top: 1px solid #e2d8d3; padding-top: 10px;">
          <span style="font-size: 11px; color: #64748b;">Tech: <strong>${j.technician || 'Raj Kumar'}</strong></span>
          <button class="quick-action-btn btn-outline" style="padding: 4px 10px; font-size: 11px;" onclick="selectOpJob('${j.id}')">
            Open in Operations ➔
          </button>
        </div>
      </div>
    `;
  }).join('');
}

// ==========================================
// 4. TO-DO QUEUE DRAWER DELEGATES
// (Master implementation residing in js/app.js)
// ==========================================
// Backwards compatibility bindings
if (typeof toggleTodoPanel === 'undefined' && typeof window.toggleTodoPanel === 'function') {
  var toggleTodoPanel = window.toggleTodoPanel;
}
if (typeof closeTodoPanel === 'undefined' && typeof window.closeTodoPanel === 'function') {
  var closeTodoPanel = window.closeTodoPanel;
}
if (typeof renderTodoList === 'undefined' && typeof window.renderTodoList === 'function') {
  var renderTodoList = window.renderTodoList;
}
if (typeof filterTodoList === 'undefined' && typeof window.filterTodoList === 'function') {
  var filterTodoList = window.filterTodoList;
}
if (typeof toggleTodoComplete === 'undefined' && typeof window.toggleTodoComplete === 'function') {
  var toggleTodoComplete = window.toggleTodoComplete;
}
if (typeof jumpToTodoStep === 'undefined' && typeof window.jumpToTodoStep === 'function') {
  var jumpToTodoStep = window.jumpToTodoStep;
}

// ==========================================
// 5. INTERACTIVE ACTION HANDLERS
// ==========================================

// Single-Material NDT Inspection Report PDF Generation (Matching FOR NDT R0.docx UT & MPI Formats + Attached Photos)
function generateInspectionReportPDF(jobId, itemIdx = 0, stageKey = 'ut_inspection') {
  const job = erpState.jobs.find(j => j.id === jobId) || erpState.jobs[0];
  const activeKey = isNdtInspectionStage(stageKey) ? stageKey : 'ut_inspection';
  const methodMeta = getNdtMethodMeta(activeKey);
  const isUt = activeKey === 'ut_inspection';
  const meta = getNdtReportMeta(job, activeKey);
  const title = document.getElementById('modalTitle');
  const body = document.getElementById('modalBody');
  const footer = document.getElementById('modalFooter');
  const items = getJobReceivedMaterials(job);
  const safeIdx = (typeof itemIdx === 'number' && items[itemIdx]) ? itemIdx : 0;
  const item = items[safeIdx] || { name: job.equipment, serialNo: job.serialNumber || job.serialNo, model: job.model, qty: '1', uom: 'EA' };
  const itemState = getItemStageState(item, activeKey);
  const resultText = (itemState.remark && itemState.remark.trim()) ? itemState.remark : meta.resultSummary;

  title.textContent = `${isUt ? 'Ultrasonic Thickness Gauging Report' : 'Rig Equipment Inspection Report (' + methodMeta.code + ')'} - ${item.name || 'Material'}`;

  const commonHeaderHTML = `
    <div style="background:#d9dde2; color:#111827; text-align:center; font-weight:800; font-size:13px; padding:6px; border:1px solid #334155; letter-spacing:0.5px;">
      ${isUt ? 'ULTRASONIC THICKNESS GAUGING INSPECTION REPORT' : 'RIG EQUIPMENT INSPECTION REPORT'}
    </div>
    <table style="width:100%; border-collapse:collapse; font-size:11px; margin-top:6px;">
      <tr>
        <td style="width:16%; padding:3px 6px; color:#334155;">Customer:</td>
        <td style="width:34%; padding:3px 6px; font-weight:700; border-bottom:1px solid #94a3b8;">${job.customer}</td>
        <td style="width:16%; padding:3px 6px; color:#334155; text-align:right;">Date:</td>
        <td style="width:34%; padding:3px 6px; font-weight:700; border-bottom:1px solid #94a3b8; text-align:center;">${meta.reportDate}</td>
      </tr>
      <tr>
        <td style="padding:3px 6px; color:#334155;">Rig:</td>
        <td style="padding:3px 6px; font-weight:700; border-bottom:1px solid #94a3b8;">${meta.rig}</td>
        <td style="padding:3px 6px; color:#334155; text-align:right;">Report No:</td>
        <td style="padding:3px 6px; font-weight:700; border-bottom:1px solid #94a3b8; text-align:center;">${meta.reportNo}-${safeIdx + 1}</td>
      </tr>
      <tr>
        <td style="padding:3px 6px; color:#334155;">Location:</td>
        <td style="padding:3px 6px; font-weight:700; border-bottom:1px solid #94a3b8;">${meta.location}</td>
        <td style="padding:3px 6px; color:#334155; text-align:right;">Job Order No:</td>
        <td style="padding:3px 6px; font-weight:700; border-bottom:1px solid #94a3b8; text-align:center;">${meta.jobOrderNo}</td>
      </tr>
      <tr>
        <td></td><td></td>
        <td style="padding:3px 6px; color:#334155; text-align:right;">Customer PO:</td>
        <td style="padding:3px 6px; font-weight:700; border-bottom:1px solid #94a3b8; text-align:center;">${meta.customerPo}</td>
      </tr>
    </table>
  `;

  let bodySpecificHTML = '';
  if (isUt) {
    const utRows = getUtThicknessRows(job, safeIdx);
    bodySpecificHTML = `
      <div style="background:#d9dde2; color:#111827; text-align:center; font-weight:800; font-size:11.5px; padding:4px; border:1px solid #334155; margin-top:8px;">TECHNICAL DETAILS</div>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px; padding:8px 4px; font-size:10.5px;">
        <div>
          <div style="display:flex; gap:12px; align-items:center; margin-bottom:8px;">
            <div style="font-weight:700;">Gauging Position:</div>
            <div style="border:1.5px dashed #334155; border-radius:50%; width:46px; height:46px; display:flex; align-items:center; justify-content:center; font-size:9px; font-weight:700; position:relative;">
              <span style="position:absolute; top:-12px;">A</span>
              <span style="position:absolute; right:-11px;">B</span>
              <span style="position:absolute; bottom:-12px;">C</span>
              <span style="position:absolute; left:-11px;">D</span>
              +
            </div>
            <div style="font-size:9.5px; line-height:1.35;">
              <div>A: 12'O CLOCK / FORWARD</div>
              <div>B: 3'O CLOCK / STBD</div>
              <div>C: 6'O CLOCK / AFT</div>
              <div>D: 9'O CLOCK / PORT</div>
              <div>TOP / BOTTOM</div>
            </div>
          </div>
          <div><strong>Type of Probe Used:</strong> ${meta.probeType}</div>
          <div style="margin-top:4px;"><strong>Probe Model:</strong> ${meta.probeModel}</div>
        </div>
        <div>
          <div><strong>Inspection Standard:</strong> ${meta.std}</div>
          <div style="margin-top:3px;"><strong>Inspection Category:</strong> ${meta.cat}</div>
          <div style="margin-top:3px;"><strong>Acceptance Standards:</strong> ${meta.accStd}</div>
          <div style="margin-top:3px;"><strong>OEM/Client Procedure No:</strong> ${meta.procNo}</div>
          <table style="width:100%; border-collapse:collapse; font-size:10px; margin-top:6px; border:1px solid #334155;">
            <tr style="background:#d9dde2; font-weight:700; text-align:center;">
              <th style="border:1px solid #334155; padding:2px;">Item</th>
              <th style="border:1px solid #334155; padding:2px;">Make</th>
              <th style="border:1px solid #334155; padding:2px;">S/N</th>
              <th style="border:1px solid #334155; padding:2px;">Cal: Due</th>
            </tr>
            <tr style="text-align:center;">
              <td style="border:1px solid #334155; padding:2px;">${meta.eqItem}</td>
              <td style="border:1px solid #334155; padding:2px;">${meta.eqMake}</td>
              <td style="border:1px solid #334155; padding:2px;">${meta.eqSn}</td>
              <td style="border:1px solid #334155; padding:2px;">${meta.eqCalDue}</td>
            </tr>
          </table>
        </div>
      </div>

      <table style="width:100%; border-collapse:collapse; font-size:11px; margin-top:4px; border:1px solid #334155;">
        <tr>
          <td style="background:#d9dde2; font-weight:700; padding:4px 6px; border:1px solid #334155; width:18%;">ITEM DESCRIPTION:</td>
          <td style="padding:4px 6px; font-weight:700; border:1px solid #334155; width:38%; text-align:center;">${item.name || job.equipment}</td>
          <td style="background:#d9dde2; font-weight:700; padding:4px 6px; border:1px solid #334155; width:18%;">IDENTIFICATION No.</td>
          <td style="padding:4px 6px; font-weight:700; border:1px solid #334155; text-align:center; font-family:monospace;">${item.serialNo || 'AI-D2104124015'}</td>
        </tr>
      </table>

      <table style="width:100%; border-collapse:collapse; font-size:10px; margin-top:4px; border:1px solid #334155; text-align:center;">
        <thead>
          <tr style="background:#f1f5f9;">
            <th rowspan="2" style="border:1px solid #334155; padding:3px;">Item</th>
            <th rowspan="2" style="border:1px solid #334155; padding:3px;">Gauged Location</th>
            <th colspan="6" style="border:1px solid #334155; padding:3px;">Thickness at Position</th>
            <th rowspan="2" style="border:1px solid #334155; padding:3px;">Min Thick. Measured</th>
            <th rowspan="2" style="border:1px solid #334155; padding:3px;">Original Thickness</th>
            <th rowspan="2" style="border:1px solid #334155; padding:3px;">Diminution</th>
            <th rowspan="2" style="border:1px solid #334155; padding:3px;">% Dim</th>
            <th rowspan="2" style="border:1px solid #334155; padding:3px;">Comment</th>
          </tr>
          <tr style="background:#f1f5f9;">
            <th style="border:1px solid #334155; padding:2px;">A</th>
            <th style="border:1px solid #334155; padding:2px;">B</th>
            <th style="border:1px solid #334155; padding:2px;">C</th>
            <th style="border:1px solid #334155; padding:2px;">D</th>
            <th style="border:1px solid #334155; padding:2px;">TOP</th>
            <th style="border:1px solid #334155; padding:2px;">BOTTOM</th>
          </tr>
        </thead>
        <tbody>
          ${utRows.map((r, rIdx) => `
            <tr>
              ${rIdx === 0 ? `<td rowspan="${utRows.length}" style="border:1px solid #334155; padding:3px; font-weight:700;">${item.serialNo || 'ITEM'}</td>` : ''}
              <td style="border:1px solid #334155; padding:3px;">${r.loc}</td>
              <td style="border:1px solid #334155; padding:3px;">${r.a}</td>
              <td style="border:1px solid #334155; padding:3px;">${r.b}</td>
              <td style="border:1px solid #334155; padding:3px;">${r.c}</td>
              <td style="border:1px solid #334155; padding:3px;">${r.d}</td>
              <td style="border:1px solid #334155; padding:3px;">${r.top}</td>
              <td style="border:1px solid #334155; padding:3px;">${r.bottom}</td>
              <td style="border:1px solid #334155; padding:3px; font-weight:700;">${r.minT}</td>
              <td style="border:1px solid #334155; padding:3px;">${r.origT}</td>
              <td style="border:1px solid #334155; padding:3px;">${r.dim}</td>
              <td style="border:1px solid #334155; padding:3px;">${r.pctDim}</td>
              <td style="border:1px solid #334155; padding:3px; font-style:italic;">${r.comment}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
      ${renderReportProofingPicturesHTML(job, `ut_inspection_item_${safeIdx}`)}
    `;
  } else {
    const rigRows = getRigInspectionRows(job, safeIdx, activeKey);
    bodySpecificHTML = `
      <div style="background:#d9dde2; color:#111827; text-align:center; font-weight:800; font-size:11.5px; padding:4px; border:1px solid #334155; margin-top:8px;">TECHNICAL DETAILS</div>
      <div style="display:grid; grid-template-columns:1fr 1.2fr; gap:12px; padding:8px 0; font-size:10.5px;">
        <table style="width:100%; border-collapse:collapse; border:1px solid #334155;">
          <tr style="background:#d9dde2;"><th colspan="2" style="padding:3px; border:1px solid #334155;">Type of Inspection</th></tr>
          <tr><td style="padding:2px 6px; border:1px solid #334155;">Magnetic Particle Inspection:</td><td style="text-align:center; border:1px solid #334155;">${methodMeta.code === 'MPI' ? '☑' : '☐'}</td></tr>
          <tr><td style="padding:2px 6px; border:1px solid #334155;">Dimensional Inspection:</td><td style="text-align:center; border:1px solid #334155;">☐</td></tr>
          <tr><td style="padding:2px 6px; border:1px solid #334155;">Visual Inspection:</td><td style="text-align:center; border:1px solid #334155;">☑</td></tr>
          <tr><td style="padding:2px 6px; border:1px solid #334155;">Others (${methodMeta.code}):</td><td style="text-align:center; border:1px solid #334155;">${methodMeta.code !== 'MPI' ? '☑' : '☐'}</td></tr>
        </table>
        <table style="width:100%; border-collapse:collapse; border:1px solid #334155;">
          <tr><td style="padding:3px 6px; border:1px solid #334155; background:#f1f5f9; font-weight:700;">Inspection Standards:</td><td style="padding:3px 6px; border:1px solid #334155;">${meta.std}</td></tr>
          <tr><td style="padding:3px 6px; border:1px solid #334155; background:#f1f5f9; font-weight:700;">Inspection Category:</td><td style="padding:3px 6px; border:1px solid #334155;">${meta.cat}</td></tr>
          <tr><td style="padding:3px 6px; border:1px solid #334155; background:#f1f5f9; font-weight:700;">Acceptance Standards:</td><td style="padding:3px 6px; border:1px solid #334155;">${meta.accStd}</td></tr>
          <tr><td style="padding:3px 6px; border:1px solid #334155; background:#f1f5f9; font-weight:700;">OEM/Client Procedure No:</td><td style="padding:3px 6px; border:1px solid #334155;">${meta.procNo}</td></tr>
        </table>
      </div>

      <div style="display:grid; grid-template-columns:1fr 1.2fr; gap:8px; font-size:10px; margin-bottom:6px;">
        <table style="width:100%; border-collapse:collapse; border:1px solid #334155; text-align:center;">
          <tr style="background:#d9dde2;"><th colspan="4" style="padding:3px; border:1px solid #334155;">EQUIPMENTS</th></tr>
          <tr style="background:#f1f5f9;"><th style="border:1px solid #334155;">Item</th><th style="border:1px solid #334155;">Make</th><th style="border:1px solid #334155;">S/N</th><th style="border:1px solid #334155;">Cal: Due</th></tr>
          <tr><td style="border:1px solid #334155; padding:2px;">${meta.eqItem}</td><td style="border:1px solid #334155; padding:2px;">${meta.eqMake}</td><td style="border:1px solid #334155; padding:2px;">${meta.eqSn}</td><td style="border:1px solid #334155; padding:2px;">${meta.eqCalDue}</td></tr>
        </table>
        <table style="width:100%; border-collapse:collapse; border:1px solid #334155; text-align:center;">
          <tr style="background:#d9dde2;"><th colspan="4" style="padding:3px; border:1px solid #334155;">CONSUMABLES</th></tr>
          <tr style="background:#f1f5f9;"><th style="border:1px solid #334155;">Item</th><th style="border:1px solid #334155;">Make</th><th style="border:1px solid #334155;">Batch No</th><th style="border:1px solid #334155;">Expiry Date</th></tr>
          <tr><td style="border:1px solid #334155; padding:2px;">White Contrast Paint</td><td style="border:1px solid #334155; padding:2px;">${meta.consPaintMake}</td><td style="border:1px solid #334155; padding:2px;">${meta.consPaintBatch}</td><td style="border:1px solid #334155; padding:2px;">${meta.consPaintExp}</td></tr>
          <tr><td style="border:1px solid #334155; padding:2px;">Black Magnetic Ink</td><td style="border:1px solid #334155; padding:2px;">${meta.consInkMake}</td><td style="border:1px solid #334155; padding:2px;">${meta.consInkBatch}</td><td style="border:1px solid #334155; padding:2px;">${meta.consInkExp}</td></tr>
        </table>
      </div>

      <table style="width:100%; border-collapse:collapse; font-size:10.5px; border:1px solid #334155; margin-bottom:8px;">
        <tr>
          <td style="background:#f1f5f9; font-weight:700; padding:3px 6px; border:1px solid #334155; width:15%;">MFI:</td>
          <td style="padding:3px 6px; border:1px solid #334155; width:35%;">${meta.mfi}</td>
          <td style="background:#f1f5f9; font-weight:700; padding:3px 6px; border:1px solid #334155; width:20%;">Surface Condition:</td>
          <td style="padding:3px 6px; border:1px solid #334155;">${meta.surfaceCond}</td>
        </tr>
        <tr>
          <td style="background:#d9dde2; font-weight:700; padding:3px 6px; border:1px solid #334155;">Inspection Technique:</td>
          <td colspan="3" style="padding:3px 6px; border:1px solid #334155;">${meta.technique}</td>
        </tr>
        <tr>
          <td style="background:#d9dde2; font-weight:700; padding:3px 6px; border:1px solid #334155;">Inspected Areas:</td>
          <td colspan="3" style="padding:3px 6px; border:1px solid #334155;">${meta.inspectedAreas}</td>
        </tr>
      </table>

      <table style="width:100%; border-collapse:collapse; font-size:11px; margin-bottom:8px; border:1px solid #334155;">
        <tr>
          <td style="background:#d9dde2; font-weight:700; padding:4px 6px; border:1px solid #334155; width:18%;">ITEM DESCRIPTION:</td>
          <td style="padding:4px 6px; font-weight:700; border:1px solid #334155; width:38%; text-align:center;">${item.name || job.equipment}</td>
          <td style="background:#d9dde2; font-weight:700; padding:4px 6px; border:1px solid #334155; width:18%;">IDENTIFICATION No.</td>
          <td style="padding:4px 6px; font-weight:700; border:1px solid #334155; text-align:center; font-family:monospace;">${item.serialNo || 'AI-D2107195017'}</td>
        </tr>
      </table>

      <table style="width:100%; border-collapse:collapse; font-size:10.5px; border:1px solid #334155; margin-bottom:8px;">
        <thead>
          <tr style="background:#f1f5f9;">
            <th style="padding:4px; border:1px solid #334155;">Data</th>
            <th style="padding:4px; border:1px solid #334155;">Measured Value</th>
            <th style="padding:4px; border:1px solid #334155;">Acceptance Limit (Min / Max)</th>
            <th style="padding:4px; border:1px solid #334155;">Result / Comment (Dimensional Insp)</th>
          </tr>
        </thead>
        <tbody>
          ${rigRows.map(r => `
            <tr>
              <td style="padding:4px; border:1px solid #334155;">${r.data}</td>
              <td style="padding:4px; border:1px solid #334155; text-align:center;">${r.measured}</td>
              <td style="padding:4px; border:1px solid #334155; text-align:center;">${r.limit}</td>
              <td style="padding:4px; border:1px solid #334155; text-align:center;">${r.result}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
      ${renderReportProofingPicturesHTML(job, `${activeKey}_item_${safeIdx}`)}
    `;
  }

  body.innerHTML = `
    <div style="background: #ffffff; color: #0f172a; padding: 20px; border-radius: 6px; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;">
      ${commonHeaderHTML}
      ${bodySpecificHTML}
      <div style="margin-top: 10px; font-size: 11px; border: 1px solid #334155; padding: 8px; background: #f8fafc;">
        <strong>INSPECTION RESULT / COMMENTS:</strong> ${resultText}
      </div>
      <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-top: 16px; padding-top: 10px; border-top: 1px solid #cbd5e1; font-size: 10.5px;">
        <div>
          <div><strong>Customer Name:</strong> ${meta.customerSignName}</div>
          <div><strong>Position:</strong> ${meta.customerPosition}</div>
        </div>
        <div style="text-align: center;">
          <div style="font-family: 'Great Vibes', cursive; font-size: 22px; color: #0284c7;">Raj Kumar</div>
          <div><strong>Inspected By:</strong> Raj Kumar (Inspector)</div>
        </div>
        <div style="text-align: center;">
          <div style="font-family: 'Great Vibes', cursive; font-size: 22px; color: #0284c7;">David Miller</div>
          <div><strong>Reviewed By:</strong> David Miller (QA/QC Supervisor)</div>
        </div>
      </div>
    </div>
  `;

  footer.innerHTML = `
    <button class="quick-action-btn btn-outline" onclick="closeModal()">Close Preview</button>
    <button class="quick-action-btn btn-primary" onclick="window.print(); showToast('Printing Official Inspection PDF (IIR-2026-088.pdf)...', 'success');">
      <span>💾</span> Print / Save PDF
    </button>
  `;

  openModal();
}

// Costing Email Dispatch to Sales Person (Red Button in Sheet 2.2)
function sendCostingEmailToSales(jobId) {
  const job = erpState.jobs.find(j => j.id === jobId) || erpState.jobs[0];

  if (job && job.enquiryId && erpState.enquiries) {
    const enq = erpState.enquiries.find(e => e.id === job.enquiryId);
    if (enq && enq.status !== 'Converted to Job') {
      enq.status = 'Costing Sent to Sales';
    }
  }

  if (typeof pushWorkflowEvent === 'function') {
    pushWorkflowEvent({
      targetRole: 'sales',
      title: `Repair Costing Approved & Dispatched: Job #${job.id}`,
      desc: `Total selling price transmitted to Sales Person (${job.salesPerson || 'Alex Turner'}) for customer quotation.`,
      type: 'success',
      tab: 'sales',
      jobRef: job.id,
      todoTitle: `Generate Quotation for ${job.id}`,
      todoSubtitle: `Costing received from Workshop Manager. Prepare & send quote to ${job.customer}.`,
      todoPriority: 'High'
    });
  } else {
    saveERPData(erpState);
    updateTopbarNotifications();
  }

  showToast(`Cost estimation for Job #${job.id} transmitted via email to Sales Person (${job.salesPerson || 'David Miller'})!`, 'success');
}

// Digital Signature Authentication Modal
function openDigitalSignModal(signerRole, stepKey) {
  const title = document.getElementById('modalTitle');
  const body = document.getElementById('modalBody');
  const footer = document.getElementById('modalFooter');

  title.textContent = `Authenticated Electronic Signature`;
  body.innerHTML = `
    <div style="padding: 10px 0;">
      <p style="font-size: 13px; color: var(--text-muted); margin-bottom: 16px;">
        To apply your certified cryptographic electronic signature to this record, please confirm your employee credentials:
      </p>

      <div style="display: flex; flex-direction: column; gap: 12px;">
        <div>
          <label style="font-size: 11px; color: #64748b; text-transform: uppercase; font-weight: 700;">Employee ID / Username:</label>
          <input type="text" class="erp-input" value="${erpState.currentUser ? erpState.currentUser.id : 'EMP-WM-002'}" readonly style="width: 100%; margin-top: 4px;" />
        </div>

        <div>
          <label style="font-size: 11px; color: #64748b; text-transform: uppercase; font-weight: 700;">Authorizing Signer:</label>
          <input type="text" class="erp-input" value="${erpState.currentUser ? erpState.currentUser.name : 'David Miller'}" readonly style="width: 100%; margin-top: 4px;" />
        </div>

        <div>
          <label style="font-size: 11px; color: #64748b; text-transform: uppercase; font-weight: 700;">Security PIN / Password:</label>
          <input type="password" id="digitalSignPin" class="erp-input" placeholder="Enter PIN (Demo: 1234)" value="1234" style="width: 100%; margin-top: 4px;" />
        </div>
      </div>
    </div>
  `;

  footer.innerHTML = `
    <button class="quick-action-btn btn-outline" onclick="closeModal()">Cancel</button>
    <button class="quick-action-btn btn-success" onclick="confirmDigitalSignature('${signerRole}', '${stepKey}')">
      <span>🔒</span> Authenticate & Sign
    </button>
  `;

  openModal();
}

function confirmDigitalSignature(signerRole, stepKey) {
  const job = erpState.jobs.find(j => j.id === (selectedOpJobId || 'J000248')) || erpState.jobs[0];
  if (job) {
    job.inspectionSigned = true;
    saveERPData(erpState);
  }
  closeModal();
  renderCurrentTab();
  showToast('Electronic cryptographic signature validated and stamped!', 'success');
}

// Modal for Creating New Job Card (Matching Video Demonstration)
function openNewJobCardModal() {
  const title = document.getElementById('modalTitle');
  const body = document.getElementById('modalBody');
  const footer = document.getElementById('modalFooter');

  title.textContent = `Create New Service Job Card (Workshop Service Desk)`;
  body.innerHTML = `
    <form id="newJobCardForm" onsubmit="saveNewJobCard(event)" style="font-size: 13px;">
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 14px;">
        <div>
          <label style="display: block; font-size: 11px; color: #94a3b8; text-transform: uppercase; font-weight: 700; letter-spacing: 0.5px; margin-bottom: 6px;">Customer Name:</label>
          <select id="newJobCustomer" class="erp-select" style="width: 100%;" required>
            <option value="ABC Mining Corp">ABC Mining Corp</option>
            <option value="Petro Energy LLC">Petro Energy LLC</option>
            <option value="Gulf Power Station">Gulf Power Station</option>
            <option value="Marine Offshore Heavy">Marine Offshore Heavy</option>
          </select>
        </div>

        <div>
          <label style="display: block; font-size: 11px; color: #94a3b8; text-transform: uppercase; font-weight: 700; letter-spacing: 0.5px; margin-bottom: 6px;">Equipment Type & Description:</label>
          <input type="text" id="newJobEquip" class="erp-input" value="Hydraulic Cylinder Overhaul" style="width: 100%;" required />
        </div>
      </div>

      <!-- Mechanical Dimensions from Video (Bore, Rod, Stroke, Pressure) -->
      <div style="background: rgba(6, 182, 212, 0.05); border: 1px solid rgba(6, 182, 212, 0.25); border-radius: 8px; padding: 14px; margin-bottom: 14px;">
        <div style="display: flex; align-items: center; gap: 6px; margin-bottom: 8px;">
          <span style="font-size: 11px; color: #234e4b; text-transform: uppercase; font-weight: 700; letter-spacing: 0.5px;">⚙️ Mechanical Specifications (Video Parameters):</span>
        </div>
        <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px;">
          <div>
            <label style="display: block; font-size: 10px; color: #94a3b8; font-weight: 600; margin-bottom: 4px;">Bore (mm):</label>
            <input type="text" id="newJobBore" class="erp-input" value="180 mm" style="width: 100%;" required />
          </div>
          <div>
            <label style="display: block; font-size: 10px; color: #94a3b8; font-weight: 600; margin-bottom: 4px;">Rod (mm):</label>
            <input type="text" id="newJobRod" class="erp-input" value="80 mm" style="width: 100%;" required />
          </div>
          <div>
            <label style="display: block; font-size: 10px; color: #94a3b8; font-weight: 600; margin-bottom: 4px;">Stroke (mm):</label>
            <input type="text" id="newJobStroke" class="erp-input" value="1,200 mm" style="width: 100%;" required />
          </div>
          <div>
            <label style="display: block; font-size: 10px; color: #94a3b8; font-weight: 600; margin-bottom: 4px;">Test Bar:</label>
            <input type="text" id="newJobPressure" class="erp-input" value="310 Bar" style="width: 100%;" required />
          </div>
        </div>
      </div>

      <!-- Problem & Seal Kit from Video -->
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 14px;">
        <div>
          <label style="display: block; font-size: 11px; color: #94a3b8; text-transform: uppercase; font-weight: 700; letter-spacing: 0.5px; margin-bottom: 6px;">Problem Description:</label>
          <input type="text" id="newJobProblem" class="erp-input" value="Received for repair & seal replacement" style="width: 100%;" required />
        </div>

        <div>
          <label style="display: block; font-size: 11px; color: #94a3b8; text-transform: uppercase; font-weight: 700; letter-spacing: 0.5px; margin-bottom: 6px;">Seal Kit Requirement:</label>
          <select id="newJobSealKit" class="erp-select" style="width: 100%;">
            <option value="Need new (Viton heavy-duty)">Need new (Viton heavy-duty)</option>
            <option value="Customer Supplied">Customer Supplied</option>
            <option value="Standard NBR Kit">Standard NBR Kit</option>
          </select>
        </div>
      </div>

      <!-- Labour Charge -->
      <div style="margin-bottom: 14px;">
        <label style="display: block; font-size: 11px; color: #94a3b8; text-transform: uppercase; font-weight: 700; letter-spacing: 0.5px; margin-bottom: 6px;">Estimated Labour Charge ($):</label>
        <input type="text" id="newJobLabour" class="erp-input" value="$1,530.00" style="width: 100%;" />
      </div>

      <!-- Parts from Stock Picker (from Video) -->
      <div style="background: rgba(16, 185, 129, 0.04); border: 1px solid rgba(16, 185, 129, 0.25); border-radius: 8px; padding: 14px; margin-bottom: 14px;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
          <span style="font-size: 11px; color: #34d399; text-transform: uppercase; font-weight: 700; letter-spacing: 0.5px;">📦 Add Parts From Warehouse Stock:</span>
          <button type="button" class="quick-action-btn btn-outline" style="padding: 4px 10px; font-size: 11px; border-color: rgba(16, 185, 129, 0.4); color: #34d399;" onclick="addPartRowToNewJob()">
            + Add Stock Item
          </button>
        </div>
        <div id="newJobPartsList">
          <div class="part-item-row" style="display: flex; gap: 8px; margin-bottom: 6px;">
            <select class="erp-select" style="flex: 1;">
              ${(erpState.inventory || []).map(inv => {
    const qty = inv.stockQty !== undefined ? inv.stockQty : (inv.stock !== undefined ? inv.stock : 0);
    return `<option value="${inv.name}">${inv.code} - ${inv.name} (Stock: ${qty} ${inv.uom})</option>`;
  }).join('')}
            </select>
            <input type="text" class="erp-input" placeholder="Qty" value="1 Set" style="width: 90px; text-align: center;" />
          </div>
        </div>
      </div>
    </form>
  `;

  footer.innerHTML = `
    <button class="quick-action-btn btn-outline" onclick="closeModal()">Cancel</button>
    <button class="quick-action-btn btn-primary" style="background: linear-gradient(135deg, #0284c7 0%, #06b6d4 100%); border: none; color: #fff; padding: 8px 18px; font-weight: 600; display: inline-flex; align-items: center; gap: 6px; box-shadow: 0 4px 12px rgba(6, 182, 212, 0.3);" onclick="document.getElementById('newJobCardForm').requestSubmit()">
      <span>💾</span> Create Service Job Card
    </button>
  `;

  openModal();
}

function addPartRowToNewJob() {
  const container = document.getElementById('newJobPartsList');
  if (!container) return;
  const div = document.createElement('div');
  div.className = 'part-item-row';
  div.style.cssText = 'display: flex; gap: 8px; margin-bottom: 6px;';
  div.innerHTML = `
    <select class="erp-select" style="flex: 1;">
      ${(erpState.inventory || []).map(inv => {
    const qty = inv.stockQty !== undefined ? inv.stockQty : (inv.stock !== undefined ? inv.stock : 0);
    return `<option value="${inv.name}">${inv.code} - ${inv.name} (Stock: ${qty} ${inv.uom})</option>`;
  }).join('')}
    </select>
    <input type="text" class="erp-input" placeholder="Qty" value="1 Pc" style="width: 90px; text-align: center;" />
    <button type="button" class="btn-icon" onclick="this.parentElement.remove()" style="color: #ef4444; border: 1px solid rgba(239, 68, 68, 0.3); border-radius: 4px; padding: 4px 8px; background: rgba(239, 68, 68, 0.1);" title="Remove Item">✕</button>
  `;
  container.appendChild(div);
}

function saveNewJobCard(e) {
  e.preventDefault();
  const nextId = `J000${249 + (erpState.jobs ? erpState.jobs.length : 0)}`;
  const cust = document.getElementById('newJobCustomer').value;
  const equip = document.getElementById('newJobEquip').value;
  const bore = document.getElementById('newJobBore').value;
  const rod = document.getElementById('newJobRod').value;
  const stroke = document.getElementById('newJobStroke').value;
  const pressure = document.getElementById('newJobPressure').value;
  const problem = document.getElementById('newJobProblem').value;
  const sealKit = document.getElementById('newJobSealKit').value;
  const labour = document.getElementById('newJobLabour').value;

  const newJob = {
    id: nextId,
    customer: cust,
    equipment: equip,
    model: 'HD-Custom',
    serialNo: `SN-${Date.now().toString().slice(-6)}`,
    serialNumber: `SN-${Date.now().toString().slice(-6)}`,
    status: 'In Progress',
    stage: 'Received',
    leadTechnician: 'Raj Kumar',
    technician: 'Raj Kumar',
    date: '28-Nov-2026',
    targetDate: '30-Nov-2026',
    bore: bore,
    rod: rod,
    stroke: stroke,
    testPressure: pressure,
    problem: problem,
    sealKit: sealKit,
    labourCharge: labour,
    partsUsed: [
      { name: 'Parker PVP Viton Seal Kit', qty: '1 Kit' },
      { name: 'FAG High-Load Shaft Bearing', qty: '2 Pcs' }
    ]
  };

  erpState.jobs.unshift(newJob);
  selectedOpJobId = nextId;
  erpState.selectedOpJobId = nextId;
  saveERPData(erpState);
  closeModal();
  renderCurrentTab();
  showToast(`Job Card #${nextId} created successfully!`, 'success');
}

// ==========================================
// 6. VIDEO 2 FLOW: STAGE REPORTS & SIGN OFF
// ==========================================
function openStageReportModal(stageKey, jobId) {
  if (stageKey === 'cost_estimations') {
    return openCostEstimationReportModal(jobId);
  }
  const job = erpState.jobs.find(j => j.id === jobId) || erpState.jobs[0];
  const title = document.getElementById('modalTitle');
  const body = document.getElementById('modalBody');
  const footer = document.getElementById('modalFooter');

  const stageNames = {
    receiving: 'Receiving',
    dismantling: 'Dismantling',
    cleaning: 'Cleaning',
    initial_inspection: 'Inspection',
    cost_estimations: 'Repair & Costing',
    assign_job: 'Assign Job',
    assembly_checklist: 'Assembly',
    consume_spare: 'Consume Spare',
    test_report: 'Testing',
    third_party_certs: '3rd Party Certs',
    pre_dispatch: 'Pre-dispatch'
  };

  const stageTitle = stageNames[stageKey] || 'Stage';
  const materials = getJobReceivedMaterials(job);
  const activityStages = ['dismantling', 'cleaning', 'assembly_checklist', 'test_report', 'pre_dispatch'];
  const showUnitProgress = activityStages.includes(stageKey);
  const prog = showUnitProgress ? getStageUnitProgress(job, stageKey) : null;
  const remarksVal = stageKey === 'dismantling'
    ? (job.dismantlingRemarks || 'Piston rod scored at 450mm mark. Honing and new induction hardened rod required.')
    : (stageKey === 'initial_inspection'
      ? (job.inspectionRemarks || 'NDT penetrant testing completed.')
      : (job.technicianRemarks || 'Need approval'));

  title.textContent = `${stageTitle} Report Preview`;

  body.innerHTML = `
    <div class="clean-report-sheet">
      <div class="clean-report-title">
        <div>
          <div style="font-size: 19px; font-weight: 800; color: #0284c7;">${stageTitle} report</div>
          <div style="font-size: 11px; color: #64748b; font-weight: normal; margin-top: 2px;">NEXUS INDUSTRIAL SERVICE DESK ERP</div>
        </div>
        <div style="text-align: right; font-size: 11px; color: #475569; font-weight: normal;">
          Report ID: <strong>REP-${job.id}-${stageKey.toUpperCase()}</strong><br>
          Generated: 28-Nov-2026
        </div>
      </div>

      <table class="clean-report-table">
        <tbody>
          <tr>
            <td class="label-col">Enquiry / job</td>
            <td class="val-col" style="color: #0284c7;">${job.id} (${job.enquiryId || 'ENQ-2026-089'})</td>
          </tr>
          <tr>
            <td class="label-col">Customer</td>
            <td class="val-col">${job.customer} (${job.contactNumber || '5518'})</td>
          </tr>
          <tr>
            <td class="label-col">Equipment</td>
            <td class="val-col">${job.equipment} ${job.manufacturer || 'Parker Hannifin'} ${job.model || 'HC-350-D'}, serial ${job.serialNumber || job.serialNo || '2026-HC-8912'}</td>
          </tr>
          <tr>
            <td class="label-col">Complaint</td>
            <td class="val-col">${job.problem || 'Repair'}</td>
          </tr>
          <tr>
            <td class="label-col">Enquiry date</td>
            <td class="val-col">${job.date || '2026-11-27'}</td>
          </tr>
          <tr>
            <td class="label-col">Customer delivery note number</td>
            <td class="val-col">${job.customerDnNo || 'Thabk / DN-CRN-88219'}</td>
          </tr>
          <tr>
            <td class="label-col">Quantity received</td>
            <td class="val-col">${job.quantityReceived || '8 Units'}</td>
          </tr>
          <tr>
            <td class="label-col">Condition at receiving</td>
            <td class="val-col">${job.conditionAtReceiving || 'Right'}</td>
          </tr>
          <tr>
            <td class="label-col">Accessories received</td>
            <td class="val-col">${job.accessoriesReceived || 'Ghjjb / Port Plugs & Hardware'}</td>
          </tr>
          <tr>
            <td class="label-col">Missing or damaged accessories</td>
            <td class="val-col">${job.missingAccessories || '-NA-'}</td>
          </tr>
          <tr>
            <td class="label-col">Technician remarks</td>
            <td class="val-col">${remarksVal}</td>
          </tr>
          ${showUnitProgress && prog ? `
          <!-- Issue 9: Completed unit, In progress, Pending unit above Signature (Workshop Activities) -->
          <tr>
            <td class="label-col">Completed unit</td>
            <td class="val-col" style="color: #16a34a;">${prog.completed} <span style="font-size:11px; color:#64748b; font-weight:normal;">(Out of ${job.quantityReceived || '8 Units'} received)</span></td>
          </tr>
          <tr>
            <td class="label-col">In progress</td>
            <td class="val-col" style="color: #0284c7;">${prog.inProgress}</td>
          </tr>
          <tr>
            <td class="label-col">Pending unit</td>
            <td class="val-col" style="color: #d97706;">${prog.pending}</td>
          </tr>
          ` : ''}
          <tr>
            <td class="label-col">Signatures</td>
            <td class="val-col" style="color: #16a34a;">
              ✓ Signed: ${job[stageKey + 'Signer'] || 'Raj Kumar (Technician)'}, ${job[stageKey + 'SignedDate'] || '27 Nov 2026 at 10:28 AM'}.<br>
              <span style="color: #64748b; font-size: 11px;">Waiting for a different manager to approve.</span>
            </td>
          </tr>
        </tbody>
      </table>

      ${materials.length > 0 ? `
        <div style="margin-top: 12px;">
          <div style="font-size: 12px; font-weight: 800; color: #0f172a; margin-bottom: 6px;">RECEIVED MATERIALS / EQUIPMENT ITEMS (${materials.length}):</div>
          <table style="width: 100%; border-collapse: collapse; font-size: 11px; border: 1px solid #cbd5e1; margin-bottom: 12px;">
            <thead>
              <tr style="background: #f1f5f9;">
                <th style="padding: 5px; border: 1px solid #cbd5e1;">S.No</th>
                <th style="padding: 5px; border: 1px solid #cbd5e1;">Material / Equipment</th>
                <th style="padding: 5px; border: 1px solid #cbd5e1;">Serial / Part No</th>
                <th style="padding: 5px; border: 1px solid #cbd5e1;">Qty / UOM</th>
              </tr>
            </thead>
            <tbody>
              ${materials.map((m, idx) => `
                <tr>
                  <td style="padding: 5px; border: 1px solid #cbd5e1; text-align:center;">${idx + 1}</td>
                  <td style="padding: 5px; border: 1px solid #cbd5e1; font-weight:600;">${m.name || 'Material #' + (idx + 1)}</td>
                  <td style="padding: 5px; border: 1px solid #cbd5e1; font-family:monospace;">${m.serialNo || '-'}</td>
                  <td style="padding: 5px; border: 1px solid #cbd5e1; text-align:center;">${m.qty || '1'} ${m.uom || 'EA'}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      ` : ''}

      <!-- Issue 14: Attached Proofing Pictures in all reports -->
      ${renderReportProofingPicturesHTML(job, stageKey)}
    </div>
  `;

  footer.innerHTML = `
    <button class="quick-action-btn btn-outline" onclick="closeModal()">Close</button>
    <button class="quick-action-btn btn-primary" onclick="window.print(); showToast('Printing or saving PDF (${stageTitle}_Report_${job.id}.pdf)...', 'success');">
      <span>🖨️</span> Print or save as PDF
    </button>
  `;

  openModal();
}

function openFullJobReportModal(jobId) {
  const job = erpState.jobs.find(j => j.id === jobId) || erpState.jobs[0];
  const title = document.getElementById('modalTitle');
  const body = document.getElementById('modalBody');
  const footer = document.getElementById('modalFooter');
  const materials = getJobReceivedMaterials(job);
  const observations = getInspectionObservations(job);
  const activitySummaries = NDT_METHOD_STAGES.map(m => ({
    key: m.id,
    label: m.fullTitle,
    prog: getStageUnitProgress(job, m.id)
  }));

  title.textContent = `Full Job Report - ${job.id}`;

  body.innerHTML = `
    <div class="clean-report-sheet">
      <div class="clean-report-title">
        <div>
          <div style="font-size: 20px; font-weight: 800; color: #0284c7;">NEXUS FULL JOB LIFECYCLE REPORT</div>
          <div style="font-size: 11px; color: #64748b; font-weight: normal; margin-top: 2px;">Comprehensive Technical & Overhaul Audit</div>
        </div>
        <div style="text-align: right; font-size: 11px; color: #475569; font-weight: normal;">
          Job No: <strong style="color: #0284c7;">${job.id}</strong><br>
          Enquiry: ${job.enquiryId || 'ENQ-2026-089'}
        </div>
      </div>

      <!-- Issue 6: Complete 10-field Job Header Details matching Image 2 -->
      <div style="margin-bottom: 16px; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 6px; padding: 14px;">
        <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px 18px; font-size: 12px;">
          <div>
            <div style="font-size: 10px; color: #64748b; text-transform: uppercase; font-weight: 700;">JOB/ENQUIRY NUMBER:</div>
            <div style="font-weight: 800; color: #0284c7;">${job.id} / ${job.enquiryId || 'ENQ-2026-089'}</div>
          </div>
          <div>
            <div style="font-size: 10px; color: #64748b; text-transform: uppercase; font-weight: 700;">RECEIVING DATE:</div>
            <div style="font-weight: 700; color: #0f172a;">${job.receivingDate || '24-Nov-2026 09:15 AM'}</div>
          </div>
          <div>
            <div style="font-size: 10px; color: #64748b; text-transform: uppercase; font-weight: 700;">CLIENT RECEIPT NO:</div>
            <div style="font-weight: 700; color: #0f172a;">${job.clientReceiptNo || job.receiptNo || 'CRN-88219'}</div>
          </div>
          <div>
            <div style="font-size: 10px; color: #64748b; text-transform: uppercase; font-weight: 700;">SALES PERSON:</div>
            <div style="font-weight: 700; color: #0f172a;">${job.salesPerson || job.salesperson || 'David Miller'}</div>
          </div>
          <div>
            <div style="font-size: 10px; color: #64748b; text-transform: uppercase; font-weight: 700;">CLIENT NAME:</div>
            <div style="font-weight: 700; color: #0f172a;">${job.customer}</div>
          </div>
          <div>
            <div style="font-size: 10px; color: #64748b; text-transform: uppercase; font-weight: 700;">CLIENT REFERENCE:</div>
            <div style="font-weight: 700; color: #0f172a;">${job.clientReference || 'PO-REF-2026-991'}</div>
          </div>
          <div>
            <div style="font-size: 10px; color: #64748b; text-transform: uppercase; font-weight: 700;">JOB DESCRIPTION:</div>
            <div style="font-weight: 700; color: #0f172a;">${job.equipment} Overhaul & Precision Honing</div>
          </div>
          <div>
            <div style="font-size: 10px; color: #64748b; text-transform: uppercase; font-weight: 700;">SCOPE:</div>
            <div style="font-weight: 700; color: #0f172a;">${job.scope || 'Complete overhaul, barrel hone, hard chrome rod replacement, Viton seal kit, 350-bar hydro test.'}</div>
          </div>
          <div>
            <div style="font-size: 10px; color: #64748b; text-transform: uppercase; font-weight: 700;">JOB COMPLETION (TARGET):</div>
            <div style="font-weight: 700; color: #0f172a;">${job.targetDate || '02-Dec-2026 (Scheduled)'}</div>
          </div>
          <div>
            <div style="font-size: 10px; color: #64748b; text-transform: uppercase; font-weight: 700;">MANPOWER DETAILS:</div>
            <div style="font-weight: 700; color: #0f172a;">${job.manpowerDetails || '1 Lead Tech (Raj Kumar), 1 Lathe Machinist, 1 QA Inspector'}</div>
          </div>
        </div>
      </div>

      <!-- Received Customer Materials Table -->
      <div style="font-size: 13px; font-weight: 800; color: #0f172a; margin: 14px 0 6px; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px;">
        1. RECEIVED MATERIALS & EQUIPMENT DETAILS (${materials.length}):
      </div>
      <table style="width: 100%; border-collapse: collapse; font-size: 11px; margin-bottom: 14px; border: 1px solid #cbd5e1;">
        <thead>
          <tr style="background: #f1f5f9;">
            <th style="padding: 5px; border: 1px solid #cbd5e1;">S.No</th>
            <th style="padding: 5px; border: 1px solid #cbd5e1;">Material / Equipment</th>
            <th style="padding: 5px; border: 1px solid #cbd5e1;">Serial / Part No</th>
            <th style="padding: 5px; border: 1px solid #cbd5e1;">Model</th>
            <th style="padding: 5px; border: 1px solid #cbd5e1;">Qty / UOM</th>
          </tr>
        </thead>
        <tbody>
          ${materials.map((m, i) => `
            <tr>
              <td style="padding: 5px; border: 1px solid #cbd5e1; text-align:center;">${i + 1}</td>
              <td style="padding: 5px; border: 1px solid #cbd5e1; font-weight:600;">${m.name || 'Item #' + (i + 1)}</td>
              <td style="padding: 5px; border: 1px solid #cbd5e1; font-family:monospace;">${m.serialNo || '-'}</td>
              <td style="padding: 5px; border: 1px solid #cbd5e1;">${m.model || '-'}</td>
              <td style="padding: 5px; border: 1px solid #cbd5e1; text-align:center;">${m.qty || '1'} ${m.uom || 'EA'}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>

      <div style="font-size: 13px; font-weight: 800; color: #0f172a; margin: 14px 0 6px; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px;">
        2. NDT METHOD PROGRESSION SUMMARY:
      </div>
      <table class="clean-report-table">
        <tbody>
          ${NDT_METHOD_STAGES.map(m => {
            const done = getJobCompletedStages(job).has(m.id);
            const cnt = getStageItemSummaryCounts(job, m.id);
            return `<tr><td class="label-col">${m.icon} ${m.fullTitle}</td><td class="val-col">${done ? '<strong style="color:#16a34a;">✓ Completed</strong>' : '<strong style="color:#0284c7;">In Progress</strong>'} • ${cnt.total} Material(s) • ${cnt.passed + cnt.completed} Verified</td></tr>`;
          }).join('')}
        </tbody>
      </table>

      <!-- Live NDT Inspection Observations across all 5 methods -->
      <div style="font-size: 13px; font-weight: 800; color: #0f172a; margin: 14px 0 6px; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px;">
        3. NDT INSPECTION OBSERVATIONS &amp; RECOMMENDATIONS (UT, MPI, LPT, HT, RT):
      </div>
      <table style="width: 100%; border-collapse: collapse; font-size: 11px; margin-bottom: 14px; border: 1px solid #cbd5e1;">
        <thead>
          <tr style="background: #f1f5f9;">
            <th style="padding: 5px; border: 1px solid #cbd5e1;">Method</th>
            <th style="padding: 5px; border: 1px solid #cbd5e1;">Material / Component</th>
            <th style="padding: 5px; border: 1px solid #cbd5e1;">Findings / Observation</th>
            <th style="padding: 5px; border: 1px solid #cbd5e1;">Result / Recommendation</th>
          </tr>
        </thead>
        <tbody>
          ${NDT_METHOD_STAGES.map(m => {
            const methodObs = getItemObservations(job, 0, m.id);
            return methodObs.map(obs => `
              <tr>
                <td style="padding: 5px; border: 1px solid #cbd5e1; font-weight:700; text-align:center;">${m.code}</td>
                <td style="padding: 5px; border: 1px solid #cbd5e1; font-weight:600;">${obs.part}</td>
                <td style="padding: 5px; border: 1px solid #cbd5e1;">${obs.findings}</td>
                <td style="padding: 5px; border: 1px solid #cbd5e1; font-weight:700; color:${obs.recType === 'REPLACE' || obs.recType === 'REJECT' ? '#dc2626' : (obs.recType === 'REUSE' || obs.recType === 'ACCEPT' ? '#16a34a' : '#0284c7')};">${obs.recType}${obs.recDetail ? ` (${obs.recDetail})` : ''}</td>
              </tr>
            `).join('');
          }).join('')}
        </tbody>
      </table>

      <!-- Issue 14 & 18: Attached Proofing Pictures across all stages -->
      ${renderReportProofingPicturesHTML(job, null)}

      <!-- Issue 9: Activity Unit Progress Breakdown above Signature -->
      <div style="font-size: 13px; font-weight: 800; color: #0f172a; margin: 16px 0 6px; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px;">
        4. ACTIVITY UNIT PROGRESS (OUT OF ${job.quantityReceived || '8 UNITS'} RECEIVED):
      </div>
      <table style="width: 100%; border-collapse: collapse; font-size: 11px; margin-bottom: 14px; border: 1px solid #cbd5e1;">
        <thead>
          <tr style="background: #f1f5f9;">
            <th style="padding: 5px; border: 1px solid #cbd5e1; text-align:left;">Workshop Activity</th>
            <th style="padding: 5px; border: 1px solid #cbd5e1; text-align:center;">Completed Unit</th>
            <th style="padding: 5px; border: 1px solid #cbd5e1; text-align:center;">In Progress</th>
            <th style="padding: 5px; border: 1px solid #cbd5e1; text-align:center;">Pending Unit</th>
          </tr>
        </thead>
        <tbody>
          ${activitySummaries.map(a => `
            <tr>
              <td style="padding: 5px; border: 1px solid #cbd5e1; font-weight:700;">${a.label}</td>
              <td style="padding: 5px; border: 1px solid #cbd5e1; text-align:center; color:#16a34a; font-weight:700;">${a.prog.completed}</td>
              <td style="padding: 5px; border: 1px solid #cbd5e1; text-align:center; color:#0284c7; font-weight:700;">${a.prog.inProgress}</td>
              <td style="padding: 5px; border: 1px solid #cbd5e1; text-align:center; color:#d97706; font-weight:700;">${a.prog.pending}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>

      <div style="display: flex; justify-content: space-between; margin-top: 20px; padding-top: 12px; border-top: 1px solid #cbd5e1; font-size: 11px;">
        <div>Signed by Lead Technician: <strong>${job.leadTechnician || 'Raj Kumar'} (Emp #TK-802)</strong></div>
        <div>Approved by Workshop Manager: <strong>David Miller (Emp #WM-002)</strong></div>
      </div>
    </div>
  `;

  footer.innerHTML = `
    <button class="quick-action-btn btn-outline" onclick="closeModal()">Close</button>
    <button class="quick-action-btn btn-primary" onclick="window.print(); showToast('Downloading Full Job Lifecycle PDF...', 'success');">
      <span>🖨️</span> Print or save as PDF
    </button>
  `;

  openModal();
}

function signAndSubmitStage(stageKey, jobId) {
  const job = erpState.jobs.find(j => j.id === jobId) || erpState.jobs[0];
  const currentUser = erpState.currentUser ? erpState.currentUser.name : 'Raj Kumar';
  const currentRole = erpState.currentUser ? erpState.currentUser.roleKey : 'Technician';

  job[stageKey + 'Signed'] = true;
  job[stageKey + 'Signer'] = `${currentUser} (${currentRole})`;
  job[stageKey + 'SignedDate'] = new Date().toLocaleString();

  // Also mark corresponding stage pill as completed (green)
  const group = getActiveStageGroup(stageKey);
  if (group) {
    if (!Array.isArray(job.completedStages)) {
      job.completedStages = Array.from(getJobCompletedStages(job));
    }
    if (!job.completedStages.includes(group.id)) {
      job.completedStages.push(group.id);
    }
  }

  saveERPData(erpState);
  renderCurrentTab();
  showToast(`Stage '${stageKey}' signed by ${currentUser}! Stage marked completed.`, 'success');
}

function addPhotoToStage(stageKey, jobId) {
  const job = erpState.jobs.find(j => j.id === jobId) || erpState.jobs[0];
  const list = getStagePhotos(job, stageKey);

  const photoNames = [
    'Bore Surface Profilometer Scan',
    'Rod Gland Bushing Play',
    'Port Flange Thread Verification',
    'Ultrasonic Cleaning Finish',
    'Piston Seal Seating Check'
  ];
  const nextName = photoNames[list.length % photoNames.length];
  list.push({
    name: nextName,
    description: `Stage ${stageKey.replace(/_/g, ' ')} verification capture`,
    url: '',
    icon: '📷',
    timestamp: new Date().toLocaleString()
  });

  saveERPData(erpState);
  renderCurrentTab();
  showToast(`Photo added: "${nextName}". Edit name or description below the thumbnail.`, 'info');
}

function removePhotoFromStage(stageKey, jobId, idx) {
  const job = erpState.jobs.find(j => j.id === jobId) || erpState.jobs[0];
  const list = getStagePhotos(job, stageKey);
  if (list && list.length > idx) {
    list.splice(idx, 1);
    saveERPData(erpState);
    renderCurrentTab();
    showToast('Photo removed', 'info');
  }
}

// "Who is using this device?" User Switcher Modal matching Video
function openDeviceUserModal() {
  const title = document.getElementById('modalTitle');
  const body = document.getElementById('modalBody');
  const footer = document.getElementById('modalFooter');

  title.textContent = "Who is using this device?";
  body.innerHTML = `
    <div style="font-size: 13px;">
      <p style="color: #94a3b8; margin-bottom: 16px;">
        Your name and role are printed on signatures and approvals.
      </p>

      <div style="display: flex; flex-direction: column; gap: 14px;">
        <div>
          <label style="font-size: 11px; color: #64748b; text-transform: uppercase; font-weight: 700;">Name:</label>
          <input type="text" id="deviceUserName" class="erp-input" value="${erpState.currentUser ? erpState.currentUser.name : 'Raj Kumar'}" style="width: 100%; margin-top: 4px;" required />
        </div>

        <div>
          <label style="font-size: 11px; color: #64748b; text-transform: uppercase; font-weight: 700;">Role:</label>
          <select id="deviceUserRole" class="erp-select" style="width: 100%; margin-top: 4px;">
            <option value="operations_manager" ${erpState.currentUser && erpState.currentUser.roleKey === 'operations_manager' ? 'selected' : ''}>Operations Manager</option>
            <option value="level3" ${erpState.currentUser && erpState.currentUser.roleKey === 'level3' ? 'selected' : ''}>Level III</option>
            <option value="level2_inspector" ${erpState.currentUser && erpState.currentUser.roleKey === 'level2_inspector' ? 'selected' : ''}>Level II Inspector</option>
            <option value="level1_tech" ${erpState.currentUser && erpState.currentUser.roleKey === 'level1_tech' ? 'selected' : ''}>Level I Technician</option>
            <option value="salesperson" ${erpState.currentUser && erpState.currentUser.roleKey === 'salesperson' ? 'selected' : ''}>Salesperson</option>
            <option value="accounts" ${erpState.currentUser && erpState.currentUser.roleKey === 'accounts' ? 'selected' : ''}>Accounts</option>
            <option value="administrator" ${erpState.currentUser && erpState.currentUser.roleKey === 'administrator' ? 'selected' : ''}>Administrator</option>
          </select>
        </div>
      </div>
    </div>
  `;

  footer.innerHTML = `
    <button class="quick-action-btn btn-outline" onclick="closeModal()">Cancel</button>
    <button class="quick-action-btn btn-primary" onclick="confirmDeviceUserSwitch()">
      <span>✓</span> Save
    </button>
  `;

  openModal();
}

function confirmDeviceUserSwitch() {
  const nameInput = document.getElementById('deviceUserName').value;
  const roleKey = document.getElementById('deviceUserRole').value;

  if (erpState.currentUser) {
    erpState.currentUser.name = nameInput;
    erpState.currentUser.roleKey = roleKey === 'admin' ? 'workshop_manager' : roleKey;
  }
  saveERPData(erpState);
  closeModal();
  updateUserHeader();
  renderSidebarForActiveRole();
  renderCurrentTab();
  showToast(`Active device user set to: ${nameInput} (${roleKey})`, 'success');
}

/**
 * Open wide printable preview modal for Cost Estimation Report matching Sheet 2.2 format.
 */
function openCostEstimationReportModal(jobId) {
  const job = getOpJobById(jobId);
  const costData = getCostEstimationData(job);
  const modal = document.getElementById('globalModal');
  const card = modal ? modal.querySelector('.modal-card') : null;
  if (card) card.classList.add('modal-wide');

  const title = document.getElementById('modalTitle');
  const body = document.getElementById('modalBody');
  const footer = document.getElementById('modalFooter');

  title.textContent = `Cost Estimation Report Preview - ${job.id}`;

  body.innerHTML = `
    <div class="clean-report-sheet" id="costEstimationReportSheet">
      <div class="clean-report-title">
        <div>
          <div style="font-size: 20px; font-weight: 900; color: #0284c7; letter-spacing: 0.5px;">NEXUS INDUSTRIAL SERVICES</div>
          <div style="font-size: 11px; color: #64748b; font-weight: 500; margin-top: 2px;">Heavy Hydraulic Overhaul &amp; Cost Estimation Formulation</div>
        </div>
        <div style="text-align: right;">
          <div style="font-size: 15px; font-weight: 800; color: #0f172a;">COST ESTIMATION REPORT</div>
          <div style="font-size: 11px; color: #475569; font-weight: 500; margin-top: 2px;">
            Report #: <strong>${costData.reportNo}</strong> &bull; Date: ${costData.reportDate}
          </div>
        </div>
      </div>

      <!-- Top 10-Field Metadata Grid -->
      <div class="cost-report-meta-grid">
        ${costData.meta.map(m => `
          <div class="cost-report-meta-item">
            <label>${m.label}</label>
            <div class="val" style="${m.highlight ? `color: ${m.highlight}; font-weight: 800;` : ''}">${m.value}</div>
          </div>
        `).join('')}
      </div>

      <!-- Bill of Materials (BOM) & Overhaul Cost Formulation Table -->
      <div style="font-size: 12.5px; font-weight: 800; color: #0f172a; margin-bottom: 8px;">
        Bill of Materials (BOM) &amp; Overhaul Cost Formulation
      </div>
      <div style="overflow-x: auto;">
        <table class="cost-report-bom-table">
          <thead>
            <tr>
              <th style="width: 34px; text-align: center;">S.No</th>
              <th>Description</th>
              <th style="width: 38px; text-align: center;">Qty</th>
              <th style="width: 42px; text-align: center;">UOM</th>
              <th style="width: 72px; text-align: right;">Unit Price</th>
              <th style="width: 72px; text-align: right;">Total Cost</th>
              <th style="width: 76px; text-align: center;">Gross Margin (%)</th>
              <th style="width: 74px; text-align: right;">Selling Price</th>
              <th style="width: 84px; text-align: right;">Total Selling Price</th>
              <th style="width: 128px;">Remark</th>
            </tr>
          </thead>
          <tbody>
            ${costData.bomRows.map(r => `
              <tr>
                <td style="text-align: center;">${r.sno}</td>
                <td style="font-weight: 700;">${r.desc}</td>
                <td style="text-align: center;">${r.qty}</td>
                <td style="text-align: center;">${r.uom}</td>
                <td style="text-align: right;">${r.unitPrice}</td>
                <td style="text-align: right;">${r.totalCost}</td>
                <td style="text-align: center; color: #16a34a; font-weight: 700;">${r.margin}</td>
                <td style="text-align: right;">${r.sellingPrice}</td>
                <td style="text-align: right; font-weight: 800; color: #0284c7;">${r.totalSelling}</td>
                <td style="color: #475569;">${r.remark}</td>
              </tr>
            `).join('')}
          </tbody>
          <tfoot>
            <tr class="summary-row" style="border-top: 2px solid #10b981;">
              <td colspan="7" style="text-align: right; font-weight: 700;">Selling Price:</td>
              <td colspan="3" style="font-weight: 800; font-size: 12px; color: #15803d;">${costData.summary.sellingPrice}</td>
            </tr>
            <tr class="summary-row">
              <td colspan="7" style="text-align: right; font-weight: 700;">Total Job Qty:</td>
              <td colspan="3" style="font-weight: 800; font-size: 12px; color: #15803d;">${costData.summary.totalJobQty}</td>
            </tr>
            <tr class="summary-row-strong">
              <td colspan="7" style="text-align: right; font-weight: 800; font-size: 12px;">Total Selling Price:</td>
              <td colspan="3" style="font-weight: 900; font-size: 13.5px; color: #047857;">${costData.summary.totalSellingPrice}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      <!-- Prepared By & Approved By Signature Grid -->
      <div class="cost-report-sign-grid">
        <div class="cost-report-sign-box">
          <div style="font-size: 10px; font-weight: 800; color: #0284c7; text-transform: uppercase;">Prepared By:</div>
          <div style="font-size: 13px; font-weight: 800; color: #0f172a; margin-top: 3px;">${costData.preparedBy.title}</div>
          <div style="font-size: 10.5px; color: #475569; margin-top: 2px;">${costData.preparedBy.subtitle}</div>
        </div>
        <div class="cost-report-sign-box">
          <div style="font-size: 10px; font-weight: 800; color: #16a34a; text-transform: uppercase;">Approved By:</div>
          <div style="font-size: 13px; font-weight: 800; color: #0f172a; margin-top: 3px;">${costData.approvedBy.title}</div>
          <div style="font-size: 10.5px; color: #16a34a; font-weight: 700; margin-top: 2px;">${costData.approvedBy.subtitle}</div>
        </div>
      </div>

      <!-- Mandatory Tax Note -->
      <div style="font-size: 11px; color: #475569; font-style: italic; margin-top: 6px;">
        ${costData.taxNote}
      </div>
    </div>
  `;

  footer.innerHTML = `
    <button class="quick-action-btn btn-outline" onclick="closeModal()">Close Preview</button>
    <button class="quick-action-btn btn-outline" onclick="window.print(); showToast('Opening Print / Save PDF dialog...', 'info');">
      <span>🖨️</span> Print Preview
    </button>
    <button class="quick-action-btn btn-primary" onclick="downloadCostEstimationPDF('${job.id}')">
      <span>⬇️</span> Download PDF
    </button>
  `;

  openModal();
}

/**
 * Measure approximate Helvetica / Helvetica-Bold string width in PDF points for right-alignment & wrapping.
 */
function pdfTextWidth(str, fontSize, bold) {
  const factor = bold ? 1.05 : 1.0;
  let w = 0;
  for (let i = 0; i < str.length; i++) {
    const c = str[i];
    if ('ilIj.,:;|! '.indexOf(c) >= 0) w += 0.28;
    else if ('mwMW@'.indexOf(c) >= 0) w += 0.82;
    else if (c >= 'A' && c <= 'Z') w += 0.66;
    else if (c >= '0' && c <= '9') w += 0.556;
    else if (c === '$' || c === '%') w += 0.60;
    else w += 0.50;
  }
  return w * fontSize * factor;
}

/**
 * Escape text safely for single-byte PDF Type1 font literals.
 */
function pdfSafeStr(raw) {
  return String(raw || '')
    .replace(/\u2713/g, '[OK]')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2022/g, '|')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

/**
 * Wrap string into lines that fit inside maxWidth at fontSize.
 */
function pdfWrapText(text, maxWidth, fontSize, bold) {
  const words = String(text || '').split(/\s+/);
  const lines = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (pdfTextWidth(candidate, fontSize, bold) <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.length ? lines : [''];
}

/**
 * Generate a compliant A4 Landscape PDF 1.4 binary Uint8Array containing the Cost Estimation Report.
 */
function buildCostEstimationPdfBytes(job, costData) {
  const PAGE_W = 842;
  const PAGE_H = 595;
  const MARGIN = 28;
  const CONTENT_W = PAGE_W - MARGIN * 2; // 786 pt
  const cmds = [];
  const yOf = topY => (PAGE_H - topY).toFixed(2);
  const setFill = (r, g, b) => cmds.push(`${(r / 255).toFixed(3)} ${(g / 255).toFixed(3)} ${(b / 255).toFixed(3)} rg`);
  const setStroke = (r, g, b) => cmds.push(`${(r / 255).toFixed(3)} ${(g / 255).toFixed(3)} ${(b / 255).toFixed(3)} RG`);

  const fillRect = (x, topY, w, h, rgb) => {
    setFill(...rgb);
    cmds.push(`${x.toFixed(2)} ${(PAGE_H - topY - h).toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
  };
  const strokeRect = (x, topY, w, h, rgb, lw = 0.6) => {
    cmds.push(`${lw.toFixed(2)} w`);
    setStroke(...rgb);
    cmds.push(`${x.toFixed(2)} ${(PAGE_H - topY - h).toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S`);
  };
  const drawLine = (x1, topY1, x2, topY2, rgb, lw = 0.8) => {
    cmds.push(`${lw.toFixed(2)} w`);
    setStroke(...rgb);
    cmds.push(`${x1.toFixed(2)} ${yOf(topY1)} m ${x2.toFixed(2)} ${yOf(topY2)} l S`);
  };
  const drawText = (str, x, baselineTopY, size, fontKey, rgb) => {
    const safe = pdfSafeStr(str);
    setFill(...rgb);
    cmds.push(`BT /${fontKey} ${size.toFixed(1)} Tf 1 0 0 1 ${x.toFixed(2)} ${yOf(baselineTopY)} Tm (${safe}) Tj ET`);
  };
  const drawAlignedText = (str, cellX, cellW, baselineTopY, size, fontKey, rgb, align = 'left', pad = 4) => {
    const clean = String(str || '').replace(/[^\x20-\x7E]/g, ' ');
    const bold = fontKey === 'F2';
    const w = pdfTextWidth(clean, size, bold);
    let tx = cellX + pad;
    if (align === 'right') tx = cellX + cellW - pad - w;
    else if (align === 'center') tx = cellX + (cellW - w) / 2;
    drawText(str, Math.max(cellX + 2, tx), baselineTopY, size, fontKey, rgb);
  };

  // Header Banner
  drawText('NEXUS INDUSTRIAL SERVICES', MARGIN, 42, 16, 'F2', [2, 132, 199]);
  drawText('Heavy Hydraulic Overhaul & Cost Estimation Formulation', MARGIN, 56, 8.5, 'F1', [71, 85, 105]);
  drawAlignedText('COST ESTIMATION REPORT', MARGIN, CONTENT_W, 42, 13, 'F2', [15, 23, 42], 'right', 0);
  drawAlignedText(`Report #: ${costData.reportNo}  |  Date: ${costData.reportDate}`, MARGIN, CONTENT_W, 56, 8.5, 'F1', [71, 85, 105], 'right', 0);
  drawLine(MARGIN, 66, PAGE_W - MARGIN, 66, [15, 23, 42], 1.5);

  // 10-Field 2-Column Metadata Box
  const metaTop = 76;
  const rowH = 29;
  const metaH = rowH * 5;
  fillRect(MARGIN, metaTop, CONTENT_W, metaH, [248, 250, 252]);
  strokeRect(MARGIN, metaTop, CONTENT_W, metaH, [203, 213, 225], 0.8);
  const halfW = CONTENT_W / 2;
  drawLine(MARGIN + halfW, metaTop, MARGIN + halfW, metaTop + metaH, [203, 213, 225], 0.6);

  for (let row = 0; row < 5; row++) {
    const rTop = metaTop + row * rowH;
    if (row > 0) drawLine(MARGIN, rTop, PAGE_W - MARGIN, rTop, [226, 232, 240], 0.5);
    for (let col = 0; col < 2; col++) {
      const item = costData.meta[row * 2 + col];
      const cx = MARGIN + col * halfW + 8;
      drawText(item.label.toUpperCase(), cx, rTop + 10, 6.8, 'F2', [100, 116, 139]);
      const valLines = pdfWrapText(item.value, halfW - 18, 8.5, true).slice(0, 2);
      const valRgb = item.highlight ? [2, 132, 199] : [15, 23, 42];
      drawText(valLines[0], cx, rTop + 22, 8.5, 'F2', valRgb);
    }
  }

  // BOM Table Section Heading
  const secTop = metaTop + metaH + 18;
  drawText('Bill of Materials (BOM) & Overhaul Cost Formulation', MARGIN, secTop, 10.5, 'F2', [15, 23, 42]);

  // 10-Column BOM Table (widths sum strictly to 786 pt)
  const cols = [
    { key: 'sno', label: ['S.NO'], w: 28, align: 'center' },
    { key: 'desc', label: ['DESCRIPTION'], w: 200, align: 'left' },
    { key: 'qty', label: ['QTY'], w: 32, align: 'center' },
    { key: 'uom', label: ['UOM'], w: 36, align: 'center' },
    { key: 'unitPrice', label: ['UNIT PRICE'], w: 64, align: 'right' },
    { key: 'totalCost', label: ['TOTAL COST'], w: 64, align: 'right' },
    { key: 'margin', label: ['GROSS', 'MARGIN (%)'], w: 72, align: 'center' },
    { key: 'sellingPrice', label: ['SELLING', 'PRICE'], w: 68, align: 'right' },
    { key: 'totalSelling', label: ['TOTAL SELLING', 'PRICE'], w: 82, align: 'right' },
    { key: 'remark', label: ['REMARK'], w: 140, align: 'left' }
  ];

  const tblTop = secTop + 8;
  const hdrH = 26;
  fillRect(MARGIN, tblTop, CONTENT_W, hdrH, [15, 23, 42]);
  let curX = MARGIN;
  for (const col of cols) {
    if (col.label.length === 1) {
      drawAlignedText(col.label[0], curX, col.w, tblTop + 16, 7.2, 'F2', [255, 255, 255], col.align, 4);
    } else {
      drawAlignedText(col.label[0], curX, col.w, tblTop + 11, 7.0, 'F2', [255, 255, 255], col.align, 4);
      drawAlignedText(col.label[1], curX, col.w, tblTop + 20, 7.0, 'F2', [255, 255, 255], col.align, 4);
    }
    curX += col.w;
  }

  let curTop = tblTop + hdrH;
  const dataRowH = 22;
  costData.bomRows.forEach((row, idx) => {
    fillRect(MARGIN, curTop, CONTENT_W, dataRowH, idx % 2 === 1 ? [248, 250, 252] : [255, 255, 255]);
    strokeRect(MARGIN, curTop, CONTENT_W, dataRowH, [203, 213, 225], 0.5);
    let x = MARGIN;
    for (const col of cols) {
      const val = String(row[col.key]);
      let fKey = 'F1';
      let rgb = [15, 23, 42];
      if (col.key === 'desc') fKey = 'F2';
      else if (col.key === 'margin') { fKey = 'F2'; rgb = [22, 163, 74]; }
      else if (col.key === 'totalSelling') { fKey = 'F2'; rgb = [2, 132, 199]; }
      else if (col.key === 'remark') rgb = [71, 85, 105];

      const lines = pdfWrapText(val, col.w - 8, 7.6, fKey === 'F2');
      if (lines.length === 1) {
        drawAlignedText(lines[0], x, col.w, curTop + 14, 7.6, fKey, rgb, col.align, 4);
      } else {
        drawAlignedText(lines[0], x, col.w, curTop + 9.5, 7.3, fKey, rgb, col.align, 4);
        drawAlignedText(lines[1], x, col.w, curTop + 18, 7.3, fKey, rgb, col.align, 4);
      }
      if (x > MARGIN) drawLine(x, curTop, x, curTop + dataRowH, [226, 232, 240], 0.4);
      x += col.w;
    }
    curTop += dataRowH;
  });

  // 3 Green Shaded Summary Rows
  const labelColSpanW = cols.slice(0, 7).reduce((acc, c) => acc + c.w, 0);
  const valColSpanW = CONTENT_W - labelColSpanW;
  const summaryRows = [
    { label: 'Selling Price:', val: costData.summary.sellingPrice, bg: [220, 252, 231], rgb: [21, 128, 61], size: 8.5, h: 19 },
    { label: 'Total Job Qty:', val: costData.summary.totalJobQty, bg: [220, 252, 231], rgb: [21, 128, 61], size: 8.5, h: 19 },
    { label: 'Total Selling Price:', val: costData.summary.totalSellingPrice, bg: [187, 247, 208], rgb: [4, 120, 87], size: 9.8, h: 21 }
  ];

  summaryRows.forEach((sr, idx) => {
    fillRect(MARGIN, curTop, CONTENT_W, sr.h, sr.bg);
    strokeRect(MARGIN, curTop, CONTENT_W, sr.h, [167, 243, 208], 0.6);
    if (idx === 0) drawLine(MARGIN, curTop, PAGE_W - MARGIN, curTop, [16, 185, 129], 1.5);
    drawAlignedText(sr.label, MARGIN, labelColSpanW, curTop + sr.h - 6, sr.size, 'F2', [15, 23, 42], 'right', 8);
    drawAlignedText(sr.val, MARGIN + labelColSpanW, valColSpanW, curTop + sr.h - 6, sr.size, 'F2', sr.rgb, 'left', 10);
    curTop += sr.h;
  });

  // Prepared By / Approved By Boxes
  const signTop = curTop + 14;
  const signW = (CONTENT_W - 14) / 2;
  const signH = 46;
  const signBoxes = [
    { x: MARGIN, role: 'PREPARED BY:', roleRgb: [2, 132, 199], title: costData.preparedBy.title, sub: costData.preparedBy.subtitle, subRgb: [71, 85, 105] },
    { x: MARGIN + signW + 14, role: 'APPROVED BY:', roleRgb: [22, 163, 74], title: costData.approvedBy.title, sub: costData.approvedBy.subtitle, subRgb: [22, 163, 74] }
  ];

  for (const sb of signBoxes) {
    fillRect(sb.x, signTop, signW, signH, [248, 250, 252]);
    strokeRect(sb.x, signTop, signW, signH, [203, 213, 225], 0.7);
    drawText(sb.role, sb.x + 10, signTop + 13, 7.5, 'F2', sb.roleRgb);
    drawText(sb.title, sb.x + 10, signTop + 26, 9.5, 'F2', [15, 23, 42]);
    drawText(sb.sub, sb.x + 10, signTop + 38, 8.0, 'F2', sb.subRgb);
  }

  // Mandatory Tax Note & Footer
  const noteTop = signTop + signH + 16;
  drawText(costData.taxNote, MARGIN, noteTop, 8.5, 'F3', [71, 85, 105]);
  drawAlignedText(`NEXUS Industrial Overhaul & Service ERP  |  Job ${job.id}  |  Page 1 of 1`, MARGIN, CONTENT_W, noteTop, 8.0, 'F1', [100, 116, 139], 'right', 0);

  // Assemble valid PDF 1.4 object stream & xref table
  const streamContent = cmds.join('\n') + '\n';
  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 4 0 R /F2 5 0 R /F3 6 0 R >> >> /Contents 7 0 R >>\nendobj\n`,
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n',
    '6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Oblique >>\nendobj\n',
    `7 0 obj\n<< /Length ${streamContent.length} >>\nstream\n${streamContent}endstream\nendobj\n`
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }
  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;

  const bytes = new Uint8Array(pdf.length);
  for (let i = 0; i < pdf.length; i++) {
    bytes[i] = pdf.charCodeAt(i) & 0xff;
  }
  return bytes;
}

/**
 * Generate and download Cost Estimation Report as a real .pdf file.
 */
function downloadCostEstimationPDF(jobId) {
  const job = getOpJobById(jobId);
  const costData = getCostEstimationData(job);
  const pdfBytes = buildCostEstimationPdfBytes(job, costData);
  const blob = new Blob([pdfBytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const fileName = `Cost_Estimation_Report_${job.id}.pdf`;

  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);

  showToast(`Downloaded ${fileName}!`, 'success');
}

function startWorkshopInprogress(jobId) {
  const job = erpState.jobs.find(j => j.id === jobId) || erpState.jobs[0];
  if (!job) return;
  job.status = 'Workshop Inprogress';
  if (job.enquiryId && erpState.enquiries) {
    const enq = erpState.enquiries.find(e => e.id === job.enquiryId);
    if (enq) enq.status = 'Workshop Inprogress';
  }
  saveERPData(erpState);
  renderCurrentTab();
  showToast(`${job.id} status set to "Workshop Inprogress" by Lead Technician!`, 'success');
}

function submitInspectionToManager(jobId) {
  const job = erpState.jobs.find(j => j.id === jobId) || erpState.jobs[0];
  if (!job) return;
  job.status = 'Inspection Submitted to Manager';
  job.inspectionSubmittedToManager = true;
  if (job.enquiryId && erpState.enquiries) {
    const enq = erpState.enquiries.find(e => e.id === job.enquiryId);
    if (enq) enq.status = 'Inspection Submitted to Manager';
  }
  if (!Array.isArray(job.completedStages)) {
    job.completedStages = Array.from(getJobCompletedStages(job));
  }
  if (!job.completedStages.includes('inspection')) {
    job.completedStages.push('inspection');
  }
  if (typeof pushWorkflowEvent === 'function') {
    pushWorkflowEvent({
      targetRole: 'workshop_manager',
      title: `Inspection Report Submitted: ${job.id}`,
      desc: `Lead Technician submitted Initial Inspection Report for review, approval & cost estimation.`,
      type: 'urgent',
      tab: 'operations',
      jobRef: job.id,
      step: 'cost_estimations',
      todoTitle: `Review Inspection & Estimate Cost for ${job.id}`,
      todoSubtitle: `Lead Tech completed Initial Inspection for ${job.customer}.`,
      todoPriority: 'Urgent'
    });
  }
  saveERPData(erpState);
  renderCurrentTab();
  showToast(`Inspection report for ${job.id} submitted to Workshop Manager for approval & cost estimation!`, 'success');
}

window.startWorkshopInprogress = startWorkshopInprogress;
window.submitInspectionToManager = submitInspectionToManager;
window.openStageReportModal = openStageReportModal;
window.openCostEstimationReportModal = openCostEstimationReportModal;
window.downloadCostEstimationPDF = downloadCostEstimationPDF;
window.openFullJobReportModal = openFullJobReportModal;
window.signAndSubmitStage = signAndSubmitStage;
window.addPhotoToStage = addPhotoToStage;
window.removePhotoFromStage = removePhotoFromStage;
window.openDeviceUserModal = openDeviceUserModal;
window.confirmDeviceUserSwitch = confirmDeviceUserSwitch;
