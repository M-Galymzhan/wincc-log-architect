import { describe, expect, it } from 'vitest';
import { applySharedCalculation, decodeShareHash, encodeShareHash, isShareHash } from '../../src/lib/shareLink';
import { createDefaultProjectState } from '../../src/lib/projectDefaults';
import type { ActiveTab } from '../../src/lib/types';

const project = () => {
  const state = createDefaultProjectState('ru');
  state.unifiedTags[0] = { ...state.unifiedTags[0], name: 'Давление_№1', count: 77 };
  state.unifiedConfig = { ...state.unifiedConfig, retentionDays: 123 };
  state.comfortConfig = { ...state.comfortConfig, retentionDays: 45 };
  state.proConfig = { ...state.proConfig, retentionDays: 678 };
  state.masterTags[0] = { ...state.masterTags[0], name: 'Shared_Master' };
  return state;
};

describe('link to a calculation', () => {
  it.each<ActiveTab>(['unified', 'comfort', 'professional', 'master_tags'])('restores the %s tab only', async (tab) => {
    const source = project();
    const hash = await encodeShareHash(source, tab);
    expect(hash).toMatch(/^#calc=1\.[A-Za-z0-9_-]+$/);

    const shared = await decodeShareHash(hash, 'ru');
    expect(shared?.tab).toBe(tab);
    const own = createDefaultProjectState('ru');
    const merged = applySharedCalculation(own, shared!);
    const slices = {
      unified: ['unifiedTags', 'unifiedConfig'],
      comfort: ['comfortTags', 'comfortConfig'],
      professional: ['proTags', 'proConfig'],
      master_tags: ['masterTags'],
    } as const;
    for (const [name, keys] of Object.entries(slices)) {
      for (const key of keys) expect(merged[key]).toEqual(name === tab ? source[key] : own[key]);
    }
  });

  it('rejects damaged, truncated and foreign links', async () => {
    const hash = await encodeShareHash(project(), 'unified');
    for (const bad of ['', '#faq', '#calc=', '#calc=1.%%%', '#calc=1.AAAA', '#calc=2.abc', hash.slice(0, hash.length / 2)]) {
      expect(await decodeShareHash(bad, 'ru'), bad.slice(0, 20)).toBeNull();
    }
    expect(isShareHash('#main-content')).toBe(false);
  });

  it('ignores punctuation a messenger may glue to the link', async () => {
    const hash = await encodeShareHash(project(), 'unified');
    expect((await decodeShareHash(`${hash}).`, 'ru'))?.state.unifiedConfig.retentionDays).toBe(123);
  });

  it('refuses a link that unpacks into a huge text', async () => {
    const stream = new Blob([' '.repeat(20_000_000)]).stream().pipeThrough(new CompressionStream('deflate-raw'));
    const packed = Buffer.from(await new Response(stream).arrayBuffer()).toString('base64url');
    expect(await decodeShareHash(`#calc=1.${packed}`, 'ru')).toBeNull();
  });
});
