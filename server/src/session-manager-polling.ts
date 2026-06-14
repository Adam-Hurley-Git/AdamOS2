/**
 * Lightweight polling for terminal-driven session changes
 * This safely adds detection of terminal-based pi session updates
 * without interfering with the existing webapp streaming logic
 */

import fs from 'node:fs';
import fsp from 'node:fs/promises';
import { WebSocket } from 'ws';

interface SessionPollingOptions {
  sessionsDirectory: string;
  subscribedSessions: () => Map<string, Set<WebSocket>>;
  loadSession: (filePath: string) => Promise<void>;
  broadcast: (sessions: any[]) => void;
  sendToSubscribers: (sessionPath: string, messages: any[]) => void;
  getSessionMessages: (sessionPath: string) => any[] | undefined;
  isStreamingBySession: () => Map<string, Map<string, string>>;
}

export function startSessionPolling(options: SessionPollingOptions) {
  const lastModified = new Map<string, number>();
  const POLL_INTERVAL = 2000; // 2 seconds - lightweight

  console.log('[polling] Starting lightweight session change detector');

  const poller = setInterval(async () => {
    // Only poll actively subscribed sessions (ones being viewed in webapp)
    const subscribedPaths = Array.from(options.subscribedSessions().keys());
    
    for (const sessionPath of subscribedPaths) {
      try {
        // Skip if we're currently streaming from webapp (don't interfere)
        if (options.isStreamingBySession().has(sessionPath)) {
          continue;
        }

        const currentStat = await fsp.stat(sessionPath);
        const currentTime = currentStat.mtimeMs;
        const previousTime = lastModified.get(sessionPath) || 0;

        // Only process if file changed
        if (currentTime > previousTime) {
          console.log(`[polling] Terminal-driven change detected: ${sessionPath}`);
          lastModified.set(sessionPath, currentTime);

          // Reload session from file
          await options.loadSession(sessionPath);

          // Broadcast updated messages to subscribers
          const messages = options.getSessionMessages(sessionPath);
          if (messages) {
            // Update subscribers with new messages
            options.sendToSubscribers(sessionPath, messages);
          }

          // Trigger session list update
          const sessions = options.broadcast([]);
        } else {
          // Update timestamp even if no change (keep tracking)
          lastModified.set(sessionPath, currentTime);
        }
      } catch (err) {
        // Session file doesn't exist or error - skip silently
        lastModified.delete(sessionPath);
      }
    }
  }, POLL_INTERVAL);

  return {
    stop: () => {
      clearInterval(poller);
      console.log('[polling] Stopped session change detector');
    }
  };
}