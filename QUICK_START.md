# Zapfix Admin Dashboard - Quick Start Guide

## 🚀 Quick Overview

The Zapfix Admin Dashboard provides a secure, transparent interface for managing command execution across your infrastructure. It enforces deterministic execution where:

- ✅ Only predefined fixes can run
- ✅ LLM helps map intent, not generate commands
- ✅ Commands routed through risk-based approval flows
- ✅ Complete audit trail of all actions
- ✅ Admins can approve/reject with full context

---

## 📁 Where Everything Is

### Backend (Node.js/Hono)
```
packages/opencode/src/control-plane/
├── command-execution.ts      ← Data models & types
├── approval-service.ts       ← Core business logic
└── admin-api.ts              ← REST API endpoints
```

### Frontend (SolidJS)
```
packages/app/src/pages/
├── admin-dashboard.tsx       ← Main component
└── admin-dashboard.module.css ← All styling
```

### Documentation
```
├── ADMIN_DASHBOARD_GUIDE.md       ← Full system guide
├── IMPLEMENTATION_CHECKLIST.md    ← Integration plan
└── SYSTEM_ARCHITECTURE.md         ← Technical diagrams
```

---

## 🔧 Integration Steps (TL;DR)

### 1. Register API Routes
```typescript
// In your server setup (e.g., server.ts or index.ts)
import { adminRouter } from './packages/opencode/src/control-plane/admin-api';

// Add to your Hono app
app.use('/admin/api/*', requireAdmin); // Auth middleware
app.route('/admin/api', adminRouter);
```

### 2. Add Admin Middleware
```typescript
// Middleware to check admin role
export const requireAdmin = (req, res, next) => {
  const user = req.user; // From your auth system
  if (!user?.roles?.includes('admin')) {
    return res.status(403).json({ error: 'Admin access required' });
  }
  next();
};
```

### 3. Register Frontend Route
```typescript
// In your router configuration
import AdminDashboard from './pages/admin-dashboard';

export const routes = [
  {
    path: '/admin',
    component: AdminDashboard,
    requiredRole: 'admin',
  },
  // ... other routes
];
```

### 4. Create Database Tables
Use Drizzle migrations (already in use):
```typescript
// packages/opencode/migration/[timestamp]_admin_dashboard.ts
import { 
  sqliteTable, 
  text, 
  integer,
  timestamp,
} from 'drizzle-orm/sqlite-core';

export const commandExecutions = sqliteTable('command_executions', {
  id: text('id').primaryKey(),
  machineId: text('machine_id').notNull(),
  userId: text('user_id').notNull(),
  fixId: text('fix_id').notNull(),
  command: text('command').notNull(),
  status: text('status').notNull(),
  riskLevel: text('risk_level').notNull(),
  createdAt: timestamp('created_at').notNull(),
  updatedAt: timestamp('updated_at').notNull(),
  // ... more fields
});
```

---

## 📊 Key API Endpoints

### Get Pending Approvals
```bash
GET /admin/api/approvals/pending
Query: ?page=1&limit=20&status=pending&riskLevel=red

Response:
{
  "success": true,
  "data": [
    {
      "id": "approval_001",
      "fixName": "Update Security Patches",
      "riskLevel": "red",
      "userName": "John Doe",
      "userEmail": "john@company.com",
      "userJustification": "Critical CVE released",
      "command": "sudo apt-get upgrade",
      "status": "pending",
      "createdAt": "2026-05-06T09:15:00Z",
      "expiresAt": "2026-05-07T09:15:00Z"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 3,
    "pages": 1
  }
}
```

### Approve a Command
```bash
POST /admin/api/approvals/approval_001/approve
Content-Type: application/json
X-Admin-Id: admin-123
X-Admin-Email: admin@company.com

{
  "reason": "Verified patches are for critical vulnerabilities CVE-XXXX"
}

Response:
{
  "success": true,
  "message": "Command approved successfully",
  "data": {
    "id": "cmd_002",
    "status": "approved",
    "approverId": "admin-123",
    "approvalReason": "Verified patches...",
    "approvalTimestamp": "2026-05-06T11:00:00Z"
  }
}
```

### Get Command History
```bash
GET /admin/api/command-history?page=1&status=executed&riskLevel=green

Response: Paginated list of commands with execution details
```

### Get Audit Trail
```bash
GET /admin/api/audit-logs?page=1&limit=20

Response: Audit events with actor, action, timestamp, details
```

---

## 🎨 Frontend Component Usage

### Embed Dashboard
```typescript
import AdminDashboard from './pages/admin-dashboard';

export function App() {
  return (
    <Routes>
      <Route path="/admin" component={AdminDashboard} />
    </Routes>
  );
}
```

### Customize Styling
Edit `admin-dashboard.module.css` CSS variables:
```css
:root {
  --color-primary: #2563eb;        /* Primary brand color */
  --color-success: #10b981;        /* Green/approve */
  --color-danger: #ef4444;         /* Red/reject */
  --color-warning: #f59e0b;        /* Yellow/pending */
  --color-bg-primary: #ffffff;
  --color-text-primary: #1e293b;
}
```

---

## 🔐 Risk Levels Explained

### 🟢 GREEN (Auto-Execute)
**No approval needed**
- Low-risk operations
- Examples: Clear temp files, restart services
- Flow: Execute immediately → Log → Done

### 🟡 YELLOW (User Confirmation)
**User clicks confirm**
- Medium-risk operations
- Examples: Database backups, config changes
- Flow: Show popup → User confirms → Execute → Log

### 🔴 RED (Admin Approval)
**Admin must approve**
- High-risk operations
- Examples: Security patches, permission changes
- Flow: Create approval → Admin reviews → Approve/reject → Execute/skip → Log

---

## 🔄 Execution Flow Example

### User Requests Security Patch (RED level)

```
1. User clicks "Update security patches"
   └─ Sends: { fixId: "fix_003", justification: "CVE-2024-1234" }

2. System finds fix in library
   └─ Fix risk level: RED

3. System creates approval request
   └─ Stored with 24-hour expiration

4. Admin sees in dashboard "Approvals" tab
   └─ Card shows: command, user, machine, justification

5. Admin clicks "Approve" button
   └─ Shows reason input modal

6. Admin enters reason
   └─ "Verified in test environment, patches are safe"

7. System logs approval action
   └─ Actor: admin-123, Timestamp: now, Reason: saved

8. Command executes on target machine
   └─ Output captured and stored

9. Result shown in "Command History"
   └─ Status: EXECUTED, Output: logs, Admin: admin-123

10. Complete audit trail recorded
    └─ Can be exported for compliance
```

---

## 📈 Admin Daily Workflow

### Morning Check (5 min)
1. Open `/admin` dashboard
2. Check "Approvals" pending queue
3. Review any high-risk commands (RED level)
4. Note any unusual patterns

### Review Pending (ongoing)
1. Click pending approval
2. Read: command, justification, machine
3. Click "Approve" with brief reason
   - OR click "Reject" with explanation

### End of Day (5 min)
1. Check "Dashboard Overview" stats
2. Review "Command History" for any issues
3. Check "Audit Logs" for anomalies
4. Note any new issues for next day

---

## 🛠️ Common Tasks

### Task: Create New Fix Definition
```typescript
// In your fix management system
const newFix = {
  id: 'fix_new_001',
  name: 'Update SSL Certificates',
  description: 'Renew SSL certificates for web servers',
  category: 'security',
  riskLevel: 'red',  // Requires admin approval
  command: '/opt/scripts/update-ssl.sh',
  validation: {
    preConditions: [
      'Certificate file exists',
      'Service has write permissions',
    ],
    postConditions: [
      'Certificate is valid',
      'Service is still running',
    ],
  },
  isActive: true,
};
```

### Task: Filter Commands by Machine
```bash
GET /admin/api/command-history?machineId=prod-server-01&page=1
```

### Task: Export Audit Trail
```typescript
// Frontend code to export
async function exportAuditLogs(startDate, endDate) {
  const response = await fetch(
    `/admin/api/audit-logs?` +
    `startDate=${startDate}&endDate=${endDate}`
  );
  const data = await response.json();
  
  // Convert to CSV and download
  const csv = convertToCSV(data.data);
  downloadCSV(csv, 'audit-logs.csv');
}
```

---

## 🧪 Testing the System

### Manual Test: GREEN Command
1. Create a GREEN fix (auto-execute)
2. Request it from user/CLI
3. Verify: Command executes immediately
4. Check: Entry in command history with EXECUTED status

### Manual Test: YELLOW Command
1. Create a YELLOW fix (needs confirmation)
2. Request it
3. Verify: Confirmation popup appears
4. Click confirm
5. Verify: Command executes
6. Check: Entry in history

### Manual Test: RED Command
1. Create a RED fix (needs approval)
2. Request it with justification
3. Verify: Dashboard shows pending approval
4. Click approve in dashboard
5. Enter approval reason
6. Verify: Command executes
7. Check: Audit log shows approval action

---

## 🐛 Troubleshooting

### Issue: Dashboard loads but no data shows
**Solution:**
- Check browser console for API errors
- Verify auth middleware isn't blocking requests
- Check database connection in server logs
- Ensure tables are created (run migrations)

### Issue: Approval endpoints return 403
**Solution:**
- Verify user has admin role
- Check X-Admin-Id and X-Admin-Email headers
- Verify auth middleware is correctly configured

### Issue: Commands not executing after approval
**Solution:**
- Check if executor service is running
- Verify command status changed to APPROVED in database
- Check server logs for execution errors
- Verify machine is online and accessible

---

## 📚 Next Reading

1. **ADMIN_DASHBOARD_GUIDE.md** - Complete system documentation
2. **IMPLEMENTATION_CHECKLIST.md** - Phase-by-phase integration plan
3. **SYSTEM_ARCHITECTURE.md** - Technical diagrams and flows

---

## 💡 Design Principles

### Security First
- No AI command generation
- Deterministic execution only
- Complete audit trail
- Human approval where needed

### Transparency
- Show all commands before execution
- Explain why approval is needed
- Log everything with actor info
- Export for compliance

### Usability
- Clear approval queue
- One-click actions
- Full context visible
- Mobile-responsive

### Scalability
- Stateless API design
- Database-backed state
- Pagination on lists
- Cache-ready architecture

---

## 📞 Support

- Check `ADMIN_DASHBOARD_GUIDE.md` for API reference
- Review `SYSTEM_ARCHITECTURE.md` for flow diagrams
- See code comments in source files
- Check `IMPLEMENTATION_CHECKLIST.md` for integration steps

---

## Version Info
- **Version**: 1.0.0
- **Status**: Production-Ready (database integration pending)
- **Last Updated**: 2026-05-06
