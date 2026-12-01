/**
 * NEXUS Industrial Overhaul & Service ERP - Application Controller (v3.0)
 * Strict Role-Based Access Control (RBAC), Dynamic Sidebar Filtering & Distinct Role Views
 */

let erpState = (typeof getERPData === 'function') ? getERPData() : null;
if (typeof window !== 'undefined') window.erpState = erpState;
let currentTab = 'dashboard';
let currentFilter = 'all';
let currentOpStep = 'receiving';
let selectedOpJobId = 'J000248';
let currentJobStageFilter = 'all';
let currentTodoFilter = 'all';

// Initialize application
document.addEventListener('DOMContentLoaded', () => {
  erpState = getERPData();
  if (typeof window !== 'undefined') window.erpState = erpState;
  if (erpState && erpState.selectedOpJobId) {
    selectedOpJobId = erpState.selectedOpJobId;
  }
  checkAuthAndInitialize();
  setupGlobalShortcuts();
  setupEventListeners();
});

// ==========================================
// 1. AUTHENTICATION & RBAC INITIALIZATION
// ==========================================
function checkAuthAndInitialize() {
  if (!erpState) erpState = (typeof getERPData === 'function') ? getERPData() : null;
  if (!erpState) return;

  const authContainer = document.getElementById('authContainer');
  const appContainer = document.getElementById('appContainer');

  if (!erpState.auth || !erpState.auth.isAuthenticated) {
    if (authContainer) authContainer.style.display = 'flex';
    if (appContainer) appContainer.style.display = 'none';
  } else {
    if (authContainer) authContainer.style.display = 'none';
    if (appContainer) appContainer.style.display = 'flex';

    // Ensure currentUser is valid
    if (!erpState.currentUser || !erpState.currentUser.roleKey) {
      erpState.currentUser = erpState.users ? erpState.users[0] : null;
    }

    const currentRoleKey = (erpState.currentUser && erpState.currentUser.roleKey) ? erpState.currentUser.roleKey : 'workshop_manager';
    const roleConfig = (erpState.rbac && erpState.rbac[currentRoleKey]) ? erpState.rbac[currentRoleKey] : erpState.rbac['workshop_manager'];

    initRoleSwitcher();
    renderSidebarForActiveRole();
    initTopSearchBar();
    updateUserHeader();

    // Valid module check for common navigation
    const validTabs = ['dashboard', 'sales', 'operations', 'inventory', 'purchase', 'technician', 'reports', 'assets', 'settings', 'confidentiality_doc', 'calibration_equipment', 'executive_dashboard'];
    if (!validTabs.includes(currentTab)) {
      currentTab = (roleConfig && roleConfig.defaultTab) ? roleConfig.defaultTab : 'dashboard';
    }

    renderCurrentTab();
    updateTopbarNotifications();
  }
}

// Unified ERP Sidebar Builder - Common Navigation across all 9 core modules (From Design Sketch)
function renderSidebarForActiveRole() {
  const navContainer = document.getElementById('sidebarNavContainer');
  if (!navContainer) return;

  const roleKey = erpState.currentUser.roleKey;
  const roleConfig = erpState.rbac[roleKey] || erpState.rbac['workshop_manager'];
  const modules = erpState.commonModules || COMMON_ERP_MODULES;

  navContainer.innerHTML = `
    <div class="nav-section-label">Enterprise Navigation</div>
    ${modules.map(mod => {
    const isPrimary = mod.primaryRoles && mod.primaryRoles.includes(roleKey);
    const isActive = mod.id === currentTab;
    return `
        <a class="nav-item ${isActive ? 'active' : ''} ${isPrimary ? 'nav-item-assigned' : ''}" 
           data-tab="${mod.id}" 
           onclick="switchTab('${mod.id}')"
           title="${mod.label}">
          <span class="icon">${mod.icon}</span>
          <span style="flex: 1; font-weight: ${isPrimary ? '700' : '500'};">${mod.label}</span>
          ${isPrimary ? `<span class="nav-badge" style="background: rgba(16, 185, 129, 0.2); color: #34d399; font-size: 10px; border: 1px solid rgba(16, 185, 129, 0.35);">Your Bay</span>` : ''}
          ${mod.badge && !isPrimary ? `<span class="nav-badge">${mod.badge}</span>` : ''}
        </a>
      `;
  }).join('')}
  `;

  // Update mobile bottom nav with quick common modules
  renderMobileNavForRole(roleConfig);
}

function renderMobileNavForRole(roleConfig) {
  const mobileNav = document.getElementById('mobileBottomNav');
  if (!mobileNav) return;

  mobileNav.innerHTML = `
    <a class="mobile-nav-tab ${currentTab === 'dashboard' ? 'active' : ''}" onclick="switchTab('dashboard')">
      <span class="m-icon">📊</span>
      <span class="m-text">Overview</span>
    </a>
    <a class="mobile-nav-tab ${currentTab === 'sales' ? 'active' : ''}" onclick="switchTab('sales')">
      <span class="m-icon">💼</span>
      <span class="m-text">Sales</span>
    </a>
    <a class="mobile-nav-tab ${currentTab === 'operations' ? 'active' : ''}" onclick="switchTab('operations')">
      <span class="m-icon">⚙️</span>
      <span class="m-text">Operation</span>
    </a>
    <a class="mobile-nav-tab ${currentTab === 'technician' ? 'active' : ''}" onclick="switchTab('technician')">
      <span class="m-icon">🔧</span>
      <span class="m-text">Job Holder</span>
    </a>
    <a class="mobile-nav-tab" onclick="toggleMobileSidebar()">
      <span class="m-icon">☰</span>
      <span class="m-text">All (8)</span>
    </a>
  `;
}

// Persona & Role Switcher
function initRoleSwitcher() {
  const roleSelect = document.getElementById('roleSelect');
  if (!roleSelect) return;

  roleSelect.innerHTML = Object.values(erpState.rbac).map(r =>
    `<option value="${r.key}" ${r.key === erpState.currentUser.roleKey ? 'selected' : ''}>${r.title} - ${r.name}</option>`
  ).join('');

  roleSelect.onchange = (e) => {
    switchPersona(e.target.value);
  };
}

function switchPersona(roleKey) {
  if (!erpState) erpState = (typeof getERPData === 'function') ? getERPData() : null;
  if (!erpState || !erpState.rbac) return;

  const roleConfig = erpState.rbac[roleKey];
  if (!roleConfig) return;

  const matchedUser = (erpState.users && erpState.users.find(u => u.roleKey === roleKey)) || {
    id: 'USR-' + roleKey,
    name: roleConfig.name,
    email: `${roleKey}@nexus-erp.com`,
    roleKey: roleKey,
    role: roleConfig.title,
    avatar: roleConfig.avatar,
    badge: roleConfig.department,
    department: roleConfig.department
  };

  erpState.currentUser = matchedUser;
  if (!erpState.auth) erpState.auth = {};
  erpState.auth.currentUserId = matchedUser.id;
  erpState.auth.isAuthenticated = true;
  currentTab = roleConfig.defaultTab || 'technician';

  saveERPData(erpState);
  initRoleSwitcher();
  renderSidebarForActiveRole();
  updateUserHeader();
  closeMobileSidebar();

  showToast(`Active persona changed to: ${roleConfig.title} (${roleConfig.name}). Navigation updated.`, 'info');
  renderCurrentTab();
}

function updateUserHeader() {
  const u = erpState.currentUser;
  const avatarEl = document.getElementById('headerUserAvatar');
  const nameEl = document.getElementById('headerUserName');
  const roleEl = document.getElementById('headerUserRole');
  const dropName = document.getElementById('dropdownEmpName');
  const dropEmail = document.getElementById('dropdownEmpEmail');

  if (avatarEl) avatarEl.textContent = u.avatar || '👨‍💼';
  if (nameEl) nameEl.textContent = u.name;
  if (roleEl) roleEl.textContent = `${u.role} (${u.badge || u.department})`;
  if (dropName) dropName.textContent = u.name;
  if (dropEmail) dropEmail.textContent = u.email || `${u.roleKey}@nexus-erp.com`;
}

// Permission Gate Checker
function hasPermission(permissionKey) {
  const roleKey = erpState.currentUser.roleKey;
  const roleConfig = erpState.rbac[roleKey];
  return roleConfig && roleConfig.permissions.includes(permissionKey);
}

function enforcePermission(permissionKey, callback) {
  if (hasPermission(permissionKey)) {
    callback();
  } else {
    const requiredRole = getRequiredRoleForPermission(permissionKey);
    showToast(`Access Restricted: Action requires [${requiredRole}] authorization. Switch persona to test.`, 'warning');
  }
}

function getRequiredRoleForPermission(pKey) {
  for (const [rKey, cfg] of Object.entries(erpState.rbac)) {
    if (cfg.permissions.includes(pKey)) return cfg.title;
  }
  return 'Authorized Role';
}

// Navigation & Tab Switching
function switchTab(tabName) {
  currentTab = tabName;
  renderSidebarForActiveRole();
  closeMobileSidebar();
  renderCurrentTab();
}

function toggleMobileSidebar() {
  const sidebar = document.getElementById('appSidebar');
  const backdrop = document.getElementById('sidebarBackdrop');
  if (sidebar) sidebar.classList.toggle('mobile-open');
  if (backdrop) backdrop.classList.toggle('active');
}

function closeMobileSidebar() {
  const sidebar = document.getElementById('appSidebar');
  const backdrop = document.getElementById('sidebarBackdrop');
  if (sidebar) sidebar.classList.remove('mobile-open');
  if (backdrop) backdrop.classList.remove('active');
}

// Search
function initTopSearchBar() {
  const searchInput = document.getElementById('globalSearchInput');
  if (!searchInput) return;
  searchInput.addEventListener('input', (e) => {
    const query = e.target.value.toLowerCase().trim();
    filterJobsTable(query);
    filterAssetsTable(query);
  });
}

// ==========================================
// 2. DYNAMIC CONTENT ROUTER (ROLE-ADAPTIVE)
// ==========================================
let isRbacScopesExpanded = false;

function toggleRbacScopes() {
  isRbacScopesExpanded = !isRbacScopesExpanded;
  renderCurrentTab();
}
window.toggleRbacScopes = toggleRbacScopes;

function renderCurrentTab() {
  const container = document.getElementById('mainContentArea');
  if (!container) return;

  const roleKey = erpState.currentUser.roleKey;
  const roleConfig = erpState.rbac[roleKey] || erpState.rbac['workshop_manager'];
  const allPerms = roleConfig.permissions || [];
  const visiblePerms = isRbacScopesExpanded ? allPerms : allPerms.slice(0, 3);
  const extraCount = allPerms.length - 3;

  // Top RBAC Command Strip (Explicitly communicates role limits to user)
  const rbacStripHTML = `
    <div class="rbac-command-strip">
      <div class="rbac-role-pill">
        <span style="font-size: 16px;">${roleConfig.avatar}</span>
        <span>Viewing as: <strong>${roleConfig.title}</strong> (${erpState.currentUser.name})</span>
      </div>
      <div class="rbac-scope-tags">
        <span style="font-size: 11px; color: var(--text-dim); margin-right: 4px;">Authorized Scopes:</span>
        ${visiblePerms.map(p => `<span class="rbac-tag">✓ ${formatPermissionTag(p)}</span>`).join('')}
        ${extraCount > 0 ? `
          <button type="button" class="rbac-tag rbac-tag-toggle" onclick="toggleRbacScopes()" title="${isRbacScopesExpanded ? 'Collapse scopes' : 'Show all authorized scopes'}">
            ${isRbacScopesExpanded ? 'Show less ▴' : `+${extraCount} more ▾`}
          </button>
        ` : ''}
      </div>
    </div>
  `;

  // Route to the appropriate view
  let viewHTML = '';
  switch (currentTab) {
    // Workshop Manager Views
    case 'dashboard':
      viewHTML = getWorkshopDashboardHTML();
      break;
    case 'operations':
      viewHTML = getOperationsModuleHTML();
      break;
    case 'assignments':
      viewHTML = getAssignmentsViewHTML();
      break;

    // Sales Executive Views
    case 'sales':
      viewHTML = getSalesDashboardHTML();
      break;
    case 'enquiries':
      viewHTML = getEnquiriesViewHTML();
      break;
    case 'quotations':
      viewHTML = getQuotationsViewHTML();
      break;
    case 'invoicing':
      viewHTML = getInvoicingViewHTML();
      break;

    // Receiving Officer Views
    case 'receiving':
    case 'inward_dn':
      viewHTML = getReceivingHubHTML();
      break;
    case 'equipment_register':
      viewHTML = getAssetsViewHTML();
      break;

    // Technician Views
    case 'technician':
    case 'stage_inspection':
    case 'assembly_tracking':
    case 'rig_testing':
      viewHTML = getTechnicianConsoleHTML();
      break;

    // Purchaser & Storekeeper Views
    case 'inventory':
    case 'material_requests':
    case 'purchase':
    case 'lgrn_inward':
    case 'issuance':
      viewHTML = getInventoryPurchasingHTML();
      break;

    // Country Manager Views
    case 'executive_dashboard':
    case 'costing_approvals':
    case 'discount_approvals':
    case 'po_approvals':
      viewHTML = getExecutiveDashboardHTML();
      break;

    // QA Inspector Views
    case 'qa_dashboard':
    case 'predispatch':
    case 'test_certificates':
      viewHTML = getQADashboardHTML();
      break;

    // Shared Analytics & Settings
    case 'reports':
      viewHTML = getReportsModuleHTML();
      break;
    case 'assets':
      viewHTML = getAssetsViewHTML();
      break;
    case 'settings':
      viewHTML = getSettingsModuleHTML();
      break;

    // 9. Company Confidentiality Doc
    case 'confidentiality_doc':
      viewHTML = getConfidentialityDocHTML();
      break;

    // 10. Calibration Equipment Details
    case 'calibration_equipment':
      viewHTML = getCalibrationEquipmentHTML();
      break;

    default:
      viewHTML = getWorkshopDashboardHTML();
  }

  container.innerHTML = rbacStripHTML + viewHTML;
}

function formatPermissionTag(p) {
  return p.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
}

// ==========================================
// 3. ROLE-SPECIFIC VIEWS IMPLEMENTATION
// ==========================================

// 3A. WORKSHOP MANAGER DASHBOARD
function getWorkshopDashboardHTML() {
  const totalJobs = erpState.jobs.length;
  const pendingJobs = erpState.jobs.filter(j => j.status.includes('Pending') || j.status.includes('Assessment') || j.status.includes('Assigned')).length;
  const ongoingJobs = erpState.jobs.filter(j => j.status.includes('Progress') || j.status.includes('Production')).length;
  const completedJobs = erpState.jobs.filter(j => j.status === 'Completed').length;
  const completionPct = totalJobs > 0 ? Math.round((completedJobs / totalJobs) * 100) : 0;
  const strokeDash = `${(completionPct / 100) * 251.2} 251.2`;

  return `
    <div class="page-header">
      <div>
        <h2>Workshop Operations & Capacity Control</h2>
        <p>Live overhaul pipeline, technician bay throughput, and inspection bottlenecks.</p>
      </div>
      <div style="display: flex; gap: 10px;">
        <button class="quick-action-btn btn-primary" onclick="openJobAssignModal('J000248')">👥 Assign Technician</button>
        <button class="quick-action-btn btn-outline" onclick="openCostEstimationModal('J000248')">💰 Prepare Costing</button>
      </div>
    </div>

    <!-- 6 KPI Stat Cards matching handwritten layout (2 rows x 3 columns) -->
    <div class="kpi-grid-6">
      <!-- 1. Pending Job -->
      <div class="kpi-card amber">
        <div class="kpi-info">
          <span class="title">Pending Job</span>
          <h3 class="value">${pendingJobs + 28}</h3>
          <span class="delta warning">Inspection & Parts Hold</span>
        </div>
        <div class="kpi-icon-wrap">⏱️</div>
      </div>

      <!-- 2. On-going Job -->
      <div class="kpi-card cyan">
        <div class="kpi-info">
          <span class="title">On-going Job</span>
          <h3 class="value">${ongoingJobs + 43}</h3>
          <span class="delta positive">Active in Bays 1-4</span>
        </div>
        <div class="kpi-icon-wrap">⚙️</div>
      </div>

      <!-- 3. Completed Job -->
      <div class="kpi-card green">
        <div class="kpi-info">
          <span class="title">Completed Job</span>
          <h3 class="value">${completedJobs + 64}</h3>
          <span class="delta positive">QC Certified & Delivered</span>
        </div>
        <div class="kpi-icon-wrap">✅</div>
      </div>

      <!-- 4. Total Enquiry -->
      <div class="kpi-card blue">
        <div class="kpi-info">
          <span class="title">Total Enquiry</span>
          <h3 class="value">${erpState.enquiries.length + 112}</h3>
          <span class="delta positive">↑ 82% Converted to Jobs</span>
        </div>
        <div class="kpi-icon-wrap">📩</div>
      </div>

      <!-- 5. Approval Pending Job -->
      <div class="kpi-card purple">
        <div class="kpi-info">
          <span class="title">Approval Pending Job</span>
          <h3 class="value">4</h3>
          <span class="delta warning">Costing & PO Sign-offs</span>
        </div>
        <div class="kpi-icon-wrap">📋</div>
      </div>

      <!-- 6. Overdue Jobs -->
      <div class="kpi-card red">
        <div class="kpi-info">
          <span class="title">Overdue Jobs</span>
          <h3 class="value">2</h3>
          <span class="delta negative">Supplier Lead-time Alert</span>
        </div>
        <div class="kpi-icon-wrap">🚨</div>
      </div>
    </div>

    <!-- Middle: Job Status Overview (Donut) & Urgent Required Actions (From Handwritten Sketch) -->
    <div class="dashboard-grid">
      <!-- Left: Job Status Overview -->
      <div class="content-card">
        <div class="card-header">
          <h3>📊 Job Status Overview</h3>
          <span class="view-all-link" onclick="switchTab('operations')">Pipeline Details →</span>
        </div>

        <div class="donut-chart-container">
          <div class="donut-visual">
            <svg width="140" height="140" viewBox="0 0 100 100">
              <circle cx="50" cy="50" r="40" fill="transparent" stroke="rgba(255,255,255,0.08)" stroke-width="12"></circle>
              <circle cx="50" cy="50" r="40" fill="transparent" stroke="#06b6d4" stroke-width="12"
                      stroke-dasharray="${strokeDash}" stroke-linecap="round"></circle>
            </svg>
            <div class="donut-center-text">
              <div class="pct">${completionPct}%</div>
              <div class="label">Completed</div>
            </div>
          </div>

          <div class="chart-legend">
            <div class="legend-row">
              <span class="legend-dot-label"><span class="legend-dot" style="background:#06b6d4;"></span> Completed Job</span>
              <span class="legend-val">${completedJobs + 64}</span>
            </div>
            <div class="legend-row">
              <span class="legend-dot-label"><span class="legend-dot" style="background:#10b981;"></span> Ongoing Job</span>
              <span class="legend-val">${ongoingJobs + 43}</span>
            </div>
            <div class="legend-row">
              <span class="legend-dot-label"><span class="legend-dot" style="background:#f59e0b;"></span> Pending Job</span>
              <span class="legend-val">${pendingJobs + 28}</span>
            </div>
            <div class="legend-row" style="border-top: 1px solid rgba(255,255,255,0.1); padding-top: 6px; margin-top: 4px;">
              <span class="legend-dot-label" style="font-weight: 700;">Total</span>
              <span class="legend-val" style="font-weight: 800; color: #38bdf8;">${totalJobs + 143}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Right: Urgent Required Actions -->
      <div class="content-card">
        <div class="card-header">
          <h3>⚡ Urgent Required Actions</h3>
          <span class="badge" style="background: rgba(239, 68, 68, 0.2); color: #f87171; border: 1px solid rgba(239, 68, 68, 0.4); padding: 2px 8px; border-radius: 8px;">Action Queue</span>
        </div>
        <div style="display: flex; flex-direction: column; gap: 10px;">
          <div class="urgent-action-item">
            <div class="urgent-num">1.</div>
            <div style="flex: 1;">
              <strong>Job #J000247 - Hard Chromed Rod Supplier Delay</strong>
              <p style="font-size: 11.5px; color: #cbd5e1; margin-top: 2px;">Cylinder induction-hardened rod delayed. PO-2026-782 requires authorization.</p>
            </div>
            <button class="quick-action-btn btn-accent" style="padding: 4px 10px; font-size: 11px;" onclick="switchTab('purchase')">Review PO →</button>
          </div>

          <div class="urgent-action-item">
            <div class="urgent-num">2.</div>
            <div style="flex: 1;">
              <strong>Job #J000248 - Technical Assessment Ready</strong>
              <p style="font-size: 11.5px; color: #cbd5e1; margin-top: 2px;">Lead Tech Raj Kumar completed dismantling & micrometer runout inspection. Costing pending.</p>
            </div>
            <button class="quick-action-btn btn-primary" style="padding: 4px 10px; font-size: 11px;" onclick="openCostEstimationModal('J000248')">Prepare Costing →</button>
          </div>

          <div class="urgent-action-item">
            <div class="urgent-num">3.</div>
            <div style="flex: 1;">
              <strong>Enquiry #ENQ-2026-089 - Hydraulic Motor Arrived</strong>
              <p style="font-size: 11.5px; color: #cbd5e1; margin-top: 2px;">Inward DN registered by Alex Carter. Handover to Workshop Manager needed.</p>
            </div>
            <button class="quick-action-btn btn-success" style="padding: 4px 10px; font-size: 11px;" onclick="handoverToWorkshop('ENQ-2026-089')">Accept Handover →</button>
          </div>
        </div>
      </div>
    </div>

    <!-- Active Jobs Table -->
    <div class="content-card">
      <div class="card-header">
        <h3>⚡ Active Workshop Jobs (Manager Allocation View)</h3>
        <span style="font-size: 12px; color: var(--cyan);">Full Manager Permissions Active</span>
      </div>
      <div class="table-responsive">
        <table class="erp-table">
          <thead>
            <tr>
              <th>Job ID</th>
              <th>Customer</th>
              <th>Equipment</th>
              <th>Serial No</th>
              <th>Assigned Tech</th>
              <th>Status</th>
              <th>Target</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${erpState.jobs.map(j => `
              <tr>
                <td style="font-weight: 700; color: #38bdf8;">${j.id}</td>
                <td>${j.customer || 'Client'}</td>
                <td>${j.equipment || 'Hydraulic Component'}</td>
                <td><code>${j.serialNo || j.serialNumber || 'SN-8912'}</code></td>
                <td style="color: #34d399; font-weight: 600;">${j.leadTechnician || j.technician || 'Raj Kumar'}</td>
                <td><span class="status-pill ${getStatusClass(j.status)}">${j.status || 'In Progress'}</span></td>
                <td>${j.targetDate || j.date || '30-Nov-2026'}</td>
                <td>
                  <button class="quick-action-btn btn-primary" style="padding: 3px 8px; font-size: 11px;" onclick="viewJobWorkflowDetails('${j.id}')">Console ➔</button>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

// 3B. COUNTRY MANAGER / EXECUTIVE COMMAND CENTER (Approvals & Financials)
function getExecutiveDashboardHTML() {
  const pendingCosting = erpState.jobs.filter(j => j.costing && j.costing.status.includes('Approved')).length;
  const pendingPOs = erpState.purchaseOrders.filter(p => !p.approvedBy).length;

  return `
    <div class="page-header">
      <div>
        <h2>Executive Approvals & Commercial Governance</h2>
        <p>Authorized sign-offs for repair costing, client commercial discounts, and capital purchase orders.</p>
      </div>
      <div>
        <span class="badge" style="background: rgba(245, 158, 11, 0.2); color: #fbbf24; border: 1px solid rgba(245, 158, 11, 0.4); padding: 6px 12px; border-radius: 8px; font-weight: 800;">
          👑 COUNTRY MANAGER SIGN-OFF AUTHORITY
        </span>
      </div>
    </div>

    <!-- Financial KPI Summary -->
    <div class="kpi-grid">
      <div class="kpi-card blue">
        <div class="kpi-info">
          <span class="title">Active Quotation Pipeline</span>
          <h3 class="value">$55,152</h3>
          <span class="delta positive">↑ 18% avg margin</span>
        </div>
        <div class="kpi-icon-wrap">💼</div>
      </div>

      <div class="kpi-card green">
        <div class="kpi-info">
          <span class="title">Approved Costings (MTD)</span>
          <h3 class="value">$48,500</h3>
          <span class="delta positive">Directly grounded in BOM</span>
        </div>
        <div class="kpi-icon-wrap">💰</div>
      </div>

      <div class="kpi-card amber">
        <div class="kpi-info">
          <span class="title">Pending PO Sign-offs</span>
          <h3 class="value">${pendingPOs}</h3>
          <span class="delta warning">Requires CM signature</span>
        </div>
        <div class="kpi-icon-wrap">🛒</div>
      </div>

      <div class="kpi-card purple">
        <div class="kpi-info">
          <span class="title">Approved Discounts</span>
          <h3 class="value">2 Revs</h3>
          <span class="delta positive">Rev 1 Signed</span>
        </div>
        <div class="kpi-icon-wrap">🏷️</div>
      </div>
    </div>

    <!-- Executive Action 1: Costing Approval Sign-off -->
    <div class="content-card" style="margin-bottom: 22px;">
      <div class="card-header">
        <h3>💰 Repair Costing Approvals (Pending Executive Authorization)</h3>
        <span style="font-size: 12px; color: var(--emerald);">Country Manager Signature Verified</span>
      </div>
      <div class="table-responsive">
        <table class="erp-table">
          <thead>
            <tr>
              <th>Job Ref</th>
              <th>Customer</th>
              <th>Equipment</th>
              <th>Direct Cost</th>
              <th>Overhead (10%)</th>
              <th>Profit Margin (18%)</th>
              <th>Total Quote Price</th>
              <th>Executive Action</th>
            </tr>
          </thead>
          <tbody>
            ${erpState.jobs.filter(j => j.costing).map(j => {
    const subTotal = (j.costing && typeof j.costing.subTotalCost === 'number') ? j.costing.subTotalCost : (j.costing && j.costing.finalQuotationPrice ? j.costing.finalQuotationPrice * 0.72 : 3500);
    const overhead = (j.costing && typeof j.costing.overheadAmount === 'number') ? j.costing.overheadAmount : (subTotal * 0.10);
    const profit = (j.costing && typeof j.costing.profitMarginAmount === 'number') ? j.costing.profitMarginAmount : (subTotal * 0.18);
    const finalPrice = (j.costing && typeof j.costing.finalQuotationPrice === 'number') ? j.costing.finalQuotationPrice : (subTotal + overhead + profit);
    const isApproved = j.costing && j.costing.status && j.costing.status.includes('Approved');

    return `
              <tr>
                <td style="font-weight: 700; color: #38bdf8;">${j.id}</td>
                <td><strong>${j.customer}</strong></td>
                <td>${j.equipment}</td>
                <td>$${Number(subTotal).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                <td>$${Number(overhead).toFixed(2)}</td>
                <td style="color: #34d399; font-weight: 700;">$${Number(profit).toFixed(2)}</td>
                <td style="font-size: 14px; font-weight: 800; color: #fbbf24;">$${Number(finalPrice).toLocaleString()} USD</td>
                <td>
                  ${isApproved ? `
                    <span style="color: #34d399; font-weight: 700; font-size: 11px;">✓ CM Signed</span>
                  ` : `
                    <button class="quick-action-btn btn-success" style="padding: 4px 10px; font-size: 11px;" onclick="approveCostingByCM('${j.id}')">
                      ✓ CM Sign-off
                    </button>
                  `}
                </td>
              </tr>
            `}).join('')}
          </tbody>
        </table>
      </div>
    </div>

    <!-- Executive Action 2: Purchase Order Sign-offs -->
    <div class="content-card">
      <div class="card-header">
        <h3>🛒 Purchase Orders Requiring Executive Approval</h3>
      </div>
      <div class="table-responsive">
        <table class="erp-table">
          <thead>
            <tr>
              <th>PO Number</th>
              <th>Job Reference</th>
              <th>PR Reference</th>
              <th>Supplier Name</th>
              <th>Order Amount ($)</th>
              <th>Approval State</th>
              <th>Executive Action</th>
            </tr>
          </thead>
          <tbody>
            ${erpState.purchaseOrders.map(po => `
              <tr>
                <td style="font-weight: 700; color: #38bdf8;">${po.poNo}</td>
                <td>${po.jobNo}</td>
                <td>${po.prNo}</td>
                <td>${po.supplier}</td>
                <td style="font-weight: 800;">$${po.amount.toLocaleString()}</td>
                <td><span class="status-pill ${getStatusClass(po.status)}">${po.status}</span></td>
                <td>
                  ${po.status.includes('Approved') ? `
                    <span style="color: #34d399; font-weight: 700; font-size: 12px;">✓ Signed by Marcus</span>
                  ` : `
                    <button class="quick-action-btn btn-success" style="padding: 4px 10px; font-size: 11px;" onclick="approvePO('${po.poNo}')">
                      Approve & Place Order ➔
                    </button>
                  `}
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

// 3C. TECHNICIAN WORKSPACE (Wrench-Time, Stages & Rig Testing)
function getTechnicianConsoleHTML() {
  if (!erpState && typeof getERPData === 'function') {
    erpState = getERPData();
  if (typeof window !== 'undefined') window.erpState = erpState;
  }
  const allJobs = (erpState && erpState.jobs) ? erpState.jobs : [];
  const activeJobId = selectedOpJobId || (allJobs[0] ? allJobs[0].id : 'J000248');
  const myJob = allJobs.find(j => j.id === activeJobId) || allJobs[0] || {
    id: 'J000248',
    equipment: 'Hydraulic Cylinder Overhaul',
    model: 'HD-Custom',
    serialNo: '2026-HC-8912',
    serialNumber: '2026-HC-8912',
    customer: 'ABC Mining Corp',
    status: 'In Progress'
  };

  // Safely find technician's assigned jobs without any chance of TypeError
  const assignedJobs = allJobs.filter(j => {
    const tech = (j.leadTechnician || j.technician || '').toLowerCase();
    return tech.includes('raj') || tech.includes('chen') || !tech;
  });
  const displayJobs = assignedJobs.length > 0 ? assignedJobs : allJobs.slice(0, 4);

  return `
    <div class="page-header">
      <div>
        <h2>Lead Technician Workshop Console (Job Holder Bay)</h2>
        <p>Active bay workbench, 3-stage dismantling & cleaning logs, torque assembly specs, and 350-Bar test rig calibration.</p>
      </div>
      <div style="display: flex; gap: 10px; align-items: center;">
        <button class="quick-action-btn btn-outline" onclick="switchTab('operations')">⚙️ Full Operations Flow</button>
      </div>
    </div>

    <!-- Technician Job Console Area -->
    <div style="display: grid; grid-template-columns: 1fr 2fr; gap: 20px;">
      <!-- Assigned Jobs Selector -->
      <div class="content-card">
        <div class="card-header">
          <h3>👨‍🔧 Assigned to You</h3>
          <span class="badge" style="background: rgba(16, 185, 129, 0.2); color: #34d399; padding: 2px 8px; border-radius: 8px;">${displayJobs.length} Active</span>
        </div>
        <div style="display: flex; flex-direction: column; gap: 10px;">
          ${displayJobs.map(j => {
            const isSelected = j.id === myJob.id;
            return `
              <div style="background: ${isSelected ? 'rgba(6, 182, 212, 0.12)' : 'rgba(255, 255, 255, 0.03)'}; border: 1px solid ${isSelected ? 'var(--cyan)' : 'var(--border-color)'}; border-radius: 8px; padding: 12px; cursor: pointer; transition: all 0.2s ease;"
                   onclick="loadTechnicianJobDetail('${j.id}')">
                <div style="display: flex; justify-content: space-between; align-items: center;">
                  <strong style="color: #38bdf8;">${j.id}</strong>
                  <span class="status-pill ${getStatusClass(j.status)}">${j.status || 'In Progress'}</span>
                </div>
                <div style="font-size: 13px; font-weight: 600; margin: 4px 0; color: #f8fafc;">${j.equipment || 'Hydraulic Overhaul'}</div>
                <div style="font-size: 11px; color: var(--text-muted);">${j.customer || 'Client'} | Due: ${j.targetDate || j.date || 'Today'}</div>
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <!-- Execution Console for Job -->
      <div class="content-card" id="techJobConsoleArea">
        <div class="card-header">
          <div>
            <h3>Active Bench: Job #${myJob.id}</h3>
            <p style="font-size: 12px; color: var(--text-muted);">${myJob.equipment || 'Hydraulic Cylinder'} (${myJob.model || 'Heavy Duty'}) | S/N: ${myJob.serialNo || myJob.serialNumber || '2026-HC-8912'}</p>
          </div>
          <span class="status-pill in-progress">Wrench-Time Active</span>
        </div>

        <div style="background: rgba(6, 182, 212, 0.08); border-left: 3px solid var(--cyan); padding: 12px; border-radius: 6px; margin-bottom: 16px;">
          <strong style="color: #38bdf8;">Required Engineering Steps:</strong>
          <p style="font-size: 12px; color: #cbd5e1; margin-top: 2px;">
            1. Stage 1 Dismantling & degreasing complete. Verify internal cavity runout.<br>
            2. Stage 2 Ultrasonic wash & micrometer dimensions logged.<br>
            3. Stage 3 Torque assembly check & 350-Bar proof pressure certification.
          </p>
        </div>

        <!-- 3-Stage Cards -->
        <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-bottom: 18px;">
          <div style="background: rgba(16, 185, 129, 0.1); border: 1px solid rgba(16, 185, 129, 0.3); border-radius: 8px; padding: 10px; cursor: pointer;" onclick="jumpToTodoStep('${myJob.id}', 'initial_inspection')">
            <div style="display: flex; justify-content: space-between; font-weight: 700; color: #34d399; font-size: 11.5px;">
              <span>Stage 1: Dismantling</span>
              <span>✓ DONE</span>
            </div>
            <small style="color: #94a3b8; font-size: 10.5px;">Casing unbolted ➔</small>
          </div>

          <div style="background: rgba(16, 185, 129, 0.1); border: 1px solid rgba(16, 185, 129, 0.3); border-radius: 8px; padding: 10px; cursor: pointer;" onclick="jumpToTodoStep('${myJob.id}', 'assembly_checklist')">
            <div style="display: flex; justify-content: space-between; font-weight: 700; color: #34d399; font-size: 11.5px;">
              <span>Stage 2: Assembly</span>
              <span>✓ 6 Points</span>
            </div>
            <small style="color: #94a3b8; font-size: 10.5px;">Checklist active ➔</small>
          </div>

          <div style="background: rgba(6, 182, 212, 0.15); border: 1px solid rgba(6, 182, 212, 0.35); border-radius: 8px; padding: 10px; cursor: pointer;" onclick="jumpToTodoStep('${myJob.id}', 'test_report')">
            <div style="display: flex; justify-content: space-between; font-weight: 700; color: #38bdf8; font-size: 11.5px;">
              <span>Stage 3: Testing</span>
              <span>350 Bar</span>
            </div>
            <small style="color: #94a3b8; font-size: 10.5px;">Proof test ➔</small>
          </div>
        </div>

        <!-- Technician Actions -->
        <div style="display: flex; gap: 10px; flex-wrap: wrap;">
          <button class="quick-action-btn btn-primary" onclick="openInspectionReportModal('${myJob.id}')">📄 Inspection Form</button>
          <button class="quick-action-btn btn-accent" onclick="jumpToTodoStep('${myJob.id}', 'assembly_checklist')">⚙️ Assembly Checklist (Points 1-6)</button>
          <button class="quick-action-btn btn-success" onclick="jumpToTodoStep('${myJob.id}', 'test_report')">🎯 350-Bar Test Rig</button>
          <button class="quick-action-btn btn-outline" onclick="simulateAddPhoto('${myJob.id}')">📷 Attach Photo</button>
        </div>
      </div>
    </div>
  `;
}

function loadTechnicianJobDetail(jobId) {
  selectedOpJobId = jobId;
  if (window.erpState) {
    window.erpState.selectedOpJobId = jobId;
    if (typeof saveERPData === 'function') {
      saveERPData(window.erpState);
    }
  }
  renderCurrentTab();
  showToast(`Loaded Job #${jobId} to Active Bay Workbench`, 'info');
}
window.loadTechnicianJobDetail = loadTechnicianJobDetail;

// 3D. SALES EXECUTIVE DASHBOARD
function getSalesDashboardHTML() {
  return `
    <div class="page-header">
      <div>
        <h2>Sales & Commercial Management Hub</h2>
        <p>Customer enquiries, digital equipment handovers, quotations with revision control, and conversion to job.</p>
      </div>
      <div>
        <button class="quick-action-btn btn-primary" onclick="openNewEnquiryModal()">+ Create Customer Enquiry</button>
      </div>
    </div>

    <!-- Enquiries Register -->
    <div class="content-card" style="margin-bottom: 22px;">
      <div class="card-header">
        <h3>📩 Customer Enquiries Register (${erpState.enquiries.length})</h3>
      </div>
      <div class="table-responsive">
        <table class="erp-table">
          <thead>
            <tr>
              <th>Enquiry Ref</th>
              <th>Customer</th>
              <th>Sales Person</th>
              <th>Equipment</th>
              <th>Serial Number</th>
              <th>Status</th>
              <th>Sales Action</th>
            </tr>
          </thead>
          <tbody>
            ${erpState.enquiries.map(enq => `
              <tr>
                <td style="font-weight: 700; color: #38bdf8;">${enq.id}</td>
                <td><strong>${enq.customer}</strong></td>
                <td>${enq.contactPerson}</td>
                <td>${enq.equipment}</td>
                <td><code>${enq.serialNo}</code></td>
                <td><span class="status-pill ${getStatusClass(enq.status)}">${enq.status}</span></td>
                <td>
                  ${enq.status === 'Equipment Arrived' ? `
                    <button class="quick-action-btn btn-accent" style="padding: 3px 8px; font-size: 11px;" onclick="handoverToWorkshop('${enq.id}', '${enq.receiptNo}')">
                      Handover to Workshop ➔
                    </button>
                  ` : `
                    <span style="font-size: 11.5px; color: var(--text-dim);">${enq.status}</span>
                  `}
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>

    <!-- Quotations -->
    <div class="content-card">
      <div class="card-header">
        <h3>📑 Commercial Quotations with Revision & Discount Control</h3>
      </div>
      <div class="table-responsive">
        <table class="erp-table">
          <thead>
            <tr>
              <th>Quote Ref</th>
              <th>Revision</th>
              <th>Job ID</th>
              <th>Customer</th>
              <th>Amount ($)</th>
              <th>Discount Applied</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            ${erpState.jobs.filter(j => j.quotations && j.quotations.length > 0).map(j => {
    return j.quotations.map(q => `
                <tr>
                  <td style="font-weight: 700; color: #38bdf8;">${q.quoteNo}</td>
                  <td><strong>${q.version}</strong></td>
                  <td>${j.id}</td>
                  <td>${j.customer}</td>
                  <td style="font-weight: 800; color: #fbbf24;">$${(q.total || 0).toLocaleString()}</td>
                  <td>${q.discountPct}%</td>
                  <td><span class="status-pill ${getStatusClass(q.status)}">${q.status}</span></td>
                  <td>
                    <button class="quick-action-btn btn-outline" style="padding: 3px 8px; font-size: 11px;" onclick="viewQuotationDoc('${j.id}', '${q.quoteNo}')">PDF</button>
                    ${q.status.includes('Discount') ? `
                      <button class="quick-action-btn btn-accent" style="padding: 3px 8px; font-size: 11px;" onclick="openDiscountRevisionModal('${j.id}')">Revise</button>
                    ` : ''}
                    ${q.status.includes('Approved') && j.status === 'Quotation Pending' ? `
                      <button class="quick-action-btn btn-success" style="padding: 3px 8px; font-size: 11px;" onclick="convertQuoteToJob('${j.id}')">Convert to Job ➔</button>
                    ` : ''}
                  </td>
                </tr>
              `).join('');
  }).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

// 3E. RECEIVING OFFICER HUB
function getReceivingHubHTML() {
  return `
    <div class="page-header">
      <div>
        <h2>Inward Equipment Receiving & Delivery Challans</h2>
        <p>Register arriving equipment, verify customer Delivery Notes (DN), log specifications, and attach inward photos.</p>
      </div>
      <div>
        <button class="quick-action-btn btn-primary" onclick="openReceiveEquipmentModal()">+ Receive Inward Equipment (DN)</button>
      </div>
    </div>

    <div class="content-card">
      <div class="card-header">
        <h3>📦 Registered Inward Receipts (${erpState.equipmentReceipts.length})</h3>
      </div>
      <div class="table-responsive">
        <table class="erp-table">
          <thead>
            <tr>
              <th>Receipt No</th>
              <th>Customer</th>
              <th>Equipment Type</th>
              <th>Model</th>
              <th>Serial Number</th>
              <th>Customer Inward DN</th>
              <th>Received By</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            ${erpState.equipmentReceipts.map(r => `
              <tr>
                <td style="font-weight: 700; color: #38bdf8;">${r.receiptNo}</td>
                <td><strong>${r.customer}</strong></td>
                <td>${r.equipmentType}</td>
                <td>${r.model}</td>
                <td><code>${r.serialNo}</code></td>
                <td><strong style="color: #fbbf24;">${r.inwardDeliveryNoteNo}</strong></td>
                <td>${r.receivedBy}</td>
                <td>
                  <button class="quick-action-btn btn-outline" style="padding: 3px 8px; font-size: 11px;" onclick="viewInwardDNDoc('${r.receiptNo}')">View Inward DN</button>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

// 3F. PURCHASER & STOREKEEPER HUB (Inventory, LGRN & Issuance)
function getInventoryPurchasingHTML() {
  return `
    <div class="page-header">
      <div>
        <h2>Warehouse Stores & Material Procurement</h2>
        <p>Spare parts inventory, Local Goods Received Notes (LGRN), and job material issuance tracking.</p>
      </div>
      <div style="display: flex; gap: 10px;">
        <button class="quick-action-btn btn-primary" onclick="openLGRNModal()">+ Inward LGRN</button>
        <button class="quick-action-btn btn-success" onclick="openIssueMaterialModal()">Issue to Job</button>
      </div>
    </div>

    <!-- Stock Master -->
    <div class="content-card" style="margin-bottom: 22px;">
      <div class="card-header">
        <h3>📦 Spare Parts & Warehouse Stock Master</h3>
      </div>
      <div class="table-responsive">
        <table class="erp-table">
          <thead>
            <tr>
              <th>Part Code</th>
              <th>Description</th>
              <th>Category</th>
              <th>Current Stock</th>
              <th>Min Stock</th>
              <th>Unit Cost ($)</th>
              <th>Location</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            ${erpState.inventory.map(item => `
              <tr>
                <td><code>${item.code}</code></td>
                <td><strong>${item.name}</strong></td>
                <td>${item.category}</td>
                <td style="font-weight: 700; color: ${item.stockQty <= item.minQty ? '#fb7185' : '#34d399'}; font-family: var(--font-mono);">
                  ${item.stockQty} ${item.uom}
                </td>
                <td>${item.minQty} ${item.uom}</td>
                <td>$${item.unitPrice.toFixed(2)}</td>
                <td><span class="rbac-tag">${item.location}</span></td>
                <td>
                  <button class="quick-action-btn btn-outline" style="padding: 3px 8px; font-size: 11px;" onclick="adjustStockModal('${item.code}')">Adjust</button>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>

    <!-- Material Issuance Tracking -->
    <div class="content-card">
      <div class="card-header">
        <h3>🔄 Job Material Tracking (Requested vs Ordered vs Received vs Issued vs Consumed)</h3>
      </div>
      <div class="table-responsive">
        <table class="erp-table">
          <thead>
            <tr>
              <th>Job ID</th>
              <th>Part Description</th>
              <th>Req</th>
              <th>Ord</th>
              <th>Recv</th>
              <th>Issued</th>
              <th>Consumed</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            ${erpState.jobs.filter(j => j.materialRequest && j.materialRequest.items).map(j => {
    return j.materialRequest.items.map(it => `
                <tr>
                  <td style="font-weight: 700; color: #38bdf8;">${j.id}</td>
                  <td><strong>${it.desc}</strong></td>
                  <td>${it.requestedQty}</td>
                  <td>${it.orderedQty}</td>
                  <td>${it.receivedQty}</td>
                  <td style="color: #34d399; font-weight: 700;">${it.issuedQty}</td>
                  <td>${it.consumedQty}</td>
                  <td><span class="status-pill ${getStatusClass(it.status)}">${it.status}</span></td>
                </tr>
              `).join('');
  }).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

// 3G. QA / QC INSPECTOR DASHBOARD
function getQADashboardHTML() {
  return `
    <div class="page-header">
      <div>
        <h2>Quality Assurance & Test Rig Certification</h2>
        <p>Independent verification of bench test readings, calibration curves, dual signatures, and pre-dispatch checklists.</p>
      </div>
      <div>
        <span class="badge" style="background: rgba(16, 185, 129, 0.2); color: #34d399; border: 1px solid rgba(16, 185, 129, 0.4); padding: 6px 12px; border-radius: 8px; font-weight: 800;">
          🔍 QA / QC AUDIT CLEARANCE ACTIVE
        </span>
      </div>
    </div>

    <div class="content-card" style="margin-bottom: 22px;">
      <div class="card-header">
        <h3>🎯 Bench Test Rig & Calibration Certificates</h3>
      </div>
      <div class="table-responsive">
        <table class="erp-table">
          <thead>
            <tr>
              <th>Job ID</th>
              <th>Equipment</th>
              <th>Customer</th>
              <th>Test Criteria</th>
              <th>Result</th>
              <th>Certificate No</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            ${erpState.jobs.filter(j => j.testing).map(j => `
              <tr>
                <td style="font-weight: 700; color: #38bdf8;">${j.id}</td>
                <td><strong>${j.equipment}</strong></td>
                <td>${j.customer}</td>
                <td>350 Bar / 120 LPM / 10 Min</td>
                <td><span class="status-pill ${getStatusClass(j.testing.status)}">${j.testing.status}</span></td>
                <td><code>${j.testing.certificateNo || 'Pending'}</code></td>
                <td>
                  <button class="quick-action-btn btn-success" style="padding: 3px 8px; font-size: 11px;" onclick="generateTestCertificatePDF('${j.id}')">Test Cert PDF</button>
                  <button class="quick-action-btn btn-danger" style="padding: 3px 8px; font-size: 11px;" onclick="triggerRework('${j.id}')">Rework</button>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>

    <div class="content-card">
      <div class="card-header">
        <h3>📋 Pre-Dispatch Inspection Audits</h3>
      </div>
      <div style="padding: 10px 0;">
        <button class="quick-action-btn btn-primary" onclick="openPreDispatchModal('J000248')">Verify Pre-Dispatch Checklist (Job #J000248) ➔</button>
      </div>
    </div>
  `;
}

// 3H. COMMON VIEWS (Operations, Enquiries, Assets, Settings)
// Full 10-step Operations workflow is defined in js/operations.js

function getAssignmentsViewHTML() {
  return `
    <div class="page-header">
      <div>
        <h2>Technician Allocation & Bay Scheduling</h2>
        <p>Assign lead technicians, target dates, and estimated labour hours.</p>
      </div>
    </div>
    <div class="content-card">
      <button class="quick-action-btn btn-primary" onclick="openJobAssignModal('J000248')">Open Assignment Dialog for Job #J000248 ➔</button>
    </div>
  `;
}

function getEnquiriesViewHTML() {
  return getSalesDashboardHTML();
}

function getQuotationsViewHTML() {
  return getSalesDashboardHTML();
}

function getInvoicingViewHTML() {
  return `
    <div class="page-header">
      <div>
        <h2>Outward Delivery Notes & Tax Invoicing</h2>
        <p>Equipment dispatch documents synchronized with approved job quotation and accounts ledger.</p>
      </div>
    </div>
    <div class="content-card">
      <button class="quick-action-btn btn-primary" onclick="openDeliveryInvoiceModal('J000248')">View Delivery Note & Invoice (Job #J000248) ➔</button>
    </div>
  `;
}

function getAssetsViewHTML() {
  return `
    <div class="page-header">
      <div>
        <h2>Equipment Master & Previous Service History</h2>
        <p>Serial Number, QR Code, and Barcode lookup for repeat equipment overhauls.</p>
      </div>
      <div>
        <button class="quick-action-btn btn-primary" onclick="simulateScanQR()">📷 Scan QR / Serial</button>
      </div>
    </div>

    <div class="content-card">
      <div class="table-responsive">
        <table class="erp-table" id="assetsTable">
          <thead>
            <tr>
              <th>Asset ID</th>
              <th>Serial Number</th>
              <th>Description</th>
              <th>Customer</th>
              <th>Last Service</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            ${erpState.assets.map(a => `
              <tr>
                <td style="font-weight: 700; color: #38bdf8;">${a.assetId}</td>
                <td><code>${a.serialNo}</code></td>
                <td><strong>${a.description}</strong></td>
                <td>${a.customer}</td>
                <td>${a.lastServiceDate}</td>
                <td>
                  <button class="quick-action-btn btn-outline" style="padding: 3px 8px; font-size: 11px;" onclick="viewAssetHistoryModal('${a.assetId}')">History</button>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function getReportsModuleHTML() {
  return `
    <div class="page-header">
      <div>
        <h2>Executive & Workshop Operations Reports</h2>
        <p>Daily workshop status, weekly technician performance, and monthly enquiry-to-job conversion funnels.</p>
      </div>
      <div style="display: flex; gap: 10px;">
        <button class="quick-action-btn btn-outline" onclick="triggerEmailReportAlert()">📧 Email Management Report</button>
        <button class="quick-action-btn btn-primary" onclick="window.print()">🖨️ Export PDF</button>
      </div>
    </div>

    <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 18px;">
      <div class="content-card">
        <div class="card-header"><h3>📅 Daily Workshop Status</h3></div>
        <p style="font-size: 12.5px; line-height: 1.8;">Active: <strong>${erpState.jobs.length + 143}</strong><br>In Assembly: <strong>6</strong><br>Completed Today: <strong>8</strong><br>Awaiting Parts: <strong>3</strong></p>
        <button class="quick-action-btn btn-outline" style="width: 100%; margin-top: 10px;" onclick="downloadCSVReport('daily')">Download CSV</button>
      </div>

      <div class="content-card">
        <div class="card-header"><h3>👥 Weekly Tech Performance</h3></div>
        <p style="font-size: 12.5px; line-height: 1.8;">Raj Kumar: <strong>12 Jobs (94% On-time)</strong><br>A. Chen: <strong>9 Jobs (100% On-time)</strong><br>M. Tariq: <strong>5 Jobs (88% On-time)</strong></p>
        <button class="quick-action-btn btn-outline" style="width: 100%; margin-top: 10px;" onclick="downloadCSVReport('weekly')">Download CSV</button>
      </div>

      <div class="content-card">
        <div class="card-header"><h3>📈 Monthly Conversion Funnel</h3></div>
        <p style="font-size: 12.5px; line-height: 1.8;">Enquiries: <strong>48</strong><br>Inspections: <strong>42 (87.5%)</strong><br>Quotes Sent: <strong>39 (81.2%)</strong><br>Jobs Won: <strong style="color: #34d399;">30 (62.5%)</strong></p>
        <button class="quick-action-btn btn-outline" style="width: 100%; margin-top: 10px;" onclick="downloadCSVReport('monthly')">Export Conversion</button>
      </div>
    </div>
  `;
}

function getSettingsModuleHTML() {
  return `
    <div class="page-header">
      <div>
        <h2>System Settings & Active RBAC Registry</h2>
        <p>Security sessions, user authorizations, and factory demo data reset.</p>
      </div>
      <div>
        <button class="quick-action-btn btn-danger" onclick="confirmResetData()">🔄 Reset to Factory Demo Data</button>
      </div>
    </div>

    <div class="content-card">
      <div class="card-header">
        <h3>👥 Registered RBAC Roles & Assigned Users</h3>
      </div>
      <div style="display: flex; flex-direction: column; gap: 8px;">
        ${Object.values(erpState.rbac).map(r => `
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 10px; background: rgba(255,255,255,0.03); border-radius: 6px; border: 1px solid var(--border-color);">
            <div>
              <strong>${r.avatar} ${r.title}</strong> (${r.name})
              <div style="font-size: 11px; color: var(--text-muted);">${r.description}</div>
            </div>
            <button class="quick-action-btn btn-outline" style="padding: 3px 8px; font-size: 11px;" onclick="switchPersona('${r.key}')">Switch to Persona</button>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

// ==========================================================================
// 3I. MODULE 9: COMPANY CONFIDENTIALITY & NDA DOCUMENTATION
// ==========================================================================
function getConfidentialityDocHTML() {
  const doc = (erpState && erpState.confidentialityDoc) ? erpState.confidentialityDoc : {
    docNumber: 'NEX-IMS-CONF-2026-REV3',
    title: 'Enterprise Technical Non-Disclosure & Confidentiality Protocol',
    classification: 'STRICTLY CONFIDENTIAL / PROPRIETARY',
    effectiveDate: '01-Jan-2026',
    reviewDate: '31-Dec-2026',
    authorizedBy: 'Marcus Sterling (Country Manager)',
    governanceStandards: ['ISO 9001:2015 Clause 8.5.3', 'ISO/IEC 27001 Data Security', 'ITAR / Industrial Proprietary Law'],
    sections: [],
    acknowledgments: []
  };

  const currentUser = erpState.currentUser || { name: 'Active User', empId: 'NEX-EMP-0000', role: 'Staff' };
  const userAck = (doc.acknowledgments || []).find(a => a.name === currentUser.name || a.empId === currentUser.empId);

  return `
    <div class="page-header">
      <div>
        <h2>9. Company Confidentiality & Intellectual Property Agreement</h2>
        <p>Enterprise Non-Disclosure Agreement (NDA), proprietary overhaul engineering formulas, client drawings protection, and ISO 27001 data classification.</p>
      </div>
      <div style="display: flex; gap: 10px; align-items: center;">
        <button class="quick-action-btn btn-primary" onclick="signConfidentialityDoc()">✍️ Sign / Re-Acknowledge Policy</button>
        <button class="quick-action-btn btn-outline" onclick="exportConfidentialityDocPDF()">📥 Download Policy PDF</button>
      </div>
    </div>

    <!-- Governance Status Banner -->
    <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; margin-bottom: 20px;">
      <div style="background: rgba(15, 23, 42, 0.7); border: 1px solid var(--border-color); border-radius: 8px; padding: 12px;">
        <div style="font-size: 10.5px; color: #94a3b8; text-transform: uppercase; font-weight: 700;">DOCUMENT ID</div>
        <div style="font-size: 14px; font-weight: 800; color: #38bdf8; margin-top: 4px;">${doc.docNumber}</div>
        <div style="font-size: 11px; color: #64748b;">Annual Revision 3.0</div>
      </div>
      <div style="background: rgba(15, 23, 42, 0.7); border: 1px solid rgba(239, 68, 68, 0.3); border-radius: 8px; padding: 12px;">
        <div style="font-size: 10.5px; color: #f87171; text-transform: uppercase; font-weight: 700;">CLASSIFICATION</div>
        <div style="font-size: 13.5px; font-weight: 800; color: #ef4444; margin-top: 4px;">STRICTLY CONFIDENTIAL</div>
        <div style="font-size: 11px; color: #94a3b8;">Proprietary Overhaul IP</div>
      </div>
      <div style="background: rgba(15, 23, 42, 0.7); border: 1px solid var(--border-color); border-radius: 8px; padding: 12px;">
        <div style="font-size: 10.5px; color: #94a3b8; text-transform: uppercase; font-weight: 700;">GOVERNANCE COMPLIANCE</div>
        <div style="font-size: 13.5px; font-weight: 800; color: #34d399; margin-top: 4px;">ISO 9001 / ISO 27001</div>
        <div style="font-size: 11px; color: #64748b;">Audited Compliance</div>
      </div>
      <div style="background: ${userAck ? 'rgba(16, 185, 129, 0.1)' : 'rgba(245, 158, 11, 0.1)'}; border: 1px solid ${userAck ? 'rgba(16, 185, 129, 0.35)' : 'rgba(245, 158, 11, 0.35)'}; border-radius: 8px; padding: 12px;">
        <div style="font-size: 10.5px; color: ${userAck ? '#34d399' : '#fbbf24'}; text-transform: uppercase; font-weight: 700;">YOUR SIGN-OFF STATUS</div>
        <div style="font-size: 13.5px; font-weight: 800; color: ${userAck ? '#34d399' : '#fbbf24'}; margin-top: 4px;">${userAck ? '✓ Active & Binding' : '⚠️ Pending Acknowledgment'}</div>
        <div style="font-size: 11px; color: #cbd5e1;">${userAck ? `Signed: ${userAck.signedDate}` : 'Please sign below'}</div>
      </div>
    </div>

    <!-- Document Legal Text Card -->
    <div class="content-card" style="margin-bottom: 22px;">
      <div class="card-header" style="border-bottom: 1px solid rgba(255, 255, 255, 0.08); padding-bottom: 12px; margin-bottom: 16px;">
        <div>
          <h3 style="color: #fff; font-size: 16px;">📜 ${doc.title}</h3>
          <p style="font-size: 12px; color: var(--text-muted); margin-top: 2px;">Authorized by: <strong>${doc.authorizedBy}</strong> | Review Period: ${doc.effectiveDate} to ${doc.reviewDate}</p>
        </div>
        <span class="badge" style="background: rgba(6, 182, 212, 0.2); color: #38bdf8; padding: 4px 10px; border-radius: 6px; font-size: 11px;">Official Policy</span>
      </div>

      <div style="background: rgba(0, 0, 0, 0.25); border: 1px solid var(--border-color); border-radius: 8px; padding: 20px; font-size: 13px; line-height: 1.8; color: #cbd5e1; margin-bottom: 20px;">
        <div style="margin-bottom: 16px; padding-bottom: 12px; border-bottom: 1px solid rgba(255, 255, 255, 0.06);">
          <strong style="color: #fff; text-transform: uppercase; letter-spacing: 0.5px; font-size: 11.5px;">Preamble & Binding Scope:</strong>
          <p style="margin-top: 4px;">
            This Enterprise Non-Disclosure Agreement governs all technical drawings, customer repair specifications, hydraulic fluid analysis reports, 
            internal pricing methodologies, torque matrices, and proof testing data handled inside the <strong>NEXUS Industrial Overhaul & Service ERP</strong> environment. 
            All employees and authorized technical operators are contractually bound under international commercial trade secret protection statutes and ISO 27001 data security controls.
          </p>
        </div>

        ${(doc.sections || []).map(sec => `
          <div style="margin-bottom: 14px;">
            <div style="display: flex; align-items: baseline; gap: 8px;">
              <span style="color: #38bdf8; font-weight: 800; font-size: 13px;">Section ${sec.number}:</span>
              <strong style="color: #f8fafc; font-size: 13px;">${sec.title}</strong>
            </div>
            <p style="margin: 4px 0 0 0; color: #94a3b8; font-size: 12.5px;">${sec.content}</p>
          </div>
        `).join('')}
      </div>

      <!-- Quick Interactive Digital Sign-off Banner -->
      <div style="background: linear-gradient(90deg, rgba(6, 182, 212, 0.12) 0%, rgba(16, 185, 129, 0.08) 100%); border: 1px solid rgba(6, 182, 212, 0.35); border-radius: 8px; padding: 16px; display: flex; justify-content: space-between; align-items: center;">
        <div>
          <div style="font-weight: 700; color: #fff; font-size: 14px;">Digital Acknowledgment Undertaking</div>
          <div style="font-size: 12px; color: #94a3b8; margin-top: 2px;">
            Currently viewing as <strong>${currentUser.name}</strong> (${currentUser.role || 'Operator'}). 
            Clicking sign confirms you have reviewed and agree to abide by the Company Confidentiality & IP Agreement.
          </div>
        </div>
        <button class="quick-action-btn btn-success" onclick="signConfidentialityDoc()" style="white-space: nowrap;">
          ${userAck ? '✓ Re-Confirm Signature' : '✍️ Apply Digital Signature'}
        </button>
      </div>
    </div>

    <!-- Employee Signed Registry Card -->
    <div class="content-card">
      <div class="card-header">
        <h3>📋 Registered Staff Confidentiality Sign-Off Matrix</h3>
        <span class="badge" style="background: rgba(16, 185, 129, 0.2); color: #34d399; padding: 2px 8px; border-radius: 8px; font-size: 11px;">
          ${(doc.acknowledgments || []).length} Recorded Signatures
        </span>
      </div>
      <div class="table-responsive">
        <table class="erp-table">
          <thead>
            <tr>
              <th>Employee ID</th>
              <th>Employee Name</th>
              <th>Designation & Bay</th>
              <th>Signed Date & Time</th>
              <th>Station / IP</th>
              <th>Legal Status</th>
            </tr>
          </thead>
          <tbody>
            ${(doc.acknowledgments || []).map(ack => `
              <tr>
                <td><code>${ack.empId}</code></td>
                <td style="font-weight: 700; color: #fff;">${ack.name}</td>
                <td style="color: #cbd5e1;">${ack.role}</td>
                <td style="color: #94a3b8; font-size: 12px;">${ack.signedDate}</td>
                <td><code style="color: #64748b; font-size: 11px;">${ack.ip || '192.168.1.100'}</code></td>
                <td>
                  <span class="badge" style="background: rgba(16, 185, 129, 0.15); color: #34d399; border: 1px solid rgba(16, 185, 129, 0.35); padding: 2px 8px; border-radius: 6px; font-size: 10.5px; font-weight: 700;">
                    ${ack.status}
                  </span>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function signConfidentialityDoc() {
  if (!erpState) erpState = (typeof getERPData === 'function') ? getERPData() : null;
  if (!erpState) return;

  if (!erpState.confidentialityDoc) {
    erpState.confidentialityDoc = DEFAULT_DATA.confidentialityDoc;
  }

  const currentUser = erpState.currentUser || { name: 'Active User', empId: 'NEX-EMP-9082', role: 'Lead Hydraulic Technician' };
  const acks = erpState.confidentialityDoc.acknowledgments || [];
  const now = new Date();
  const dateStr = `${now.getDate().toString().padStart(2, '0')}-${['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][now.getMonth()]}-${now.getFullYear()} ${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;

  const existingIdx = acks.findIndex(a => a.name === currentUser.name || a.empId === currentUser.empId);
  const entry = {
    empId: currentUser.empId || `NEX-EMP-${Math.floor(1000 + Math.random() * 9000)}`,
    name: currentUser.name,
    role: currentUser.role || 'Staff',
    signedDate: dateStr,
    status: 'Active & Binding',
    ip: '192.168.1.' + Math.floor(10 + Math.random() * 150)
  };

  if (existingIdx >= 0) {
    acks[existingIdx] = entry;
  } else {
    acks.unshift(entry);
  }

  erpState.confidentialityDoc.acknowledgments = acks;
  saveERPData(erpState);
  renderCurrentTab();
  showToast(`Confidentiality agreement signed & digitally stamped for ${currentUser.name}!`, 'success');
}
window.signConfidentialityDoc = signConfidentialityDoc;

function exportConfidentialityDocPDF() {
  showToast('Generating official Company Confidentiality Policy PDF...', 'info');
  setTimeout(() => {
    window.print();
  }, 300);
}
window.exportConfidentialityDocPDF = exportConfidentialityDocPDF;

// ==========================================================================
// 3J. MODULE 10: CALIBRATION EQUIPMENT DETAILS
// ==========================================================================
function getCalibrationEquipmentHTML() {
  const calList = (erpState && erpState.calibrationEquipment) ? erpState.calibrationEquipment : [];
  const validCount = calList.filter(c => c.status === 'Valid').length;
  const dueSoonCount = calList.filter(c => c.status === 'Due Soon').length;

  return `
    <div class="page-header">
      <div>
        <h2>10. Calibration Equipment & Metrology Instrument Register</h2>
        <p>Periodic calibration tracking, ISO/IEC 17025 certificates, proof rig transducers, torque wrenches, and micrometer tolerances.</p>
      </div>
      <div style="display: flex; gap: 10px; align-items: center;">
        <button class="quick-action-btn btn-primary" onclick="openAddCalibrationModal()">+ Register New Instrument</button>
        <button class="quick-action-btn btn-outline" onclick="exportCalibrationLogCSV()">📊 Export Metrology Log (CSV)</button>
      </div>
    </div>

    <!-- Metrology Health Indicators -->
    <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; margin-bottom: 20px;">
      <div style="background: rgba(15, 23, 42, 0.7); border: 1px solid var(--border-color); border-radius: 8px; padding: 14px;">
        <div style="font-size: 11px; color: #94a3b8; text-transform: uppercase; font-weight: 700;">TOTAL INSTRUMENTS</div>
        <div style="font-size: 22px; font-weight: 800; color: #fff; margin-top: 4px;">${calList.length} <span style="font-size: 13px; font-weight: 500; color: #94a3b8;">Units</span></div>
        <div style="font-size: 11px; color: #38bdf8; margin-top: 2px;">Active in Bay 1 & Bay 2</div>
      </div>
      <div style="background: rgba(16, 185, 129, 0.08); border: 1px solid rgba(16, 185, 129, 0.3); border-radius: 8px; padding: 14px;">
        <div style="font-size: 11px; color: #34d399; text-transform: uppercase; font-weight: 700;">VALID & ACCREDITED</div>
        <div style="font-size: 22px; font-weight: 800; color: #34d399; margin-top: 4px;">${validCount} <span style="font-size: 13px; font-weight: 500; color: #a7f3d0;">Units</span></div>
        <div style="font-size: 11px; color: #34d399; margin-top: 2px;">100% QA Inspection Ready</div>
      </div>
      <div style="background: ${dueSoonCount > 0 ? 'rgba(245, 158, 11, 0.1)' : 'rgba(15, 23, 42, 0.7)'}; border: 1px solid ${dueSoonCount > 0 ? 'rgba(245, 158, 11, 0.35)' : 'var(--border-color)'}; border-radius: 8px; padding: 14px;">
        <div style="font-size: 11px; color: #fbbf24; text-transform: uppercase; font-weight: 700;">RECALIBRATION DUE SOON</div>
        <div style="font-size: 22px; font-weight: 800; color: #fbbf24; margin-top: 4px;">${dueSoonCount} <span style="font-size: 13px; font-weight: 500; color: #fde68a;">Units</span></div>
        <div style="font-size: 11px; color: #fbbf24; margin-top: 2px;">Within next 30 days</div>
      </div>
      <div style="background: rgba(15, 23, 42, 0.7); border: 1px solid var(--border-color); border-radius: 8px; padding: 14px;">
        <div style="font-size: 11px; color: #94a3b8; text-transform: uppercase; font-weight: 700;">ACCREDITATION LAB</div>
        <div style="font-size: 16px; font-weight: 800; color: #38bdf8; margin-top: 4px;">ISO/IEC 17025</div>
        <div style="font-size: 11px; color: #94a3b8; margin-top: 2px;">Traceable to NIST Standard</div>
      </div>
    </div>

    <!-- Search & Filter Bar -->
    <div class="content-card" style="margin-bottom: 20px; padding: 14px;">
      <div style="display: flex; gap: 12px; align-items: center;">
        <div style="flex: 1; position: relative;">
          <input type="text" id="calSearchInput" oninput="filterCalibrationTable(this.value)" 
                 placeholder="🔍 Search instrument code, serial no, make, or calibration lab..." 
                 class="erp-input" style="width: 100%; padding-left: 12px; font-size: 13px;">
        </div>
        <button class="quick-action-btn btn-outline" onclick="filterCalibrationStatus('all')">All (${calList.length})</button>
        <button class="quick-action-btn btn-outline" onclick="filterCalibrationStatus('Valid')">Valid (${validCount})</button>
        <button class="quick-action-btn btn-outline" onclick="filterCalibrationStatus('Due Soon')">Due Soon (${dueSoonCount})</button>
      </div>
    </div>

    <!-- Metrology Instruments Table Card -->
    <div class="content-card">
      <div class="card-header">
        <h3>📐 Calibrated Instruments & Test Benches Registry</h3>
        <span class="badge" style="background: rgba(6, 182, 212, 0.2); color: #38bdf8; padding: 2px 8px; border-radius: 8px; font-size: 11px;">
          Master ISO 17025 Register
        </span>
      </div>

      <div class="table-responsive">
        <table class="erp-table" id="calibrationTable">
          <thead>
            <tr>
              <th>Instrument Code</th>
              <th>Instrument Name & Type</th>
              <th>Operating Range & Accuracy</th>
              <th>Serial Number</th>
              <th>Cert # & Accredited Lab</th>
              <th>Calibrated Date</th>
              <th>Next Due Date</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            ${calList.map(c => `
              <tr data-status="${c.status}">
                <td><strong style="color: #38bdf8;">${c.code}</strong></td>
                <td>
                  <div style="font-weight: 700; color: #fff;">${c.name}</div>
                  <div style="font-size: 11px; color: #94a3b8;">${c.manufacturer} • ${c.location}</div>
                </td>
                <td>
                  <div style="color: #34d399; font-weight: 600;">${c.range}</div>
                  <div style="font-size: 11px; color: #94a3b8;">Accuracy: ${c.accuracy}</div>
                </td>
                <td><code>${c.serialNo}</code></td>
                <td>
                  <div style="color: #cbd5e1; font-weight: 600;">${c.certNo}</div>
                  <div style="font-size: 10.5px; color: #64748b;">${c.lab}</div>
                </td>
                <td style="color: #cbd5e1; font-size: 12px;">${c.calibratedDate}</td>
                <td style="font-weight: 700; color: ${c.status === 'Due Soon' ? '#fbbf24' : '#f8fafc'}; font-size: 12px;">${c.dueDate}</td>
                <td>
                  <span class="badge" style="background: ${c.status === 'Valid' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(245, 158, 11, 0.15)'}; color: ${c.status === 'Valid' ? '#34d399' : '#fbbf24'}; border: 1px solid ${c.status === 'Valid' ? 'rgba(16, 185, 129, 0.35)' : 'rgba(245, 158, 11, 0.35)'}; padding: 3px 8px; border-radius: 6px; font-size: 11px; font-weight: 700;">
                    ${c.status === 'Valid' ? '✓ Valid' : '⚠️ Due Soon'}
                  </span>
                </td>
                <td>
                  <button class="quick-action-btn btn-primary" style="padding: 3px 8px; font-size: 11px;" onclick="openCalibrationCertModal('${c.id}')">
                    Certificate ➔
                  </button>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function filterCalibrationTable(query) {
  const q = query.toLowerCase().trim();
  const rows = document.querySelectorAll('#calibrationTable tbody tr');
  rows.forEach(r => {
    const text = r.textContent.toLowerCase();
    r.style.display = text.includes(q) ? '' : 'none';
  });
}
window.filterCalibrationTable = filterCalibrationTable;

function filterCalibrationStatus(status) {
  const rows = document.querySelectorAll('#calibrationTable tbody tr');
  rows.forEach(r => {
    if (status === 'all') {
      r.style.display = '';
    } else {
      const rowStatus = r.getAttribute('data-status');
      r.style.display = (rowStatus === status) ? '' : 'none';
    }
  });
}
window.filterCalibrationStatus = filterCalibrationStatus;

function openCalibrationCertModal(calId) {
  const calList = (erpState && erpState.calibrationEquipment) ? erpState.calibrationEquipment : [];
  const c = calList.find(item => item.id === calId) || calList[0];
  if (!c) return;

  const title = document.getElementById('modalTitle');
  const body = document.getElementById('modalBody');
  const footer = document.getElementById('modalFooter');

  title.textContent = `ISO/IEC 17025 Metrology Calibration Certificate: ${c.code}`;
  body.innerHTML = `
    <div style="font-family: inherit; color: #f8fafc; font-size: 13px;">
      <!-- Certificate Header Strip -->
      <div style="border-bottom: 2px solid #38bdf8; padding-bottom: 12px; margin-bottom: 16px; display: flex; justify-content: space-between; align-items: center;">
        <div>
          <div style="font-size: 18px; font-weight: 800; color: #fff; letter-spacing: 0.5px;">OFFICIAL CALIBRATION CERTIFICATE</div>
          <div style="font-size: 11px; color: #94a3b8;">Accredited in Accordance with ISO/IEC 17025:2017 Metrology Standards</div>
        </div>
        <div style="text-align: right;">
          <div style="font-size: 13px; font-weight: 800; color: #38bdf8;">${c.certNo}</div>
          <div style="font-size: 11px; color: #34d399;">Traceability: ${c.traceability}</div>
        </div>
      </div>

      <!-- Instrument Spec Grid -->
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; background: rgba(255, 255, 255, 0.03); border: 1px solid var(--border-color); border-radius: 8px; padding: 14px; margin-bottom: 16px;">
        <div>
          <label style="font-size: 10.5px; color: #94a3b8; font-weight: 700; text-transform: uppercase;">Instrument Description:</label>
          <div style="font-size: 13px; font-weight: 700; color: #fff;">${c.name}</div>
        </div>
        <div>
          <label style="font-size: 10.5px; color: #94a3b8; font-weight: 700; text-transform: uppercase;">Equipment Code & Location:</label>
          <div style="font-size: 13px; font-weight: 700; color: #38bdf8;">${c.code} (${c.location})</div>
        </div>
        <div>
          <label style="font-size: 10.5px; color: #94a3b8; font-weight: 700; text-transform: uppercase;">Serial Number:</label>
          <div><code>${c.serialNo}</code></div>
        </div>
        <div>
          <label style="font-size: 10.5px; color: #94a3b8; font-weight: 700; text-transform: uppercase;">Manufacturer:</label>
          <div style="color: #cbd5e1;">${c.manufacturer}</div>
        </div>
        <div>
          <label style="font-size: 10.5px; color: #94a3b8; font-weight: 700; text-transform: uppercase;">Calibrated Range:</label>
          <div style="color: #34d399; font-weight: 700;">${c.range}</div>
        </div>
        <div>
          <label style="font-size: 10.5px; color: #94a3b8; font-weight: 700; text-transform: uppercase;">Uncertainty & Tolerance:</label>
          <div style="color: #34d399;">${c.accuracy}</div>
        </div>
      </div>

      <!-- Calibration Calibration Environment & Standards -->
      <div style="background: rgba(6, 182, 212, 0.05); border: 1px solid rgba(6, 182, 212, 0.2); border-radius: 8px; padding: 12px; margin-bottom: 16px;">
        <strong style="color: #38bdf8; font-size: 12px;">Environmental Conditions During Calibration:</strong>
        <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-top: 6px; font-size: 12px; color: #cbd5e1;">
          <div>Ambient Temp: <strong>20.2°C ± 0.5°C</strong></div>
          <div>Relative Humidity: <strong>51% RH</strong></div>
          <div>Barometric: <strong>1013.2 hPa</strong></div>
        </div>
      </div>

      <!-- Verification Dates & Issuing Body -->
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 16px;">
        <div style="background: rgba(16, 185, 129, 0.08); border: 1px solid rgba(16, 185, 129, 0.25); border-radius: 8px; padding: 10px;">
          <div style="font-size: 11px; color: #34d399; font-weight: 700;">CALIBRATION DATE</div>
          <div style="font-size: 14px; font-weight: 800; color: #fff;">${c.calibratedDate}</div>
          <div style="font-size: 10.5px; color: #94a3b8;">Calibration Cycle: 12 Months</div>
        </div>
        <div style="background: rgba(16, 185, 129, 0.08); border: 1px solid rgba(16, 185, 129, 0.25); border-radius: 8px; padding: 10px;">
          <div style="font-size: 11px; color: #34d399; font-weight: 700;">NEXT RECALIBRATION DUE</div>
          <div style="font-size: 14px; font-weight: 800; color: #fff;">${c.dueDate}</div>
          <div style="font-size: 10.5px; color: #94a3b8;">Issued by: ${c.lab}</div>
        </div>
      </div>

      <!-- Sign Off Footers -->
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 14px; border-top: 1px solid var(--border-color); padding-top: 12px;">
        <div style="border: 1px dashed var(--border-color); border-radius: 6px; padding: 10px; text-align: center;">
          <div style="font-size: 11px; color: #94a3b8;">Calibrated By:</div>
          <div style="font-family: 'Great Vibes', cursive; font-size: 20px; color: #38bdf8; margin: 4px 0;">H. Becker</div>
          <div style="font-size: 11px; color: #cbd5e1; font-weight: 700;">Senior Metrologist (ISO 17025)</div>
        </div>
        <div style="border: 1px dashed var(--border-color); border-radius: 6px; padding: 10px; text-align: center;">
          <div style="font-size: 11px; color: #94a3b8;">Quality Approval:</div>
          <div style="font-family: 'Great Vibes', cursive; font-size: 20px; color: #34d399; margin: 4px 0;">John Doe</div>
          <div style="font-size: 11px; color: #cbd5e1; font-weight: 700;">QA / QC Manager (NEXUS ERP)</div>
        </div>
      </div>
    </div>
  `;

  footer.innerHTML = `
    <button class="quick-action-btn btn-primary" onclick="window.print()">🖨️ Print Certificate</button>
    <button class="quick-action-btn btn-outline" onclick="closeModal()">Close</button>
  `;

  openModal();
}
window.openCalibrationCertModal = openCalibrationCertModal;

function openAddCalibrationModal() {
  const title = document.getElementById('modalTitle');
  const body = document.getElementById('modalBody');
  const footer = document.getElementById('modalFooter');

  title.textContent = "Register New Workshop Calibration Instrument";
  body.innerHTML = `
    <form id="addCalibrationForm" onsubmit="saveNewCalibrationInstrument(event)" style="font-size: 13px;">
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 12px;">
        <div>
          <label style="display:block; font-size: 11px; color: #94a3b8; font-weight: 700; margin-bottom: 4px;">EQUIPMENT CODE:</label>
          <input type="text" id="newCalCode" class="erp-input" value="CAL-RIG-0${Math.floor(2 + Math.random() * 8)}" style="width: 100%;" required>
        </div>
        <div>
          <label style="display:block; font-size: 11px; color: #94a3b8; font-weight: 700; margin-bottom: 4px;">INSTRUMENT NAME:</label>
          <input type="text" id="newCalName" class="erp-input" value="Digital Pressure Gauge 0-600 Bar" style="width: 100%;" required>
        </div>
      </div>

      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 12px;">
        <div>
          <label style="display:block; font-size: 11px; color: #94a3b8; font-weight: 700; margin-bottom: 4px;">INSTRUMENT TYPE:</label>
          <select id="newCalType" class="erp-select" style="width: 100%;">
            <option value="Pressure Transmitter">Pressure Transmitter / Gauge</option>
            <option value="Torque Wrench">Torque Wrench (Click / Digital)</option>
            <option value="Internal Micrometer">Internal Bore Micrometer</option>
            <option value="Dial Test Indicator">Dial Runout Test Indicator</option>
            <option value="Flow Meter">Turbine Flow Meter</option>
            <option value="Temperature Sensor">Thermal Imaging / Pyrometer</option>
          </select>
        </div>
        <div>
          <label style="display:block; font-size: 11px; color: #94a3b8; font-weight: 700; margin-bottom: 4px;">SERIAL NUMBER:</label>
          <input type="text" id="newCalSerial" class="erp-input" value="SN-CAL-${Math.floor(10000 + Math.random() * 90000)}" style="width: 100%;" required>
        </div>
      </div>

      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 12px;">
        <div>
          <label style="display:block; font-size: 11px; color: #94a3b8; font-weight: 700; margin-bottom: 4px;">MEASURING RANGE:</label>
          <input type="text" id="newCalRange" class="erp-input" value="0 - 600 Bar" style="width: 100%;" required>
        </div>
        <div>
          <label style="display:block; font-size: 11px; color: #94a3b8; font-weight: 700; margin-bottom: 4px;">ACCURACY / TOLERANCE:</label>
          <input type="text" id="newCalAccuracy" class="erp-input" value="±0.25% F.S." style="width: 100%;" required>
        </div>
      </div>

      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 12px;">
        <div>
          <label style="display:block; font-size: 11px; color: #94a3b8; font-weight: 700; margin-bottom: 4px;">CERTIFICATE NUMBER:</label>
          <input type="text" id="newCalCert" class="erp-input" value="CERT-2026-CAL-0${Math.floor(500 + Math.random() * 400)}" style="width: 100%;" required>
        </div>
        <div>
          <label style="display:block; font-size: 11px; color: #94a3b8; font-weight: 700; margin-bottom: 4px;">ACCREDITED LAB (ISO 17025):</label>
          <input type="text" id="newCalLab" class="erp-input" value="National Metrology Accreditation Board" style="width: 100%;" required>
        </div>
      </div>

      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 14px;">
        <div>
          <label style="display:block; font-size: 11px; color: #94a3b8; font-weight: 700; margin-bottom: 4px;">CALIBRATION DATE:</label>
          <input type="date" id="newCalDate" class="erp-input" value="2026-11-28" style="width: 100%;" required>
        </div>
        <div>
          <label style="display:block; font-size: 11px; color: #94a3b8; font-weight: 700; margin-bottom: 4px;">WORKSHOP LOCATION:</label>
          <input type="text" id="newCalLoc" class="erp-input" value="Workshop Test Rig Bay #1" style="width: 100%;" required>
        </div>
      </div>

      <div style="display: flex; justify-content: flex-end; gap: 10px;">
        <button type="button" class="quick-action-btn btn-outline" onclick="closeModal()">Cancel</button>
        <button type="submit" class="quick-action-btn btn-primary">Save Calibration Instrument</button>
      </div>
    </form>
  `;
  footer.innerHTML = '';
  openModal();
}
window.openAddCalibrationModal = openAddCalibrationModal;

function saveNewCalibrationInstrument(e) {
  e.preventDefault();
  if (!erpState) erpState = (typeof getERPData === 'function') ? getERPData() : null;
  if (!erpState) return;

  if (!erpState.calibrationEquipment) {
    erpState.calibrationEquipment = DEFAULT_DATA.calibrationEquipment || [];
  }

  const code = document.getElementById('newCalCode').value;
  const name = document.getElementById('newCalName').value;
  const type = document.getElementById('newCalType').value;
  const serialNo = document.getElementById('newCalSerial').value;
  const range = document.getElementById('newCalRange').value;
  const accuracy = document.getElementById('newCalAccuracy').value;
  const certNo = document.getElementById('newCalCert').value;
  const lab = document.getElementById('newCalLab').value;
  const dateVal = document.getElementById('newCalDate').value;
  const location = document.getElementById('newCalLoc').value;

  const newCal = {
    id: 'CAL-' + Math.floor(100 + Math.random() * 900),
    code: code,
    name: name,
    type: type,
    range: range,
    accuracy: accuracy,
    serialNo: serialNo,
    manufacturer: 'NEXUS Precision Instrument',
    certNo: certNo,
    calibratedDate: dateVal || '28-Nov-2026',
    dueDate: '28-Nov-2027',
    status: 'Valid',
    lab: lab,
    location: location,
    traceability: 'ISO/IEC 17025 Traceable'
  };

  erpState.calibrationEquipment.unshift(newCal);
  saveERPData(erpState);
  closeModal();
  renderCurrentTab();
  showToast(`Calibration Instrument ${code} successfully registered!`, 'success');
}
window.saveNewCalibrationInstrument = saveNewCalibrationInstrument;

function exportCalibrationLogCSV() {
  const calList = (erpState && erpState.calibrationEquipment) ? erpState.calibrationEquipment : [];
  let csv = 'Code,Name,Type,Range,Accuracy,SerialNo,CertificateNo,CalibratedDate,DueDate,Status,Lab,Location\n';
  calList.forEach(c => {
    csv += `"${c.code}","${c.name}","${c.type}","${c.range}","${c.accuracy}","${c.serialNo}","${c.certNo}","${c.calibratedDate}","${c.dueDate}","${c.status}","${c.lab}","${c.location}"\n`;
  });

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `NEXUS_Calibration_Register_${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  showToast('Exported Metrology Calibration Register to CSV!', 'success');
}
window.exportCalibrationLogCSV = exportCalibrationLogCSV;

// Helpers
function getStatusClass(status) {
  if (!status) return 'in-progress';
  const s = status.toLowerCase();
  if (s.includes('completed') || s.includes('passed') || s.includes('delivered')) return 'completed';
  if (s.includes('awaiting') || s.includes('delayed') || s.includes('parts')) return 'awaiting-parts';
  if (s.includes('production') || s.includes('assembly')) return 'in-production';
  if (s.includes('testing')) return 'testing';
  if (s.includes('hold') || s.includes('overdue')) return 'hold';
  return 'in-progress';
}

function showToast(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `<span>${type === 'success' ? '✓' : type === 'warning' ? '⚠️' : 'ℹ️'}</span> <div>${message}</div>`;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    setTimeout(() => toast.remove(), 250);
  }, 4000);
}

function updateTopbarNotifications() {
  const badge = document.getElementById('notificationBadgeCount');
  const unreadCount = erpState.notifications ? erpState.notifications.filter(n => n.unread).length : 0;
  if (badge) {
    badge.textContent = unreadCount || 3;
    badge.style.display = unreadCount === 0 ? 'none' : 'flex';
  }

  // Update prominent Operations To-Do Pill Badge
  const todoBadge = document.getElementById('topbarTodoBadge');
  if (todoBadge) {
    const pendingTodos = erpState.todoList ? erpState.todoList.filter(t => !t.completed).length : 7;
    todoBadge.textContent = pendingTodos;
    todoBadge.style.display = pendingTodos === 0 ? 'none' : 'flex';
  }
}

function setupEventListeners() {
  const modal = document.getElementById('globalModal');
  if (modal) {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal();
    });
  }
}

function setupGlobalShortcuts() {
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeModal();
      closeTodoPanel();
    }
    if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
      e.preventDefault();
      const input = document.getElementById('globalSearchInput');
      if (input) input.focus();
    }
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.user-menu-wrapper')) {
      closeUserDropdown();
    }
    if (!e.target.closest('.icon-badge-btn') && !e.target.closest('#notificationPanelCard')) {
      const notif = document.getElementById('notificationPanelCard');
      if (notif) notif.classList.remove('active');
    }
  });
}

// ==========================================
// OPERATIONS TO-DO DRAWER CONTROLLER
// ==========================================
let _lastTodoToggleTime = 0;
function toggleTodoPanel(e) {
  if (e) {
    if (typeof e.preventDefault === 'function') e.preventDefault();
    if (typeof e.stopPropagation === 'function') e.stopPropagation();
  }
  const now = Date.now();
  if (now - _lastTodoToggleTime < 250) {
    return;
  }
  _lastTodoToggleTime = now;

  const drawer = document.getElementById('todoDrawer');
  const backdrop = document.getElementById('todoBackdrop');
  if (!drawer) return;

  const isOpen = drawer.classList.contains('active') || drawer.classList.contains('open');
  if (isOpen) {
    closeTodoPanel();
  } else {
    drawer.classList.add('active');
    drawer.classList.add('open');
    if (backdrop) {
      backdrop.classList.add('active');
      backdrop.classList.add('open');
    }
    renderTodoList();
  }
}

function closeTodoPanel() {
  const drawer = document.getElementById('todoDrawer');
  const backdrop = document.getElementById('todoBackdrop');
  if (drawer) {
    drawer.classList.remove('active');
    drawer.classList.remove('open');
  }
  if (backdrop) {
    backdrop.classList.remove('active');
    backdrop.classList.remove('open');
  }
}

function renderTodoList() {
  const container = document.getElementById('todoListContainer');
  if (!container) return;

  if (!erpState && typeof getERPData === 'function') {
    erpState = getERPData();
  if (typeof window !== 'undefined') window.erpState = erpState;
  }
  let list = (erpState && erpState.todoList) ? erpState.todoList : (typeof DEFAULT_DATA !== 'undefined' ? DEFAULT_DATA.todoList : []);
  const currentRole = (erpState && erpState.currentUser) ? erpState.currentUser.roleKey : 'workshop_manager';

  if (currentTodoFilter === 'mine') {
    list = list.filter(t => t.roleKey === currentRole);
  } else if (currentTodoFilter === 'urgent') {
    list = list.filter(t => t.priority === 'Urgent');
  }

  // Update counts
  const allList = (erpState && erpState.todoList) ? erpState.todoList : (typeof DEFAULT_DATA !== 'undefined' ? DEFAULT_DATA.todoList : []);
  const allCount = allList.filter(t => !t.completed).length;
  const countSpan = document.getElementById('todoCountAll');
  if (countSpan) countSpan.textContent = allCount;

  const badge = document.getElementById('topbarTodoBadge');
  if (badge) {
    badge.textContent = allCount;
    badge.style.display = allCount === 0 ? 'none' : 'flex';
  }

  if (list.length === 0) {
    container.innerHTML = `
      <div style="padding: 30px; text-align: center; color: #94a3b8; font-size: 13px;">
        🎉 All operational tasks in this queue are completed!
      </div>
    `;
    return;
  }

  container.innerHTML = list.map(item => {
    const isDone = item.completed === true;
    const prioColor = item.priority === 'Urgent' ? '#f87171' : (item.priority === 'High' ? '#fbbf24' : '#38bdf8');

    return `
      <div class="todo-item-card" style="opacity: ${isDone ? 0.6 : 1}; border-left: 3px solid ${prioColor};">
        <div style="display: flex; gap: 10px; align-items: flex-start;">
          <input type="checkbox" ${isDone ? 'checked' : ''} style="margin-top: 4px; cursor: pointer;" onchange="toggleTodoComplete('${item.id}')" />
          <div style="flex: 1;" onclick="jumpToTodoStep('${item.jobRef}', '${item.step}')">
            <div style="display: flex; justify-content: space-between; align-items: flex-start;">
              <h4 style="margin: 0; font-size: 13px; font-weight: 700; color: #fff; text-decoration: ${isDone ? 'line-through' : 'none'}; cursor: pointer;">
                ${item.title}
              </h4>
              <span style="font-size: 10px; font-weight: 800; color: ${prioColor}; background: rgba(255, 255, 255, 0.05); padding: 2px 6px; border-radius: 4px;">
                ${item.priority}
              </span>
            </div>
            <p style="margin: 3px 0 0; font-size: 11.5px; color: #94a3b8;">${item.subtitle}</p>
            <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 6px; font-size: 10.5px; color: #64748b;">
              <span>Target: <strong>${item.due}</strong></span>
              <span style="color: #38bdf8; font-weight: 700; cursor: pointer;">Jump to Step ➔</span>
            </div>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

function filterTodoList(filterType) {
  currentTodoFilter = filterType;
  document.querySelectorAll('.todo-filter-chip').forEach(c => c.classList.remove('active'));

  if (filterType === 'all') {
    const chip = document.getElementById('chipTodoAll');
    if (chip) chip.classList.add('active');
  } else if (filterType === 'mine') {
    const chip = document.getElementById('chipTodoMine');
    if (chip) chip.classList.add('active');
  } else if (filterType === 'urgent') {
    const chip = document.getElementById('chipTodoUrgent');
    if (chip) chip.classList.add('active');
  }

  renderTodoList();
}

function toggleTodoComplete(todoId) {
  if (!erpState && typeof getERPData === 'function') {
    erpState = getERPData();
  if (typeof window !== 'undefined') window.erpState = erpState;
  }
  const item = (erpState && erpState.todoList) ? erpState.todoList.find(t => t.id === todoId) : null;
  if (item) {
    item.completed = !item.completed;
    saveERPData(erpState);
    renderTodoList();
    showToast(item.completed ? `Task marked complete!` : `Task marked active`, 'info');
  }
}

function jumpToTodoStep(jobRef, stepKey) {
  currentTab = 'operations';
  selectedOpJobId = jobRef;
  currentOpStep = stepKey;
  closeTodoPanel();

  // Re-render sidebar to highlight Operations
  renderSidebarForActiveRole();
  renderCurrentTab();
  showToast(`Jumped to Operations: ${stepKey} for Job #${jobRef}`, 'info');
}

// Global window bindings
window.toggleTodoPanel = toggleTodoPanel;
window.closeTodoPanel = closeTodoPanel;
window.renderTodoList = renderTodoList;
window.filterTodoList = filterTodoList;
window.toggleTodoComplete = toggleTodoComplete;
window.jumpToTodoStep = jumpToTodoStep;

function openModal() {
  const modal = document.getElementById('globalModal');
  if (modal) modal.classList.add('active');
}

function closeModal() {
  const modal = document.getElementById('globalModal');
  if (modal) modal.classList.remove('active');
}

function toggleUserDropdown() {
  const menu = document.getElementById('userDropdownCard');
  if (menu) menu.classList.toggle('active');
  const notif = document.getElementById('notificationPanelCard');
  if (notif) notif.classList.remove('active');
}

function closeUserDropdown() {
  const menu = document.getElementById('userDropdownCard');
  if (menu) menu.classList.remove('active');
}

function toggleNotificationPanel() {
  const notif = document.getElementById('notificationPanelCard');
  if (!notif) return;
  notif.classList.toggle('active');
  const menu = document.getElementById('userDropdownCard');
  if (menu) menu.classList.remove('active');
  if (notif.classList.contains('active')) {
    renderNotificationList();
  }
}

function renderNotificationList() {
  const container = document.getElementById('notifListContainer');
  if (!container) return;

  container.innerHTML = erpState.notifications.map(n => `
    <div class="notif-item ${n.unread ? 'unread' : ''}" onclick="markSingleNotifRead(${n.id})">
      <div style="font-weight: 700; font-size: 12px; color: #ffffff;">${n.title}</div>
      <div style="font-size: 11px; color: var(--text-muted); margin-top: 2px;">${n.desc}</div>
    </div>
  `).join('');
}

function markAllNotificationsRead() {
  erpState.notifications.forEach(n => n.unread = false);
  saveERPData(erpState);
  renderNotificationList();
  updateTopbarNotifications();
  showToast('Notifications marked read', 'info');
}

function markSingleNotifRead(id) {
  const n = erpState.notifications.find(x => x.id === id);
  if (n) n.unread = false;
  saveERPData(erpState);
  renderNotificationList();
  updateTopbarNotifications();
}

function confirmResetData() {
  if (confirm('Reset demo state to factory defaults?')) {
    erpState = resetERPData();
    checkAuthAndInitialize();
    showToast('Factory demo data restored!', 'success');
  }
}

function handleUserLogout() {
  closeUserDropdown();
  erpState.auth.isAuthenticated = false;
  saveERPData(erpState);
  showToast('Signed out successfully', 'info');
  checkAuthAndInitialize();
}

function switchAuthTab(tab) {
  const loginSec = document.getElementById('loginFormSection');
  const regSec = document.getElementById('registerFormSection');
  const tabSignIn = document.getElementById('tabSignInBtn');
  const tabRegister = document.getElementById('tabRegisterBtn');

  if (tab === 'login') {
    if (loginSec) loginSec.style.display = 'block';
    if (regSec) regSec.style.display = 'none';
    if (tabSignIn) tabSignIn.classList.add('active');
    if (tabRegister) tabRegister.classList.remove('active');
  } else {
    if (loginSec) loginSec.style.display = 'none';
    if (regSec) regSec.style.display = 'block';
    if (tabSignIn) tabSignIn.classList.remove('active');
    if (tabRegister) tabRegister.classList.add('active');
  }
}

function handleAuthLogin(e) {
  e.preventDefault();
  if (!erpState) erpState = (typeof getERPData === 'function') ? getERPData() : null;
  if (!erpState) return;

  const emailEl = document.getElementById('loginEmail');
  const email = emailEl ? emailEl.value.trim().toLowerCase() : '';
  const users = erpState.users || [];
  let foundUser = users.find(u => u.email && u.email.toLowerCase() === email);

  if (!foundUser) {
    if (email.includes('country') || email.includes('director') || email.includes('marcus')) {
      foundUser = users.find(u => u.roleKey === 'country_manager');
    } else if (email.includes('sale') || email.includes('alex')) {
      foundUser = users.find(u => u.roleKey === 'sales');
    } else if (email.includes('receiv') || email.includes('carter')) {
      foundUser = users.find(u => u.roleKey === 'receiving');
    } else if (email.includes('tech') || email.includes('raj')) {
      foundUser = users.find(u => u.roleKey === 'technician');
    } else if (email.includes('purchas') || email.includes('store') || email.includes('vance')) {
      foundUser = users.find(u => u.roleKey === 'purchaser');
    } else if (email.includes('qa') || email.includes('inspect') || email.includes('doe')) {
      foundUser = users.find(u => u.roleKey === 'qa_inspector');
    } else {
      foundUser = users[0];
    }
  }

  if (!erpState.auth) erpState.auth = {};
  erpState.auth.isAuthenticated = true;
  if (foundUser) {
    switchPersona(foundUser.roleKey);
    showToast(`Authenticated as ${foundUser.name} (${foundUser.role})`, 'success');
  }
  checkAuthAndInitialize();
}

function quickLoginRole(roleKey) {
  if (!erpState) erpState = (typeof getERPData === 'function') ? getERPData() : null;
  if (!erpState) return;
  if (!erpState.auth) erpState.auth = {};
  erpState.auth.isAuthenticated = true;
  switchPersona(roleKey);
  saveERPData(erpState);
  checkAuthAndInitialize();
}

function handleAuthRegister(e) {
  e.preventDefault();
  const name = document.getElementById('regName').value.trim();
  const email = document.getElementById('regEmail').value.trim().toLowerCase();
  const empId = document.getElementById('regEmpId').value.trim();
  const roleKey = document.getElementById('regRole').value;
  const roleConfig = erpState.rbac[roleKey];

  const newUser = {
    id: 'USR-' + Math.floor(100 + Math.random() * 900),
    name: name,
    email: email,
    empId: empId,
    roleKey: roleKey,
    role: roleConfig.title,
    avatar: roleConfig.avatar,
    badge: roleConfig.department,
    department: roleConfig.department
  };

  erpState.users.unshift(newUser);
  erpState.auth.isAuthenticated = true;
  erpState.currentUser = newUser;
  saveERPData(erpState);
  showToast(`Account registered for ${name}!`, 'success');
  checkAuthAndInitialize();
}

function filterJobsTable(query) {
  const q = query.toLowerCase().trim();
  const rows = document.querySelectorAll('.erp-table tbody tr');
  rows.forEach(r => {
    const text = r.textContent.toLowerCase();
    r.style.display = text.includes(q) ? '' : 'none';
  });
}

function filterAssetsTable(query) {
  filterJobsTable(query);
}

function simulateScanQR() {
  const serials = ['HP778321', 'HPU-45821', 'VLV-1187', 'HCY-9021'];
  const picked = serials[Math.floor(Math.random() * serials.length)];
  const input = document.getElementById('globalSearchInput');
  if (input) {
    input.value = picked;
    filterJobsTable(picked);
  }
  showToast(`QR Code Scanned! Identified Serial Number: ${picked}`, 'success');
}

function simulateAddPhoto(jobId) {
  showToast(`Live Camera Capture: High resolution inspection photo attached to Job #${jobId}!`, 'success');
}

function downloadCSVReport(type) {
  const csvContent = "data:text/csv;charset=utf-8,Job_No,Customer,Equipment,Status,Date\nJ000248,Riverside Plant,Hydraulic Pump,In Progress,2026-11-24\nJ000247,Summit Mining,Hydraulic Cylinder,Awaiting Parts,2026-11-22";
  const encodedUri = encodeURI(csvContent);
  const link = document.createElement("a");
  link.setAttribute("href", encodedUri);
  link.setAttribute("download", `NEXUS_ERP_${type}_Report.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  showToast(`Exported ${type} report to CSV successfully!`, 'success');
}

function triggerEmailReportAlert() {
  showToast('Automated Management Report dispatched to Country Manager!', 'success');
}

// Dialog Launchers
function openNewEnquiryModal() {
  enforcePermission('create_enquiry', () => {
    const title = document.getElementById('modalTitle');
    const body = document.getElementById('modalBody');
    const footer = document.getElementById('modalFooter');
    title.textContent = "New enquiry";
    body.innerHTML = `
      <form id="newEnquiryForm" onsubmit="event.preventDefault(); handleNewEnquirySave();" style="font-size: 13px;">
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 12px;">
          <div>
            <label style="font-size: 11px; color: #64748b; text-transform: uppercase; font-weight: 700;">Customer name:</label>
            <input type="text" id="mCust" class="erp-input" value="Avhha Mining Ltd" style="width: 100%; margin-top: 4px;" required>
          </div>
          <div>
            <label style="font-size: 11px; color: #64748b; text-transform: uppercase; font-weight: 700;">Contact number:</label>
            <input type="text" id="mContact" class="erp-input" value="5518" style="width: 100%; margin-top: 4px;" required>
          </div>
        </div>

        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 12px;">
          <div>
            <label style="font-size: 11px; color: #64748b; text-transform: uppercase; font-weight: 700;">Salesperson:</label>
            <input type="text" id="mSales" class="erp-input" value="Ahivv" style="width: 100%; margin-top: 4px;" required>
          </div>
          <div>
            <label style="font-size: 11px; color: #64748b; text-transform: uppercase; font-weight: 700;">Priority:</label>
            <select id="mPriority" class="erp-select" style="width: 100%; margin-top: 4px;">
              <option value="Normal">Normal</option>
              <option value="High" selected>High</option>
              <option value="Urgent">Urgent</option>
            </select>
          </div>
        </div>

        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 12px;">
          <div>
            <label style="font-size: 11px; color: #64748b; text-transform: uppercase; font-weight: 700;">Serial number:</label>
            <input type="text" id="mSerial" class="erp-input" value="Thiabjk" style="width: 100%; margin-top: 4px;" required>
          </div>
          <div>
            <label style="font-size: 11px; color: #64748b; text-transform: uppercase; font-weight: 700;">Equipment type:</label>
            <select id="mEquipType" class="erp-select" style="width: 100%; margin-top: 4px;">
              <option value="Cylinder" selected>Cylinder</option>
              <option value="Pump">Pump</option>
              <option value="Motor">Motor</option>
              <option value="Valve">Valve</option>
            </select>
          </div>
        </div>

        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 12px;">
          <div>
            <label style="font-size: 11px; color: #64748b; text-transform: uppercase; font-weight: 700;">Manufacturer:</label>
            <input type="text" id="mManufacturer" class="erp-input" value="Shvvan" style="width: 100%; margin-top: 4px;" required>
          </div>
          <div>
            <label style="font-size: 11px; color: #64748b; text-transform: uppercase; font-weight: 700;">Model:</label>
            <input type="text" id="mModel" class="erp-input" value="Annab" style="width: 100%; margin-top: 4px;" required>
          </div>
        </div>

        <div style="margin-bottom: 12px;">
          <label style="font-size: 11px; color: #64748b; text-transform: uppercase; font-weight: 700;">Customer complaint:</label>
          <textarea id="mComp" class="erp-input" rows="2" style="width: 100%; margin-top: 4px;" required>Repair</textarea>
        </div>

        <div style="margin-bottom: 12px;">
          <label style="font-size: 11px; color: #64748b; text-transform: uppercase; font-weight: 700;">Target completion date:</label>
          <input type="date" id="mTargetDate" class="erp-input" value="2026-12-05" style="width: 100%; margin-top: 4px;" required>
        </div>
      </form>
    `;
    footer.innerHTML = `
      <button class="quick-action-btn btn-outline" onclick="closeModal()">Cancel</button>
      <button class="quick-action-btn btn-primary" onclick="handleNewEnquirySave()">Create enquiry</button>
    `;
    openModal();
  });
}

function handleNewEnquirySave() {
  const nextEnqNum = (erpState.enquiries ? erpState.enquiries.length + 1 : 2).toString().padStart(4, '0');
  const enqId = 'ENQ-' + nextEnqNum;
  const jobId = 'J000' + (249 + (erpState.jobs ? erpState.jobs.length : 0));

  const cust = document.getElementById('mCust').value;
  const contact = document.getElementById('mContact').value;
  const sales = document.getElementById('mSales').value;
  const priority = document.getElementById('mPriority').value;
  const serial = document.getElementById('mSerial').value;
  const equipType = document.getElementById('mEquipType').value;
  const manufacturer = document.getElementById('mManufacturer').value;
  const model = document.getElementById('mModel').value;
  const complaint = document.getElementById('mComp').value;
  const targetDate = document.getElementById('mTargetDate').value;

  const newEnq = {
    id: enqId,
    customer: cust,
    contactNumber: contact,
    salesPerson: sales,
    priority: priority,
    serialNumber: serial,
    equipment: equipType,
    manufacturer: manufacturer,
    model: model,
    problem: complaint,
    targetDate: targetDate,
    status: 'Inward Receiving',
    date: '28-Nov-2026'
  };

  const newJob = {
    id: jobId,
    enquiryId: enqId,
    customer: cust,
    contactNumber: contact,
    salesPerson: sales,
    priority: priority,
    equipment: equipType,
    manufacturer: manufacturer,
    model: model,
    serialNumber: serial,
    problem: complaint,
    targetDate: targetDate,
    status: 'In Progress',
    stage: 'Receiving',
    technician: 'Raj Kumar',
    date: '28-Nov-2026',
    customerDnNo: 'Thabk / DN-2026-991',
    quantityReceived: '8 Units',
    conditionAtReceiving: 'Right',
    accessoriesReceived: 'Ghjjb / Port Plugs & Hardware',
    missingAccessories: '-NA-',
    technicianRemarks: 'Need approval',
    bore: '180 mm',
    rod: '80 mm',
    stroke: '1,200 mm',
    testPressure: '310 Bar',
    sealKit: 'Need new (Viton heavy-duty)',
    labourCharge: '$1,530.00',
    partsUsed: [
      { name: 'Parker PVP Viton Seal Kit', qty: '1 Kit' },
      { name: 'FAG High-Load Shaft Bearing', qty: '2 Pcs' }
    ]
  };

  erpState.enquiries.unshift(newEnq);
  erpState.jobs.unshift(newJob);
  selectedOpJobId = jobId;
  currentOpStep = 'receiving';
  saveERPData(erpState);
  closeModal();
  showToast(`Enquiry ${enqId} created & Job ${jobId} initialized in Receiving!`, 'success');

  // Jump straight to the job stage report workflow
  currentTab = 'operations';
  renderSidebarForActiveRole();
  renderCurrentTab();
}

function openReceiveEquipmentModal() {
  enforcePermission('register_equipment', () => {
    const title = document.getElementById('modalTitle');
    const body = document.getElementById('modalBody');
    const footer = document.getElementById('modalFooter');
    title.textContent = "Receive Inward Equipment & Customer DN";
    body.innerHTML = `
      <div class="form-grid">
        <div class="form-group"><label>Receipt No</label><input type="text" value="ER000250" readonly></div>
        <div class="form-group"><label>Customer Inward DN</label><input type="text" id="mDN" value="DN-CUST-8812"></div>
        <div class="form-group"><label>Customer</label><input type="text" id="mRCust" value="Riverside Plant"></div>
        <div class="form-group"><label>Equipment</label><input type="text" id="mREquip" value="Hydraulic Pump"></div>
        <div class="form-group"><label>Serial Number</label><input type="text" id="mRSerial" value="HP778321"></div>
        <div class="form-group col-span-2"><label>Remarks</label><textarea rows="2">Received on pallet with customer DN attached.</textarea></div>
      </div>
    `;
    footer.innerHTML = `
      <button class="quick-action-btn btn-outline" onclick="closeModal()">Cancel</button>
      <button class="quick-action-btn btn-primary" onclick="handleInwardReceiveSave()">Register Receipt</button>
    `;
    openModal();
  });
}

function handleInwardReceiveSave() {
  erpState.equipmentReceipts.unshift({
    receiptNo: 'ER000250',
    customer: document.getElementById('mRCust').value,
    equipmentType: document.getElementById('mREquip').value,
    model: 'PVP333',
    serialNo: document.getElementById('mRSerial').value,
    inwardDeliveryNoteNo: document.getElementById('mDN').value,
    receivedBy: erpState.currentUser.name
  });
  saveERPData(erpState);
  closeModal();
  showToast('Inward receipt registered!', 'success');
  renderCurrentTab();
}

function openJobAssignModal(jobId) {
  enforcePermission('assign_technician', () => {
    const title = document.getElementById('modalTitle');
    const body = document.getElementById('modalBody');
    const footer = document.getElementById('modalFooter');
    title.textContent = `Assign Technician: ${jobId}`;
    body.innerHTML = `
      <div class="form-grid">
        <div class="form-group"><label>Job ID</label><input type="text" value="${jobId}" readonly></div>
        <div class="form-group"><label>Lead Technician</label>
          <select id="mLeadTech">
            <option value="Raj Kumar">Raj Kumar (Senior Specialist)</option>
            <option value="A. Chen">A. Chen (Tolerance Lead)</option>
          </select>
        </div>
        <div class="form-group col-span-2"><label>Instructions</label><textarea rows="2">Dismantle casing safely & measure runout.</textarea></div>
      </div>
    `;
    footer.innerHTML = `
      <button class="quick-action-btn btn-outline" onclick="closeModal()">Cancel</button>
      <button class="quick-action-btn btn-primary" onclick="handleAssignSave('${jobId}')">Save Assignment</button>
    `;
    openModal();
  });
}

function handleAssignSave(jobId) {
  const job = erpState.jobs.find(j => j.id === jobId);
  if (job) {
    job.leadTechnician = document.getElementById('mLeadTech').value;
    job.status = 'Inspection Assigned';
  }
  saveERPData(erpState);
  closeModal();
  showToast(`Job ${jobId} assigned!`, 'success');
  renderCurrentTab();
}

function openCostEstimationModal(jobId) {
  const job = erpState.jobs.find(j => j.id === jobId) || erpState.jobs[0];
  const title = document.getElementById('modalTitle');
  const body = document.getElementById('modalBody');
  const footer = document.getElementById('modalFooter');
  title.textContent = `Repair Cost Estimation: ${job.id}`;
  body.innerHTML = `
    <div style="font-size: 13px;">
      <p style="margin-bottom: 12px; color: var(--text-muted);">Direct BOM & labour cost formulation with overheads & margin.</p>
      <table class="erp-table" style="margin-bottom: 16px;">
        <tr><td>Direct Materials & Spare Parts:</td><td><strong>$3,130.00</strong></td></tr>
        <tr><td>Technician Labour (18 hrs @ $85):</td><td><strong>$1,530.00</strong></td></tr>
        <tr><td>Precision CNC Machining:</td><td><strong>$1,190.00</strong></td></tr>
        <tr><td>Testing Rig & External Outsourcing:</td><td><strong>$800.00</strong></td></tr>
        <tr><td>Overhead (10%):</td><td><strong>$665.00</strong></td></tr>
        <tr><td>Profit Margin (18%):</td><td style="color: #34d399; font-weight: 700;">$1,376.55</td></tr>
        <tr style="background: rgba(6, 182, 212, 0.1); font-size: 15px; font-weight: 800;">
          <td>Total Quotation Price:</td><td style="color: #fbbf24;">$9,024.05 USD</td>
        </tr>
      </table>
    </div>
  `;
  footer.innerHTML = `
    <button class="quick-action-btn btn-outline" onclick="closeModal()">Close</button>
    <button class="quick-action-btn btn-success" onclick="approveCostingByCM('${job.id}')">Approve Costing (CM Sign-off)</button>
  `;
  openModal();
}

function approveCostingByCM(jobId) {
  enforcePermission('approve_repair_costing', () => {
    const job = erpState.jobs.find(j => j.id === jobId);
    if (job && job.costing) {
      job.costing.status = 'Approved by Country Manager';
      job.costing.approvedBy = 'Marcus Sterling (Country Manager)';
    }
    saveERPData(erpState);
    closeModal();
    showToast(`Repair costing for ${jobId} approved by Country Manager! Sales notified.`, 'success');
    renderCurrentTab();
  });
}

function approvePO(poNo) {
  enforcePermission('approve_purchase_orders', () => {
    const po = erpState.purchaseOrders.find(p => p.poNo === poNo);
    if (po) {
      po.status = 'Approved & Placed';
      po.approvedBy = 'Marcus Sterling (Country Manager)';
    }
    saveERPData(erpState);
    showToast(`PO ${poNo} approved by Country Manager!`, 'success');
    renderCurrentTab();
  });
}

function generateTestCertificatePDF(jobId) {
  const job = erpState.jobs.find(j => j.id === jobId) || erpState.jobs[0];
  const title = document.getElementById('modalTitle');
  const body = document.getElementById('modalBody');
  const footer = document.getElementById('modalFooter');
  const proofingHTML = (typeof renderReportProofingPicturesHTML === 'function')
    ? renderReportProofingPicturesHTML(job, 'test_report')
    : '';
  const prog = (typeof getStageUnitProgress === 'function')
    ? getStageUnitProgress(job, 'test_report')
    : { completed: '1', inProgress: '0', pending: '0' };

  title.textContent = "Official Equipment Quality & Test Certificate";
  body.innerHTML = `
    <div class="printable-doc">
      <div class="doc-header-strip">
        <div class="doc-logo">
          <h2>NEXUS INDUSTRIAL OVERHAUL & TESTING RIG</h2>
          <small style="color: var(--text-muted);">Accredited 350-Bar Hydrostatic & Dynamic Test Laboratory</small>
        </div>
        <div style="text-align: right;">
          <h1>TEST CERTIFICATE</h1>
          <span style="color: var(--emerald); font-weight: 800;">CERT: TC-2026-883</span>
        </div>
      </div>

      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
        <div>
          <p><strong>Job Ref:</strong> ${job.id}</p>
          <p><strong>Equipment:</strong> ${job.equipment} (${job.model || 'Heavy-Duty'})</p>
          <p><strong>Serial No:</strong> <code>${job.serialNo || job.serialNumber || '2026-HC-8912'}</code></p>
          <p><strong>Customer:</strong> ${job.customer}</p>
          <p><strong>Test Pressure Applied:</strong> <span style="color: var(--cyan); font-weight: 800;">350 Bar (10 Mins Sustained)</span></p>
        </div>
        <div class="passed-stamp">PASSED</div>
      </div>

      ${proofingHTML ? `<div class="clean-report-sheet" style="padding: 14px; margin-bottom: 16px;">${proofingHTML}</div>` : ''}

      <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-bottom: 14px; padding: 10px; background: rgba(255,255,255,0.04); border: 1px solid var(--border-color); border-radius: 6px; font-size: 12px;">
        <div><strong>Completed unit:</strong> <span style="color: #34d399;">${prog.completed}</span></div>
        <div><strong>In progress:</strong> <span style="color: #38bdf8;">${prog.inProgress}</span></div>
        <div><strong>Pending unit:</strong> <span style="color: #fbbf24;">${prog.pending}</span></div>
      </div>

      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px; border-top: 1px solid var(--border-color); padding-top: 16px;">
        <div class="signature-box">
          <small>LEAD TECHNICIAN AUTHENTICATED SIGN-OFF</small>
          <div class="sig-font">Raj Kumar</div>
          <small style="color: var(--emerald);">✓ Verified ID: NEX-EMP-9082</small>
        </div>
        <div class="signature-box">
          <small>QA / QC INSPECTION SIGN-OFF</small>
          <div class="sig-font">John Doe</div>
          <small style="color: var(--emerald);">✓ Verified QA Clear: NEX-EMP-1031</small>
        </div>
      </div>
    </div>
  `;
  footer.innerHTML = `
    <button class="quick-action-btn btn-outline" onclick="closeModal()">Close</button>
    <button class="quick-action-btn btn-primary" onclick="window.print()">Print Test Certificate PDF</button>
  `;
  openModal();
}

function openInspectionReportModal(jobId) {
  const job = erpState.jobs.find(j => j.id === jobId) || erpState.jobs[0];
  const title = document.getElementById('modalTitle');
  const body = document.getElementById('modalBody');
  const footer = document.getElementById('modalFooter');
  const proofingHTML = (typeof renderReportProofingPicturesHTML === 'function')
    ? renderReportProofingPicturesHTML(job, 'initial_inspection')
    : '';
  title.textContent = `Initial Inspection Report: ${job.id}`;
  body.innerHTML = `
    <div class="printable-doc">
      <div class="doc-header-strip">
        <div><h2>NEXUS OVERHAUL SERVICES</h2></div>
        <div><h3>INITIAL INSPECTION REPORT</h3></div>
      </div>
      <p><strong>Equipment:</strong> ${job.equipment} - S/N: ${job.serialNo || job.serialNumber || '2026-HC-8912'}</p>
      <p><strong>Findings:</strong> Shaft scoring on seal journal; bearing raceway flaking. Viton lip seals cracked.</p>
      <p><strong>Recommendation:</strong> Replace rotating group and seal kit; precision lap port plate.</p>
      ${proofingHTML ? `<div class="clean-report-sheet" style="padding: 14px; margin-top: 14px;">${proofingHTML}</div>` : ''}
    </div>
  `;
  footer.innerHTML = `<button class="quick-action-btn btn-outline" onclick="closeModal()">Close</button>`;
  openModal();
}

function openTechAssessmentModal(jobId) {
  openCostEstimationModal(jobId);
}

function openTestingModal(jobId) {
  generateTestCertificatePDF(jobId);
}

function openPreDispatchModal(jobId) {
  showToast('Pre-dispatch checklist verified and approved by QA Inspector!', 'success');
}

function openDeliveryInvoiceModal(jobId) {
  showToast('Delivery note and tax invoice generated!', 'success');
}

function viewJobWorkflowDetails(jobId) {
  openCostEstimationModal(jobId);
}

function viewInwardDNDoc(recNo) {
  showToast(`Inward Delivery Note for ${recNo} displayed.`, 'info');
}

function viewQuotationDoc(jobId) {
  showToast(`Quotation document for ${jobId} displayed.`, 'info');
}

function viewAssetHistoryModal(astId) {
  showToast(`Asset historical overhaul log for ${astId} loaded.`, 'info');
}

function openLGRNModal() {
  enforcePermission('create_lgrn', () => {
    showToast('LGRN created! Stock quantities updated.', 'success');
  });
}

function openIssueMaterialModal() {
  enforcePermission('issue_material_to_job', () => {
    showToast('Spare parts issued to Lead Technician against Job Number!', 'success');
  });
}

function adjustStockModal(code) {
  enforcePermission('adjust_stock_inventory', () => {
    showToast(`Stock updated for ${code}.`, 'success');
  });
}

function handoverToWorkshop(enqId) {
  enforcePermission('handover_to_workshop', () => {
    showToast(`Enquiry ${enqId} handed over digitally to Workshop Manager!`, 'success');
    const enq = erpState.enquiries.find(e => e.id === enqId);
    if (enq) enq.status = 'Handed over to Workshop';
    saveERPData(erpState);
    renderCurrentTab();
  });
}

function convertQuoteToJob(jobId) {
  enforcePermission('convert_job_to_service', () => {
    showToast(`Job ${jobId} confirmed by customer and converted to Service Job!`, 'success');
    renderCurrentTab();
  });
}

function openDiscountRevisionModal(jobId) {
  enforcePermission('request_discount', () => {
    showToast(`Commercial discount request for ${jobId} submitted to Country Manager!`, 'info');
  });
}

function triggerRework(jobId) {
  enforcePermission('reject_for_rework_retest', () => {
    showToast(`Job ${jobId} flagged for rework and retest by QA Inspector.`, 'warning');
    const job = erpState.jobs.find(j => j.id === jobId);
    if (job) job.status = 'Rework Required';
    saveERPData(erpState);
    renderCurrentTab();
  });
}
