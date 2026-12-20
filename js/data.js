/**
 * NEXUS Industrial Overhaul & Service ERP - Data Engine & Session Storage Persistence
 * Implements strict Role-Based Access Control (RBAC) across 7 distinct personas.
 */

const STORAGE_KEY = 'NEXUS_CAL_ERP_V4';

// 11 Standard Unified ERP Modules (Calibration renamed to Asset)
const COMMON_ERP_MODULES = [
  { id: 'dashboard', num: '0', label: 'Dashboard', icon: '📊', badge: '', primaryRoles: ['admin', 'authorized_person'] },
  { id: 'sales', num: '1', label: '1. Sales', icon: '💼', badge: '3', primaryRoles: [] },
  { id: 'operations', num: '2', label: '2. Operation', icon: '⚙️', badge: 'Cal', primaryRoles: ['inspector', 'qa_qc', 'authorized_person'] },
  { id: 'inventory', num: '3', label: '3. Inventory', icon: '📦', badge: 'Stores', primaryRoles: [] },
  { id: 'purchase', num: '4', label: '4. Purchase', icon: '🛒', badge: '2', primaryRoles: [] },
  { id: 'technician', num: '5', label: '5. Job', icon: '🔧', badge: 'Tech', primaryRoles: ['inspector'] },
  { id: 'reports', num: '6', label: '6. Reports', icon: '📑', badge: '', primaryRoles: ['qa_qc', 'authorized_person'] },
  { id: 'assets', num: '7', label: '7. Asset', icon: '🏭', badge: '', primaryRoles: ['admin'] },
  { id: 'settings', num: '8', label: '8. Setting', icon: '🛡️', badge: 'IMS', primaryRoles: ['admin'] },
  { id: 'confidentiality_doc', num: '9', label: '9. DMS', icon: '🔒', badge: 'Doc', primaryRoles: ['admin', 'qa_qc'] },
  { id: 'calibration_equipment', num: '10', label: '10. Calibration Equipment', icon: '📐', badge: 'ISO', primaryRoles: ['inspector', 'qa_qc', 'admin'] }
];

// Roles from Document.docx
const RBAC_CONFIG = {
  admin: {
    key: 'admin',
    name: 'Jackson P Sam',
    title: 'Admin',
    avatar: '⭐',
    badge: 'System Admin',
    department: 'Administration',
    allowedTabs: COMMON_ERP_MODULES,
    defaultTab: 'dashboard',
    permissions: ['full_system_access', 'manage_users', 'manage_templates', 'approve_calibration', 'generate_certificate', 'print_label'],
    description: 'Manages users, customers, master equipment, templates, and has full system access.'
  },
  inspector: {
    key: 'inspector',
    name: 'Shijumon Jolly',
    title: 'Inspector',
    avatar: '🔧',
    badge: 'Calibration Inspector',
    department: 'Calibration Lab',
    allowedTabs: COMMON_ERP_MODULES,
    defaultTab: 'operations',
    permissions: ['accept_assigned_job', 'enter_readings', 'submit_for_review'],
    description: 'Enters calibration observations and UUT readings, saves drafts, and submits for QA/QC review.'
  },
  qa_qc: {
    key: 'qa_qc',
    name: 'Jobin Chacko',
    title: 'QA/QC',
    avatar: '🔍',
    badge: 'QA/QC Engineer',
    department: 'Quality Assurance',
    allowedTabs: COMMON_ERP_MODULES,
    defaultTab: 'operations',
    permissions: ['review_calibration', 'approve_calibration', 'reject_calibration', 'accept_handover'],
    description: 'Reviews calibration data and readings; approves or rejects with a mandatory remark.'
  },
  authorized_person: {
    key: 'authorized_person',
    name: 'S. Patel',
    title: 'Authorized Person',
    avatar: '✍️',
    badge: 'Authorized Signatory',
    department: 'Calibration Lab',
    allowedTabs: COMMON_ERP_MODULES,
    defaultTab: 'operations',
    permissions: ['generate_certificate', 'print_label', 'create_revision', 'handover_to_lab', 'send_quotation', 'convert_service_to_job'],
    description: 'Generates official Calibration Certificates (PDF), locks records, and prints QR labels.'
  },
  client_public: {
    key: 'client_public',
    name: 'Client Viewer',
    title: 'Client / Public',
    avatar: '📱',
    badge: 'QR View-Only',
    department: 'External Client',
    allowedTabs: [{ id: 'operations', label: 'QR Certificate Verify', icon: '🔍' }],
    defaultTab: 'operations',
    permissions: ['view_qr_certificate'],
    description: 'Scans QR code to view certificate status, instrument details, due date, and download PDF (view-only).'
  }
};

const DEFAULT_USERS = [
  { id: 'USR-001', name: 'Jackson P Sam', email: 'admin@nexus-erp.com', password: 'password123', roleKey: 'admin', role: 'Admin', avatar: '⭐', badge: 'System Admin', department: 'Administration', lastLogin: '2026-12-19 08:30', empId: 'CAL-EMP-0001' },
  { id: 'USR-002', name: 'Shijumon Jolly', email: 'inspector@nexus-erp.com', password: 'password123', roleKey: 'inspector', role: 'Inspector', avatar: '🔧', badge: 'Calibration Inspector', department: 'Calibration Lab', lastLogin: '2026-12-19 08:45', empId: 'CAL-EMP-1002' },
  { id: 'USR-003', name: 'Jobin Chacko', email: 'qa@nexus-erp.com', password: 'password123', roleKey: 'qa_qc', role: 'QA/QC', avatar: '🔍', badge: 'QA/QC Engineer', department: 'Quality Assurance', lastLogin: '2026-12-19 09:00', empId: 'CAL-EMP-1003' },
  { id: 'USR-004', name: 'S. Patel', email: 'authorized@nexus-erp.com', password: 'password123', roleKey: 'authorized_person', role: 'Authorized Person', avatar: '✍️', badge: 'Authorized Signatory', department: 'Calibration Lab', lastLogin: '2026-12-19 09:15', empId: 'CAL-EMP-1004' },
  { id: 'USR-005', name: 'Client Viewer', email: 'client@nexus-erp.com', password: 'password123', roleKey: 'client_public', role: 'Client / Public', avatar: '📱', badge: 'QR View-Only', department: 'External Client', lastLogin: '2026-12-19 09:30', empId: 'CLIENT-01' }
];

const MASTER_STANDARDS = [
  { id: 'STD-01', name: 'Caliper Checker', serialNo: '9687', certNo: 'KCP/05/26-27/01277', dueDate: '2028-05-20', traceability: 'Accredited By NABL' },
  { id: 'STD-02', name: 'Surface Plate', serialNo: 'W485', certNo: 'RPL-2026-0813-C-009738', dueDate: '2028-07-17', traceability: 'Accredited By NABL(CC-4178)' },
  { id: 'STD-03', name: 'Dead Weight Tester', serialNo: 'DWT-402', certNo: 'NABL/P/2026/8812', dueDate: '2027-09-15', traceability: 'Accredited By NABL' },
  { id: 'STD-04', name: 'Digital Torque Analyzer', serialNo: 'DTA-119', certNo: 'NABL/T/2026/3104', dueDate: '2027-11-30', traceability: 'Accredited By NABL' },
  { id: 'STD-05', name: 'Reference Gauge Block Set (Expired)', serialNo: 'GB-009', certNo: 'OLD-2024-0012', dueDate: '2025-01-10', traceability: 'Expired - Do Not Use' }
];

const INSTRUMENT_TEMPLATES = {
  'Vernier Caliper': {
    rangeResolution: '0 to 300 mm, Resolution: 0.02 mm',
    procedure: 'P11/IC/WI-07.01/REV.03',
    uncertainty: '±0.01 mm',
    unit: 'mm',
    points: [
      { group: 'OUTSIDE', stdVal: '0.0', acceptableError: '0.04' },
      { group: 'OUTSIDE', stdVal: '50.0', acceptableError: '0.04' },
      { group: 'OUTSIDE', stdVal: '100.0', acceptableError: '0.04' },
      { group: 'OUTSIDE', stdVal: '200.0', acceptableError: '0.04' },
      { group: 'OUTSIDE', stdVal: '300.0', acceptableError: '0.04' },
      { group: 'INSIDE', stdVal: '50.0', acceptableError: '0.04' },
      { group: 'INSIDE', stdVal: '100.0', acceptableError: '0.04' },
      { group: 'DEPTH', stdVal: '0.0', acceptableError: '0.04' },
      { group: 'DEPTH', stdVal: '50.0', acceptableError: '0.04' },
      { group: 'DEPTH', stdVal: '100.0', acceptableError: '0.04' }
    ]
  },
  'Pressure Gauge': {
    rangeResolution: '0 to 400 Bar, Resolution: 2 Bar',
    procedure: 'P11/IC/WI-04.02/REV.01',
    uncertainty: '±0.5 Bar',
    unit: 'Bar',
    points: [
      { group: 'ASCENDING', stdVal: '0', acceptableError: '4.0' },
      { group: 'ASCENDING', stdVal: '100', acceptableError: '4.0' },
      { group: 'ASCENDING', stdVal: '200', acceptableError: '4.0' },
      { group: 'ASCENDING', stdVal: '300', acceptableError: '4.0' },
      { group: 'ASCENDING', stdVal: '400', acceptableError: '4.0' },
      { group: 'DESCENDING', stdVal: '300', acceptableError: '4.0' },
      { group: 'DESCENDING', stdVal: '200', acceptableError: '4.0' },
      { group: 'DESCENDING', stdVal: '100', acceptableError: '4.0' },
      { group: 'DESCENDING', stdVal: '0', acceptableError: '4.0' }
    ]
  },
  'Micrometer': {
    rangeResolution: '0 to 25 mm, Resolution: 0.001 mm',
    procedure: 'P11/IC/WI-07.05/REV.02',
    uncertainty: '±0.002 mm',
    unit: 'mm',
    points: [
      { group: 'LINEAR', stdVal: '0.000', acceptableError: '0.004' },
      { group: 'LINEAR', stdVal: '5.120', acceptableError: '0.004' },
      { group: 'LINEAR', stdVal: '10.280', acceptableError: '0.004' },
      { group: 'LINEAR', stdVal: '15.500', acceptableError: '0.004' },
      { group: 'LINEAR', stdVal: '20.000', acceptableError: '0.004' },
      { group: 'LINEAR', stdVal: '25.000', acceptableError: '0.004' }
    ]
  },
  'Torque Wrench': {
    rangeResolution: '40 to 200 Nm, Resolution: 1 Nm',
    procedure: 'P11/IC/WI-09.01/REV.01',
    uncertainty: '±1.2%',
    unit: 'Nm',
    points: [
      { group: '20% FS', stdVal: '40.0', acceptableError: '1.6' },
      { group: '60% FS', stdVal: '120.0', acceptableError: '4.8' },
      { group: '100% FS', stdVal: '200.0', acceptableError: '8.0' }
    ]
  }
};

const DEFAULT_DATA = {
  auth: {
    isAuthenticated: true,
    currentUserId: 'USR-001',
    rememberMe: true,
    loginAlertCount: 3,
    activeSessions: [
      { device: 'Desktop Station #1 - Operations Control', ip: '192.168.1.45', time: 'Active Now', current: true },
      { device: 'Technician Tablet - Lab Bay #2', ip: '192.168.1.112', time: '2 hours ago', current: false },
      { device: 'Mobile Android - Logistics Gate #1', ip: '10.0.4.88', time: 'Yesterday', current: false }
    ]
  },
  users: DEFAULT_USERS,
  currentUser: DEFAULT_USERS[0],
  rbac: RBAC_CONFIG,
  roles: Object.values(RBAC_CONFIG),
  commonModules: COMMON_ERP_MODULES,

  enquiries: [
    {
      id: 'ENQ-2026-091',
      date: '2026-11-23',
      customer: 'Apex Precision Mfg Ltd',
      contactPerson: 'Meera Nair',
      phone: '+1 555-2410',
      email: 'meera@apexprecision.example',
      equipmentName: 'High Pressure Valve Unit',
      equipmentType: 'Valve',
      equipment: 'High Pressure Valve Unit',
      model: 'HPV-800',
      serialNo: 'VLV-1187',
      remarks: 'Internal bypass leakage and actuator sluggishness',
      status: 'Under Quotation Review'
    }
  ],

  equipmentReceipts: [],

  jobs: [
    {
      id: 'J000245',
      receiptNo: 'ER000245',
      enquiryId: 'ENQ-2026-082',
      customer: 'Horizon Infrastructure Ltd',
      equipment: 'Directional Control Valve Block',
      manufacturer: 'Danfoss PVG',
      model: 'PVG-32-6Bank',
      serialNo: 'VLV-1187',
      type: 'Service & Spool Honing',
      priority: 'Low',
      createdDate: '2026-11-10',
      targetDate: '2026-11-22',
      complaint: 'Spool sticking and excessive pilot drain',
      salesperson: 'Alex Turner',
      labManager: 'S. Patel',
      leadTechnician: 'Raj Kumar',
      technicianTeam: ['A. Chen'],
      estimatedHours: 16,
      actualHours: 15,
      status: 'Testing & QA',
      workflowStep: 9,
      managerAccepted: true,
      technicianAccepted: true,
      costing: {
        status: 'Approved by Country Manager',
        preparedBy: 'S. Patel',
        subTotalCost: 2950.00,
        overheadAmount: 295.00,
        profitMarginAmount: 595.00,
        finalQuotationPrice: 3840.00
      },
      testing: {
        testNo: 'TR-000245-1',
        status: 'Passed',
        parameters: [
          { param: 'Proof Pressure', required: '315 Bar', actual: '315 Bar', tolerance: '± 5', result: 'Pass' },
          { param: 'Spool Actuation Force', required: '< 85 N', actual: '62 N', tolerance: '< 85', result: 'Pass' }
        ],
        testResult: 'Passed',
        certificateNo: 'TC-2026-883'
      },
      preDispatch: { status: 'Approved' },
      delivery: {
        deliveryNoteNo: 'DN-2026-0245',
        invoiceNo: 'INV-2026-0870',
        status: 'Ready for Dispatch'
      }
    }
  ],

  inventory: [
    { code: 'PAR-PVP333-ROT', name: 'Parker PVP333 Rotary Group Kit', category: 'Pump Parts', stockQty: 2, minQty: 1, unitPrice: 2450.00, uom: 'Set', location: 'Rack A-12' },
    { code: 'SK-PVP-VITON', name: 'Parker PVP Viton Seal Kit', category: 'Seals', stockQty: 8, minQty: 3, unitPrice: 320.00, uom: 'Kit', location: 'Bin S-04' },
    { code: 'BRG-6208-C3', name: 'FAG High-Load Shaft Bearing 6208-C3', category: 'Bearings', stockQty: 4, minQty: 4, unitPrice: 180.00, uom: 'Pcs', location: 'Bin B-18' },
    { code: 'ROD-CHROME-120', name: 'Hard Chromed Induction Rod 120mm OD', category: 'Raw Material', stockQty: 0, minQty: 1, unitPrice: 1450.00, uom: 'Meter', location: 'Steel Rack C' },
    { code: 'PVG-SEAL-KIT', name: 'Danfoss PVG32 Sectional Seal Kit', category: 'Seals', stockQty: 12, minQty: 5, unitPrice: 145.00, uom: 'Kit', location: 'Bin S-09' }
  ],

  assets: [
    {
      assetId: 'AST-000125',
      serialNo: 'VLV-1187',
      description: 'Directional Control Valve Block PVG-32',
      customer: 'Horizon Infrastructure Ltd',
      manufacturer: 'Danfoss PVG',
      model: 'PVG-32-6Bank',
      capacity: '350 Bar / 120 LPM',
      commissionDate: '2022-09-18',
      status: 'Active',
      lastServiceDate: '2026-11-10',
      qrCodeData: 'NEXUS-ASSET://AST-000125/VLV-1187',
      history: [
        { date: '2026-11-10', jobNo: 'J000245', type: 'Spool Honing & Seal Replacement', technician: 'Raj Kumar', result: 'Passed' },
        { date: '2024-11-04', jobNo: 'J000155', type: 'Solenoid coil replacement', technician: 'Raj Kumar', result: 'Pass' }
      ]
    },
    {
      assetId: 'AST-000126',
      serialNo: 'HP778321',
      description: 'Variable Displacement Piston Pump PVP333',
      customer: 'Vertex Engineering Works',
      manufacturer: 'Parker Hannifin',
      model: 'PVP333',
      capacity: '280 Bar / 130 LPM',
      commissionDate: '2021-11-05',
      status: 'In Service',
      lastServiceDate: '2026-11-21',
      qrCodeData: 'NEXUS-ASSET://AST-000126/HP778321',
      history: [
        { date: '2026-11-21', jobNo: 'J000248', type: 'Full Overhaul, Rotary Group, Shaft Bearings', technician: 'Raj Kumar', result: 'Under Assessment' },
        { date: '2024-02-14', jobNo: 'J000120', type: 'Shaft seal replacement and bench test', technician: 'A. Chen', result: 'Pass' }
      ]
    },
    {
      assetId: 'AST-000127',
      serialNo: 'HCY-9021',
      description: 'Heavy Duty Excavator Boom Cylinder',
      customer: 'Zenith Energy Systems',
      manufacturer: 'Caterpillar OEM',
      model: 'CYL-HD400',
      capacity: '400 Bar Working Pressure',
      commissionDate: '2020-03-15',
      status: 'Awaiting Parts',
      lastServiceDate: '2026-11-19',
      qrCodeData: 'NEXUS-ASSET://AST-000127/HCY-9021',
      history: [
        { date: '2026-11-19', jobNo: 'J000247', type: 'Barrel Honing, New 120mm Chromed Rod & Seals', technician: 'A. Chen', result: 'Parts on Order' },
        { date: '2023-08-20', jobNo: 'J000095', type: 'Wiper and rod seal replacement', technician: 'Raj Kumar', result: 'Pass' }
      ]
    }
  ],

  notifications: [
    { id: 1, title: 'Safety Inspection Due', desc: 'Site A - Test Bench Rig #2 certification due in 3 days', time: '10m ago', unread: true, type: 'urgent', targetRole: 'qa_inspector' },
    { id: 2, title: 'Material Delay Alert', desc: 'Job #J000247 - Chromed Rod 120mm delayed by supplier', time: '1h ago', unread: true, type: 'warning', targetRole: 'purchaser' },
    { id: 3, title: 'Costing Approved by CM', desc: 'Marcus Sterling approved repair costing for Job #J000248 ($9,024.05)', time: '2h ago', unread: false, type: 'success', targetRole: 'sales' },
    { id: 4, title: 'Equipment Inward Delivery', desc: 'Receipt ER000248 registered by Alex Carter. Handed over to Lab.', time: '4h ago', unread: false, type: 'info', targetRole: 'lab_manager' }
  ],

  purchaseOrders: [
    { poNo: 'PO-2026-782', jobNo: 'J000247', prNo: 'PR-9040', supplier: 'Hard Chrome International Ltd', amount: 1450.00, status: 'Pending Delivery', approvedBy: null }
  ],

  todoList: [
    { id: 'TD-02', title: 'Submit & Sign Initial Inspection Report (IIR-2026-088)', subtitle: 'Job #J000248 • Dismantling & micrometer runout observations', step: 'initial_inspection', jobRef: 'J000248', priority: 'Urgent', roleKey: 'lab_manager', due: 'Today, 4:00 PM' },
    { id: 'TD-03', title: 'Approve Repair Cost Estimation & Send to Sales', subtitle: 'Job #J000248 • Selling Price $9,024.05 with 18% gross margin', step: 'cost_estimations', jobRef: 'J000248', priority: 'Urgent', roleKey: 'lab_manager', due: 'Today, 5:30 PM' },
    { id: 'TD-04', title: 'Assign Lead Technician & Bay Schedule', subtitle: 'Job #J000248 • Allocate to Raj Kumar & Bay Lathe #3', step: 'assign_job', jobRef: 'J000248', priority: 'Medium', roleKey: 'lab_manager', due: 'Tomorrow, 9:00 AM' },
    { id: 'TD-05', title: 'Approve Hard-Chrome Rod Purchase Order (PO-2026-782)', subtitle: 'Job #J000247 • Supplier: Hard Chrome International ($1,450.00)', step: 'cost_estimations', jobRef: 'J000247', priority: 'High', roleKey: 'country_manager', due: 'Today, 6:00 PM' },
    { id: 'TD-06', title: 'Calibrate & Digitally Sign 350-Bar Test Report', subtitle: 'Job #J000245 • Proof pressure & flow rate certification', step: 'test_report', jobRef: 'J000245', priority: 'High', roleKey: 'qa_inspector', due: 'Tomorrow, 11:00 AM' },
    { id: 'TD-07', title: 'Complete Pre-dispatch Checklist & Generate DN', subtitle: 'Job #J000245 • Cleaning, painting, accessories & packing verify', step: 'pre_dispatch', jobRef: 'J000245', priority: 'Normal', roleKey: 'qa_inspector', due: '28-Nov-2026' }
  ],

  confidentialityDoc: {
    docNumber: 'NEX-IMS-CONF-2026-REV3',
    title: 'Enterprise Technical Non-Disclosure & Confidentiality Protocol',
    classification: 'STRICTLY CONFIDENTIAL / PROPRIETARY',
    effectiveDate: '01-Jan-2026',
    reviewDate: '31-Dec-2026',
    authorizedBy: 'Marcus Sterling (Country Manager)',
    governanceStandards: ['ISO 9001:2015 Clause 8.5.3', 'ISO/IEC 27001 Data Security', 'ITAR / Industrial Proprietary Law'],
    sections: [
      {
        number: '1.0',
        title: 'Customer Proprietary Drawings & Equipment Specifications',
        content: 'All instrument calibration drawings, tolerances, certificate templates, and operational telemetry furnished by clients (including Apex Precision Mfg, Horizon Infrastructure, Vertex Engineering) are protected trade secrets. No schematics or dimensions may be photographed or shared externally without written authorization from the Country Manager.'
      },
      {
        number: '2.0',
        title: 'Lab Engineering Overhaul Methodologies & Formulations',
        content: 'The proprietary dismantling procedures, 3-stage ultrasonic bath chemical formulas, 850 Nm precision torque staging, and 350-Bar hydrostatic proof pressure certification techniques developed by NEXUS are confidential intellectual property.'
      },
      {
        number: '3.0',
        title: 'Commercial Quotations, Bill of Materials (BOM) & Margin Pricing',
        content: 'Parts procurement rates, supplier discounts from Parker/Rexroth, labor charge rates, and gross margin calculations (18% - 25%) are confidential commercial data accessible solely through authenticated role-based channels.'
      },
      {
        number: '4.0',
        title: 'Digital Signatures & Engineering Integrity Undertaking',
        content: 'Each employee logging into NEXUS ERP agrees that digital sign-offs applied to Initial Inspection Reports, Assessment Sheets, Test Certificates, and PDIR documents hold legal validity and certify compliance with this NDA.'
      }
    ],
    acknowledgments: [
      { empId: 'NEX-EMP-1001', name: 'Marcus Sterling', role: 'Country Manager', signedDate: '02-Jan-2026 09:15', status: 'Active & Binding', ip: '192.168.1.10' },
      { empId: 'NEX-EMP-2041', name: 'David Miller (S. Patel)', role: 'Lab Manager', signedDate: '03-Jan-2026 08:30', status: 'Active & Binding', ip: '192.168.1.45' },
      { empId: 'NEX-EMP-9082', name: 'Raj Kumar', role: 'Lead Calibration Technician', signedDate: '04-Jan-2026 07:45', status: 'Active & Binding', ip: '192.168.1.112' },
      { empId: 'NEX-EMP-4022', name: 'Alex Turner', role: 'Sales Executive', signedDate: '05-Jan-2026 10:10', status: 'Active & Binding', ip: '192.168.1.88' },
      { empId: 'NEX-EMP-5109', name: 'Carter Higgins', role: 'Asset Manager', signedDate: '05-Jan-2026 11:20', status: 'Active & Binding', ip: '192.168.1.64' },
      { empId: 'NEX-EMP-7721', name: 'John Doe', role: 'QA / QC Lead Inspector', signedDate: '06-Jan-2026 08:00', status: 'Active & Binding', ip: '192.168.1.95' }
    ]
  },

  calibrationEquipment: [
    {
      id: 'CAL-001',
      code: 'RIG-350-01',
      name: 'Hydrostatic Test Rig Digital Pressure Transducer',
      type: 'Pressure Transmitter',
      range: '0 - 400 Bar',
      accuracy: '±0.1% F.S.',
      serialNo: 'WIKA-TR-88910',
      manufacturer: 'WIKA Instruments Germany',
      certNo: 'CERT-2026-CAL-0419',
      calibratedDate: '15-Oct-2026',
      dueDate: '15-Oct-2027',
      status: 'Valid',
      lab: 'National Metrology Accreditation Board (ISO/IEC 17025)',
      location: 'Test Bay #1 (350-Bar Proof Rig)',
      traceability: 'NIST Standard TR-092-2026'
    },
    {
      id: 'CAL-002',
      code: 'TORQ-CW-09',
      name: 'Precision Digital Click Torque Wrench (Heavy Duty)',
      type: 'Torque Wrench',
      range: '200 - 1,500 Nm',
      accuracy: '±1.0%',
      serialNo: 'NOR-HD-99214',
      manufacturer: 'Norbar Torque Tools UK',
      certNo: 'CERT-2026-CAL-0288',
      calibratedDate: '02-Nov-2026',
      dueDate: '02-Nov-2027',
      status: 'Valid',
      lab: 'Apex Precision Metrology Labs Ltd',
      location: 'Cylinder Assembly Bay #2',
      traceability: 'UKAS Lab #0192 Traceable'
    },
    {
      id: 'CAL-003',
      code: 'MIC-INT-04',
      name: 'Digital Three-Point Internal Bore Micrometer Set',
      type: 'Internal Micrometer',
      range: '50 - 250 mm',
      accuracy: '±0.002 mm (2 µm)',
      serialNo: 'MIT-568-368-01',
      manufacturer: 'Mitutoyo Corporation Japan',
      certNo: 'CERT-2026-CAL-0114',
      calibratedDate: '20-Sep-2026',
      dueDate: '20-Sep-2027',
      status: 'Valid',
      lab: 'Mitutoyo Calibration Center Dubai',
      location: 'Inspection Bay #1 (Clean Room)',
      traceability: 'JCSS / ISO 17025 Reference Standard'
    },
    {
      id: 'CAL-004',
      code: 'DIAL-CON-02',
      name: 'High-Precision Dial Concentricity & Runout Indicator',
      type: 'Dial Test Indicator',
      range: '0 - 10 mm / 0.001 mm Grad.',
      accuracy: '±0.001 mm',
      serialNo: 'MIT-543-392B',
      manufacturer: 'Mitutoyo Corporation Japan',
      certNo: 'CERT-2026-CAL-0305',
      calibratedDate: '10-Aug-2026',
      dueDate: '10-Aug-2027',
      status: 'Valid',
      lab: 'Apex Precision Metrology Labs Ltd',
      location: 'Lathe Alignment Station #3',
      traceability: 'NIST Standard DI-5510'
    },
    {
      id: 'CAL-006',
      code: 'TEMP-IR-03',
      name: 'Infrared Thermal Imaging Pyrometer & Sensor',
      type: 'Temperature Sensor',
      range: '-20°C to +350°C',
      accuracy: '±0.5°C',
      serialNo: 'FLK-568-901',
      manufacturer: 'Fluke Corporation USA',
      certNo: 'CERT-2026-CAL-0072',
      calibratedDate: '18-Dec-2025',
      dueDate: '18-Dec-2026',
      status: 'Due Soon',
      lab: 'Fluke Certified Calibration Lab',
      location: 'Diagnostics & Thermal Calibration Station',
      traceability: 'NIST Traceable Radiometric Standard'
    }
  ]
};

function getERPData() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY) || localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      saveERPData(DEFAULT_DATA);
      return JSON.parse(JSON.stringify(DEFAULT_DATA));
    }
    const parsed = JSON.parse(raw);
    parsed.commonModules = COMMON_ERP_MODULES;
    if (!parsed.todoList) {
      parsed.todoList = DEFAULT_DATA.todoList;
    }
    if (!parsed.confidentialityDoc) {
      parsed.confidentialityDoc = DEFAULT_DATA.confidentialityDoc;
    }
    if (!parsed.calibrationEquipment) {
      parsed.calibrationEquipment = DEFAULT_DATA.calibrationEquipment;
    }
    if (!parsed.rbac || !parsed.users) {
      parsed.rbac = RBAC_CONFIG;
      parsed.users = DEFAULT_USERS;
      saveERPData(parsed);
    }
    return parsed;
  } catch (e) {
    console.error('Failed to parse storage data:', e);
    return JSON.parse(JSON.stringify(DEFAULT_DATA));
  }
}

function saveERPData(data) {
  try {
    const serialized = JSON.stringify(data);
    sessionStorage.setItem(STORAGE_KEY, serialized);
    localStorage.setItem(STORAGE_KEY, serialized);
  } catch (e) {
    console.error('Failed to save to storage:', e);
  }
}

function resetERPData() {
  sessionStorage.removeItem(STORAGE_KEY);
  localStorage.removeItem(STORAGE_KEY);
  saveERPData(DEFAULT_DATA);
  return JSON.parse(JSON.stringify(DEFAULT_DATA));
}
