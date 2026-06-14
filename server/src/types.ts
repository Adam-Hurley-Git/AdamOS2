export type {
  BrowserCommand,
  ControlPlaneEvent,
  ControlPlaneProtocolVersion,
  ModelSelection,
  RuntimeOwnershipRecord,
  RuntimeTransport,
  ServerMessage,
  SessionLineageSummary,
  SessionSidecarMetadata,
  SessionStatus,
  SessionSummary,
} from '../../shared/control-plane-schema.js';

// Pi RPC event — raw event from pi --mode rpc stdout
export interface PiEvent {
  type: string;
  session_id?: string;
  session_path?: string;
  [key: string]: unknown;
}

// Message content blocks (mirrors current browser transport expectations)
export interface TextBlock {
  type: 'text';
  text: string;
  status?: 'streaming' | 'done';
}

export interface ThinkingBlock {
  type: 'thinking';
  thinking: string;
  status?: 'streaming' | 'done';
}

export interface ToolUseBlock {
  type: 'tool_use';
  toolCallId: string;
  toolName: string;
  args: Record<string, unknown>;
  result?: { type: 'text'; text: string } | { type: 'error'; error: string };
  status?: 'pending' | 'running' | 'complete' | 'error';
}

export type ContentBlock = TextBlock | ThinkingBlock | ToolUseBlock;

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: ContentBlock[];
}
