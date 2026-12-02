'use client';

import React, {
  createContext,
  useContext,
  useReducer,
  useEffect,
  useRef,
  useCallback,
  useMemo,
  useState,
} from 'react';
import {
  Language,
  ProjectState,
  UnifiedTag,
  UnifiedConfig,
  ComfortTag,
  ComfortConfig,
  ProfessionalTag,
  ProfessionalConfig,
  MasterLoggingTag,
  ToastMessage,
  createId,
} from '../lib/types';
import {
  CURRENT_SCHEMA_VERSION,
  createDefaultProjectState,
  migrateProjectState,
} from '../lib/projectDefaults';

const STORAGE_KEY = 'wincc_project_data';
const MAX_HISTORY = 50;

interface HistoryEnvelope {
  past: ProjectState[];
  present: ProjectState;
  future: ProjectState[];
  hydrated: boolean;
  dirty?: boolean;
}

type SetStateAction<T> = T | ((prev: T) => T);

type ProjectAction =
  | { type: 'HYDRATE'; state: ProjectState }
  | { type: 'SET_UNIFIED_TAGS'; updater: SetStateAction<UnifiedTag[]> }
  | { type: 'SET_UNIFIED_CONFIG'; updater: SetStateAction<UnifiedConfig> }
  | { type: 'SET_COMFORT_TAGS'; updater: SetStateAction<ComfortTag[]> }
  | { type: 'SET_COMFORT_CONFIG'; updater: SetStateAction<ComfortConfig> }
  | { type: 'SET_PRO_TAGS'; updater: SetStateAction<ProfessionalTag[]> }
  | { type: 'SET_PRO_CONFIG'; updater: SetStateAction<ProfessionalConfig> }
  | { type: 'SET_MASTER_TAGS'; updater: SetStateAction<MasterLoggingTag[]> }
  | { type: 'REPLACE_PROJECT'; state: ProjectState }
  | { type: 'UNDO' }
  | { type: 'REDO' };

function applyUpdater<T>(current: T, updater: SetStateAction<T>): T {
  return typeof updater === 'function' ? (updater as (prev: T) => T)(current) : updater;
}

function pushHistory(env: HistoryEnvelope, nextPresent: ProjectState): HistoryEnvelope {
  if (Object.is(env.present, nextPresent)) return env;
  const nextPast = [...env.past, env.present];
  if (nextPast.length > MAX_HISTORY) {
    nextPast.shift();
  }
  return {
    past: nextPast,
    present: nextPresent,
    future: [],
    hydrated: env.hydrated,
    dirty: true,
  };
}

export function projectReducer(env: HistoryEnvelope, action: ProjectAction): HistoryEnvelope {
  switch (action.type) {
    case 'HYDRATE':
      return {
        past: [],
        present: action.state,
        future: [],
        hydrated: true,
        dirty: false,
      };
    case 'SET_UNIFIED_TAGS':
      return pushHistory(env, {
        ...env.present,
        unifiedTags: applyUpdater(env.present.unifiedTags, action.updater),
      });
    case 'SET_UNIFIED_CONFIG':
      return pushHistory(env, {
        ...env.present,
        unifiedConfig: applyUpdater(env.present.unifiedConfig, action.updater),
      });
    case 'SET_COMFORT_TAGS':
      return pushHistory(env, {
        ...env.present,
        comfortTags: applyUpdater(env.present.comfortTags, action.updater),
      });
    case 'SET_COMFORT_CONFIG':
      return pushHistory(env, {
        ...env.present,
        comfortConfig: applyUpdater(env.present.comfortConfig, action.updater),
      });
    case 'SET_PRO_TAGS':
      return pushHistory(env, {
        ...env.present,
        proTags: applyUpdater(env.present.proTags, action.updater),
      });
    case 'SET_PRO_CONFIG':
      return pushHistory(env, {
        ...env.present,
        proConfig: applyUpdater(env.present.proConfig, action.updater),
      });
    case 'SET_MASTER_TAGS':
      return pushHistory(env, {
        ...env.present,
        masterTags: applyUpdater(env.present.masterTags, action.updater),
      });
    case 'REPLACE_PROJECT':
      return pushHistory(env, action.state);
    case 'UNDO': {
      if (env.past.length === 0) return env;
      const previous = env.past[env.past.length - 1];
      return {
        past: env.past.slice(0, -1),
        present: previous,
        future: [env.present, ...env.future].slice(0, MAX_HISTORY),
        hydrated: env.hydrated,
      };
    }
    case 'REDO': {
      if (env.future.length === 0) return env;
      const next = env.future[0];
      return {
        past: [...env.past, env.present].slice(-MAX_HISTORY),
        present: next,
        future: env.future.slice(1),
        hydrated: env.hydrated,
      };
    }
    default:
      return env;
  }
}

export interface ProjectContextValue {
  state: ProjectState;
  canUndo: boolean;
  canRedo: boolean;
  undo: () => void;
  redo: () => void;
  setUnifiedTags: React.Dispatch<React.SetStateAction<UnifiedTag[]>>;
  setUnifiedConfig: React.Dispatch<React.SetStateAction<UnifiedConfig>>;
  setComfortTags: React.Dispatch<React.SetStateAction<ComfortTag[]>>;
  setComfortConfig: React.Dispatch<React.SetStateAction<ComfortConfig>>;
  setProTags: React.Dispatch<React.SetStateAction<ProfessionalTag[]>>;
  setProConfig: React.Dispatch<React.SetStateAction<ProfessionalConfig>>;
  setMasterTags: React.Dispatch<React.SetStateAction<MasterLoggingTag[]>>;
  replaceProject: (next: ProjectState) => void;
  exportProjectJson: (lang: Language) => void;
  importProjectJson: (lang: Language, onToast: (msg: string, type: ToastMessage['type']) => void) => void;
  toasts: ToastMessage[];
  addToast: (message: string, type?: ToastMessage['type'], undoAction?: () => void) => void;
  removeToast: (id: string) => void;
}

const ProjectContext = createContext<ProjectContextValue | null>(null);

export function ProjectProvider({
  initialLang,
  children,
}: {
  initialLang: Language;
  children: React.ReactNode;
}) {
  const [envelope, dispatch] = useReducer(
    projectReducer,
    initialLang,
    (lang): HistoryEnvelope => ({
      past: [],
      present: createDefaultProjectState(lang),
      future: [],
      hydrated: false,
    })
  );

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const latestPresentRef = useRef<ProjectState>(envelope.present);
  const canPersistRef = useRef<boolean>(false);

  useEffect(() => {
    latestPresentRef.current = envelope.present;
    canPersistRef.current = Boolean(envelope.hydrated && envelope.dirty);
  }, [envelope.present, envelope.hydrated, envelope.dirty]);

  // Single-pass hydration from localStorage (never overwrites stored data on mount!)
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        const { state, loaded } = migrateProjectState(parsed, initialLang);
        dispatch({ type: 'HYDRATE', state: loaded ? state : createDefaultProjectState(initialLang) });
        return;
      }
    } catch (err) {
      console.error('LocalStorage load error:', err);
    }
    dispatch({ type: 'HYDRATE', state: createDefaultProjectState(initialLang) });
  }, [initialLang]);

  // Debounced persistence (350ms) + synchronous flush on page hide/unload (only after user edits)
  useEffect(() => {
    if (!envelope.hydrated || !envelope.dirty) return;

    const timer = window.setTimeout(() => {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(envelope.present));
      } catch (err) {
        console.error('LocalStorage save error:', err);
      }
    }, 350);

    return () => window.clearTimeout(timer);
  }, [envelope.present, envelope.hydrated, envelope.dirty]);

  useEffect(() => {
    const flush = () => {
      if (!canPersistRef.current) return;
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(latestPresentRef.current));
      } catch {
        // Ignore quota errors on unload
      }
    };
    window.addEventListener('beforeunload', flush);
    window.addEventListener('pagehide', flush);
    return () => {
      window.removeEventListener('beforeunload', flush);
      window.removeEventListener('pagehide', flush);
    };
  }, []);

  // Global Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y undo/redo shortcuts (skipped while typing in text inputs)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return;
      }
      const key = e.key.toLowerCase();
      if (key === 'z' && !e.shiftKey) {
        e.preventDefault();
        dispatch({ type: 'UNDO' });
      } else if ((key === 'z' && e.shiftKey) || key === 'y') {
        e.preventDefault();
        dispatch({ type: 'REDO' });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const addToast = useCallback(
    (message: string, type: ToastMessage['type'] = 'info', undoAction?: () => void) => {
      const id = createId('toast');
      setToasts((prev) => [...prev.slice(-3), { id, type, message, undoAction }]);
    },
    []
  );

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const setUnifiedTags = useCallback(
    (updater: React.SetStateAction<UnifiedTag[]>) => dispatch({ type: 'SET_UNIFIED_TAGS', updater }),
    []
  );
  const setUnifiedConfig = useCallback(
    (updater: React.SetStateAction<UnifiedConfig>) => dispatch({ type: 'SET_UNIFIED_CONFIG', updater }),
    []
  );
  const setComfortTags = useCallback(
    (updater: React.SetStateAction<ComfortTag[]>) => dispatch({ type: 'SET_COMFORT_TAGS', updater }),
    []
  );
  const setComfortConfig = useCallback(
    (updater: React.SetStateAction<ComfortConfig>) => dispatch({ type: 'SET_COMFORT_CONFIG', updater }),
    []
  );
  const setProTags = useCallback(
    (updater: React.SetStateAction<ProfessionalTag[]>) => dispatch({ type: 'SET_PRO_TAGS', updater }),
    []
  );
  const setProConfig = useCallback(
    (updater: React.SetStateAction<ProfessionalConfig>) => dispatch({ type: 'SET_PRO_CONFIG', updater }),
    []
  );
  const setMasterTags = useCallback(
    (updater: React.SetStateAction<MasterLoggingTag[]>) => dispatch({ type: 'SET_MASTER_TAGS', updater }),
    []
  );
  const replaceProject = useCallback(
    (state: ProjectState) => dispatch({ type: 'REPLACE_PROJECT', state }),
    []
  );
  const undo = useCallback(() => dispatch({ type: 'UNDO' }), []);
  const redo = useCallback(() => dispatch({ type: 'REDO' }), []);

  const exportProjectJson = useCallback(
    (lang: Language) => {
      const current = latestPresentRef.current;
      const payload = {
        version: '3.0.0',
        schemaVersion: CURRENT_SCHEMA_VERSION,
        timestamp: new Date().toISOString(),
        unified: { tags: current.unifiedTags, config: current.unifiedConfig },
        comfort: { tags: current.comfortTags, config: current.comfortConfig },
        professional: { tags: current.proTags, config: current.proConfig },
        masterTags: current.masterTags,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `wincc-log-architect-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      addToast(
        lang === 'ru' ? 'Проект сохранен в JSON' : 'Project exported to JSON',
        'success'
      );
    },
    [addToast]
  );

  const importProjectJson = useCallback(
    (lang: Language, onToast: (msg: string, type: ToastMessage['type']) => void) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.json';
      input.onchange = (e) => {
        const file = (e.target as HTMLInputElement).files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
          try {
            const parsed = JSON.parse(String(ev.target?.result || ''));
            const { state, loaded } = migrateProjectState(parsed, lang);
            if (loaded) {
              dispatch({ type: 'REPLACE_PROJECT', state });
              onToast(
                lang === 'ru' ? 'Проект успешно загружен из JSON' : 'Project imported from JSON',
                'success'
              );
            } else {
              onToast(
                lang === 'ru' ? 'Файл не содержит данных проекта' : 'JSON file contains no valid project data',
                'error'
              );
            }
          } catch {
            onToast(
              lang === 'ru' ? 'Неверный формат JSON-файла' : 'Invalid JSON file format',
              'error'
            );
          }
        };
        reader.readAsText(file);
      };
      input.click();
    },
    []
  );

  const value = useMemo<ProjectContextValue>(
    () => ({
      state: envelope.present,
      canUndo: envelope.past.length > 0,
      canRedo: envelope.future.length > 0,
      undo,
      redo,
      setUnifiedTags,
      setUnifiedConfig,
      setComfortTags,
      setComfortConfig,
      setProTags,
      setProConfig,
      setMasterTags,
      replaceProject,
      exportProjectJson,
      importProjectJson,
      toasts,
      addToast,
      removeToast,
    }),
    [
      envelope.present,
      envelope.past.length,
      envelope.future.length,
      undo,
      redo,
      setUnifiedTags,
      setUnifiedConfig,
      setComfortTags,
      setComfortConfig,
      setProTags,
      setProConfig,
      setMasterTags,
      replaceProject,
      exportProjectJson,
      importProjectJson,
      toasts,
      addToast,
      removeToast,
    ]
  );

  return React.createElement(ProjectContext.Provider, { value }, children);
}

export function useProjectStore(): ProjectContextValue {
  const ctx = useContext(ProjectContext);
  if (!ctx) {
    throw new Error('useProjectStore must be used inside ProjectProvider');
  }
  return ctx;
}
