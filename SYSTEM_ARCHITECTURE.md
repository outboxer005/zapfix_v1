# Zapfix Admin Dashboard - System Architecture

## System Flow Diagram

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           USER REQUEST FLOW                                  │
└─────────────────────────────────────────────────────────────────────────────┘

    User/Desktop Client
           │
           ▼
    ┌─────────────────────┐
    │  Desktop App        │
    │  or CLI             │
    │  "Fix my issue X"   │
    └──────────┬──────────┘
               │
               ▼
    ┌─────────────────────────────────┐
    │  LLM Intent Mapper              │
    │  (NOT generating commands)      │
    │  Maps: "Fix X" → fix_id         │
    └──────────┬──────────────────────┘
               │
               ▼
    ┌─────────────────────────────────┐
    │  Fix Library Lookup             │
    │  Retrieves predefined fix       │
    │  with risk level (GREEN/YELLOW) │
    └──────────┬──────────────────────┘
               │
               ▼
    ┌──────────────────────────────────────────────────────────┐
    │            APPROVAL SERVICE                              │
    │         Risk-Based Routing                               │
    └──────────┬────────────┬────────────┬─────────────────────┘
               │            │            │
         ┌─────▼────┐  ┌────▼─────┐  ┌──▼────────────┐
         │  GREEN   │  │  YELLOW  │  │     RED      │
         │  Auto    │  │ Confirm  │  │  Requires    │
         │ Execute  │  │   User   │  │   Admin      │
         └─────┬────┘  └────┬─────┘  │  Approval    │
               │            │        └──┬──────────┬─┘
               │            │           │          │
               ▼            ▼           ▼          ▼
         ┌─────────┐  ┌──────────┐ ┌──────────┐ ┌───────────┐
         │ Execute │  │  Show    │ │  Create  │ │   Admin   │
         │ Cmd     │  │   UI     │ │ Approval │ │ Dashboard │
         └────┬────┘  │ Popup    │ │ Request  │ │   Queue   │
              │       │ Confirm  │ └─────┬────┘ └──────┬────┘
              │       └────┬─────┘       │             │
              │            │            │             │
              │            ▼            │             ▼
              │       ┌─────────────┐   │      ┌──────────────┐
              │       │User Confirms│   │      │Admin Reviews:│
              │       │  Execute    │   │      │- Command     │
              │       └────┬────────┘   │      │- User Reason │
              │            │            │      │- Machine     │
              │            ▼            ▼      │- Timestamp   │
              │       ┌──────────────────────┐ └──────┬───────┘
              │       │   ExecutionCommand   │        │
              │       │   Create log entry   │        ├─────────────┐
              └──────▶│   Risk checked       │        │             │
                      │   Mark as APPROVED   │        ▼             ▼
                      └──────────┬───────────┘   ┌────────┐    ┌────────┐
                                 │               │APPROVE │    │REJECT  │
                                 │               └───┬────┘    └───┬────┘
                                 │                   │            │
                                 │                   ▼            ▼
                                 │            Execute Command   Skip/Notify
                                 │            Mark APPROVED      Mark REJECTED
                                 │                   │            │
                                 └───────────────────┴────────────┘
                                         │
                                         ▼
                                  ┌─────────────────┐
                                  │  Audit Log      │
                                  │  Record Action  │
                                  │  (Immutable)    │
                                  └────────┬────────┘
                                           │
                                           ▼
                                  ┌──────────────────┐
                                  │ Admin Dashboard  │
                                  │ Show in History  │
                                  └──────────────────┘
```

---

## Data Model Relationships

```
┌──────────────────────────────────────────────────────────────────────────┐
│                        DATA MODEL DIAGRAM                                │
└──────────────────────────────────────────────────────────────────────────┘

┌─────────────────────┐              ┌────────────────────┐
│  FixDefinition      │              │  CommandExecution  │
├─────────────────────┤              ├────────────────────┤
│ id (PK)             │◄─────────────│ fixId (FK)         │
│ name                │  references  │ id (PK)            │
│ description         │              │ machineId (FK)     │
│ category            │              │ userId             │
│ riskLevel           │              │ command            │
│ command             │              │ status             │
│ isActive            │              │ riskLevel          │
└─────────────────────┘              │ userJustification  │
                                     │ approverId (FK)    │
                                     │ executionTimestamp │
                                     │ executionOutput    │
                                     └────┬───────────────┘
                                          │
                                          ▼
                                 ┌────────────────────┐
                                 │  ApprovalRequest   │
                                 ├────────────────────┤
                                 │ id (PK)            │
                                 │ commandExecutionId │
                                 │ (FK)               │
                                 │ status             │
                                 │ approverId         │
                                 │ approvalTimestamp  │
                                 │ approvalReason     │
                                 │ expiresAt          │
                                 └────────────────────┘

┌──────────────────────┐              ┌────────────────────┐
│ MachineConfig        │              │   AuditLog         │
├──────────────────────┤              ├────────────────────┤
│ id (PK)              │◄─────────────│ machineId (FK)     │
│ name                 │  references  │ commandExecutionId │
│ hostname             │              │ (FK)               │
│ osType               │              │ id (PK)            │
│ osVersion            │              │ action             │
│ status               │              │ actorId            │
│ lastHeartbeat        │              │ actorEmail         │
│ tags                 │              │ details            │
└──────────────────────┘              │ timestamp          │
                                      │ signature (TEE)    │
                                      └────────────────────┘
```

---

## API Route Structure

```
/admin/api
├── /command-history
│   ├── GET / (list with pagination)
│   │   Params: page, limit, status, riskLevel, machineId, dateRange
│   └── GET /:id (single command detail)
│
├── /machines
│   ├── GET / (list all machines)
│   └── GET /:machineId/commands (machine specific history)
│
├── /approvals
│   ├── /pending
│   │   └── GET / (pending approval requests)
│   ├── /history
│   │   └── GET / (completed approvals)
│   ├── /:approvalId
│   │   ├── POST /approve (with reason)
│   │   └── POST /reject (with reason)
│
├── /audit-logs
│   ├── GET / (list with filters)
│   └── GET /:commandId (logs for single command)
│
└── /stats
    └── /summary (dashboard statistics)
```

---

## Component Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         FRONTEND COMPONENTS                             │
└─────────────────────────────────────────────────────────────────────────┘

AdminDashboard (Main Container)
├── Header
│   ├── Title & Subtitle
│   └── Status Indicator
│
├── Sidebar Navigation
│   ├── Nav Tabs (Overview, Commands, Approvals, Machines, Audit)
│   └── Security Info Panel
│
└── Content Area
    ├── DashboardOverview
    │   ├── StatCard (Commands)
    │   ├── StatCard (Pending Approvals)
    │   ├── StatCard (Machines Online)
    │   ├── StatCard (Risk Distribution)
    │   ├── StatCard (Approval Rates)
    │   └── SecurityPanel
    │
    ├── CommandHistoryView
    │   ├── FilterBar
    │   ├── Table (Commands)
    │   └── Pagination
    │
    ├── ApprovalsQueueView
    │   ├── Tabs (Pending, History)
    │   ├── ApprovalCard (for each item)
    │   │   ├── Header (Fix Name, Risk Badge)
    │   │   ├── Body (Command, Justification)
    │   │   └── Actions (Approve/Reject Buttons)
    │   └── Modal (Reason Input)
    │
    ├── MachinesView
    │   └── MachineCard Grid
    │       ├── Status Indicator
    │       ├── Machine Info
    │       └── View Commands Button
    │
    └── AuditLogsView
        ├── Table (Audit Events)
        └── Pagination
```

---

## Risk Level Decision Tree

```
                              User Request
                                  │
                                  ▼
                        ┌─────────────────────┐
                        │ Find in Fix Library │
                        └──────────┬──────────┘
                                   │
                        ┌──────────▼──────────┐
                        │  Fix Found?         │
                        └──────┬──────┬───────┘
                        NO     │      YES
                         │     └──────┼─────────────────────────┐
                         │            │                         │
                         ▼            ▼                         ▼
                    ┌────────────┐  ┌──────────────────────────────────┐
                    │ Unknown    │  │     Check Risk Level             │
                    │ Issue      │  └────┬──────────┬─────────┬────────┘
                    │ Escalate   │       │          │         │
                    │ to Ticket  │       ▼          ▼         ▼
                    └────────────┘    ┌────────┐ ┌─────┐ ┌────────┐
                                      │ GREEN  │ │YELL.│ │ RED    │
                                      └───┬────┘ └──┬──┘ └───┬────┘
                                          │        │        │
                                    ┌─────▼────┐  │  ┌─────▼──────┐
                                    │AUTO-EXEC │  │  │CREATE      │
                                    │NO CONFIRM│  │  │APPROVAL    │
                                    └─────┬────┘  │  └─────┬──────┘
                                          │       │        │
                                          │    ┌──▼──┐     │
                                          │    │SHOW │     │
                                          │    │POPUP│     │
                                          │    └──┬──┘     │
                                          │       │        │
                                          │    ┌──▼────────▼────┐
                                          │    │ USER CONFIRMS? │
                                          │    ├────────┬───────┤
                                          │  YES       NO      ADMIN
                                          │    │       │    APPROVAL
                                          │    │       │    REQUIRED
                                          │    ▼       ▼         │
                                          │  ┌─┐    ┌───┐       │
                                          │  │✓│    │ ✗ │       │
                                          │  └─┘    └───┘       │
                                          │   │       │        │
                                          └───┴───────┼────────┘
                                                      │
                                                      ▼
                                          ┌──────────────────────┐
                                          │ EXECUTE or SKIP      │
                                          │ LOG TO AUDIT TRAIL   │
                                          │ NOTIFY USER/ADMIN    │
                                          └──────────────────────┘
```

---

## State Machine: CommandExecution

```
                    ┌──────────────┐
                    │   PENDING    │ ◄── Initial State
                    └──┬──────┬────┘
                       │      │
                ┌──────▼──┐   └──────────────┐
                │          │                 │
            GREEN/         │            RED-LEVEL
            YELLOW    ┌────▼────┐      ┌─────▼──────┐
                      │         │      │            │
           ┌─────────►│APPROVED │      │ NEEDS      │
           │          │         │      │ APPROVAL   │
           │          └────┬────┘      └─────┬──────┘
           │               │                 │
           │          ┌────▼──────┐          │
           │          │            │         │
           │       ┌──▼──┐     ┌───▼──┐     │
           │       │      │     │      │     │
           │    EXECUTED  │  FAILED    │     │
           │       │      │     │      │     │
           │       │      │     │      │     │
           │       └──────┴─────┘      │     │
           │                          │     │
           │    ┌──────────────────────┘     │
           │    │                           │
           │    ▼                           │
           │  ┌────────────┐         ┌──────▼─────┐
           │  │  APPROVED  │────────►│  EXECUTED  │
           │  │ (by admin) │         │  or FAILED │
           └──┤            │         └────────────┘
              └────────────┘
              
              
           ┌──────────────────────────┐
           │     REJECTED             │
           │  (by admin or timeout)   │
           └──────────────────────────┘
```

---

## Security Layer Architecture (Current + Future)

```
CURRENT IMPLEMENTATION:
┌────────────────────────────────────────────────────────┐
│                                                         │
│  Desktop Client / CLI                                  │
│       ↓ (HTTP/HTTPS)                                   │
│  ┌────────────────────────────────────────────────┐   │
│  │  API Server (Hono)                            │   │
│  │  - Input Validation                           │   │
│  │  - Authentication Check                       │   │
│  │  - Role-Based Access Control                  │   │
│  └──────────┬──────────────────────────────────┘   │
│             ↓                                        │
│  ┌────────────────────────────────────────────────┐   │
│  │  Approval Service                              │   │
│  │  - Risk Level Routing                         │   │
│  │  - Deterministic Execution Check              │   │
│  │  - No Command Generation                      │   │
│  └──────────┬──────────────────────────────────┘   │
│             ↓                                        │
│  ┌────────────────────────────────────────────────┐   │
│  │  Database                                      │   │
│  │  - Audit Log (Immutable)                      │   │
│  │  - Command History                            │   │
│  │  - Approval Trail                             │   │
│  └────────────────────────────────────────────────┘   │
│                                                         │
└────────────────────────────────────────────────────────┘


FUTURE: WITH TEE INTEGRATION
┌────────────────────────────────────────────────────────┐
│                                                         │
│  Desktop Client / CLI                                  │
│       ↓ (HTTP/HTTPS)                                   │
│  ┌────────────────────────────────────────────────┐   │
│  │  API Server (Hono)                            │   │
│  │  - Input Validation                           │   │
│  │  - Authentication Check                       │   │
│  │  - Request Preprocessing                      │   │
│  └──────────┬──────────────────────────────────┘   │
│             ↓                                        │
│  ┌────────────────────────────────────────────────┐   │
│  │  TEE Microservice (Hardware-Backed Isolation) │   │
│  │  - Approval Service                           │   │
│  │  - Risk Level Evaluation                      │   │
│  │  - Approval Token/Signature Generation        │   │
│  │  - Audit Event Signing                        │   │
│  │  - Attestation & Proof                        │   │
│  └──────────┬──────────────────────────────────┘   │
│             ↓ (Attested Response)                     │
│  ┌────────────────────────────────────────────────┐   │
│  │  Executor                                      │   │
│  │  - Verify TEE Signature                       │   │
│  │  - Execute Only If Valid                      │   │
│  └──────────┬──────────────────────────────────┘   │
│             ↓                                        │
│  ┌────────────────────────────────────────────────┐   │
│  │  Database                                      │   │
│  │  - Signed Audit Logs                          │   │
│  │  - Command History with TEE Proof             │   │
│  └────────────────────────────────────────────────┘   │
│                                                         │
└────────────────────────────────────────────────────────┘
```

---

## Admin Dashboard Information Flow

```
┌───────────────────────────────────────────────────────────┐
│         ADMIN DASHBOARD - DATA FLOW                       │
└───────────────────────────────────────────────────────────┘

Admin Opens Dashboard
    ↓
    ├──► Load /stats/summary
    │       └──► Display Overview Tab
    │
    ├──► Load /machines
    │       └──► Display Machines Tab
    │
    ├──► Load /approvals/pending
    │       └──► Display Approvals Queue
    │
    ├──► Load /command-history (page 1)
    │       └──► Display Command History
    │
    └──► Load /audit-logs (page 1)
            └──► Display Audit Logs


INTERACTION: Admin Reviews Pending Approval
    Admin clicks on pending approval
    ├──► Shows ApprovalCard with details:
    │    - Fix name & description
    │    - Command to execute
    │    - User justification
    │    - Machine name
    │    - Creation time & expiry
    │
    Admin clicks "Approve"
    ├──► Shows modal for reason input
    │
    Admin enters reason & confirms
    ├──► POST /approvals/{id}/approve
    │
    API Response
    ├──► Returns updated CommandExecution (APPROVED status)
    │
    Dashboard Updates
    ├──► Remove from pending list
    ├──► Show success message
    └──► Refresh relevant views
```

---

## Performance Considerations

```
Query Optimization:
├── Indexes on:
│   ├── CommandExecution.status (for filtering)
│   ├── CommandExecution.machineId (for machine view)
│   ├── CommandExecution.createdAt (for pagination)
│   ├── ApprovalRequest.status (for pending queue)
│   └── AuditLog.timestamp (for log search)
│
├── Pagination:
│   ├── Default: 20 items per page
│   ├── Max: 100 items per page
│   └── Cursor-based for scalability
│
├── Caching:
│   ├── Machine list (5-minute TTL)
│   ├── Fix definitions (10-minute TTL)
│   ├── Dashboard stats (1-minute TTL)
│   └── Approval list (real-time)
│
└── Database:
    ├── Connection pooling (20 connections)
    ├── Read replicas for reports
    └── Sharding by machine ID for scalability
```

---

## Deployment Architecture

```
┌──────────────────────────────────────────────────┐
│          PRODUCTION DEPLOYMENT                   │
└──────────────────────────────────────────────────┘

Load Balancer
    ├──► API Server Instance 1
    ├──► API Server Instance 2
    └──► API Server Instance 3

Each Instance:
    ├── Admin API Routes
    ├── Approval Service
    ├── Database Connection Pool
    └── Cache Layer (Redis)

External Services:
    ├── PostgreSQL Database (Primary + Replicas)
    ├── Redis Cache
    ├── Email/Notification Service
    ├── Monitoring & Logging (ELK Stack)
    └── TEE Provider (Future)

Admin Dashboard:
    ├── Served from CDN
    ├── SolidJS compiled to static files
    └── API calls to Load Balancer
```

