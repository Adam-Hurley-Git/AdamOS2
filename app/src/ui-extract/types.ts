import type { ComponentType, ReactNode } from "react";
import type { SessionStatus } from "../../../shared/control-plane-schema.ts";
import type { SessionAssignmentSummary } from "../../../shared/control-plane-schema.ts";
import type { SessionRuntimeSummary } from "../../../shared/control-plane-schema.ts";

// ---- Pi Session ----

export interface PiSession {
  /** Absolute path to the .jsonl session file */
  path: string;
  sessionId?: string;
  /** Display name set via set_session_name */
  name?: string;
  status: SessionStatus;
  /** Working directory for this session */
  cwd: string;
  /** Preview of the last user message */
  lastMessage?: string;
  messageCount?: number;
  parentSessionPath?: string;
  assignments?: SessionAssignmentSummary;
  runtime?: SessionRuntimeSummary;
  activeRunCount?: number;
  pinned?: boolean;
  updatedAt?: string;
}

// ---- Message content blocks ----

export interface TextBlock {
  type: "text";
  text: string;
}

export interface ThinkingBlock {
  type: "thinking";
  thinking: string;
}

export type ToolCallStatus = "running" | "complete" | "error" | "cancelled";

export interface ToolCallBlockType {
  type: "toolCall";
  id: string;
  name: string;
  arguments: Record<string, unknown>;
  status: ToolCallStatus;
  result?: string;
  error?: string;
}

export type ContentBlock = TextBlock | ThinkingBlock | ToolCallBlockType;

// ---- Messages ----

export interface UserMessage {
  id: string;
  role: "user";
  content: string;
  timestamp: number;
}

export interface AssistantMessage {
  id: string;
  role: "assistant";
  content: ContentBlock[];
  model?: string;
  provider?: string;
  usage?: UsageStats;
  stopReason?: string;
  isStreaming?: boolean;
}

export interface ToolResultMessage {
  id: string;
  role: "toolResult";
  toolCallId: string;
  toolName: string;
  content: string;
  isError: boolean;
}

export type Message = UserMessage | AssistantMessage | ToolResultMessage;

// ---- Usage / Stats ----

export interface UsageStats {
  inputTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
  cachedInputTokens?: number;
  cacheWriteTokens?: number;
  cost?: number;
  contextTokens?: number;
  contextWindow?: number;
  contextPercent?: number;
}

export interface SessionStats extends UsageStats {
  model?: string;
  provider?: string;
  stopReason?: string;
  sessionId?: string;
  toolMode?: string;
  sessionState?: string;
  userMessages?: number;
  assistantMessages?: number;
  toolCalls?: number;
  toolResults?: number;
  totalMessages?: number;
}

// ---- Model / Runtime ----

export interface Model {
  key: string;
  id: string;
  name: string;
  provider: string;
}

export interface Runtime {
  id: string;
  name: string;
  description?: string;
  model?: string;
  provider?: string;
  capabilities?: string[];
}

export interface McpServer {
  id: string;
  name: string;
  status?: string;
  transport?: string;
}

// ---- Navigation ----

export interface NavItem {
  key?: string;
  label?: string;
  isSection?: boolean;
  title?: string;
  icon?: ComponentType<{ className?: string }>;
  href?: string;
  badge?: ReactNode;
  isActive?: boolean;
  children?: NavItem[];
  footerAction?: { title: string; href: string };
  onChildDelete?: () => void | Promise<void>;
  subnavClassName?: string;
}

// ---- Connection ----

export type ConnectionStatus = "connected" | "connecting" | "disconnected";
