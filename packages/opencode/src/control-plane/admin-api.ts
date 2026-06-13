/**
 * Admin Dashboard API Routes
 * Handles command history, approvals, and audit logs
 */

import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import {
  CommandExecutionStatus,
  RiskLevel,
  type CommandExecution,
  type ApprovalRequest,
  type AuditLog,
  type MachineConfig,
} from './command-execution';
import { approvalService } from './approval-service';

const router = new Hono();

// ============================================================================
// TYPE DEFINITIONS & VALIDATORS
// ============================================================================

const PaginationSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  search: z.string().optional(),
  sortBy: z.string().default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

const DateRangeSchema = z.object({
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
});

const CommandHistoryFilterSchema = PaginationSchema.extend({
  machineId: z.string().optional(),
  userId: z.string().optional(),
  status: z.enum(Object.values(CommandExecutionStatus) as any).optional(),
  riskLevel: z.enum(Object.values(RiskLevel) as any).optional(),
  ...DateRangeSchema.shape,
});

const ApprovalActionSchema = z.object({
  reason: z.string().min(1, 'Reason is required'),
});

const ApprovalFilterSchema = PaginationSchema.extend({
  status: z.enum(['pending', 'approved', 'rejected']).optional(),
  riskLevel: z.enum([RiskLevel.YELLOW, RiskLevel.RED]).optional(),
  machineId: z.string().optional(),
  ...DateRangeSchema.shape,
});

// ============================================================================
// COMMAND HISTORY ENDPOINTS
// ============================================================================

/**
 * GET /admin/api/command-history
 * Retrieve executed and pending commands with filtering
 */
router.get(
  '/command-history',
  zValidator('query', CommandHistoryFilterSchema),
  async (c) => {
    const query = c.req.valid('query');

    // TODO: Fetch from database with filters
    const commands: CommandExecution[] = [
      {
        id: 'cmd_001',
        machineId: 'machine-01',
        userId: 'user-123',
        fixId: 'fix_001',
        fixName: 'Clear Temp Files',
        command: 'rm -rf /tmp/* && echo "Cleared"',
        description: 'Clean temporary files from system',
        riskLevel: RiskLevel.GREEN,
        status: CommandExecutionStatus.EXECUTED,
        executionTimestamp: new Date('2026-05-05T10:30:00Z'),
        executionOutput: 'Cleared 2.5GB of temporary files',
        createdAt: new Date('2026-05-05T10:25:00Z'),
        updatedAt: new Date('2026-05-05T10:30:00Z'),
      },
      {
        id: 'cmd_002',
        machineId: 'machine-02',
        userId: 'user-456',
        fixId: 'fix_002',
        fixName: 'Update Security Patches',
        command: 'sudo apt-get update && sudo apt-get upgrade',
        description: 'Apply security updates',
        riskLevel: RiskLevel.RED,
        status: CommandExecutionStatus.PENDING,
        userJustification: 'Critical security patches released',
        createdAt: new Date('2026-05-06T09:15:00Z'),
        updatedAt: new Date('2026-05-06T09:15:00Z'),
      },
    ];

    // Apply filters
    let filtered = commands;
    if (query.machineId) {
      filtered = filtered.filter((c) => c.machineId === query.machineId);
    }
    if (query.status) {
      filtered = filtered.filter((c) => c.status === query.status);
    }
    if (query.riskLevel) {
      filtered = filtered.filter((c) => c.riskLevel === query.riskLevel);
    }

    // Pagination
    const total = filtered.length;
    const start = (query.page - 1) * query.limit;
    const paginated = filtered.slice(start, start + query.limit);

    return c.json({
      success: true,
      data: paginated,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        pages: Math.ceil(total / query.limit),
      },
    });
  },
);

/**
 * GET /admin/api/command-history/:id
 * Get detailed information about a specific command
 */
router.get('/command-history/:id', async (c) => {
  const id = c.req.param('id');

  // TODO: Fetch from database
  const command: CommandExecution = {
    id,
    machineId: 'machine-01',
    userId: 'user-123',
    fixId: 'fix_001',
    fixName: 'Clear Temp Files',
    command: 'rm -rf /tmp/*',
    description: 'Clean temporary files',
    riskLevel: RiskLevel.GREEN,
    status: CommandExecutionStatus.EXECUTED,
    executionTimestamp: new Date(),
    executionOutput: 'Completed successfully',
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  if (!command) {
    return c.json(
      { success: false, error: 'Command not found' },
      { status: 404 },
    );
  }

  return c.json({ success: true, data: command });
});

// ============================================================================
// MACHINE DASHBOARD ENDPOINTS
// ============================================================================

/**
 * GET /admin/api/machines
 * List all registered machines with their status
 */
router.get('/machines', async (c) => {
  // TODO: Fetch from database
  const machines: MachineConfig[] = [
    {
      id: 'machine-01',
      name: 'Production Server 1',
      hostname: 'prod-server-01.company.com',
      osType: 'linux',
      osVersion: 'Ubuntu 22.04 LTS',
      status: 'online',
      lastHeartbeat: new Date('2026-05-06T11:45:00Z'),
      tags: ['production', 'critical'],
    },
    {
      id: 'machine-02',
      name: 'Development Workstation',
      hostname: 'dev-ws-01.company.com',
      osType: 'macos',
      osVersion: 'macOS 14.5',
      status: 'online',
      lastHeartbeat: new Date('2026-05-06T11:48:00Z'),
      tags: ['development'],
    },
  ];

  return c.json({
    success: true,
    data: machines,
  });
});

/**
 * GET /admin/api/machines/:machineId/commands
 * Get command history for a specific machine
 */
router.get('/machines/:machineId/commands', async (c) => {
  const machineId = c.req.param('machineId');
  const page = parseInt(c.req.query('page') || '1', 10);
  const limit = Math.min(parseInt(c.req.query('limit') || '20', 10), 100);

  // TODO: Fetch machine-specific commands from database
  const commands: CommandExecution[] = [];

  return c.json({
    success: true,
    data: commands,
    machineId,
    pagination: {
      page,
      limit,
      total: 0,
      pages: 0,
    },
  });
});

// ============================================================================
// APPROVAL REQUEST ENDPOINTS
// ============================================================================

/**
 * GET /admin/api/approvals/pending
 * Get all pending approval requests
 */
router.get(
  '/approvals/pending',
  zValidator('query', ApprovalFilterSchema),
  async (c) => {
    const query = c.req.valid('query');

    // TODO: Fetch from database
    const approvals: ApprovalRequest[] = [
      {
        id: 'approval_001',
        commandExecutionId: 'cmd_002',
        machineId: 'machine-02',
        fixName: 'Update Security Patches',
        riskLevel: RiskLevel.RED,
        userEmail: 'john.doe@company.com',
        userName: 'John Doe',
        userJustification:
          'Critical security patches released for Apache 2.4',
        command: 'sudo apt-get update && sudo apt-get upgrade',
        status: 'pending',
        createdAt: new Date('2026-05-06T09:15:00Z'),
        expiresAt: new Date('2026-05-07T09:15:00Z'),
      },
      {
        id: 'approval_002',
        commandExecutionId: 'cmd_003',
        machineId: 'machine-01',
        fixName: 'Restart Web Service',
        riskLevel: RiskLevel.YELLOW,
        userEmail: 'jane.smith@company.com',
        userName: 'Jane Smith',
        userJustification: 'Service needs restart after config update',
        command: 'systemctl restart apache2',
        status: 'pending',
        createdAt: new Date('2026-05-06T10:30:00Z'),
        expiresAt: new Date('2026-05-07T10:30:00Z'),
      },
    ];

    // Apply filters
    let filtered = approvals;
    if (query.status) {
      filtered = filtered.filter((a) => a.status === query.status);
    }
    if (query.riskLevel) {
      filtered = filtered.filter((a) => a.riskLevel === query.riskLevel);
    }

    // Pagination
    const total = filtered.length;
    const start = (query.page - 1) * query.limit;
    const paginated = filtered.slice(start, start + query.limit);

    return c.json({
      success: true,
      data: paginated,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        pages: Math.ceil(total / query.limit),
      },
    });
  },
);

/**
 * GET /admin/api/approvals/history
 * Get approval history (approved/rejected)
 */
router.get(
  '/approvals/history',
  zValidator('query', ApprovalFilterSchema),
  async (c) => {
    const query = c.req.valid('query');

    // TODO: Fetch from database
    const approvals: ApprovalRequest[] = [
      {
        id: 'approval_hist_001',
        commandExecutionId: 'cmd_001',
        machineId: 'machine-01',
        fixName: 'Clear Temp Files',
        riskLevel: RiskLevel.YELLOW,
        userEmail: 'user@company.com',
        userName: 'User Name',
        userJustification: 'Low disk space warning',
        command: 'rm -rf /tmp/*',
        status: 'approved',
        createdAt: new Date('2026-05-05T08:00:00Z'),
        expiresAt: new Date('2026-05-06T08:00:00Z'),
        respondedAt: new Date('2026-05-05T08:10:00Z'),
        respondedBy: 'admin-001',
      },
    ];

    const total = approvals.length;
    const start = (query.page - 1) * query.limit;
    const paginated = approvals.slice(start, start + query.limit);

    return c.json({
      success: true,
      data: paginated,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        pages: Math.ceil(total / query.limit),
      },
    });
  },
);

/**
 * POST /admin/api/approvals/:approvalId/approve
 * Approve a command execution
 */
router.post(
  '/approvals/:approvalId/approve',
  zValidator('json', ApprovalActionSchema),
  async (c) => {
    const approvalId = c.req.param('approvalId');
    const { reason } = c.req.valid('json');
    const adminId = c.req.header('x-admin-id') || 'admin-001';
    const adminEmail = c.req.header('x-admin-email') || 'admin@company.com';

    try {
      const result = await approvalService.approveCommand(
        approvalId,
        adminId,
        adminEmail,
        reason,
      );

      return c.json({
        success: true,
        message: 'Command approved successfully',
        data: result,
      });
    } catch (error) {
      return c.json(
        {
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error',
        },
        { status: 400 },
      );
    }
  },
);

/**
 * POST /admin/api/approvals/:approvalId/reject
 * Reject a command execution
 */
router.post(
  '/approvals/:approvalId/reject',
  zValidator('json', ApprovalActionSchema),
  async (c) => {
    const approvalId = c.req.param('approvalId');
    const { reason } = c.req.valid('json');
    const adminId = c.req.header('x-admin-id') || 'admin-001';
    const adminEmail = c.req.header('x-admin-email') || 'admin@company.com';

    try {
      const result = await approvalService.rejectCommand(
        approvalId,
        adminId,
        adminEmail,
        reason,
      );

      return c.json({
        success: true,
        message: 'Command rejected successfully',
        data: result,
      });
    } catch (error) {
      return c.json(
        {
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error',
        },
        { status: 400 },
      );
    }
  },
);

// ============================================================================
// AUDIT LOG ENDPOINTS
// ============================================================================

/**
 * GET /admin/api/audit-logs
 * Get audit trail
 */
router.get(
  '/audit-logs',
  zValidator('query', PaginationSchema.extend(DateRangeSchema.shape)),
  async (c) => {
    const query = c.req.valid('query');

    // TODO: Fetch from database
    const logs: AuditLog[] = [
      {
        id: 'audit_001',
        commandExecutionId: 'cmd_001',
        machineId: 'machine-01',
        action: 'executed',
        actorId: 'user-123',
        actorEmail: 'user@company.com',
        details: {
          exitCode: 0,
          output: 'Cleared 2.5GB of temporary files',
        },
        timestamp: new Date('2026-05-05T10:30:00Z'),
      },
      {
        id: 'audit_002',
        commandExecutionId: 'cmd_002',
        machineId: 'machine-02',
        action: 'approved',
        actorId: 'admin-001',
        actorEmail: 'admin@company.com',
        details: {
          approvalReason: 'Verified patches are for critical vulnerabilities',
        },
        timestamp: new Date('2026-05-06T11:00:00Z'),
      },
    ];

    const total = logs.length;
    const start = (query.page - 1) * query.limit;
    const paginated = logs.slice(start, start + query.limit);

    return c.json({
      success: true,
      data: paginated,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        pages: Math.ceil(total / query.limit),
      },
    });
  },
);

/**
 * GET /admin/api/audit-logs/:commandId
 * Get audit trail for a specific command
 */
router.get('/audit-logs/:commandId', async (c) => {
  const commandId = c.req.param('commandId');

  // TODO: Fetch from database
  const logs: AuditLog[] = [];

  return c.json({
    success: true,
    data: logs,
    commandId,
  });
});

// ============================================================================
// STATS & ANALYTICS ENDPOINTS
// ============================================================================

/**
 * GET /admin/api/stats/summary
 * Get admin dashboard summary statistics
 */
router.get('/stats/summary', async (c) => {
  // TODO: Calculate from database
  const stats = {
    totalCommands: 156,
    executedToday: 12,
    pendingApprovals: 3,
    riskLevelBreakdown: {
      green: 120,
      yellow: 28,
      red: 8,
    },
    machinesOnline: 15,
    machinesOffline: 2,
    approvalRateByRisk: {
      yellow: 92.5,
      red: 87.5,
    },
  };

  return c.json({
    success: true,
    data: stats,
  });
});

// ============================================================================
// ENTERPRISE APPLICATIONS ENDPOINTS
// ============================================================================

/**
 * GET /admin/api/apps/diagnostics/reports
 * Latest diagnostics reports per machine
 */
router.get('/apps/diagnostics/reports', async (c) => {
  const reports = [
    {
      machineId: 'machine-01',
      machineName: 'Production Server 1',
      healthStatus: 'approved',
      healthScore: 94,
      issuesCount: 1,
      lastRunAt: new Date('2026-05-06T10:45:00Z'),
    },
    {
      machineId: 'machine-02',
      machineName: 'Development Workstation',
      healthStatus: 'pending',
      healthScore: 82,
      issuesCount: 3,
      lastRunAt: new Date('2026-05-06T09:20:00Z'),
    },
  ];

  return c.json({
    success: true,
    data: reports,
  });
});

/**
 * GET /admin/api/apps/config/backups
 * Latest configuration backups
 */
router.get('/apps/config/backups', async (c) => {
  const backups = [
    {
      machineId: 'machine-01',
      machineName: 'Production Server 1',
      backupId: 'backup_001',
      createdBy: 'admin@company.com',
      sizeGb: 1.4,
      createdAt: new Date('2026-05-06T07:30:00Z'),
    },
    {
      machineId: 'machine-02',
      machineName: 'Development Workstation',
      backupId: 'backup_002',
      createdBy: 'ops@company.com',
      sizeGb: 0.9,
      createdAt: new Date('2026-05-05T22:10:00Z'),
    },
  ];

  return c.json({
    success: true,
    data: backups,
  });
});

/**
 * GET /admin/api/apps/patches/deployments
 * Patch rollout history
 */
router.get('/apps/patches/deployments', async (c) => {
  const deployments = [
    {
      deploymentId: 'deploy_001',
      machineId: 'machine-01',
      machineName: 'Production Server 1',
      status: 'executed',
      stage: 'production',
      patchCount: 4,
      scheduledAt: new Date('2026-05-06T12:00:00Z'),
    },
    {
      deploymentId: 'deploy_002',
      machineId: 'machine-02',
      machineName: 'Development Workstation',
      status: 'pending',
      stage: 'staging',
      patchCount: 7,
      scheduledAt: new Date('2026-05-06T18:00:00Z'),
    },
  ];

  return c.json({
    success: true,
    data: deployments,
  });
});

// ============================================================================
// INTEGRATION ENDPOINTS
// ============================================================================

/**
 * GET /admin/api/integrations
 * List configured integrations and status
 */
router.get('/integrations', async (c) => {
  const integrations = [
    {
      id: 'int_001',
      name: 'Jira',
      category: 'Ticketing',
      status: 'approved',
      description: 'Project issue tracking and incident ticket sync',
      lastCheckedAt: new Date('2026-05-06T11:42:00Z'),
    },
    {
      id: 'int_002',
      name: 'Slack',
      category: 'Communication',
      status: 'approved',
      description: 'Approval notifications and incident channels',
      lastCheckedAt: new Date('2026-05-06T11:40:00Z'),
    },
    {
      id: 'int_003',
      name: 'Datadog',
      category: 'Monitoring',
      status: 'rejected',
      description: 'Metrics ingestion needs credential rotation',
      lastCheckedAt: new Date('2026-05-06T11:25:00Z'),
    },
  ];

  return c.json({
    success: true,
    data: integrations,
  });
});

// ============================================================================
// COMPLIANCE ENDPOINTS
// ============================================================================

/**
 * GET /admin/api/compliance/summary
 * Compliance framework summary
 */
router.get('/compliance/summary', async (c) => {
  const summary = {
    frameworks: [
      { name: 'SOC2', score: 96, status: 'healthy' },
      { name: 'HIPAA', score: 91, status: 'healthy' },
      { name: 'PCI_DSS', score: 87, status: 'warning' },
      { name: 'GDPR', score: 93, status: 'healthy' },
    ],
  };

  return c.json({
    success: true,
    data: summary,
  });
});

/**
 * GET /admin/api/compliance/violations
 * Active policy violations
 */
router.get('/compliance/violations', async (c) => {
  const violations = [
    {
      id: 'vio_001',
      framework: 'PCI_DSS',
      resource: 'machine-02',
      severity: 'yellow',
      issue: 'Patch baseline older than 30 days',
      detectedAt: new Date('2026-05-06T08:12:00Z'),
    },
    {
      id: 'vio_002',
      framework: 'SOC2',
      resource: 'machine-01',
      severity: 'red',
      issue: 'Admin MFA challenge failure threshold exceeded',
      detectedAt: new Date('2026-05-06T06:55:00Z'),
    },
  ];

  return c.json({
    success: true,
    data: violations,
  });
});

export { router as adminRouter };
