import { describe, it, expect } from 'vitest';
import { calculateComfort } from '../../src/lib/calculator/comfortEngine';
import { calculateProfessional } from '../../src/lib/calculator/professionalEngine';
import { calculateUnified } from '../../src/lib/calculator/unifiedEngine';
import {
  CURRENT_SCHEMA_VERSION,
  createDefaultProjectState,
  localizeStarterTexts,
  migrateProjectState,
} from '../../src/lib/projectDefaults';
import {
  COALESCE_WINDOW_MS,
  HistoryEnvelope,
  MAX_HISTORY,
  createHistory,
  projectReducer,
} from '../../src/lib/projectHistory';
import type { UnifiedTag } from '../../src/lib/types';

describe('migration and validation of stored projects', () => {
  it('shows untouched starter descriptions in the language of the page', () => {
    const russian = createDefaultProjectState('ru');
    const english = createDefaultProjectState('en');
    expect(localizeStarterTexts(russian, 'en')).toEqual(english);
    expect(localizeStarterTexts(english, 'en')).toEqual(english);

    const edited = {
      ...russian,
      unifiedTags: russian.unifiedTags.map((tag, i) =>
        i === 0 ? { ...tag, description: 'Мой комментарий', cycleSec: 7 } : { ...tag, count: 3 }
      ),
    };
    const { unifiedTags } = localizeStarterTexts(edited, 'en');
    expect(unifiedTags[0]).toEqual(edited.unifiedTags[0]);
    expect(unifiedTags[1]).toEqual({ ...english.unifiedTags[1], count: 3 });
  });

  it('migrates legacy storage keys and fills missing fields', () => {
    const { state, loaded } = migrateProjectState(
      {
        unifiedTags: [
          { id: '1', description: 'LegacyTag', mode: 'cyclic', cycleSec: 2, entriesPerSec: 0.5, count: 5, dataType: 'Real' },
        ],
        unifiedConfig: { deviceType: 'ucp', retentionDays: 14, storageMedium: 'sd_12g', storageSizeGb: 12 },
        comfortConfig: { deviceType: 'comfort_panel', storageMedium: 'sd_custom_x52' },
      },
      'ru'
    );
    expect(loaded).toBe(true);
    expect(state.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(state.unifiedTags.length).toBe(1);
    expect(state.unifiedConfig.storageMedium).toBe('sd_32g_indoor');
    expect(state.unifiedConfig.storageSizeGb).toBe(32);
    expect(state.unifiedConfig.deviceModel).toBe('ucp_mtp1200');
    expect(state.unifiedConfig.storageBackend).toBe('sqlite');
    expect(state.unifiedConfig.dataLogs?.length).toBeGreaterThan(0);
    expect(state.comfortConfig.storageMedium).toBe('sd_custom_x51');
    expect(state.comfortConfig.deviceModel).toBe('comfort_panel');
  });

  it('moves projects before v4 to the entry size and record limits of Siemens', () => {
    const v3 = {
      schemaVersion: 3,
      unifiedConfig: { perEntryBytes: 50 },
      comfortConfig: {
        recordsPerLog: 50000,
        dataLogs: [{ id: 'd', name: 'Log', recordsPerLog: 50000, enabled: true }],
        alarmLogs: [{ id: 'a', name: 'Alarms', entriesPerDay: 5, recordsPerLog: 500, enabled: true }],
      },
    };
    const { state } = migrateProjectState(v3, 'en');
    expect(state.unifiedConfig.perEntryBytes).toBe(80);
    expect(state.comfortConfig.recordsPerLog).toBe(2000);
    expect(state.comfortConfig.dataLogs?.[0].recordsPerLog).toBe(2000);
    expect(state.comfortConfig.alarmLogs?.[0].recordsPerLog).toBe(500);

    // Values the user chose himself stay
    expect(migrateProjectState({ schemaVersion: 3, unifiedConfig: { perEntryBytes: 64 } }, 'en').state.unifiedConfig.perEntryBytes).toBe(64);
    expect(migrateProjectState({ schemaVersion: 4, unifiedConfig: { perEntryBytes: 50 } }, 'en').state.unifiedConfig.perEntryBytes).toBe(50);
  });

  it('returns a saved project unchanged', () => {
    const state = createDefaultProjectState('ru');
    state.unifiedConfig.dataLogs = [];
    state.unifiedConfig.nandClass = 'mlc';
    state.masterTags[0].tia = { DataType: 'Word', 'End value HMI': 50 };
    const restored = migrateProjectState(JSON.parse(JSON.stringify(state)), 'ru').state;
    expect(restored).toEqual(state);
  });

  it('survives damaged files: broken rows, wrong types, duplicate ids', () => {
    const damaged = {
      unifiedTags: [null, 5, 'x', [], { count: 'много', cycleSec: '2,5', mode: 'hourly', tia: { a: {} } }, { id: 'd' }, { id: 'd' }],
      unifiedConfig: { retentionDays: 'abc', dataLogs: [null, { name: 'Log' }], alarmLogs: 'none', storageSizeGb: -3 },
      comfortTags: [{ cycleSec: null }],
      comfortConfig: { dataLogs: [{}], deviceModel: 'tp9000' },
      proTags: [{ archiveType: 7 }],
      proConfig: { segmentPeriod: 'year', alarmTags: [null] },
      masterTags: [{ loggingMode: 1 }],
    };
    const { state } = migrateProjectState(damaged, 'en');
    expect(state.unifiedTags.length).toBe(3);
    expect(state.unifiedTags[0]).toMatchObject({ cycleSec: 2.5, count: 1, mode: 'cyclic' });
    expect(new Set(state.unifiedTags.map((t) => t.id)).size).toBe(3);
    [
      calculateUnified(state.unifiedTags, state.unifiedConfig, 'en').totalStorageUsedMb,
      calculateComfort(state.comfortTags, state.comfortConfig, 'en').totalStorageUsedMb,
      calculateProfessional(state.proTags, state.proConfig, 'en').totalStorageGb,
    ].forEach((value) => expect(Number.isFinite(value)).toBe(true));
  });

  it('rejects payloads without project data', () => {
    for (const payload of [null, 5, 'text', [], {}, { hello: 'world' }]) {
      expect(migrateProjectState(payload, 'en').loaded).toBe(false);
    }
    expect(migrateProjectState(null, 'en').state.unifiedTags[0].description).not.toMatch(/[А-Яа-я]/);
  });
});

describe('undo and redo', () => {
  const start = (): HistoryEnvelope =>
    projectReducer(createHistory(createDefaultProjectState('en')), {
      type: 'HYDRATE',
      state: createDefaultProjectState('en'),
    });
  const setTags = (env: HistoryEnvelope, updater: (prev: UnifiedTag[]) => UnifiedTag[], at = 0) =>
    projectReducer(env, { type: 'SET_SLICE', slice: 'unifiedTags', updater, at });
  const setCount = (env: HistoryEnvelope, count: number, at: number) =>
    setTags(env, (prev) => prev.map((t, i) => (i === 0 ? { ...t, count } : t)), at);

  it('walks through the history and marks the state for saving', () => {
    let env = start();
    expect(env.dirty).toBe(false);
    const initial = env.present.unifiedTags.length;
    env = setTags(env, (prev) => prev.slice(0, 1));
    env = { ...env, dirty: false };
    env = projectReducer(env, { type: 'UNDO' });
    expect(env.present.unifiedTags.length).toBe(initial);
    // Without this the undone state was lost after a page reload
    expect(env.dirty).toBe(true);
    env = projectReducer({ ...env, dirty: false }, { type: 'REDO' });
    expect(env.present.unifiedTags.length).toBe(1);
    expect(env.dirty).toBe(true);
  });

  it('ignores writes that change nothing, so redo survives focus and blur of a field', () => {
    let env = setTags(start(), (prev) => prev.slice(0, 1));
    env = projectReducer(env, { type: 'UNDO' });
    const same = setTags(env, (prev) => prev.map((t) => ({ ...t })));
    expect(same).toBe(env);
    expect(same.future.length).toBe(1);
  });

  it('merges typing in one field into a single step', () => {
    let env = start();
    const before = env.present.unifiedTags[0].count;
    env = setCount(env, 1, 1_000);
    env = setCount(env, 12, 1_200);
    env = setCount(env, 125, 1_400);
    expect(env.past.length).toBe(1);
    env = setCount(env, 7, 1_400 + COALESCE_WINDOW_MS + 1);
    expect(env.past.length).toBe(2);
    env = projectReducer(projectReducer(env, { type: 'UNDO' }), { type: 'UNDO' });
    expect(env.present.unifiedTags[0].count).toBe(before);
  });

  it('does not merge different fields or added rows', () => {
    let env = setCount(start(), 5, 0);
    env = setTags(env, (prev) => prev.map((t, i) => (i === 1 ? { ...t, count: 5 } : t)), 10);
    env = setTags(env, (prev) => [...prev, { ...prev[0], id: 'new' }], 20);
    env = setTags(env, (prev) => [...prev, { ...prev[0], id: 'new2' }], 30);
    expect(env.past.length).toBe(4);
  });

  it('undoes a change of several slices in one step', () => {
    let env = start();
    const before = env.present;
    env = projectReducer(env, {
      type: 'UPDATE_PROJECT',
      updater: (prev) => ({
        ...prev,
        unifiedTags: [],
        unifiedConfig: { ...prev.unifiedConfig, includeAudit: true },
      }),
    });
    expect(env.past.length).toBe(1);
    expect(projectReducer(env, { type: 'UNDO' }).present).toBe(before);
  });

  it('lets a toast undo only its own change', () => {
    let env = projectReducer(start(), {
      type: 'UPDATE_PROJECT',
      updater: (prev) => ({ ...prev, unifiedTags: [] }),
      toast: { id: 't', type: 'success', message: 'Deleted' },
    });
    const revision = env.toasts[0].revision!;
    expect(revision).toBe(env.revision);
    env = projectReducer(env, { type: 'SET_SLICE', slice: 'comfortTags', updater: [], at: 0 });
    // A newer edit exists: the old toast must not revert it
    expect(projectReducer(env, { type: 'UNDO', revision })).toBe(env);

    const nothing = projectReducer(env, {
      type: 'UPDATE_PROJECT',
      updater: (prev) => ({ ...prev }),
      toast: { id: 't2', type: 'info', message: 'No change' },
    });
    expect(nothing.toasts.at(-1)?.revision).toBeUndefined();
  });

  it('limits the depth of the history', () => {
    let env = start();
    for (let i = 0; i < MAX_HISTORY + 20; i++) env = setCount(env, i + 200, i * 10_000);
    expect(env.past.length).toBe(MAX_HISTORY);
  });
});
