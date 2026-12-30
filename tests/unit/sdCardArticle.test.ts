import { describe, expect, it } from 'vitest';
import { readFileSync } from 'fs';
import { ARTICLES } from '../../src/lib/articles';
import { realCapacityMb } from '../../src/lib/calculator/logLimitCheck';
import { SOURCE_DOCUMENTS, SourceId, TIA_DEFAULT_MAX_LOG_MB } from '../../src/lib/calculator/siemensLimits';
import { calculateUnified } from '../../src/lib/calculator/unifiedEngine';
import { createDefaultUnifiedConfig } from '../../src/lib/projectDefaults';
import type { UnifiedConfig, UnifiedTag } from '../../src/lib/types';

const LANGS = ['ru', 'en'] as const;
const { content } = ARTICLES.sdCard;

function rows(lang: 'ru' | 'en', id: string): string[][] {
  const block = content[lang].blocks.find((b) => b.type === 'table' && b.id === id);
  if (block?.type !== 'table') throw new Error(`No table ${id}`);
  return block.rows;
}
const value = (cell: string, lang: 'ru' | 'en') =>
  Number(lang === 'ru' ? cell.replace(/\s/g, '').replace(',', '.') : cell.replace(/,/g, ''));
const isYes = (cell: string) => cell === 'да' || cell === 'yes';
const run = (patch: Partial<UnifiedConfig>, tags: UnifiedTag[] = []) =>
  calculateUnified(tags, { ...createDefaultUnifiedConfig(), alarmLogs: [], alarmTags: [], ...patch });
const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');

describe('Article about a full SD-X51 card', () => {
  it('has the same structure in both languages and valid links', () => {
    const shape = (lang: 'ru' | 'en') =>
      content[lang].blocks.map((b) =>
        b.type === 'table' ? `${b.id}:${b.rows.length}x${b.head.length}` : b.type === 'list' ? `list:${b.items.length}` : b.type
      );
    expect(shape('ru')).toEqual(shape('en'));
    expect(JSON.stringify(content.en)).not.toMatch(/[А-Яа-яЁё]/);
    const pages = ['/unified', '/comfort', '/professional', ...Object.values(ARTICLES).map((a) => `/${a.segment}`)];
    for (const lang of LANGS) {
      const { title, description, blocks } = content[lang];
      expect(title.length).toBeLessThanOrEqual(65);
      expect(description.length).toBeLessThanOrEqual(160);
      for (const [, target] of JSON.stringify(blocks).matchAll(/\]\(([^)]+)\)/g)) {
        if (target.startsWith('/')) expect(pages).toContain(target);
        else expect(SOURCE_DOCUMENTS[target.slice(1) as SourceId]?.url, target).toMatch(/^https:/);
      }
    }
  });

  it('names buttons and sections that exist in the calculator', () => {
    const ui =
      read('src/components/workbench/StorageMediumSection.tsx') + read('src/components/tabs/UnifiedTab.tsx');
    const names = {
      ru: ['Носитель архива и ресурс памяти', 'Проверить, заполнится ли носитель', 'Подобрать под срок'],
      en: ['Storage Medium & Flash Endurance', 'Check if the medium will fill up', 'Find settings for a retention'],
    };
    for (const lang of LANGS) {
      for (const name of names[lang]) {
        expect(ui).toContain(name);
        expect(JSON.stringify(content[lang].blocks)).toContain(name);
      }
    }
  });

  it.each(LANGS)('tables match the calculator (%s)', (lang) => {
    for (const [count, total, small, large] of rows(lang, 'fit')) {
      const sum = Number(count) * TIA_DEFAULT_MAX_LOG_MB;
      expect(value(total, lang)).toBe(sum);
      expect(isYes(small)).toBe(sum <= realCapacityMb(2));
      expect(isYes(large)).toBe(sum <= realCapacityMb(32));
    }
    [24, 168, 720].forEach((segmentHours, r) => {
      const log = run({
        retentionDays: 90,
        segmentHours,
        alarmLogs: [{ id: 'a', name: 'A', entriesPerDay: 1000, enabled: true }],
      }).logItems.find((item) => item.id === 'a')!;
      expect(rows(lang, 'alarm-segments')[r].slice(1).map(Number)).toEqual([
        log.sqliteSegmentMb,
        log.totalSegments,
        log.totalLogMb,
      ]);
    });
    [1, 5, 10, 60].forEach((cycleSec, r) => {
      const { totalStorageUsedGb, totalStorageUsedMb } = run({ retentionDays: 30, segmentHours: 24 }, [
        { id: '1', description: '', mode: 'cyclic', cycleSec, entriesPerSec: 1 / cycleSec, count: 100, dataType: 'Real' },
      ]);
      const [, size, small, large] = rows(lang, 'tags')[r];
      expect(value(size, lang)).toBeCloseTo(totalStorageUsedGb, 1);
      expect(isYes(small)).toBe(totalStorageUsedMb <= realCapacityMb(2));
      expect(isYes(large)).toBe(totalStorageUsedMb <= realCapacityMb(32));
    });
  });

  it('registers every article for offline use, redirects and AI readers', () => {
    for (const { segment } of Object.values(ARTICLES)) {
      expect(read('public/sw.js')).toContain(`'/${segment}'`);
      expect(read('next.config.ts')).toContain(`'/${segment}'`);
      expect(read('public/llms.txt')).toContain(`/en/${segment}`);
    }
  });
});
