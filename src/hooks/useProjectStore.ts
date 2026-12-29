'use client';

import React, {
  createContext,
  useContext,
  useReducer,
  useEffect,
  useRef,
  useCallback,
  useMemo,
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
  localizeStarterTexts,
  migrateProjectState,
} from '../lib/projectDefaults';
import { createHistory, projectReducer } from '../lib/projectHistory';
import { STORAGE_KEY } from '../lib/storageKeys';
import { APP_VERSION } from '../lib/version';

const SAVE_DELAY_MS = 350;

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
  /**
   * Changes the project in one undo step. With `message` it also shows a toast whose Undo button
   * reverts exactly this change and disappears once something else has been edited.
   */
  updateProject: (
    updater: (prev: ProjectState) => ProjectState,
    message?: string,
    type?: ToastMessage['type']
  ) => void;
  exportProjectJson: (lang: Language) => void;
  importProjectJson: (lang: Language) => void;
  toasts: ToastMessage[];
  /** Revision of the present state; a toast can be undone while its revision equals this one. */
  revision: number;
  undoRevision: (revision: number) => void;
  addToast: (message: string, type?: ToastMessage['type']) => void;
  removeToast: (id: string) => void;
}

const ProjectContext = createContext<ProjectContextValue | null>(null);

function loadStoredProject(lang: Language): ProjectState | null {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (!saved) return null;
    const { state, loaded } = migrateProjectState(JSON.parse(saved), lang);
    return loaded ? localizeStarterTexts(state, lang) : null;
  } catch (err) {
    console.error('LocalStorage load error:', err);
    return null;
  }
}

function saveProject(state: ProjectState): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch (err) {
    console.error('LocalStorage save error:', err);
    return false;
  }
}

export function ProjectProvider({
  initialLang,
  children,
}: {
  initialLang: Language;
  children: React.ReactNode;
}) {
  const [envelope, dispatch] = useReducer(projectReducer, initialLang, (lang) =>
    createHistory(createDefaultProjectState(lang))
  );

  const presentRef = useRef<ProjectState>(envelope.present);
  /** Changes that have not reached localStorage yet. */
  const pendingRef = useRef<boolean>(false);
  const saveFailedRef = useRef<boolean>(false);

  const addToast = useCallback((message: string, type: ToastMessage['type'] = 'info') => {
    dispatch({ type: 'ADD_TOAST', toast: { id: createId('toast'), type, message } });
  }, []);

  const flush = useCallback((): boolean => {
    if (!pendingRef.current) return true;
    const saved = saveProject(presentRef.current);
    if (saved) pendingRef.current = false;
    return saved;
  }, []);

  // Runs before the persistence effects below, so they always see the latest state
  useEffect(() => {
    presentRef.current = envelope.present;
    if (envelope.hydrated && envelope.dirty) pendingRef.current = true;
  }, [envelope.present, envelope.hydrated, envelope.dirty]);

  // Single-pass hydration from localStorage (never overwrites stored data on mount)
  useEffect(() => {
    dispatch({
      type: 'HYDRATE',
      state: loadStoredProject(initialLang) ?? createDefaultProjectState(initialLang),
    });
  }, [initialLang]);

  // Debounced persistence, only after user edits
  useEffect(() => {
    if (!envelope.hydrated || !envelope.dirty) return;
    const timer = window.setTimeout(() => {
      const saved = flush();
      if (!saved && !saveFailedRef.current) {
        addToast(
          initialLang === 'ru'
            ? 'Браузер не сохранил проект: нет места или запрещено хранилище. Выгрузите проект в JSON.'
            : 'The browser could not save the project: storage is full or blocked. Export the project to JSON.',
          'error'
        );
      }
      saveFailedRef.current = !saved;
    }, SAVE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [envelope.present, envelope.hydrated, envelope.dirty, flush, addToast, initialLang]);

  // Synchronous flush when the page is hidden, closed or the language layout is replaced
  useEffect(() => {
    const onHide = () => {
      flush();
    };
    window.addEventListener('beforeunload', onHide);
    window.addEventListener('pagehide', onHide);
    return () => {
      window.removeEventListener('beforeunload', onHide);
      window.removeEventListener('pagehide', onHide);
      flush();
    };
  }, [flush]);

  // Another browser tab saved the project: follow it unless this tab has edits of its own
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY || !e.newValue || envelope.dirty) return;
      const stored = loadStoredProject(initialLang);
      if (stored) dispatch({ type: 'HYDRATE', state: stored });
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [envelope.dirty, initialLang]);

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

  const removeToast = useCallback((id: string) => dispatch({ type: 'REMOVE_TOAST', id }), []);

  const setUnifiedTags = useCallback(
    (updater: React.SetStateAction<UnifiedTag[]>) =>
      dispatch({ type: 'SET_SLICE', slice: 'unifiedTags', updater, at: Date.now() }),
    []
  );
  const setUnifiedConfig = useCallback(
    (updater: React.SetStateAction<UnifiedConfig>) =>
      dispatch({ type: 'SET_SLICE', slice: 'unifiedConfig', updater, at: Date.now() }),
    []
  );
  const setComfortTags = useCallback(
    (updater: React.SetStateAction<ComfortTag[]>) =>
      dispatch({ type: 'SET_SLICE', slice: 'comfortTags', updater, at: Date.now() }),
    []
  );
  const setComfortConfig = useCallback(
    (updater: React.SetStateAction<ComfortConfig>) =>
      dispatch({ type: 'SET_SLICE', slice: 'comfortConfig', updater, at: Date.now() }),
    []
  );
  const setProTags = useCallback(
    (updater: React.SetStateAction<ProfessionalTag[]>) =>
      dispatch({ type: 'SET_SLICE', slice: 'proTags', updater, at: Date.now() }),
    []
  );
  const setProConfig = useCallback(
    (updater: React.SetStateAction<ProfessionalConfig>) =>
      dispatch({ type: 'SET_SLICE', slice: 'proConfig', updater, at: Date.now() }),
    []
  );
  const setMasterTags = useCallback(
    (updater: React.SetStateAction<MasterLoggingTag[]>) =>
      dispatch({ type: 'SET_SLICE', slice: 'masterTags', updater, at: Date.now() }),
    []
  );
  const updateProject = useCallback<ProjectContextValue['updateProject']>(
    (updater, message, type = 'success') =>
      dispatch({
        type: 'UPDATE_PROJECT',
        updater,
        toast: message ? { id: createId('toast'), type, message } : undefined,
      }),
    []
  );
  const undo = useCallback(() => dispatch({ type: 'UNDO' }), []);
  const redo = useCallback(() => dispatch({ type: 'REDO' }), []);
  const undoRevision = useCallback((revision: number) => dispatch({ type: 'UNDO', revision }), []);

  const exportProjectJson = useCallback(
    (lang: Language) => {
      const current = presentRef.current;
      const payload = {
        version: APP_VERSION,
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
      window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
      addToast(lang === 'ru' ? 'Проект сохранён в JSON' : 'Project exported to JSON', 'success');
    },
    [addToast]
  );

  const importProjectJson = useCallback(
    (lang: Language) => {
      const isRu = lang === 'ru';
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.json,application/json';
      input.onchange = async () => {
        const file = input.files?.[0];
        if (!file) return;
        try {
          const { state, loaded } = migrateProjectState(JSON.parse(await file.text()), lang);
          if (loaded) {
            updateProject(
              () => state,
              isRu ? 'Проект загружен из JSON' : 'Project imported from JSON'
            );
          } else {
            addToast(
              isRu ? 'В файле нет данных проекта' : 'The JSON file contains no project data',
              'error'
            );
          }
        } catch {
          addToast(isRu ? 'Файл не читается как JSON' : 'Invalid JSON file format', 'error');
        }
      };
      input.click();
    },
    [addToast, updateProject]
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
      updateProject,
      exportProjectJson,
      importProjectJson,
      toasts: envelope.toasts,
      revision: envelope.revision,
      undoRevision,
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
      updateProject,
      exportProjectJson,
      importProjectJson,
      envelope.toasts,
      envelope.revision,
      undoRevision,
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
