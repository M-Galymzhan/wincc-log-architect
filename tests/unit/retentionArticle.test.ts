import { describe, expect, it } from 'vitest';
import { calculateComfort, getComfortModelSpecs } from '../../src/lib/calculator/comfortEngine';
import { splitComfortTagsIntoLogs } from '../../src/lib/calculator/logSplitter';
import { calculateProfessional } from '../../src/lib/calculator/professionalEngine';
import { SOURCE_DOCUMENTS, SourceId, UNIFIED_ENTRY_BYTES } from '../../src/lib/calculator/siemensLimits';
import { calculateUnified } from '../../src/lib/calculator/unifiedEngine';
import { RETENTION_ARTICLE } from '../../src/lib/retentionArticle';
import type { ComfortTag, ProfessionalTag, UnifiedTag } from '../../src/lib/types';

const LANGS = ['ru', 'en'] as const;

function rows(lang: 'ru' | 'en', id: string): string[][] {
  const block = RETENTION_ARTICLE[lang].blocks.find((b) => b.type === 'table' && b.id === id);
  if (block?.type !== 'table') throw new Error(`No table ${id}`);
  return block.rows;
}

/** Digits of a cell, without units and thousands separators: "13,9 ч" and "13.9 h" give 13.9. */
function value(cell: string, lang: 'ru' | 'en'): number {
  const text = lang === 'ru' ? cell.replace(/(\d)\s(?=\d{3})/g, '$1').replace(',', '.') : cell.replace(/,/g, '');
  return Number(/[\d.]+/.exec(text)?.[0]);
}

const comfortTags = (cycleSec: number): ComfortTag[] => [
  { id: '1', description: 'P', mode: 'cyclic', cycleSec, count: 10, dataType: 'Real' },
];

describe('Retention article', () => {
  it('has the same structure in both languages, valid links and no Russian text in English', () => {
    const shape = (lang: 'ru' | 'en') =>
      RETENTION_ARTICLE[lang].blocks.map((b) =>
        b.type === 'table' ? `${b.id}:${b.rows.length}x${b.head.length}` : b.type === 'list' ? `list:${b.items.length}` : b.type
      );
    expect(shape('ru')).toEqual(shape('en'));
    expect(JSON.stringify(RETENTION_ARTICLE.en)).not.toMatch(/[А-Яа-яЁё]/);

    for (const lang of LANGS) {
      const { title, description, blocks } = RETENTION_ARTICLE[lang];
      expect(title.length).toBeLessThanOrEqual(65);
      expect(description.length).toBeLessThanOrEqual(160);
      const targets = [...JSON.stringify(blocks).matchAll(/\]\(([^)]+)\)/g)].map((m) => m[1]);
      expect(targets.length).toBeGreaterThan(8);
      for (const target of targets) {
        if (target.startsWith('/')) expect(['/unified', '/comfort', '/professional']).toContain(target);
        else expect(SOURCE_DOCUMENTS[target.slice(1) as SourceId]?.url, target).toMatch(/^https:/);
      }
    }
  });

  it.each(LANGS)('Comfort tables match the calculator (%s)', (lang) => {
    const models = ['ktp400_comfort', 'comfort_panel', 'comfort_panel_15_22'] as const;
    const limits = models.map((model) => getComfortModelSpecs(model, 'comfort_panel').maxRecordsPerLog);
    limits.push(getComfortModelSpecs('rt_advanced', 'rt_advanced').maxRecordsPerLog);
    expect(rows(lang, 'limits').map((row) => value(row[1], lang))).toEqual(limits);

    const unitDays = (cell: string) => (/мин|min/.test(cell) ? 1 / 1440 : /ч|h/.test(cell) ? 1 / 24 : 1);
    [1, 10, 60, 300, 600].forEach((cycleSec, r) =>
      models.forEach((deviceModel, m) => {
        const result = calculateComfort(
          comfortTags(cycleSec),
          {
            deviceType: 'comfort_panel',
            deviceModel,
            format: 'rdb',
            retentionDays: 90,
            recordsPerLog: 2000,
            logMethod: 'segmented',
            storageMediumMb: 2048,
            storageMedium: 'sd_2g',
            storageSizeGb: 2,
          },
          'en'
        );
        const cell = rows(lang, 'comfort-retention')[r][m + 1];
        const printed = value(cell, lang) * unitDays(cell);
        expect(Math.abs(printed / result.logItems[0].actualRetentionDays - 1), cell).toBeLessThan(0.03);
      })
    );

    [10, 60, 180, 300, 600].forEach((cycleSec, r) =>
      [7, 30].forEach((retentionDays, c) => {
        const split = splitComfortTagsIntoLogs({
          tags: comfortTags(cycleSec),
          retentionDays,
          maxRecordsPerLog: 20000,
          maxDataLogs: 50,
          maxTotalSegments: 400,
        });
        const cell = rows(lang, 'comfort-split')[r][c + 1];
        if (split.ok) expect(value(cell, lang)).toBe(split.dataLogs.length);
        else expect(cell).toMatch(/не поместится|does not fit/);
      })
    );
  });

  it.each(LANGS)('Unified and Professional tables match the calculator (%s)', (lang) => {
    expect(rows(lang, 'unified-entry').map((row) => value(row[1], lang))).toEqual(Object.values(UNIFIED_ENTRY_BYTES));

    const unified = (count: number, cycleSec: number, retentionDays: number, segmentHours: number) => {
      const tags: UnifiedTag[] = [
        { id: '1', description: 'P', mode: 'cyclic', cycleSec, entriesPerSec: 1 / cycleSec, count, dataType: 'Real' },
      ];
      return calculateUnified(
        tags,
        {
          deviceType: 'ucp',
          deviceModel: 'ucp_mtp1200',
          storageBackend: 'sqlite',
          retentionDays,
          segmentHours,
          perEntryBytes: 80,
          headroomPct: 30,
          includeAlarms: false,
          alarmsPerDay: 0,
          includeAudit: false,
          auditEntriesPerDay: 0,
          storageMedium: 'sd_32g_indoor',
          storageSizeGb: 32,
        },
        'en'
      );
    };
    [24, 1].forEach((hours, r) => {
      const result = unified(10, 10, 30, hours);
      expect(rows(lang, 'unified-segments')[r].slice(1).map((cell) => value(cell, lang))).toEqual([
        result.sqliteSegmentMb,
        result.totalSegments,
        result.totalStorageUsedMb,
      ]);
    });
    expect(Math.round(unified(100, 1, 30, 24).totalStorageUsedGb)).toBe(25);
    expect(Math.round(unified(100, 1, 365, 24).totalStorageUsedGb)).toBe(307);

    (['month', 'week', 'day'] as const).forEach((segmentPeriod, r) => {
      const tags: ProfessionalTag[] = [
        { id: '1', description: 'F', cycleSec: 1, count: 300, archiveType: 'fast', dataType: 'Real' },
      ];
      const result = calculateProfessional(
        tags,
        {
          sqlEdition: 'express',
          retentionDays: 90,
          segmentPeriod,
          includeAlarmLogging: false,
          alarmsPerHour: 0,
          includeAudit: false,
          auditEntriesPerDay: 0,
          databaseHeadroomPct: 25,
          storageDiskType: 'nvme_ssd',
          diskCapacityGb: 512,
        },
        'en'
      );
      const row = rows(lang, 'professional')[r];
      expect(value(row[1], lang)).toBeCloseTo(result.maxSegmentMdfGb, 1);
      expect(value(row[2], lang)).toBe(result.totalAttachedSegments);
      expect(/^(нет|no)$/.test(row[3])).toBe(result.expressLimitExceeded);
    });
  });
});
