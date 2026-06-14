import fs from 'node:fs';
import { WebSocket } from 'ws';

/**
 * Minimal terminal session sync - only watches sessions that are 
 * actively subscribed in webapp, without interfering with normal webapp streaming
 */
export class TerminalSessionSync {
  private watchers = new Map<string, fs.FSWatcher>();
  private lastModified = new Map<string, number>();
  
  constructor(
    private subscribedSessions: () => Map<string, Set<WebSocket>>,
    private onSessionChange: (sessionPath: string) => void
  ) {
    this.startWatching();
  }

  private startWatching() {
    // Check every 3 seconds for terminal-driven changes to subscribed sessions
    setInterval(() => {
      const subscribed = this.subscribedSessions();
      
      for (const [sessionPath, subscribers] of subscribed.entries()) {
        if (subscribers.size === 0) continue;

        try {
          const currentMtime = fs.statSync(sessionPath).mtimeMs;
          const lastMtime = this.lastModified.get(sessionPath) || 0;

          if (currentMtime > lastMtime) {
            console.log(`[terminal-sync] Change detected: ${sessionPath}`);
            this.lastModified.set(sessionPath, currentMtime);
            this.onSessionChange(sessionPath);
          }
        } catch {
          // File doesn't exist - remove from tracking
          this.lastModified.delete(sessionPath);
        }
      }
    }, 3000);
  }

  destroy() {
    this.watchers.forEach(w => w.close());
    this.watchers.clear();
  }
}
