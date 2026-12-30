import { describe, expect, it } from 'vitest';
import { createDefaultProjectState, migrateProjectState } from '../../src/lib/projectDefaults';
import { isStarterList, withoutStarterAlarms } from '../../src/lib/starterExample';

describe('starter example', () => {
  const starter = createDefaultProjectState('ru');

  it('is recognised after it has been saved and loaded', () => {
    const { state } = migrateProjectState(JSON.parse(JSON.stringify(starter)), 'ru');
    expect(isStarterList(state.unifiedTags, starter.unifiedTags)).toBe(true);
    expect(isStarterList(state.comfortTags, starter.comfortTags)).toBe(true);
    expect(isStarterList(state.proTags, starter.proTags)).toBe(true);
    expect(isStarterList(state.masterTags, starter.masterTags)).toBe(true);
    expect(withoutStarterAlarms(state.unifiedConfig, starter.unifiedConfig).alarmTags).toEqual([]);
  });

  it('is no longer an example after any change', () => {
    const [first, ...rest] = starter.unifiedTags;
    expect(isStarterList([{ ...first, count: 11 }, ...rest], starter.unifiedTags)).toBe(false);
    expect(isStarterList(rest, starter.unifiedTags)).toBe(false);
    expect(isStarterList([], starter.unifiedTags)).toBe(false);
  });

  it('keeps alarms the user has changed', () => {
    const own = { ...starter.unifiedConfig, alarmTags: starter.unifiedConfig.alarmTags!.slice(1) };
    expect(withoutStarterAlarms(own, starter.unifiedConfig)).toBe(own);
  });
});
