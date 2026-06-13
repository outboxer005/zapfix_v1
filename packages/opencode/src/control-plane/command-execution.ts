/**
 * Command Execution Tracking Schema
 * Handles deterministic execution logging and approval workflows
 */

import { z } from 'zod';

// Command Execution Status
export const CommandExecutionStatus = {
  PENDING: 'pending',
  APPROVED: 'approved',
  REJECTED: 'rejected',
  EXECUTED: 'executed',
  FAILED: 'failed',
} as const;

// Command Risk Levels
export const RiskLevel = {
  GREEN: 'green',   // Auto-execute
  YELLOW: 'yellow', // User confirmation required
  RED: 'red',       // Admin approval required
} as const;

// Command Execution Record
export const CommandExecutionSchema = z.object({
  id: z.string().ulid(),
  machineId: z.string(),
  userId: z.string(),
  fixId: z.string(), // Reference to predefined fix
  fixName: z.string(),
  command: z.string(), // The actual command to execute
  description: z.string(),
  riskLevel: z.enum([RiskLevel.GREEN, RiskLevel.YELLOW, RiskLevel.RED]),
  status: z.enum([
    CommandExecutionStatus.PENDING,
    CommandExecutionStatus.APPROVED,
    CommandExecutionStatus.REJECTED,
    CommandExecutionStatus.EXECUTED,
    CommandExecutionStatus.FAILED,
  ]),
  
  // User justification (required for YELLOW and RED)
  userJustification: z.string().optional(),
  
  // Approval details
  approverId: z.string().optional(),
  approvalReason: z.string().optional(),
  approvalTimestamp: z.date().optional(),
  
  // Execution details
  executionTimestamp: z.date().optional(),
  executionOutput: z.string().optional(),
  executionError: z.string().optional(),
  
  // Metadata
  createdAt: z.date(),
  updatedAt: z.date(),
  metadata: z.record(z.any()).optional(),
});

export type CommandExecution = z.infer<typeof CommandExecutionSchema>;

// Approval Request (for YELLOW and RED commands)
export const ApprovalRequestSchema = z.object({
  id: z.string().ulid(),
  commandExecutionId: z.string().ulid(),
  machineId: z.string(),
  fixName: z.string(),
  riskLevel: z.enum([RiskLevel.YELLOW, RiskLevel.RED]),
  userEmail: z.string().email(),
  userName: z.string(),
  userJustification: z.string(),
  command: z.string(),
  status: z.enum(['pending', 'approved', 'rejected']),
  createdAt: z.date(),
  expiresAt: z.date(),
  respondedAt: z.date().optional(),
  respondedBy: z.string().optional(),
});

export type ApprovalRequest = z.infer<typeof ApprovalRequestSchema>;

// Audit Log Record
export const AuditLogSchema = z.object({
  id: z.string().ulid(),
  commandExecutionId: z.string().ulid(),
  machineId: z.string(),
  action: z.enum([
    'created',
    'approved',
    'rejected',
    'executed',
    'failed',
  ]),
  actorId: z.string(),
  actorEmail: z.string(),
  details: z.record(z.any()),
  timestamp: z.date(),
  signature: z.string().optional(), // For TEE-backed audit events
});

export type AuditLog = z.infer<typeof AuditLogSchema>;

// Fixed Command/Issue Definition
export const FixDefinitionSchema = z.object({
  id: z.string().ulid(),
  name: z.string(),
  description: z.string(),
  category: z.string(),
  riskLevel: z.enum([RiskLevel.GREEN, RiskLevel.YELLOW, RiskLevel.RED]),
  command: z.string(),
  validation: z.object({
    preConditions: z.array(z.string()).optional(),
    postConditions: z.array(z.string()).optional(),
  }),
  createdAt: z.date(),
  updatedAt: z.date(),
  createdBy: z.string(),
  isActive: z.boolean().default(true),
});

export type FixDefinition = z.infer<typeof FixDefinitionSchema>;

// Machine Configuration
export const MachineConfigSchema = z.object({
  id: z.string(),
  name: z.string(),
  hostname: z.string(),
  osType: z.enum(['windows', 'macos', 'linux']),
  osVersion: z.string(),
  status: z.enum(['online', 'offline', 'idle']),
  lastHeartbeat: z.date(),
  tags: z.array(z.string()).optional(),
  metadata: z.record(z.any()).optional(),
});

export type MachineConfig = z.infer<typeof MachineConfigSchema>;

// Command Execution Request
export const ExecutionRequestSchema = z.object({
  fixId: z.string().ulid(),
  machineId: z.string(),
  userId: z.string(),
  userEmail: z.string(),
  userName: z.string(),
  justification: z.string().optional(),
  metadata: z.record(z.any()).optional(),
});

export type ExecutionRequest = z.infer<typeof ExecutionRequestSchema>;
