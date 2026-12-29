import { ProjectState, ToastMessage } from './types';

export const MAX_HISTORY = 50;
/** Edits of the same field that follow each other within this time form one undo step. */
export const COALESCE_WINDOW_MS = 1_000;
const MAX_TOASTS = 4;
/** An edit that touches more fields than this is never merged with its neighbours. */
const MAX_COALESCED_PATHS = 6;

export interface HistoryEnvelope {
  past: ProjectState[];
  present: ProjectState;
  future: ProjectState[];
  hydrated: boolean;
  /** The present state differs from what was loaded and has to be saved. */
  dirty: boolean;
  /** Grows with every change of the present state. */
  revision: number;
  lastEdit: { key: string; at: number } | null;
  toasts: ToastMessage[];
}

export type NewToast = Omit<ToastMessage, 'revision'>;
export type StateUpdater<T> = T | ((prev: T) => T);
type SliceKey = Exclude<keyof ProjectState, 'schemaVersion'>;

export type ProjectAction =
  | { type: 'HYDRATE'; state: ProjectState }
  | {
      [K in SliceKey]: { type: 'SET_SLICE'; slice: K; updater: StateUpdater<ProjectState[K]>; at: number };
    }[SliceKey]
  /** Changes several slices in one undo step; the toast then offers to undo exactly this step. */
  | { type: 'UPDATE_PROJECT'; updater: (prev: ProjectState) => ProjectState; toast?: NewToast }
  | { type: 'REPLACE_PROJECT'; state: ProjectState }
  /** With `revision` the step is undone only if nothing has changed since. */
  | { type: 'UNDO'; revision?: number }
  | { type: 'REDO' }
  | { type: 'ADD_TOAST'; toast: NewToast }
  | { type: 'REMOVE_TOAST'; id: string };

export function createHistory(present: ProjectState): HistoryEnvelope {
  return {
    past: [],
    present,
    future: [],
    hydrated: false,
    dirty: false,
    revision: 0,
    lastEdit: null,
    toasts: [],
  };
}

/**
 * Collects paths of changed leaves. Returns null when the structure changed
 * (rows added, removed or reordered) or when too many fields differ.
 */
export function changedPaths(prev: unknown, next: unknown): string[] | null {
  const paths: string[] = [];
  let structural = false;

  const walk = (a: unknown, b: unknown, path: string) => {
    if (structural || Object.is(a, b)) return;
    if (Array.isArray(a) && Array.isArray(b)) {
      if (a.length !== b.length) {
        structural = true;
        return;
      }
      for (let i = 0; i < a.length && !structural; i++) {
        if (Object.is(a[i], b[i])) continue;
        const idA = (a[i] as { id?: string } | null)?.id;
        const idB = (b[i] as { id?: string } | null)?.id;
        if (idA !== idB) {
          structural = true;
          return;
        }
        walk(a[i], b[i], `${path}/${idA ?? i}`);
      }
      return;
    }
    if (typeof a === 'object' && typeof b === 'object' && a !== null && b !== null) {
      const recordA = a as Record<string, unknown>;
      const recordB = b as Record<string, unknown>;
      new Set([...Object.keys(recordA), ...Object.keys(recordB)]).forEach((key) =>
        walk(recordA[key], recordB[key], `${path}/${key}`)
      );
      return;
    }
    paths.push(path);
    if (paths.length > MAX_COALESCED_PATHS) structural = true;
  };

  walk(prev, next, '');
  return structural ? null : paths;
}

function commit(
  env: HistoryEnvelope,
  next: ProjectState,
  edit: { key: string; at: number } | null
): HistoryEnvelope {
  const merge =
    edit !== null &&
    env.lastEdit !== null &&
    env.past.length > 0 &&
    env.lastEdit.key === edit.key &&
    edit.at - env.lastEdit.at <= COALESCE_WINDOW_MS;
  return {
    ...env,
    past: merge ? env.past : [...env.past, env.present].slice(-MAX_HISTORY),
    present: next,
    future: [],
    dirty: true,
    revision: env.revision + 1,
    lastEdit: edit,
  };
}

function pushToast(env: HistoryEnvelope, toast: ToastMessage): HistoryEnvelope {
  return { ...env, toasts: [...env.toasts.slice(-(MAX_TOASTS - 1)), toast] };
}

export function projectReducer(env: HistoryEnvelope, action: ProjectAction): HistoryEnvelope {
  switch (action.type) {
    case 'HYDRATE':
      return { ...createHistory(action.state), hydrated: true, toasts: env.toasts };

    case 'SET_SLICE': {
      const current = env.present[action.slice];
      const updater = action.updater as StateUpdater<typeof current>;
      const value = typeof updater === 'function' ? updater(current) : updater;
      const paths = changedPaths(current, value);
      // Focus and blur of a numeric field rewrite the same value: not a change, redo must survive
      if (paths && paths.length === 0) return env;
      return commit(
        env,
        { ...env.present, [action.slice]: value },
        paths ? { key: `${action.slice}:${paths.sort().join('|')}`, at: action.at } : null
      );
    }

    case 'UPDATE_PROJECT': {
      const next = action.updater(env.present);
      const paths = changedPaths(env.present, next);
      if (paths && paths.length === 0) return action.toast ? pushToast(env, action.toast) : env;
      const changed = commit(env, next, null);
      return action.toast
        ? pushToast(changed, { ...action.toast, revision: changed.revision })
        : changed;
    }

    case 'REPLACE_PROJECT':
      return commit(env, action.state, null);

    case 'UNDO': {
      if (env.past.length === 0) return env;
      if (action.revision !== undefined && action.revision !== env.revision) return env;
      return {
        ...env,
        past: env.past.slice(0, -1),
        present: env.past[env.past.length - 1],
        future: [env.present, ...env.future].slice(0, MAX_HISTORY),
        dirty: true,
        revision: env.revision + 1,
        lastEdit: null,
      };
    }

    case 'REDO': {
      if (env.future.length === 0) return env;
      return {
        ...env,
        past: [...env.past, env.present].slice(-MAX_HISTORY),
        present: env.future[0],
        future: env.future.slice(1),
        dirty: true,
        revision: env.revision + 1,
        lastEdit: null,
      };
    }

    case 'ADD_TOAST':
      return pushToast(env, action.toast);

    case 'REMOVE_TOAST':
      return { ...env, toasts: env.toasts.filter((toast) => toast.id !== action.id) };

    default:
      return env;
  }
}
