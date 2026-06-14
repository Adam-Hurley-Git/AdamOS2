import type {
  PiSession,
  Message,
  SessionStats,
  Runtime,
  McpServer,
  Model,
} from "./ui-extract/types";
import type { Suggestion } from "./ui-extract/ThreadWelcome";
// Suggestion: { title, description?, prompt }

// ---- Sessions ----

export const mockSessions: PiSession[] = [
  {
    path: "C:/projects/colorkit/session-001.jsonl",
    name: "Fix subscription validation bug",
    status: "done",
    cwd: "C:/projects/colorkit",
    lastMessage: "The fail-open logic is now in place.",
    updatedAt: new Date(Date.now() - 1000 * 60 * 30).toISOString(),
  },
  {
    path: "C:/projects/pi-webapp/session-002.jsonl",
    name: "Scaffold Vite UI",
    status: "running",
    cwd: "C:/projects/pi-webapp",
    lastMessage: "Installing shadcn/ui components…",
    updatedAt: new Date().toISOString(),
  },
  {
    path: "C:/projects/pi-webapp/session-003.jsonl",
    status: "done",
    cwd: "C:/projects/pi-webapp",
    lastMessage: "Done setting up the Express server.",
    updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(),
  },
];

export const mockActiveSessionPath = mockSessions[1].path;

// ---- Messages ----

export const mockMessages: Message[] = [
  {
    id: "msg-001",
    role: "user",
    content: "Can you add a new endpoint to the Express server that returns the list of active sessions in JSON format?",
    timestamp: Date.now() - 1000 * 60 * 5,
  },
  {
    id: "msg-002",
    role: "assistant",
    model: "claude-opus-4-8",
    provider: "Anthropic",
    isStreaming: false,
    stopReason: "end_turn",
    usage: {
      inputTokens: 1842,
      outputTokens: 614,
      cachedInputTokens: 1200,
      cost: 0.0031,
      contextTokens: 12400,
      contextWindow: 200000,
      contextPercent: 6.2,
    },
    content: [
      {
        type: "thinking",
        thinking:
          "The user wants a GET /sessions endpoint. I should look at the existing server structure first, then add the route. The session data is managed in session-manager.ts, so I need to expose a method that returns the current in-memory session list.",
      },
      {
        type: "toolCall",
        id: "tc-001",
        name: "read_file",
        arguments: { path: "server/session-manager.ts" },
        status: "complete",
        result:
          "// SessionManager class — manages session state\nexport class SessionManager {\n  private sessions = new Map<string, PiSessionState>();\n  getSessions() { return [...this.sessions.values()]; }\n  // ...\n}",
      },
      {
        type: "toolCall",
        id: "tc-002",
        name: "read_file",
        arguments: { path: "server/index.ts" },
        status: "complete",
        result:
          "import express from 'express';\nconst app = express();\n// existing routes here",
      },
      {
        type: "text",
        text: "I can see the `SessionManager` already has a `getSessions()` method. I'll add a `GET /api/sessions` route that calls it and returns the data as JSON.\n\nHere's the change:",
      },
      {
        type: "toolCall",
        id: "tc-003",
        name: "edit_file",
        arguments: {
          path: "server/index.ts",
          old_string: "// existing routes here",
          new_string:
            "// existing routes here\n\napp.get('/api/sessions', (_req, res) => {\n  res.json(sessionManager.getSessions());\n});",
        },
        status: "complete",
        result: "File updated successfully.",
      },
      {
        type: "text",
        text: "Done. The endpoint is live at `GET /api/sessions`. It returns an array of session objects — each with `path`, `name`, `status`, `cwd`, and `updatedAt`.",
      },
    ],
  },
  {
    id: "msg-003",
    role: "user",
    content: "Great. Now add a DELETE /api/sessions/:path endpoint to remove a session.",
    timestamp: Date.now() - 1000 * 60 * 2,
  },
  {
    id: "msg-004",
    role: "assistant",
    model: "claude-opus-4-8",
    provider: "Anthropic",
    isStreaming: false,
    stopReason: "end_turn",
    usage: {
      inputTokens: 2100,
      outputTokens: 280,
      cachedInputTokens: 1800,
      cost: 0.0018,
      contextTokens: 14200,
      contextWindow: 200000,
      contextPercent: 7.1,
    },
    content: [
      {
        type: "toolCall",
        id: "tc-004",
        name: "edit_file",
        arguments: {
          path: "server/index.ts",
          old_string: "// existing routes here",
          new_string: "// ...",
        },
        status: "complete",
        result: "File updated successfully.",
      },
      {
        type: "text",
        text: "Added `DELETE /api/sessions/:path`. It URL-decodes the path param, calls `sessionManager.deleteSession(path)`, and responds with `204 No Content` on success or `404` if the session doesn't exist.",
      },
    ],
  },
];

// A shorter set showing only the welcome state (empty thread)
export const emptyMessages: Message[] = [];

// ---- Stats ----

export const mockStats: SessionStats = {
  model: "claude-opus-4-8",
  provider: "Anthropic",
  inputTokens: 3942,
  outputTokens: 894,
  totalTokens: 4836,
  cachedInputTokens: 3000,
  cost: 0.0049,
  contextTokens: 14200,
  contextWindow: 200000,
  contextPercent: 7.1,
  userMessages: 2,
  assistantMessages: 2,
  toolCalls: 4,
  toolResults: 4,
  totalMessages: 4,
  stopReason: "end_turn",
  sessionState: "idle",
  toolMode: "full",
};

// ---- Runtime ----

export const mockRuntime: Runtime = {
  id: "pi-local",
  name: "Pi (local)",
  description:
    "Pi coding agent running locally via RPC. Has full filesystem access, bash execution, and MCP tool integrations.",
  model: "claude-opus-4-8",
  provider: "Anthropic",
  capabilities: ["bash", "file-ops", "web-search", "mcp"],
};

export const mockRuntimes: Runtime[] = [mockRuntime];

// ---- MCP servers ----

export const mockMcpServers: McpServer[] = [
  {
    id: "mcp-supabase",
    name: "Supabase",
    status: "connected",
    transport: "stdio",
  },
  {
    id: "mcp-brave-search",
    name: "Brave Search",
    status: "connected",
    transport: "stdio",
  },
];

// ---- Models ----

export const mockModels: Model[] = [
  {
    key: "claude-opus-4-8",
    id: "claude-opus-4-8",
    name: "Claude Opus 4.8",
    provider: "Anthropic",
  },
  {
    key: "claude-sonnet-4-6",
    id: "claude-sonnet-4-6",
    name: "Claude Sonnet 4.6",
    provider: "Anthropic",
  },
  {
    key: "claude-haiku-4-5",
    id: "claude-haiku-4-5-20251001",
    name: "Claude Haiku 4.5",
    provider: "Anthropic",
  },
];

// ---- Suggestions ----

export const mockSuggestions: Suggestion[] = [
  {
    title: "Explain this codebase",
    description: "High-level overview of architecture and data flow",
    prompt: "Give me a high-level overview of this project — architecture, key files, and how data flows through the system.",
  },
  {
    title: "Find and fix bugs",
    description: "Scan recent changes for logic errors",
    prompt: "Look through the recent changes and identify any potential bugs or logic errors.",
  },
  {
    title: "Write tests",
    description: "Add unit tests focusing on edge cases",
    prompt: "Add unit tests for the core business logic. Focus on edge cases and error paths.",
  },
  {
    title: "Improve performance",
    description: "Profile hot paths and suggest optimisations",
    prompt: "Profile the hot paths and suggest concrete optimisations. Show before/after estimates.",
  },
];
