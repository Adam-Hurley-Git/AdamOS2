import { EventEmitter } from 'node:events';
import crypto from 'node:crypto';
import type { ExtensionUIContext, ExtensionUIDialogOptions, ExtensionWidgetOptions } from '@earendil-works/pi-coding-agent';
import type {
  ExtensionDialogRequest,
  ExtensionDialogResponse,
  ExtensionNotificationRecord,
  ExtensionUiState,
  ExtensionUnsupportedActionRecord,
  ExtensionWidgetRecord,
} from '../../../shared/control-plane-schema.js';

interface PendingDialog {
  sessionPath: string;
  resolve: (response: ExtensionDialogResponse) => void;
}

const MAX_NOTIFICATIONS = 20;
const MAX_UNSUPPORTED_ACTIONS = 12;

function now(): number {
  return Date.now();
}

function cloneState(state: ExtensionUiState): ExtensionUiState {
  return {
    ...state,
    statuses: { ...state.statuses },
    widgets: state.widgets.map((widget) => ({ ...widget, lines: [...widget.lines] })),
    notifications: state.notifications.map((notification) => ({ ...notification })),
    unsupportedActions: state.unsupportedActions.map((action) => ({ ...action })),
    pendingRequest: state.pendingRequest
      ? {
          ...state.pendingRequest,
          ...('options' in state.pendingRequest ? { options: [...state.pendingRequest.options] } : {}),
        }
      : undefined,
  };
}

function createThemeShim(): ExtensionUIContext['theme'] {
  return new Proxy(
    { name: 'browser-host' },
    {
      get(_target, prop) {
        if (prop === 'name') {
          return 'browser-host';
        }
        return (...args: unknown[]) => {
          for (let index = args.length - 1; index >= 0; index -= 1) {
            if (typeof args[index] === 'string') {
              return args[index];
            }
          }
          return '';
        };
      },
    },
  ) as ExtensionUIContext['theme'];
}

export class ExtensionBridge extends EventEmitter {
  private readonly sessionStates = new Map<string, ExtensionUiState>();
  private readonly pendingDialogs = new Map<string, PendingDialog>();
  private readonly warnedMethods = new Set<string>();
  private readonly themeShim = createThemeShim();

  getState(sessionPath: string): ExtensionUiState {
    return cloneState(this.ensureState(sessionPath));
  }

  createUiContext(sessionPath: string): ExtensionUIContext {
    return {
      select: (title, options, opts) =>
        this.createDialogPromise(
          sessionPath,
          opts,
          {
            id: crypto.randomUUID(),
            method: 'select',
            title,
            options,
            timeoutMs: opts?.timeout,
          },
          undefined,
          (response) => ('value' in response ? response.value : undefined),
        ),
      confirm: (title, message, opts) =>
        this.createDialogPromise(
          sessionPath,
          opts,
          {
            id: crypto.randomUUID(),
            method: 'confirm',
            title,
            message,
            timeoutMs: opts?.timeout,
          },
          false,
          (response) => ('confirmed' in response ? response.confirmed : false),
        ),
      input: (title, placeholder, opts) =>
        this.createDialogPromise(
          sessionPath,
          opts,
          {
            id: crypto.randomUUID(),
            method: 'input',
            title,
            placeholder,
            timeoutMs: opts?.timeout,
          },
          undefined,
          (response) => ('value' in response ? response.value : undefined),
        ),
      notify: (message, type = 'info') => {
        this.pushNotification(sessionPath, {
          id: crypto.randomUUID(),
          level: type,
          message,
          createdAt: now(),
        });
      },
      onTerminalInput: () => {
        this.warnUnsupportedOnce(
          sessionPath,
          'onTerminalInput',
          'Raw terminal input is not available in the browser host.',
        );
        return () => undefined;
      },
      setStatus: (key, text) => {
        const state = this.ensureState(sessionPath);
        if (typeof text === 'string' && text.trim()) {
          state.statuses[key] = text;
        } else {
          delete state.statuses[key];
        }
        this.bumpState(sessionPath);
      },
      setWorkingMessage: () => {
        this.warnUnsupportedOnce(
          sessionPath,
          'setWorkingMessage',
          'Custom streaming loader text is not yet surfaced in the browser host.',
        );
      },
      setWorkingVisible: () => {
        this.warnUnsupportedOnce(
          sessionPath,
          'setWorkingVisible',
          'TUI-only working indicator visibility is not available in the browser host.',
        );
      },
      setWorkingIndicator: () => {
        this.warnUnsupportedOnce(
          sessionPath,
          'setWorkingIndicator',
          'TUI-only working indicator customization is not available in the browser host.',
        );
      },
      setHiddenThinkingLabel: () => {
        this.warnUnsupportedOnce(
          sessionPath,
          'setHiddenThinkingLabel',
          'Hidden-thinking label customization is not yet surfaced in the browser host.',
        );
      },
      setWidget: (key, content, options) => {
        if (content !== undefined && !Array.isArray(content)) {
          this.warnUnsupportedOnce(
            sessionPath,
            'setWidget(component)',
            'Component widgets require the TUI runtime and are not supported in the browser host.',
          );
          return;
        }

        const state = this.ensureState(sessionPath);
        const placement = options?.placement ?? 'aboveEditor';
        state.widgets = this.upsertWidget(state.widgets, key, content, placement);
        this.bumpState(sessionPath);
      },
      setFooter: () => {
        this.warnUnsupportedOnce(
          sessionPath,
          'setFooter',
          'Custom footer components require the TUI runtime and are not supported in the browser host.',
        );
      },
      setHeader: () => {
        this.warnUnsupportedOnce(
          sessionPath,
          'setHeader',
          'Custom header components require the TUI runtime and are not supported in the browser host.',
        );
      },
      setTitle: (title) => {
        const state = this.ensureState(sessionPath);
        state.title = title;
        this.bumpState(sessionPath);
      },
      custom: async () => {
        this.warnUnsupportedOnce(
          sessionPath,
          'custom',
          'Custom focused extension components require the TUI runtime and are not supported in the browser host.',
        );
        return undefined;
      },
      pasteToEditor: (text) => {
        const state = this.ensureState(sessionPath);
        state.editorText = text;
        this.bumpState(sessionPath);
      },
      setEditorText: (text) => {
        const state = this.ensureState(sessionPath);
        state.editorText = text;
        this.bumpState(sessionPath);
      },
      getEditorText: () => this.ensureState(sessionPath).editorText ?? '',
      editor: (title, prefill) =>
        this.createDialogPromise(
          sessionPath,
          undefined,
          {
            id: crypto.randomUUID(),
            method: 'editor',
            title,
            prefill,
          },
          undefined,
          (response) => ('value' in response ? response.value : undefined),
        ),
      addAutocompleteProvider: () => {
        this.warnUnsupportedOnce(
          sessionPath,
          'addAutocompleteProvider',
          'Autocomplete provider composition is not available in the browser host.',
        );
      },
      setEditorComponent: () => {
        this.warnUnsupportedOnce(
          sessionPath,
          'setEditorComponent',
          'Custom editor components require the TUI runtime and are not supported in the browser host.',
        );
      },
      getEditorComponent: () => undefined,
      theme: this.themeShim,
      getAllThemes: () => [],
      getTheme: () => undefined,
      setTheme: () => {
        this.warnUnsupportedOnce(
          sessionPath,
          'setTheme',
          'Runtime theme switching is not available in the browser host.',
        );
        return { success: false, error: 'Browser host does not support runtime theme switching.' };
      },
      getToolsExpanded: () => false,
      setToolsExpanded: () => {
        this.warnUnsupportedOnce(
          sessionPath,
          'setToolsExpanded',
          'Tool expansion state is controlled by the browser UI, not extensions.',
        );
      },
    } as ExtensionUIContext;
  }

  handleResponse(sessionPath: string, response: ExtensionDialogResponse): void {
    const pending = this.pendingDialogs.get(response.id);
    if (!pending || pending.sessionPath !== sessionPath) {
      return;
    }

    this.pendingDialogs.delete(response.id);
    const state = this.ensureState(sessionPath);
    if (state.pendingRequest?.id === response.id) {
      delete state.pendingRequest;
      this.bumpState(sessionPath);
    }
    pending.resolve(response);
  }

  dismissNotification(sessionPath: string, notificationId: string): void {
    const state = this.ensureState(sessionPath);
    state.notifications = state.notifications.filter((notification) => notification.id !== notificationId);
    this.bumpState(sessionPath);
  }

  private ensureState(sessionPath: string): ExtensionUiState {
    const existing = this.sessionStates.get(sessionPath);
    if (existing) {
      return existing;
    }

    const initial: ExtensionUiState = {
      sessionPath,
      statuses: {},
      widgets: [],
      notifications: [],
      unsupportedActions: [],
      updatedAt: now(),
    };
    this.sessionStates.set(sessionPath, initial);
    return initial;
  }

  private bumpState(sessionPath: string): void {
    const state = this.ensureState(sessionPath);
    state.updatedAt = now();
    this.emit('state_changed', sessionPath, cloneState(state));
  }

  private pushNotification(sessionPath: string, notification: ExtensionNotificationRecord): void {
    const state = this.ensureState(sessionPath);
    state.notifications = [notification, ...state.notifications].slice(0, MAX_NOTIFICATIONS);
    this.bumpState(sessionPath);
  }

  private warnUnsupportedOnce(sessionPath: string, method: string, message: string): void {
    const key = `${sessionPath}::${method}`;
    if (this.warnedMethods.has(key)) {
      return;
    }
    this.warnedMethods.add(key);

    const state = this.ensureState(sessionPath);
    const action: ExtensionUnsupportedActionRecord = {
      id: crypto.randomUUID(),
      method,
      message,
      createdAt: now(),
    };
    const notification: ExtensionNotificationRecord = {
      id: crypto.randomUUID(),
      level: 'warning',
      message,
      createdAt: now(),
    };
    state.unsupportedActions = [action, ...state.unsupportedActions].slice(0, MAX_UNSUPPORTED_ACTIONS);
    state.notifications = [notification, ...state.notifications].slice(0, MAX_NOTIFICATIONS);
    this.bumpState(sessionPath);
  }

  private upsertWidget(
    widgets: ExtensionWidgetRecord[],
    key: string,
    lines: string[] | undefined,
    placement: ExtensionWidgetOptions['placement'] | undefined,
  ): ExtensionWidgetRecord[] {
    const filtered = widgets.filter((widget) => widget.key !== key);
    if (!lines || lines.length === 0) {
      return filtered;
    }
    return [
      ...filtered,
      {
        key,
        placement: placement ?? 'aboveEditor',
        lines: [...lines],
      },
    ];
  }

  private createDialogPromise<T>(
    sessionPath: string,
    opts: ExtensionUIDialogOptions | undefined,
    request: ExtensionDialogRequest,
    defaultValue: T,
    parseResponse: (response: ExtensionDialogResponse) => T,
  ): Promise<T> {
    if (opts?.signal?.aborted) {
      return Promise.resolve(defaultValue);
    }

    return new Promise<T>((resolve) => {
      let timeoutId: NodeJS.Timeout | undefined;
      const state = this.ensureState(sessionPath);

      const cleanup = () => {
        if (timeoutId) {
          clearTimeout(timeoutId);
        }
        opts?.signal?.removeEventListener('abort', onAbort);
        this.pendingDialogs.delete(request.id);
        if (state.pendingRequest?.id === request.id) {
          delete state.pendingRequest;
          this.bumpState(sessionPath);
        }
      };

      const onAbort = () => {
        cleanup();
        resolve(defaultValue);
      };

      opts?.signal?.addEventListener('abort', onAbort, { once: true });
      if (opts?.timeout) {
        timeoutId = setTimeout(() => {
          cleanup();
          resolve(defaultValue);
        }, opts.timeout);
      }

      this.pendingDialogs.set(request.id, {
        sessionPath,
        resolve: (response) => {
          cleanup();
          resolve(parseResponse(response));
        },
      });

      state.pendingRequest = request;
      this.bumpState(sessionPath);
      this.emit('request', sessionPath, request);
    });
  }
}
