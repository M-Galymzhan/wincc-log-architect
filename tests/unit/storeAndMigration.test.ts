import { describe, it, expect } from 'vitest';
import type { ProjectState } from '../../src/lib/types';
import {
  createDefaultProjectState,
  migrateProjectState,
  CURRENT_SCHEMA_VERSION,
} from '../../src/lib/projectDefaults';
import { projectReducer } from '../../src/hooks/useProjectStore';

describe('Project Store Undo/Redo & LocalStorage Schema Migration', () => {
  it('migrates legacy v2 storage keys (sd_12g, sd_custom_x52) and fills missing defaults safely', () => {
    const legacyPayload = {
      unifiedTags: [
        { id: '1', description: 'LegacyTag', mode: 'cyclic', cycleSec: 2, entriesPerSec: 0.5, count: 5, dataType: 'Real' },
      ],
      unifiedConfig: {
        deviceType: 'ucp',
        retentionDays: 14,
        storageMedium: 'sd_12g',
        storageSizeGb: 12,
      },
      comfortConfig: {
        deviceType: 'comfort_panel',
        storageMedium: 'sd_custom_x52',
      },
    };

    const { state, loaded } = migrateProjectState(legacyPayload, 'ru');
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

  it('handles corrupted or empty payloads gracefully without crashing', () => {
    const { state, loaded } = migrateProjectState(null, 'en');
    expect(loaded).toBe(false);
    expect(state.unifiedTags.length).toBeGreaterThan(0);
    expect(state.unifiedTags[0].description).not.toMatch(/[А-Яа-я]/);
  });

  it('supports Undo and Redo history transitions cleanly', () => {
    const initial = createDefaultProjectState('en');
    let env: { past: ProjectState[]; present: ProjectState; future: ProjectState[]; hydrated: boolean } = {
      past: [],
      present: initial,
      future: [],
      hydrated: true,
    };

    env = projectReducer(env, {
      type: 'SET_UNIFIED_TAGS',
      updater: (prev) => prev.slice(0, 1),
    });
    expect(env.present.unifiedTags.length).toBe(1);
    expect(env.past.length).toBe(1);

    env = projectReducer(env, { type: 'UNDO' });
    expect(env.present.unifiedTags.length).toBe(initial.unifiedTags.length);
    expect(env.future.length).toBe(1);

    env = projectReducer(env, { type: 'REDO' });
    expect(env.present.unifiedTags.length).toBe(1);
    expect(env.future.length).toBe(0);
  });
});
