# NEXUS Industrial Overhaul & Service ERP

## Comprehensive Application Architecture, Role-Based Access Control (RBAC), Feature Guide & Testing Scenarios Manual

---

> **System Designation:** NEXUS Industrial Overhaul & Service ERP  
> **Platform Version:** Enterprise v3.8  
> **Design Theme:** Cyber-Industrial Obsidian & Emerald  
> **Target Environment:** Heavy Hydraulic Overhaul, Precision Machining, Quality Assurance & Engineering Service Centers  
> **Repository Root:** `d:\Project`  
> **Document Purpose:** Complete guidance on application features, role-based authorization matrices, and end-to-end testing scenarios.

---

## Table of Contents
1. [Application Architecture & Tech Stack](#1-application-architecture--tech-stack)
2. [Local Setup & Startup Instructions](#2-local-setup--startup-instructions)
3. [RBAC User Personas & Authorized Scopes Matrix](#3-rbac-user-personas--authorized-scopes-matrix)
4. [Enterprise Navigation Structure (8 Common Modules)](#4-enterprise-navigation-structure-8-common-modules)
5. [Operations Hub: The 10-Step Overhaul Workflow](#5-operations-hub-the-10-step-overhaul-workflow)
6. [Specialized Functional Components](#6-specialized-functional-components)
   - [6.1 Quick-Action Operations To-Do Queue Drawer](#61-quick-action-operations-to-do-queue-drawer)
   - [6.2 Create New Service Job Card Modal (Video Flow)](#62-create-new-service-job-card-modal-video-flow)
   - [6.3 Initial Inspection Report (IIR) & Cryptographic Signatures](#63-initial-inspection-report-iir--cryptographic-signatures)
   - [6.4 Repair Cost Estimation & Commercial Email Dispatch](#64-repair-cost-estimation--commercial-email-dispatch)
   - [6.5 Stepper & Stage-Strip Smooth Horizontal Scrolling](#65-stepper--stage-strip-smooth-horizontal-scrolling)
   - [6.6 Global Search & Keyboard Shortcuts](#66-global-search--keyboard-shortcuts)
7. [Comprehensive Step-by-Step Testing Scenarios](#7-comprehensive-step-by-step-testing-scenarios)
   - [Scenario 1: Inward Receiving to Initial Inspection & Digital Sign-off](#scenario-1-inward-receiving-to-initial-inspection--digital-sign-off)
   - [Scenario 2: Technical Assessment, Costing Formulation & Sales Email](#scenario-2-technical-assessment-costing-formulation--sales-email)
   - [Scenario 3: Job Card Creation with Mechanical Specs & Warehouse Inventory](#scenario-3-job-card-creation-with-mechanical-specs--warehouse-inventory)
   - [Scenario 4: Rig Pressure Testing & Dual QA Certification](#scenario-4-rig-pressure-testing--dual-qa-certification)
   - [Scenario 5: Pre-Dispatch Inspection, Delivery Note & Final Invoicing](#scenario-5-pre-dispatch-inspection-delivery-note--final-invoicing)
   - [Scenario 6: Role-Based Access Control (RBAC) Boundary Enforcement](#scenario-6-role-based-access-control-rbac-boundary-enforcement)
   - [Scenario 7: Operations Stepper & Stage Navigation Verification](#scenario-7-operations-stepper--stage-navigation-verification)
   - [Scenario 8: Slide-Out To-Do Queue Drawer & Deep-Linking](#scenario-8-slide-out-to-do-queue-drawer--deep-linking)
   - [Scenario 9: Warehouse Inventory, POs & Material Issuance](#scenario-9-warehouse-inventory-pos--material-issuance)
   - [Scenario 10: System Demo Data Reset & Integrity Verification](#scenario-10-system-demo-data-reset--integrity-verification)
8. [Troubleshooting & Quality Assurance Checklist](#8-troubleshooting--quality-assurance-checklist)

---

## 1. Application Architecture & Tech Stack

NEXUS ERP is engineered as an ultra-high-performance, client-side enterprise web application designed specifically for industrial engineering and heavy hydraulic overhaul environments.

### Technical Specifications
- **Core Technologies:** HTML5, Modern ECMAScript (ES6+), CSS3 with CSS Custom Properties.
- **Styling Architecture:** Cyber-Industrial Obsidian & Emerald theme (`#080c14`, `#0f172a`, `#0d1424`, `#06b6d4`, `#10b981`) featuring sub-pixel border radiuses, dark-mode form controls, responsive flex/grid layouts, and KaTeX/print-ready styling.
- **State Management & Persistence:** Unified `erpState` engine synchronized with HTML5 `sessionStorage` and fallback to `localStorage`, enabling continuous session retention and instant offline restoration without external database dependencies.
- **Dependency Footprint:** Zero external build steps, Webpack, or Babel required. Native modular vanilla architecture allows instant loading and hot-reloading from any HTTP static file server.
- **File Structure:**
  - `index.html`: Enterprise layout container, modal overlays, slide-out drawer, top navigation bar, and shell.
  - `css/styles.css`: Complete responsive design system, theme variables, component styling, animations, and print stylesheets.
  - `js/data.js`: Master RBAC matrices, default users, permissions, inventory catalog, equipment assets, and mock job registers.
  - `js/app.js`: Authentication controller, topbar/header actions, quick role switcher, global search, modal controllers, and slide-out TODO drawer engine.
  - `js/operations.js`: 10-step workshop workflow engine, 8-stage filter controller, digital signature stamps, PDF report generator, cost estimation calculator, and video job card renderer.

---

## 2. Local Setup & Startup Instructions

### Running Locally
To launch the application locally on Windows, macOS, or Linux:

1. Open PowerShell, Terminal, or Command Prompt at the project root directory (`d:\Project`).
2. Start a local HTTP server using Python:
   ```powershell
   python -m http.server 8000
   ```
3. Open your browser and navigate to:
   ```text
   http://localhost:8000/
   ```
4. **Hard Reload (Cache Refresh):** If testing recent styling updates, perform a hard reload (`Ctrl + F5` on Windows/Linux or `Cmd + Shift + R` on macOS).

---

## 3. RBAC User Personas & Authorized Scopes Matrix

NEXUS ERP enforces strict Role-Based Access Control (RBAC). Switching user roles instantly modifies the sidebar navigation, visible action buttons, permission gates, and page access.

### Master User Directory & Credentials

| Role Key | Name | Email | Password | Role Badge / Dept | Primary Responsibility |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `workshop_manager` | **S. Patel** | `manager@nexus-erp.com` | `password123` | Operations Head | Accept/Reject workshop handovers, review Lead Tech inspections, costing formulation, job assignment, final dispatch approval. |
| `sales` | **Alex Turner** | `sales@nexus-erp.com` | `password123` | Sales & Commercial | Create customer enquiries, handover to workshop, generate/send quotations, upload mandatory Client PO & convert to Job. |
| `asset_manager` | **Alex Carter** | `assets@nexus-erp.com` | `password123` | Asset Management | Equipment & Assets Master register, serial/QR tracking, and historical service logs (no Inward DN access). |
| `technician` | **Raj Kumar** | `technician@nexus-erp.com` | `password123` | Lead Technician | Assess accepted enquiries (`Workshop Inprogress`), Receiving (`Lead Technician`), Dismantling, Cleaning, Initial Inspection & submit report to Manager, Assembly & Consume Spare. |
| `purchaser` | **David Vance** | `purchase@nexus-erp.com` | `password123` | Procurement | Supplier procurement, convert job PRs to Purchase Orders (PO), and track vendor deliveries. |
| `warehouse_manager` | **Maya Lin** | `warehouse@nexus-erp.com` | `password123` | Warehouse & Stores | Spare parts inventory, Local Goods Received Notes (LGRN), job material issuance, and stock adjustments. |
| `country_manager` | **Marcus Sterling** | `director@nexus-erp.com` | `password123` | Full System Access | Unrestricted full access across all ERP modules, approvals, sales, operations, warehouse, purchasing, assets, and reports. |
| `qa_inspector` | **John Doe** | `qa@nexus-erp.com` | `password123` | Quality Assurance | Independent audit, 350-bar pressure test curve sign-off, per-item Test Certificate PDFs, pre-dispatch QA checklist, 3rd party certs. |

### Role Permissions & Authorized Scopes Table

```
┌───────────────────┬────────────────────────────────────────────────────────────────────────┐
│ Role Key          │ Authorized Scopes & Permitted Actions                                  │
├───────────────────┼────────────────────────────────────────────────────────────────────────┤
│ workshop_manager  │ • Accept Handover        • Assign Technician    • Approve Initial Insp │
│                   │ • Approve Tech Assessment• Prepare Costing      • Raise Purchase Request│
│                   │ • Approve Pre-dispatch                                                  │
├───────────────────┼────────────────────────────────────────────────────────────────────────┤
│ sales             │ • Create Enquiry         • Handover to Workshop • Send Quotation        │
│                   │ • Request Discount       • Convert Service to Job (PO Upload Mandatory) │
├───────────────────┼────────────────────────────────────────────────────────────────────────┤
│ asset_manager     │ • Manage Assets          • View Asset History   • Scan Asset QR         │
│                   │ • Tag Serial Numbers                                                    │
├───────────────────┼────────────────────────────────────────────────────────────────────────┤
│ technician        │ • Accept Assigned Job    • Stage 1 Dismantling  • Stage 2 Cleaning      │
│                   │ • Stage 3 Inspection     • Submit Tech Report   • Request Parts         │
│                   │ • Log Assembly Work      • Run 350-Bar Test Rig • Sign Tech Certificate │
├───────────────────┼────────────────────────────────────────────────────────────────────────┤
│ purchaser         │ • Create PO from PR      • Receive Supplier Goods • Manage Vendors      │
├───────────────────┼────────────────────────────────────────────────────────────────────────┤
│ warehouse_manager │ • Create LGRN            • Issue Material to Job • Process Part Returns │
│                   │ • Adjust Stock Inventory                                                │
├───────────────────┼────────────────────────────────────────────────────────────────────────┤
│ country_manager   │ • Full System Access across all modules, approvals & reports           │
├───────────────────┼────────────────────────────────────────────────────────────────────────┤
│ qa_inspector      │ • Verify Test Readings   • Sign QA Test Cert    • Approve Pre-Dispatch  │
│                   │ • Reject for Rework/Retest                                              │
└───────────────────┴────────────────────────────────────────────────────────────────────────┘
```

### Updated Operational Workflows & Key Capabilities
- **Enquiry-to-Job Lifecycle (PO Mandatory):**
  1. **Sales Executive** creates a Customer Enquiry (no premature Job created) and hands it over to Workshop (`Handed over to Workshop`).
  2. **Workshop Manager** reviews the incoming enquiry on the Workshop Dashboard and marks it **`Workshop Accepted`** or **`Workshop Rejected`**.
  3. **Lead Technician** opens the accepted enquiry in **2. Operation**, sets status to **`Workshop Inprogress`**, completes **Receiving** (`Lead Technician`), **Dismantling**, **Cleaning**, and **Initial Inspection**, then clicks **`Submit Report to Workshop Manager`**.
  4. **Workshop Manager** reviews, formulates **Cost Estimation** (with full-width **Cost Estimation Report** preview & real A4 Landscape **PDF download**), and dispatches costing to **Sales** (`Costing Sent to Sales`).
  5. **Sales Executive** generates/sends the quotation for customer approval, then uploads the **mandatory Client PO Number & PO Document** to convert the enquiry into a confirmed **Service Job** (`Converted to Job`).
  6. **Workshop Manager** assigns a Lead Technician in **3. Assign Job** to execute **Repair** (`Assembly Check list` + `Consume Spare`), **Testing**, **Pre-dispatch**, and **Delivery**.
- **Continuous Item-Wise Accordions & Per-Item PDFs:** Line items logged in Receiving carry forward continuously across Dismantling, Cleaning, Initial Inspection, Costing, Repair (`Assembly Check list`), Testing, and Pre-dispatch inside title-only expandable accordions with live item-wise counts (`Total Received`, `Completed`, `Passed`, `Failed`, `Rejected`, `Pending`). Inspection Report PDFs and Test Certificate PDFs are generated separately per item.
- **Role-Synced Notifications, To-Dos & Clickable IDs:** Notifications, To-Do tasks, and dashboard Urgent Action queues are synchronized per active persona (`getRoleNotifications`, `getRoleTodos`, `pushWorkflowEvent`), and every Enquiry (`ENQ-...`), Job (`J000...`), and Quotation (`QT-...`) ID opens a cross-linked full-detail popup.

---

## 4. Enterprise Navigation Structure (8 Common Modules)

The persistent enterprise sidebar provides structured navigation across the standard 8 common operational modules, along with role-tailored viewports:

```
┌──────────────────────────────────────────────────────────┐
│  NEXUS OVERHAUL - Industrial Service ERP                 │
├──────────────────────────────────────────────────────────┤
│  📊 Dashboard       (Operational overview & metrics)      │
│  💼 1. Sales        (Enquiries, Quotes, PO conversion)    │
│  ⚙️ 2. Operation    (10-step workshop overhaul pipeline)  │
│  📦 3. Inventory    (Warehouse stock master & parts)      │
│  🛒 4. Purchase     (Supplier purchase orders & LGRN)     │
│  🔧 5. Job Holder   (Technician workstation & wrenches)   │
│  📑 6. Reports      (Quality certificates & analytics)    │
│  🏭 7. Asset        (Machine tools & test rigs register)  │
│  🛡️ 8. IMS & Setting(ISO 9001 checklists & permissions)   │
└──────────────────────────────────────────────────────────┘
```

### Dynamic Role Scope Header
Whenever a user logs in or switches roles, the system displays a customized **Top Command Banner**:
- **Avatar & Name:** (e.g., `👨‍💼 Viewing as: Workshop Manager (S. Patel)`)
- **Authorized Scopes:** Pills highlighting the specific permissions the role possesses (e.g., `[✓ Accept Handover]`, `[✓ Assign Technician]`, `[✓ Prepare Costing]`).
- **Quick Switcher:** A dropdown allowing instantaneous role switching for rapid multi-persona testing without logging out.

---

## 5. Operations Hub: The 10-Step Overhaul Workflow

The core of NEXUS ERP is the **10-Step Operational Workflow Pipeline**, designed around actual heavy hydraulic cylinder and pump overhaul procedures.

```mermaid
flowchart LR
    S1["1. Receiving"] --> S2["2. Initial Inspection"]
    S2 --> S3["2.1 Assessment"]
    S3 --> S4["2.2 Cost Estimations"]
    S4 --> S5["3. Assign Job"]
    S5 --> S6["4. Assembly Checklist"]
    S6 --> S7["5. Test Report"]
    S7 --> S8["5.1 3rd Party Certs"]
    S8 --> S9["6. Pre-dispatch Report"]
    S9 --> S10["7. Delivery Note & Invoice"]
```

### Step Breakdown & Functional Capabilities

#### Step 1: Receiving
- **Key Actions:** Customer delivery note (DN) verification, equipment intake logging, client receipt tagging, photo capture of received physical condition.
- **Data Points:** Job/Enquiry Number, Client Receipt No, Client Name, Receiving Date, Sales Person, Scope, Manpower Details.

#### Step 2: Initial Inspection
- **Key Actions:** 3-stage dismantling observations, component wear evaluation, micrometer measurements, 4-photo proofing gallery.
- **Cryptographic Signatures:** Dual digital verification requiring Lead Technician and Workshop Manager electronic signature stamps.
- **Official PDF Generator:** Interactive modal displaying the printable Initial Inspection Report (IIR-2026-088) with cryptographic validation.

#### Step 2.1: Technical Assessment
- **Key Actions:** Detailed component-by-component findings and engineering recommendations:
  - *Cylinder Barrel Bore:* Honing vs re-tubing evaluation.
  - *Piston Rod:* Hard-chrome peeling vs manufacturing new rod.
  - *Gland Bush & Seals:* Bronze bushing wear and Viton seal degradation notes.

#### Step 2.2: Cost Estimations
- **Key Actions:** Comprehensive commercial and technical pricing engine:
  - Line-item breakdown of replacement parts (Viton seals, bearings, chrome rod).
  - Machining & honing labor hours.
  - Dynamic **Gross Margin (%)** input field.
  - Automated calculation of **Total Selling Price ($)**.
  - Prominent **"Click here for send mail to Sales person"** action button simulating direct commercial notification.
  - **Approval Sign-off Blocks:**
    - **Prepared By:** `Service Manager` (`Service Manager (S. Patel)`).
    - **Approved By:** `Manager` (`Manager (Marcus Sterling)`).

#### Step 3: Assign Job
- **Key Actions:** Lead technician allocation, bay assignment (e.g., Bay Lathe #3, Honing Station), target completion dates, customer PO status tracking.

#### Step 4: Assembly Checklist
- **Key Actions:** Step-by-step quality milestones during rebuild formatted in an ERP table:
  - **Ordered List (Points 1 to 6):** Point-by-point progression (`1. Internal Barrel Degreasing`, `2. Viton Rod Seals`, `3. Piston Rod Torque`, `4. End Gland Bushing`, `5. Tie Rod Nuts`, `6. Manual Stroke Smoothness`).
  - **Interactive Selectable Checkboxes:** Custom emerald checkboxes (`.erp-checkbox-custom`) that can be freely toggled/filled.
  - **Dynamic Status Updates:** Toggling a checkbox dynamically switches status between `✓ PASS` and `⏳ PENDING`.

#### Step 5: Test Report
- **Key Actions:** Hydrostatic & functional proof pressure certification:
  - Test pressure rating (e.g., 310–350 Bar hold test).
  - External leakage audit (zero drops per 15 min).
  - Internal piston bypass testing (< 5 cc/min).
  - Technician & Quality Inspector digital sign-offs.

#### Step 5.1: 3rd Party Certificates (Optional)
- **Key Actions:** Marine and heavy industrial regulatory audit attachment (Lloyd’s Register, DNV, Bureau Veritas), surveyor sign-off, certificate upload.

#### Step 6: Pre-dispatch Inspection Report
- **Key Actions:** Final visual & protective audit formatted identically to the Assembly Checklist table:
  - **Standardized Table Layout:** Identical columns (`Check`, `S.No`, `Pre-dispatch Inspection Activity & Criteria`, `Specification & Acceptance Standard`, `Actual Observed`, `Status`).
  - **Ordered List (Points 1 to 6):** Point-by-point criteria:
    1. Surface Cleaning & Degreasing (Ultrasonic wash & solvent wipe).
    2. Industrial Polyurethane Paint Application (RAL 5015 Sky Blue, 120 ± 10 µm DFT).
    3. Hydraulic Port Blanking Plugs Installation (Threaded polymer plugs on all ports).
    4. QA Passed & Warranty Metal Tag Affixation (Permanently riveted serial & warranty tag).
    5. Chrome Rod Protective Wrapping & Impact Sleeve (VCI wax film & corrugated sleeve).
    6. Wooden Transport Cradle & High-Tensile Strapping (ISPM-15 treated timber pallet).
  - **Selectable Checkboxes:** Interactive filling with dynamic status badges.

#### Step 7: Delivery Note & Invoicing
- **Key Actions:** Outward Delivery Note (DN) generation, commercial invoice preparation, client sign-off collection, job archiving.

---

## 6. Specialized Functional Components

### 6.1 Quick-Action Operations To-Do Queue Drawer
- **Trigger:** Click the prominent **`📋 TODO 7`** pill button in the top navigation bar or the **`📋 To-Do Tasks`** button in the Operations tab.
- **Design:** Sleek slide-out right drawer panel (`#todoDrawer`) with backdrop blur (`#todoBackdrop`).
- **Interactive Controls:**
  - **Filter Chips:** `All (7)`, `For Active Role`, and `Urgent`.
  - **Interactive Checkboxes:** Mark tasks complete/active with instant localStorage persistence.
  - **Deep-Linking (`Jump to Step ➔`):** Directly navigates the user to the exact job and workflow step (e.g., jumping straight to Step 2.2 Cost Estimations for Job #J000248).
  - **Keyboard Accessibility:** Pressing `Escape` instantly dismisses the drawer.

### 6.2 Create New Service Job Card Modal (Video Flow)
- **Trigger:** Click the **`+ New Job Card`** cyan button on the Operations page or inside the TODO drawer footer.
- **Styling:** Styled to the Cyber-Industrial Obsidian theme with `#080d1a` inputs, high-contrast `#f8fafc` text, and electric cyan glowing focus rings.
- **Form Fields:**
  - **Customer Name:** Dropdown selection (ABC Mining Corp, Petro Energy LLC, Gulf Power Station, Marine Offshore Heavy).
  - **Equipment Description:** Hydraulic Cylinder Overhaul, Parker PVP333 Pump Overhaul, etc.
  - **Mechanical Specifications Sub-Card (Cyan Tint):**
    - *Bore (mm):* `180 mm`
    - *Rod (mm):* `80 mm`
    - *Stroke (mm):* `1,200 mm`
    - *Test Bar:* `310 Bar`
  - **Problem Description & Seal Kit:** Viton heavy-duty seal requirements.
  - **Estimated Labour Charge:** `$1,530.00`.
  - **Warehouse Stock Item Picker (Emerald Tint):** Dynamic inventory parts dropdown with real stock balance display (e.g., `PAR-PVP333-ROT - Parker PVP333 Rotary Group Kit (Stock: 2 Set)`).
  - **Add/Remove Rows:** `+ Add Stock Item` button dynamically appends line items with red remove buttons (`✕`).

### 6.3 Initial Inspection Report (IIR) & Cryptographic Signatures
- **Trigger:** In Operations Step 2 (Initial Inspection), click the red **`Click Here for PDF`** button.
- **Features:** Clean, high-contrast, printable engineering report layout displaying:
  - Document Header & Report Number (`IIR-2026-088`).
  - Client and equipment metadata.
  - Component-by-component dismantling observations.
  - Cryptographic digital signatures for Lead Technician (Raj Kumar) and Workshop Manager (David Miller).

### 6.4 Repair Cost Estimation & Commercial Email Dispatch
- **Trigger:** In Operations Step 2.2 (Cost Estimations), click the red **`Click here for send mail to Sales person`** button.
- **Features:**
  - Reads active parts totals, labour hours, and gross margin percentage (e.g., 18%).
  - Triggers an instant notification toast: `"Email dispatched to Sales Department with Quotation Draft ($9,024.05)!"`
  - Updates the Sales module inbox with the formatted repair estimate.

### 6.5 Stepper & Stage-Strip Smooth Horizontal Scrolling
- **Trigger:** The 10-step Stepper and 8-stage Strip in the Operations view.
- **Controls:**
  - Dedicated circular arrow buttons `[ ‹ ]` and `[ › ]` flanking both bars.
  - Horizontal mouse wheel scrolling automatically enabled when hovering over either container.
  - Automatic `scrollIntoView` centering whenever an active step or stage is clicked.

### 6.6 Global Search & Keyboard Shortcuts
- **Shortcut:** `Ctrl + K` (Windows/Linux) or `Cmd + K` (macOS).
- **Functionality:** Instantly focuses the top search bar. Typing queries filters jobs, serial numbers, customers, and inventory codes across the application in real-time.

---

## 7. Comprehensive Step-by-Step Testing Scenarios

Follow these scenarios in sequence to conduct a full end-to-end quality assurance (QA) assessment of the entire application.

---

### Scenario 1: Inward Receiving to Initial Inspection & Digital Sign-off
**Goal:** Verify equipment intake, photo logging, and cryptographic inspection sign-off.

1. **Set Active Role:** Switch role to **Receiving Officer (Alex Carter)** using the top role switcher.
2. **Navigate:** Click **`Inward Receiving Hub`** in the sidebar.
3. **Trigger Inward Receipt:** Click the **`+ Receive Equipment`** button in the header.
4. **Fill Intake Modal:**
   - Client: `Petro Energy LLC`
   - Equipment: `Hydraulic Cylinder 180mm x 1200mm`
   - Inward DN: `DN-9941`
   - Serial Number: `2026-HC-9941`
   - Click **`Save Inward Receipt`**.
   - *Verification:* Toast notification confirms receipt registration; item appears in the receiving list.
5. **Switch Role:** Switch role to **Workshop Manager (S. Patel)**.
6. **Navigate to Operations:** Click **`2. Operation`** in the sidebar.
7. **Select Step 2:** Click **`2. Initial Inspection`** in the stepper bar.
8. **Inspect 4-Photo Proofing Grid:**
   - Confirm Pic-1 (Barrel bore), Pic-2 (Chrome rod), Pic-3 (Piston seal), Pic-4 (Gland bush) render with upload placeholders.
9. **Test Digital Signatures:**
   - Click the blue signature button: **`Apply Electronic Signature (Workshop Manager)`**.
   - *Verification:* System registers signature, updates status tag to `"Cryptographically Stamped"`, and issues a green success toast.
10. **Test PDF Generation:**
    - Click the red button: **`Click Here for PDF`**.
    - *Verification:* Modal opens displaying `IIR-2026-088` with client metadata, inspection table, and cursive signature stamps. Click **`Download PDF`** or **`Close Preview`**.

---

### Scenario 2: Technical Assessment, Costing Formulation & Sales Email
**Goal:** Verify commercial calculation, gross margin manipulation, and sales handover.

1. **Role:** Ensure active role is **Workshop Manager (S. Patel)**.
2. **Navigate:** On the Operations page, click step **`2.2 Cost estimations`** in the stepper.
3. **Verify Line Items Table:**
   - Row 1: Cylinder Barrel Honing (Qty: 1, Unit Price: $1,200.00).
   - Row 2: Hard-Chromed Piston Rod Induction (Qty: 1, Unit Price: $2,450.00).
   - Row 3: Viton Heavy-Duty Seal Kit (Qty: 1, Unit Price: $480.00).
   - Row 4: Precision Assembly & 350-Bar Testing (Qty: 1, Unit Price: $650.00).
4. **Test Gross Margin Calculation:**
   - Locate the **Gross Margin (%)** input field (default `18%`).
   - Change the margin to `25%`.
   - *Verification:* Notice the Selling Price and Total Selling Price automatically adjust to reflect the new commercial markup.
5. **Send to Sales Person:**
   - Click the prominent red button: **`Click here for send mail to Sales person`**.
   - *Verification:* A notification confirms: `"Email notification & draft estimate successfully dispatched to Sales Executive (Sarah Jenkins)!"`.
6. **Validate in Sales Module:**
   - Switch role to **Sales Executive (Sarah Jenkins)**.
   - Click **`1. Sales`** in the sidebar.
   - *Verification:* Job #J000248 appears in the Quotation Pipeline with status `"Costing Received - Ready for Quote"`.

---

### Scenario 3: Job Card Creation with Mechanical Specs & Warehouse Inventory
**Goal:** Verify the new service job card creation flow, dark theme aesthetics, and inventory stock resolution.

1. **Role:** Any role (e.g., **Workshop Manager**).
2. **Open Modal:** In the Operations tab header, click the cyan **`+ New Job Card`** button.
3. **Verify Modal Styling:**
   - Modal background must be dark obsidian (`#0d1424`).
   - Input boxes must be dark `#080d1a` with white text (no white boxes).
   - Focusing an input should trigger an electric cyan glow (`#06b6d4`).
4. **Verify Mechanical Specifications Card:**
   - Sub-card with cyan border should display:
     - Bore: `180 mm`
     - Rod: `80 mm`
     - Stroke: `1,200 mm`
     - Test Bar: `310 Bar`
5. **Verify Parts from Stock Dropdown:**
   - Inspect the dropdown options under **"Add Parts from Warehouse Stock"**.
   - *Verification:* Dropdown items must display exact stock quantities (e.g., `PAR-PVP333-ROT - Parker PVP333 Rotary Group Kit (Stock: 2 Set)`). Confirm that **zero** items display `(Stock: undefined Set)`.
6. **Test Dynamic Row Addition & Removal:**
   - Click **`+ Add Stock Item`**.
   - A new item row appears with parts dropdown, qty input, and a red `✕` button.
   - Click `✕` to remove the row.
7. **Submit Job Card:**
   - Click **`💾 Create Service Job Card`**.
   - *Verification:* Modal closes, success toast appears (`"New Service Job Card J000249 registered!"`), and the new job is added to the active job roster.

---

### Scenario 4: Rig Pressure Testing & Dual QA Certification
**Goal:** Verify 350-bar test bench workflow and dual technician/inspector sign-offs.

1. **Role:** Switch role to **Lead Technician (Raj Kumar)**.
2. **Navigate:** Operations tab -> click step **`5. Test Report`**.
3. **Review Test Readings:**
   - Proof Pressure: `350 Bar`.
   - Duration: `15 Minutes`.
   - Pressure Drop: `0.0 Bar (Pass)`.
   - Rod Seal Leakage: `0 drops (Pass)`.
4. **Apply Technician Sign-off:**
   - Click **`Sign as Lead Technician`**.
   - *Verification:* Badge changes to `"Technician Certified"`.
5. **Switch Role:** Switch role to **QA / QC Inspector (Elena Rostova)**.
6. **Apply QA Approval:**
   - In Step 5, click **`Approve & Stamp QA Certification`**.
   - *Verification:* Status updates to `"Fully Certified & Released for Pre-Dispatch"`.

---

### Scenario 5: Pre-Dispatch Inspection, Delivery Note & Final Invoicing
**Goal:** Verify dispatch checklists, outbound delivery note, and job closure.

1. **Role:** **QA / QC Inspector** or **Workshop Manager**.
2. **Step 6 - Pre-dispatch Inspection:**
   - Click step **`6. Pre dispatch Inspection report`**.
   - Review 5-point checklist: Paint finish, port blanking caps, rod protective wrapping, certificate envelope attached, crate tie-down.
   - Click **`Approve Pre-Dispatch QA Checklist`**.
3. **Step 7 - Delivery Note (DN):**
   - Click step **`7. DN`**.
   - Outward Delivery Note form renders with serial number, customer name, and logistics carrier fields.
   - Click **`Generate Delivery Note & Gate Pass`**.
4. **Step 8 - Invoicing:**
   - Click step **`8. Invoice`**.
   - Verify final taxable breakdown, total amount, and customer payment terms.
   - Click **`Finalize Invoice & Close Job Card`**.
   - *Verification:* Job card status updates to `"Completed & Invoiced"`.

---

### Scenario 6: Role-Based Access Control (RBAC) Boundary Enforcement
**Goal:** Ensure each role is restricted strictly to authorized modules and capabilities.

1. **Test Country Manager (Marcus Sterling):**
   - Switch role to **Country Manager**.
   - Observe Sidebar: Displays *Executive Command Center*, *Repair Costing Sign-offs*, *Quotation Discount Approvals*, *Purchase Order Approvals*, *Monthly Conversion & Margins*.
   - Verify Authorized Scopes: Contains `Approve Repair Costing`, `Approve Quotation Discount`, `Approve Purchase Orders`.
   - Verify that executive approval buttons are enabled on pending costings.
2. **Test Storekeeper / Purchaser (David Vance):**
   - Switch role to **Purchaser & Storekeeper**.
   - Observe Sidebar: Defaults to **Warehouse Stock Master** and **Purchase Orders (PO)**.
   - Operations edit actions are restricted to spare parts issuance.
3. **Test Lead Technician (Raj Kumar):**
   - Switch role to **Lead Hydraulic Technician**.
   - Sidebar defaults to **My Assigned Jobs** and **3-Stage Inspection Console**.
   - Cannot modify commercial pricing or approve customer quotations.

---

### Scenario 7: Operations Stepper & Stage Navigation Verification
**Goal:** Verify horizontal scroll controls and step switching responsiveness.

1. **Navigate:** Open **`2. Operation`** tab.
2. **Stepper Scroll Buttons:**
   - Click the right arrow button `[ › ]` beside the 10-step stepper.
   - *Verification:* The container scrolls smoothly to the right, bringing Step 5, 6, 7, and 8 into view.
   - Click the left arrow button `[ ‹ ]`.
   - *Verification:* The container scrolls smoothly back to Step 1 and 2.
3. **Mouse Wheel Scroll:**
   - Hover the mouse cursor over the 10-step stepper and scroll the mouse wheel up and down.
   - *Verification:* Stepper scrolls horizontally left and right.
4. **Stage Strip Filter:**
   - Click stage chip **`Repair and quote`**.
   - *Verification:* The video job cards below filter to show only jobs currently in the quoting stage.
   - Click **`Testing`**.
   - *Verification:* Cards update to show testing stage jobs.
   - Click **`All`** to clear filter.

---

### Scenario 8: Slide-Out To-Do Queue Drawer & Deep-Linking
**Goal:** Verify drawer opening, filtering, completion toggling, and step jumping.

1. **Trigger Drawer:** Click the **`📋 TODO 7`** pill button in the top navigation bar.
2. **Verify Drawer Slide-in:**
   - The dark drawer slides in smoothly from the right side (`#todoDrawer`).
   - Dark backdrop blur covers the main workspace (`#todoBackdrop`).
3. **Test Filters:**
   - Click **`For Active Role`**: Filters tasks assigned to the currently active user role.
   - Click **`Urgent`**: Filters tasks marked with the red `Urgent` badge.
   - Click **`All (7)`**: Restores all tasks.
4. **Test Task Completion:**
   - Check the checkbox on task `TD-01 (Review Inward Delivery Note)`.
   - *Verification:* Task title strikes through; topbar badge updates from `7` to `6`; state persists across refreshes.
5. **Test Deep-Linking Jump:**
   - Click on the task body for `TD-03: Approve Repair Cost Estimation & Send to Sales`.
   - *Verification:* The drawer automatically closes, the page navigates to the Operations module, selects Job #J000248, and activates Step `2.2 Cost estimations`.
6. **Dismiss Drawer with Escape:**
   - Click `📋 TODO` again to open.
   - Press the `Escape` key on the keyboard.
   - *Verification:* Drawer and backdrop instantly close.

---

### Scenario 9: Warehouse Inventory, POs & Material Issuance
**Goal:** Verify stock adjustments, parts requests, and supplier PO generation.

1. **Navigate:** Click **`3. Inventory`** in the sidebar.
2. **Stock Verification:** Confirm inventory items list with current stock levels:
   - *PAR-PVP333-ROT:* 2 Set
   - *SK-PVP-VITON:* 8 Kit
   - *BRG-6208-C3:* 4 Pcs
   - *OIL-VG46-200L:* 3 Drum
   - *ROD-CHROME-120:* 0 Meter (Out of Stock / Below Min Qty warning)
3. **Navigate:** Click **`4. Purchase`** in the sidebar.
4. **Purchase Order Review:**
   - Locate pending PO for Hard-Chromed Induction Rod (`PO-2026-782`).
   - Verify approval badge: Country Manager sign-off required for orders > $1,000.

---

### Scenario 10: System Demo Data Reset & Integrity Verification
**Goal:** Verify data isolation and the reset mechanism.

1. **Navigate:** Click **`8. IMS & Setting`** in the sidebar.
2. **Access Reset Section:** Scroll down to the **Factory Demo Data Management** card.
3. **Trigger Reset:** Click the red **`🔄 Reset to Factory Demo Data`** button.
4. **Confirm Action:** Accept the confirmation dialog.
5. **Verification:** System cleans session storage, re-injects default initial data, resets TODO list counter back to `7`, re-initializes all job statuses, and displays a success confirmation toast.

---

## 8. Troubleshooting & Quality Assurance Checklist

| Check Item | Expected Result | Pass / Fail |
| :--- | :--- | :---: |
| **No "HPS HYDRAULIC" branding** | Branding strictly displays **NEXUS Industrial Overhaul & Service ERP** across all UI elements, titles, and PDFs. | [ ] |
| **Topbar TODO Button** | Clicking `📋 TODO 7` opens the drawer cleanly without double-toggling or immediate auto-close. | [ ] |
| **New Job Card Modal Styling** | Modal background is `#0d1424`; inputs are dark `#080d1a`; no white boxes; dropdown shows actual stock counts (not `undefined`). | [ ] |
| **10-Step Stepper Scrolling** | Arrow buttons `[ ‹ ]` and `[ › ]` scroll smoothly; mouse wheel horizontal scroll operates properly. | [ ] |
| **Initial Inspection PDF** | Red `Click Here for PDF` button renders printable report `IIR-2026-088` with dual signatures. | [ ] |
| **Cost Estimation Calculation** | Changing Gross Margin (%) updates Selling Price and Total Selling Price dynamically. | [ ] |
| **Sales Email Simulation** | Red `Click here for send mail to Sales person` button dispatches estimate to Sales module. | [ ] |
| **RBAC Navigation Restrictions** | Switching roles dynamically updates allowed modules, sidebar tabs, and command scopes. | [ ] |
| **Keyboard Accessibility** | `Ctrl + K` focuses search bar; `Escape` closes active modal and slide-out TODO drawer. | [ ] |

---
*Document officially generated and validated for NEXUS Industrial Overhaul & Service ERP repository.*
