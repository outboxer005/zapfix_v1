/**
 * Approval Service - Core Logic for Deterministic Execution
 * Handles request mapping, risk evaluation, and approval workflows
 */

import { z } from 'zod';
import {
  CommandExecutionStatus,
  RiskLevel,
  type CommandExecution,
  type ApprovalRequest,
  type ExecutionRequest,
  type FixDefinition,
} from './command-execution';

/**
 * Main execution flow handler
 * 1. User request comes in
 * 2. System maps to predefined fix
 * 3. Risk level determines execution path:
 *    - GREEN: Execute immediately
 *    - YELLOW: Require user confirmation
 *    - RED: Require admin approval
 * 4. Execute only after clearing risk gates
 */
export class ApprovalService {
  private fixLibrary: Map<string, FixDefinition> = new Map();
  private pendingApprovals: Map<string, ApprovalRequest> = new Map();

  /**
   * Process incoming execution request
   */
  async processExecutionRequest(
    request: ExecutionRequest,
    fixDefinition: FixDefinition,
  ): Promise<{
    executionId: string;
    action: 'execute_immediately' | 'await_user_confirmation' | 'await_admin_approval';
    commandExecution: CommandExecution;
  }> {
    // Create execution record
    const execution: CommandExecution = {
      id: this.generateId(),
      machineId: request.machineId,
      userId: request.userId,
      fixId: fixDefinition.id,
      fixName: fixDefinition.name,
      command: fixDefinition.command,
      description: fixDefinition.description,
      riskLevel: fixDefinition.riskLevel,
      status: CommandExecutionStatus.PENDING,
      userJustification: request.justification,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    // Determine execution path based on risk level
    let action: 'execute_immediately' | 'await_user_confirmation' | 'await_admin_approval';

    switch (fixDefinition.riskLevel) {
      case RiskLevel.GREEN:
        // Green-level commands execute immediately
        action = 'execute_immediately';
        execution.status = CommandExecutionStatus.APPROVED;
        break;

      case RiskLevel.YELLOW:
        // YELLOW requires user confirmation
        action = 'await_user_confirmation';
        // Create approval request
        await this.createApprovalRequest(execution, request);
        break;

      case RiskLevel.RED:
        // RED requires admin approval
        action = 'await_admin_approval';
        // Create approval request
        await this.createApprovalRequest(execution, request);
        break;

      default:
        throw new Error(`Unknown risk level: ${fixDefinition.riskLevel}`);
    }

    return {
      executionId: execution.id,
      action,
      commandExecution: execution,
    };
  }

  /**
   * Create approval request for YELLOW and RED level commands
   */
  private async createApprovalRequest(
    execution: CommandExecution,
    request: ExecutionRequest,
  ): Promise<ApprovalRequest> {
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + 24); // 24-hour expiration

    const approval: ApprovalRequest = {
      id: this.generateId(),
      commandExecutionId: execution.id,
      machineId: request.machineId,
      fixName: execution.fixName,
      riskLevel: execution.riskLevel as any,
      userEmail: request.userEmail,
      userName: request.userName,
      userJustification: request.justification || 'No justification provided',
      command: execution.command,
      status: 'pending',
      createdAt: new Date(),
      expiresAt,
    };

    this.pendingApprovals.set(approval.id, approval);

    // TODO: Send notification to admin(s)
    await this.notifyAdmins(approval);

    return approval;
  }

  /**
   * Admin approves a command
   */
  async approveCommand(
    approvalRequestId: string,
    adminId: string,
    adminEmail: string,
    reason?: string,
  ): Promise<CommandExecution> {
    const approval = this.pendingApprovals.get(approvalRequestId);
    if (!approval) {
      throw new Error(`Approval request not found: ${approvalRequestId}`);
    }

    if (approval.status !== 'pending') {
      throw new Error(`Approval already ${approval.status}`);
    }

    // Update approval
    approval.status = 'approved';
    approval.respondedAt = new Date();
    approval.respondedBy = adminId;

    // Log audit event
    await this.logAuditEvent(
      approval.commandExecutionId,
      'approved',
      adminId,
      adminEmail,
      {
        approvalReason: reason,
        machine: approval.machineId,
        fix: approval.fixName,
      },
    );

    // TODO: Retrieve and update CommandExecution record
    // For now, return mock updated execution
    return {
      id: approval.commandExecutionId,
      machineId: approval.machineId,
      userId: '', // Retrieved from DB
      fixId: '',
      fixName: approval.fixName,
      command: approval.command,
      description: '',
      riskLevel: approval.riskLevel,
      status: CommandExecutionStatus.APPROVED,
      approverId: adminId,
      approvalReason: reason,
      approvalTimestamp: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  }

  /**
   * Admin rejects a command
   */
  async rejectCommand(
    approvalRequestId: string,
    adminId: string,
    adminEmail: string,
    reason: string,
  ): Promise<CommandExecution> {
    const approval = this.pendingApprovals.get(approvalRequestId);
    if (!approval) {
      throw new Error(`Approval request not found: ${approvalRequestId}`);
    }

    if (approval.status !== 'pending') {
      throw new Error(`Approval already ${approval.status}`);
    }

    // Update approval
    approval.status = 'rejected';
    approval.respondedAt = new Date();
    approval.respondedBy = adminId;

    // Log audit event
    await this.logAuditEvent(
      approval.commandExecutionId,
      'rejected',
      adminId,
      adminEmail,
      {
        rejectionReason: reason,
        machine: approval.machineId,
        fix: approval.fixName,
      },
    );

    return {
      id: approval.commandExecutionId,
      machineId: approval.machineId,
      userId: '',
      fixId: '',
      fixName: approval.fixName,
      command: approval.command,
      description: '',
      riskLevel: approval.riskLevel,
      status: CommandExecutionStatus.REJECTED,
      approverId: adminId,
      approvalReason: reason,
      approvalTimestamp: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  }

  /**
   * Get all pending approvals
   */
  getPendingApprovals(): ApprovalRequest[] {
    return Array.from(this.pendingApprovals.values()).filter(
      (a) => a.status === 'pending',
    );
  }

  /**
   * Get approval by ID
   */
  getApprovalById(id: string): ApprovalRequest | undefined {
    return this.pendingApprovals.get(id);
  }

  /**
   * Audit logging
   */
  private async logAuditEvent(
    commandExecutionId: string,
    action: string,
    actorId: string,
    actorEmail: string,
    details: Record<string, any>,
  ): Promise<void> {
    // TODO: Persist to audit log database
    console.log('Audit Event:', {
      commandExecutionId,
      action,
      actor: { id: actorId, email: actorEmail },
      details,
      timestamp: new Date(),
    });
  }

  /**
   * Send notifications to admin
   */
  private async notifyAdmins(approval: ApprovalRequest): Promise<void> {
    // TODO: Send email/notification to admins
    console.log('Notifying admins about approval request:', {
      fixName: approval.fixName,
      riskLevel: approval.riskLevel,
      requestedBy: approval.userName,
      id: approval.id,
    });
  }

  /**
   * Generate unique ID (ULID)
   */
  private generateId(): string {
    // TODO: Use proper ULID generation
    return `cmd_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}

// Export singleton
export const approvalService = new ApprovalService();
