/**
 * Admin Dashboard - Main Layout and Navigation
 * Comprehensive interface for managing command execution and approvals
 */

import { createSignal, createEffect, Show, For } from 'solid-js';
import { createAsync } from '@solidjs/router';
import styles from './admin-dashboard.module.css';

interface DashboardTab {
  id: string;
  name: string;
  icon: string;
  description: string;
}

const DASHBOARD_TABS: DashboardTab[] = [
  {
    id: 'overview',
    name: 'Overview',
    icon: '📊',
    description: 'Dashboard summary and statistics',
  },
  {
    id: 'commands',
    name: 'Command History',
    icon: '⚙️',
    description: 'View all executed and pending commands',
  },
  {
    id: 'approvals',
    name: 'Approvals',
    icon: '✅',
    description: 'Pending commands requiring approval',
  },
  {
    id: 'machines',
    name: 'Machines',
    icon: '💻',
    description: 'Registered machines and their status',
  },
  {
    id: 'audit',
    name: 'Audit Logs',
    icon: '📋',
    description: 'Complete execution and approval history',
  },
  {
    id: 'applications',
    name: 'Applications',
    icon: '🧰',
    description: 'Diagnostics, config backups, and patch deployments',
  },
  {
    id: 'integrations',
    name: 'Integrations',
    icon: '🔗',
    description: 'External services and connectivity status',
  },
  {
    id: 'compliance',
    name: 'Compliance',
    icon: '🛡️',
    description: 'Framework status and policy violations',
  },
];

export function AdminDashboard() {
  const [activeTab, setActiveTab] = createSignal<string>('overview');
  const [isLoading, setIsLoading] = createSignal(false);

  return (
    <div class={styles.dashboardContainer}>
      {/* Header */}
      <header class={styles.dashboardHeader}>
        <div class={styles.headerContent}>
          <div class={styles.titleSection}>
            <h1>Zapfix Admin Dashboard</h1>
            <p class={styles.subtitle}>
              Secure Command Execution & Approval Management
            </p>
          </div>
          <div class={styles.statusIndicator}>
            <span class={styles.statusBadge}>System: Online</span>
          </div>
        </div>
      </header>

      {/* Main Layout */}
      <div class={styles.mainLayout}>
        {/* Sidebar Navigation */}
        <aside class={styles.sidebar}>
          <nav class={styles.navMenu}>
            <div class={styles.navSection}>
              <h3 class={styles.navTitle}>Navigation</h3>
              <For each={DASHBOARD_TABS}>
                {(tab) => (
                  <button
                    class={`${styles.navItem} ${activeTab() === tab.id ? styles.active : ''}`}
                    onClick={() => setActiveTab(tab.id)}
                    title={tab.description}
                  >
                    <span class={styles.icon}>{tab.icon}</span>
                    <span class={styles.label}>{tab.name}</span>
                  </button>
                )}
              </For>
            </div>

            {/* Security Info */}
            <div class={styles.navSection}>
              <h3 class={styles.navTitle}>Security</h3>
              <div class={styles.securityInfo}>
                <div class={styles.infoItem}>
                  <strong>Execution Mode:</strong>
                  <span>Deterministic</span>
                </div>
                <div class={styles.infoItem}>
                  <strong>LLM Role:</strong>
                  <span>Intent Mapping Only</span>
                </div>
                <div class={styles.infoItem}>
                  <strong>Command Generation:</strong>
                  <span>Disabled</span>
                </div>
              </div>
            </div>
          </nav>
        </aside>

        {/* Content Area */}
        <main class={styles.contentArea}>
          <Show when={activeTab() === 'overview'}>
            <DashboardOverview />
          </Show>
          <Show when={activeTab() === 'commands'}>
            <CommandHistoryView />
          </Show>
          <Show when={activeTab() === 'approvals'}>
            <ApprovalsQueueView />
          </Show>
          <Show when={activeTab() === 'machines'}>
            <MachinesView />
          </Show>
          <Show when={activeTab() === 'audit'}>
            <AuditLogsView />
          </Show>
          <Show when={activeTab() === 'applications'}>
            <ApplicationsView />
          </Show>
          <Show when={activeTab() === 'integrations'}>
            <IntegrationsView />
          </Show>
          <Show when={activeTab() === 'compliance'}>
            <ComplianceView />
          </Show>
        </main>
      </div>
    </div>
  );
}

// ============================================================================
// SUBCOMPONENTS
// ============================================================================

/**
 * Dashboard Overview - Summary Statistics
 */
function DashboardOverview() {
  const stats = createAsync(() =>
    fetch('/admin/api/stats/summary').then((r) => r.json()),
  );

  return (
    <div class={styles.section}>
      <h2>Dashboard Overview</h2>

      <Show when={stats()}>
        {(data) => (
          <div class={styles.statsGrid}>
            {/* Command Stats */}
            <div class={styles.statCard}>
              <h3>⚙️ Total Commands</h3>
              <div class={styles.statValue}>{data().data.totalCommands}</div>
              <p class={styles.statDetail}>Executed today: {data().data.executedToday}</p>
            </div>

            {/* Pending Approvals */}
            <div class={`${styles.statCard} ${styles.alert}`}>
              <h3>✅ Pending Approvals</h3>
              <div class={styles.statValue}>{data().data.pendingApprovals}</div>
              <p class={styles.statDetail}>Awaiting review</p>
            </div>

            {/* Machines */}
            <div class={styles.statCard}>
              <h3>💻 Machines Online</h3>
              <div class={styles.statValue}>{data().data.machinesOnline}</div>
              <p class={styles.statDetail}>
                Offline: {data().data.machinesOffline}
              </p>
            </div>

            {/* Risk Distribution */}
            <div class={styles.statCard}>
              <h3>🎯 Risk Breakdown</h3>
              <div class={styles.riskBreakdown}>
                <div class={styles.riskItem}>
                  <span class={`${styles.riskBadge} ${styles.green}`}>
                    Green
                  </span>
                  <span>{data().data.riskLevelBreakdown.green}</span>
                </div>
                <div class={styles.riskItem}>
                  <span class={`${styles.riskBadge} ${styles.yellow}`}>
                    Yellow
                  </span>
                  <span>{data().data.riskLevelBreakdown.yellow}</span>
                </div>
                <div class={styles.riskItem}>
                  <span class={`${styles.riskBadge} ${styles.red}`}>Red</span>
                  <span>{data().data.riskLevelBreakdown.red}</span>
                </div>
              </div>
            </div>

            {/* Approval Rates */}
            <div class={styles.statCard}>
              <h3>📈 Approval Rates</h3>
              <div class={styles.approvalRates}>
                <div class={styles.rateItem}>
                  <span>Yellow Level:</span>
                  <span class={styles.rate}>
                    {data().data.approvalRateByRisk.yellow}%
                  </span>
                </div>
                <div class={styles.rateItem}>
                  <span>Red Level:</span>
                  <span class={styles.rate}>
                    {data().data.approvalRateByRisk.red}%
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </Show>

      {/* Security Information Panel */}
      <div class={styles.securityPanel}>
        <h3>🔒 Execution Security Model</h3>
        <ul class={styles.securityList}>
          <li>
            <strong>Deterministic Execution:</strong> Only predefined and
            approved fixes are executed
          </li>
          <li>
            <strong>LLM Role Limited:</strong> AI only assists with intent
            understanding and issue mapping
          </li>
          <li>
            <strong>No Command Generation:</strong> All commands must exist in
            the fix library
          </li>
          <li>
            <strong>Risk-Based Control:</strong> Commands routed to appropriate
            approval workflow
          </li>
          <li>
            <strong>Complete Audit Trail:</strong> Every action logged with
            actor and timestamp
          </li>
        </ul>
      </div>
    </div>
  );
}

/**
 * Command History View with Filtering
 */
function CommandHistoryView() {
  const [filters, setFilters] = createSignal<{
    page: number;
    limit: number;
    status: string | undefined;
    riskLevel: string | undefined;
  }>({
    page: 1,
    limit: 20,
    status: undefined,
    riskLevel: undefined,
  });

  const commands = createAsync(() =>
    fetch(`/admin/api/command-history?${new URLSearchParams(filters() as any)}`).then((r) => r.json()),
  );

  return (
    <div class={styles.section}>
      <h2>Command Execution History</h2>

      {/* Filters */}
      <div class={styles.filterBar}>
        <select
          value={filters().status || ''}
          onChange={(e) =>
            setFilters({ ...filters(), status: e.currentTarget.value || undefined })
          }
          class={styles.filterSelect}
        >
          <option value="">All Status</option>
          <option value="executed">Executed</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>

        <select
          value={filters().riskLevel || ''}
          onChange={(e) =>
            setFilters({ ...filters(), riskLevel: e.currentTarget.value || undefined })
          }
          class={styles.filterSelect}
        >
          <option value="">All Risk Levels</option>
          <option value="green">Green (Auto-execute)</option>
          <option value="yellow">Yellow (Confirmation)</option>
          <option value="red">Red (Approval Required)</option>
        </select>
      </div>

      {/* Command Table */}
      <Show when={commands()}>
        {(data) => (
          <>
            <div class={styles.tableContainer}>
              <table class={styles.table}>
                <thead>
                  <tr>
                    <th>Fix Name</th>
                    <th>Machine</th>
                    <th>User</th>
                    <th>Risk Level</th>
                    <th>Status</th>
                    <th>Executed At</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  <For each={data().data}>
                    {(cmd: any) => (
                      <tr>
                        <td class={styles.cmdName}>{cmd.fixName}</td>
                        <td>{cmd.machineId}</td>
                        <td>{cmd.userId}</td>
                        <td>
                          <span
                            class={`${styles.badge} ${styles[cmd.riskLevel]}`}
                          >
                            {cmd.riskLevel.toUpperCase()}
                          </span>
                        </td>
                        <td>
                          <span
                            class={`${styles.statusBadge} ${styles[cmd.status]}`}
                          >
                            {cmd.status}
                          </span>
                        </td>
                        <td>
                          {cmd.executionTimestamp
                            ? new Date(cmd.executionTimestamp).toLocaleString()
                            : '-'}
                        </td>
                        <td>
                          <button class={styles.detailsBtn}>
                            View Details
                          </button>
                        </td>
                      </tr>
                    )}
                  </For>
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div class={styles.pagination}>
              <button
                disabled={filters().page === 1}
                onClick={() =>
                  setFilters({ ...filters(), page: filters().page - 1 })
                }
              >
                Previous
              </button>
              <span>
                Page {data().pagination.page} of {data().pagination.pages}
              </span>
              <button
                disabled={filters().page >= data().pagination.pages}
                onClick={() =>
                  setFilters({ ...filters(), page: filters().page + 1 })
                }
              >
                Next
              </button>
            </div>
          </>
        )}
      </Show>
    </div>
  );
}

/**
 * Approvals Queue - Pending Commands
 */
function ApprovalsQueueView() {
  const [filter, setFilter] = createSignal('pending');
  const approvals = createAsync(() =>
    fetch(`/admin/api/approvals/${filter()}`).then((r) => r.json()),
  );
  const [selectedApproval, setSelectedApproval] = createSignal<string | null>(null);

  const handleApprove = async (approvalId: string) => {
    const reason = prompt('Approval reason:');
    if (!reason) return;

    try {
      const response = await fetch(
        `/admin/api/approvals/${approvalId}/approve`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ reason }),
        },
      );
      if (response.ok) {
        alert('Command approved!');
        // Refresh
      }
    } catch (err) {
      alert('Error approving command');
    }
  };

  const handleReject = async (approvalId: string) => {
    const reason = prompt('Rejection reason:');
    if (!reason) return;

    try {
      const response = await fetch(
        `/admin/api/approvals/${approvalId}/reject`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ reason }),
        },
      );
      if (response.ok) {
        alert('Command rejected!');
        // Refresh
      }
    } catch (err) {
      alert('Error rejecting command');
    }
  };

  return (
    <div class={styles.section}>
      <h2>Approval Queue</h2>

      {/* Tabs */}
      <div class={styles.tabs}>
        <button
          class={filter() === 'pending' ? styles.activeTab : ''}
          onClick={() => setFilter('pending')}
        >
          Pending
        </button>
        <button
          class={filter() === 'history' ? styles.activeTab : ''}
          onClick={() => setFilter('history')}
        >
          History
        </button>
      </div>

      <Show when={approvals()}>
        {(data) => (
          <div class={styles.approvalsList}>
            <Show when={data().data.length === 0} fallback={
              <For each={data().data}>
                {(approval: any) => (
                  <div
                    class={`${styles.approvalCard} ${
                      approval.riskLevel === 'red' ? styles.critical : ''
                    }`}
                  >
                    <div class={styles.approvalHeader}>
                      <h3>{approval.fixName}</h3>
                      <span
                        class={`${styles.badge} ${styles[approval.riskLevel]}`}
                      >
                        {approval.riskLevel.toUpperCase()}
                      </span>
                    </div>

                    <div class={styles.approvalBody}>
                      <p>
                        <strong>Requested by:</strong> {approval.userName} (
                        {approval.userEmail})
                      </p>
                      <p>
                        <strong>Machine:</strong> {approval.machineId}
                      </p>
                      <p>
                        <strong>Command:</strong>{' '}
                        <code>{approval.command}</code>
                      </p>
                      <p>
                        <strong>Justification:</strong>{' '}
                        {approval.userJustification}
                      </p>
                      <p class={styles.expires}>
                        Expires:{' '}
                        {new Date(approval.expiresAt).toLocaleString()}
                      </p>
                    </div>

                    <Show when={approval.status === 'pending'}>
                      <div class={styles.approvalActions}>
                        <button
                          class={styles.approveBtn}
                          onClick={() => handleApprove(approval.id)}
                        >
                          ✓ Approve
                        </button>
                        <button
                          class={styles.rejectBtn}
                          onClick={() => handleReject(approval.id)}
                        >
                          ✗ Reject
                        </button>
                      </div>
                    </Show>
                  </div>
                )}
              </For>
            }>
              <p class={styles.emptyState}>No pending approvals</p>
            </Show>
          </div>
        )}
      </Show>
    </div>
  );
}

/**
 * Machines View - System Status
 */
function MachinesView() {
  const machines = createAsync(() =>
    fetch('/admin/api/machines').then((r) => r.json()),
  );

  return (
    <div class={styles.section}>
      <h2>Registered Machines</h2>

      <Show when={machines()}>
        {(data) => (
          <div class={styles.machinesGrid}>
            <For each={data().data}>
              {(machine: any) => (
                <div
                  class={`${styles.machineCard} ${
                    machine.status === 'online' ? styles.online : styles.offline
                  }`}
                >
                  <div class={styles.machineHeader}>
                    <h3>{machine.name}</h3>
                    <span class={styles.statusLight}>
                      {machine.status === 'online' ? '🟢' : '🔴'}
                    </span>
                  </div>
                  <div class={styles.machineDetails}>
                    <p>
                      <strong>Hostname:</strong> {machine.hostname}
                    </p>
                    <p>
                      <strong>OS:</strong> {machine.osType} ({machine.osVersion})
                    </p>
                    <p>
                      <strong>Last Heartbeat:</strong>{' '}
                      {new Date(machine.lastHeartbeat).toLocaleString()}
                    </p>
                  </div>
                  <button class={styles.viewBtn}>View Commands</button>
                </div>
              )}
            </For>
          </div>
        )}
      </Show>
    </div>
  );
}

/**
 * Audit Logs View
 */
function AuditLogsView() {
  const [page, setPage] = createSignal(1);
  const logs = createAsync(() =>
    fetch(`/admin/api/audit-logs?page=${page()}`).then((r) => r.json()),
  );

  return (
    <div class={styles.section}>
      <h2>Audit Log</h2>

      <Show when={logs()}>
        {(data) => (
          <>
            <div class={styles.tableContainer}>
              <table class={styles.table}>
                <thead>
                  <tr>
                    <th>Timestamp</th>
                    <th>Action</th>
                    <th>Actor</th>
                    <th>Machine</th>
                    <th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  <For each={data().data}>
                    {(log: any) => (
                      <tr>
                        <td>{new Date(log.timestamp).toLocaleString()}</td>
                        <td>
                          <span class={`${styles.badge} ${styles[log.action]}`}>
                            {log.action}
                          </span>
                        </td>
                        <td>{log.actorEmail}</td>
                        <td>{log.machineId}</td>
                        <td class={styles.details}>
                          {JSON.stringify(log.details).substring(0, 50)}...
                        </td>
                      </tr>
                    )}
                  </For>
                </tbody>
              </table>
            </div>

            <div class={styles.pagination}>
              <button disabled={page() === 1} onClick={() => setPage(page() - 1)}>
                Previous
              </button>
              <span>Page {page()}</span>
              <button onClick={() => setPage(page() + 1)}>Next</button>
            </div>
          </>
        )}
      </Show>
    </div>
  );
}

/**
 * Applications View - Diagnostics, Config, and Patch Operations
 */
function ApplicationsView() {
  const [subTab, setSubTab] = createSignal<'diagnostics' | 'config' | 'patches'>('diagnostics');

  const diagnostics = createAsync(() =>
    fetch('/admin/api/apps/diagnostics/reports').then((r) => r.json()),
  );
  const backups = createAsync(() =>
    fetch('/admin/api/apps/config/backups').then((r) => r.json()),
  );
  const deployments = createAsync(() =>
    fetch('/admin/api/apps/patches/deployments').then((r) => r.json()),
  );

  return (
    <div class={styles.section}>
      <h2>Enterprise Applications</h2>

      <div class={styles.tabs}>
        <button
          class={subTab() === 'diagnostics' ? styles.activeTab : ''}
          onClick={() => setSubTab('diagnostics')}
        >
          Diagnostics
        </button>
        <button
          class={subTab() === 'config' ? styles.activeTab : ''}
          onClick={() => setSubTab('config')}
        >
          Config Backups
        </button>
        <button
          class={subTab() === 'patches' ? styles.activeTab : ''}
          onClick={() => setSubTab('patches')}
        >
          Patch Deployments
        </button>
      </div>

      <Show when={subTab() === 'diagnostics' && diagnostics()}>
        {(data) => (
          <div class={styles.infoGrid}>
            <For each={data().data}>
              {(item: any) => (
                <div class={styles.infoCard}>
                  <div class={styles.infoCardHeader}>
                    <h3>{item.machineName}</h3>
                    <span class={`${styles.badge} ${styles[item.healthStatus] || styles.pending}`}>
                      {item.healthStatus.toUpperCase()}
                    </span>
                  </div>
                  <p><strong>Score:</strong> {item.healthScore}/100</p>
                  <p><strong>Issues:</strong> {item.issuesCount}</p>
                  <p><strong>Last Run:</strong> {new Date(item.lastRunAt).toLocaleString()}</p>
                </div>
              )}
            </For>
          </div>
        )}
      </Show>

      <Show when={subTab() === 'config' && backups()}>
        {(data) => (
          <div class={styles.tableContainer}>
            <table class={styles.table}>
              <thead>
                <tr>
                  <th>Machine</th>
                  <th>Backup ID</th>
                  <th>Created By</th>
                  <th>Size (GB)</th>
                  <th>Created At</th>
                </tr>
              </thead>
              <tbody>
                <For each={data().data}>
                  {(item: any) => (
                    <tr>
                      <td>{item.machineName}</td>
                      <td>{item.backupId}</td>
                      <td>{item.createdBy}</td>
                      <td>{item.sizeGb}</td>
                      <td>{new Date(item.createdAt).toLocaleString()}</td>
                    </tr>
                  )}
                </For>
              </tbody>
            </table>
          </div>
        )}
      </Show>

      <Show when={subTab() === 'patches' && deployments()}>
        {(data) => (
          <div class={styles.infoGrid}>
            <For each={data().data}>
              {(item: any) => (
                <div class={styles.infoCard}>
                  <div class={styles.infoCardHeader}>
                    <h3>{item.machineName}</h3>
                    <span class={`${styles.badge} ${styles[item.status] || styles.pending}`}>
                      {item.status.toUpperCase()}
                    </span>
                  </div>
                  <p><strong>Stage:</strong> {item.stage}</p>
                  <p><strong>Patches:</strong> {item.patchCount}</p>
                  <p><strong>Scheduled:</strong> {new Date(item.scheduledAt).toLocaleString()}</p>
                </div>
              )}
            </For>
          </div>
        )}
      </Show>
    </div>
  );
}

/**
 * Integrations View - Third-Party Service Status
 */
function IntegrationsView() {
  const integrations = createAsync(() =>
    fetch('/admin/api/integrations').then((r) => r.json()),
  );

  return (
    <div class={styles.section}>
      <h2>External Integrations</h2>

      <Show when={integrations()}>
        {(data) => (
          <div class={styles.infoGrid}>
            <For each={data().data}>
              {(item: any) => (
                <div class={styles.infoCard}>
                  <div class={styles.infoCardHeader}>
                    <h3>{item.name}</h3>
                    <span class={`${styles.badge} ${styles[item.status] || styles.pending}`}>
                      {item.status.toUpperCase()}
                    </span>
                  </div>
                  <p><strong>Category:</strong> {item.category}</p>
                  <p><strong>Last Checked:</strong> {new Date(item.lastCheckedAt).toLocaleString()}</p>
                  <p class={styles.mutedText}>{item.description}</p>
                </div>
              )}
            </For>
          </div>
        )}
      </Show>
    </div>
  );
}

/**
 * Compliance View - Framework and Violation Tracking
 */
function ComplianceView() {
  const summary = createAsync(() =>
    fetch('/admin/api/compliance/summary').then((r) => r.json()),
  );
  const violations = createAsync(() =>
    fetch('/admin/api/compliance/violations').then((r) => r.json()),
  );

  return (
    <div class={styles.section}>
      <h2>Compliance & Governance</h2>

      <Show when={summary()}>
        {(data) => (
          <div class={styles.statsGrid}>
            <For each={data().data.frameworks}>
              {(fw: any) => (
                <div class={styles.statCard}>
                  <h3>{fw.name}</h3>
                  <div class={styles.statValue}>{fw.score}%</div>
                  <p class={styles.statDetail}>Status: {fw.status}</p>
                </div>
              )}
            </For>
          </div>
        )}
      </Show>

      <h3 class={styles.subsectionTitle}>Active Violations</h3>
      <Show when={violations()}>
        {(data) => (
          <div class={styles.tableContainer}>
            <table class={styles.table}>
              <thead>
                <tr>
                  <th>Framework</th>
                  <th>Resource</th>
                  <th>Severity</th>
                  <th>Issue</th>
                  <th>Detected At</th>
                </tr>
              </thead>
              <tbody>
                <For each={data().data}>
                  {(item: any) => (
                    <tr>
                      <td>{item.framework}</td>
                      <td>{item.resource}</td>
                      <td>
                        <span class={`${styles.badge} ${styles[item.severity] || styles.pending}`}>
                          {item.severity.toUpperCase()}
                        </span>
                      </td>
                      <td>{item.issue}</td>
                      <td>{new Date(item.detectedAt).toLocaleString()}</td>
                    </tr>
                  )}
                </For>
              </tbody>
            </table>
          </div>
        )}
      </Show>
    </div>
  );
}

export { AdminDashboard as default };
