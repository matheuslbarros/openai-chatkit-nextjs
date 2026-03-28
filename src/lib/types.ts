import type { AgentInputItem, RunToolApprovalItem } from '@openai/agents';

// Serialized approval item returned by item.toJSON()
export type ApprovalItem = ReturnType<RunToolApprovalItem['toJSON']>;

// ─── API Request / Response shapes ───────────────────────────

export interface ChatRequest {
  /** Conversation messages to send (new message flow) */
  messages?: AgentInputItem[];
  /** Existing conversation ID for continuation */
  conversationId?: string;
  /** Approval decisions keyed by callId (approval flow) */
  decisions?: Record<string, 'approved' | 'rejected'>;
}

export interface ChatResponse {
  conversationId: string;
  /** Final text output from the agent (null when awaiting approvals) */
  response: string | null;
  /** Full conversation history for rendering */
  history: AgentInputItem[];
  /** Which agent is currently active */
  currentAgent: string;
  /** Pending tool-call approvals (present instead of response when interrupted) */
  approvals?: ApprovalItem[];
  error?: string;
}

// ─── UI state ─────────────────────────────────────────────────

export type ChatStatus =
  | 'idle'
  | 'loading'
  | 'waiting_approval'
  | 'error';
