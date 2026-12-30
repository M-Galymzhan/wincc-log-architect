import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { translations, formatPlural } from '../../src/lib/i18n';
import { buildRouteMetadata, buildRouteJsonLd, getRouteSeo } from '../../src/lib/routeSeo';
import { APP_VERSION } from '../../src/lib/version';
import { LIMIT_REFERENCES, SOURCE_DOCUMENTS } from '../../src/lib/calculator/siemensLimits';

const CYRILLIC_RE = /[А-Яа-яЁё]/;
/** Document numbers that could not be confirmed, a slot that does not exist, and withdrawn limits. */
const BANNED_RE = /109772222|109810540|109828368|X52|10k\/50k|400 (?:сегментов|segments) (?:на|per) /;

describe('i18n & SEO Route Integrity ', () => {
  it('has 1:1 key parity between RU and EN and zero Cyrillic leaks in EN', () => {
    const ruKeys = Object.keys(translations.ru).sort();
    const enKeys = Object.keys(translations.en).sort();
    expect(ruKeys).toEqual(enKeys);

    for (const [key, value] of Object.entries(translations.en)) {
      expect(CYRILLIC_RE.test(value), `Cyrillic leak in en.${key}: ${value}`).toBe(false);
      expect(BANNED_RE.test(value), `Outdated ref in en.${key}: ${value}`).toBe(false);
    }

    for (const [key, value] of Object.entries(translations.ru)) {
      expect(BANNED_RE.test(value), `Outdated ref in ru.${key}: ${value}`).toBe(false);
    }
  });

  it('formats Russian and English plurals accurately', () => {
    expect(formatPlural(1, 'ru', ['год', 'года', 'лет'], ['yr', 'yrs'])).toBe('1 год');
    expect(formatPlural(2, 'ru', ['год', 'года', 'лет'], ['yr', 'yrs'])).toBe('2 года');
    expect(formatPlural(5, 'ru', ['год', 'года', 'лет'], ['yr', 'yrs'])).toBe('5 лет');
    expect(formatPlural(21, 'ru', ['день', 'дня', 'дней'], ['day', 'days'])).toBe('21 день');
    expect(formatPlural(1, 'en', ['тег', 'тега', 'тегов'], ['tag', 'tags'])).toBe('1 tag');
    expect(formatPlural(5, 'en', ['тег', 'тега', 'тегов'], ['tag', 'tags'])).toBe('5 tags');
  });

  it('generates clean, localized, non-duplicate SEO metadata and JSON-LD for all 10 routes', () => {
    const routeKeys = ['home', 'unified', 'comfort', 'professional', 'master_tags'] as const;
    const langs = ['ru', 'en'] as const;

    for (const lang of langs) {
      for (const routeKey of routeKeys) {
        const cfg = getRouteSeo(lang, routeKey);
        const meta = buildRouteMetadata(lang, routeKey);
        const ld = buildRouteJsonLd(lang, routeKey);

        expect(cfg.title.length).toBeGreaterThanOrEqual(35);
        expect(cfg.title.length).toBeLessThanOrEqual(65);
        expect(cfg.faq.length).toBeGreaterThanOrEqual(4);
        expect(meta.alternates?.languages?.ru).toContain('/ru');
        expect(meta.alternates?.languages?.en).toContain('/en');
        expect(ld['@graph'].length).toBe(3);

        if (lang === 'en') {
          expect(CYRILLIC_RE.test(cfg.title)).toBe(false);
          expect(CYRILLIC_RE.test(cfg.h1)).toBe(false);
          cfg.faq.forEach((f) => {
            expect(CYRILLIC_RE.test(f.question)).toBe(false);
            expect(CYRILLIC_RE.test(f.answer)).toBe(false);
          });
        }
      }
    }
  });

  it('keeps withdrawn limits and unconfirmed references out of every published text', () => {
    const files = [
      'README.md',
      'PRODUCT.md',
      'public/llms.txt',
      'public/llms-full.txt',
      'src/lib/routeSeo.ts',
      'src/lib/retentionArticle.ts',
      'src/components/SeoFaqSection.tsx',
      'src/app/opengraph-image.tsx',
    ];
    files.forEach((file) => {
      expect(readFileSync(join(process.cwd(), file), 'utf8'), file).not.toMatch(BANNED_RE);
    });
  });

  it('names a source for every limit, with a link unless it is an estimate', () => {
    LIMIT_REFERENCES.forEach((row) => {
      const source = SOURCE_DOCUMENTS[row.source];
      expect(source, row.labelEn).toBeDefined();
      if (row.source !== 'estimate') expect(source.url).toMatch(/^https:\/\//);
      expect(CYRILLIC_RE.test(row.labelEn + row.valueEn + source.titleEn)).toBe(false);
    });
  });

  it('keeps the version equal in the application, package files and documents', () => {
    const read = (file: string) => readFileSync(join(process.cwd(), file), 'utf8');
    expect(JSON.parse(read('package.json')).version).toBe(APP_VERSION);
    const lock = JSON.parse(read('package-lock.json'));
    expect(lock.version).toBe(APP_VERSION);
    expect(lock.packages[''].version).toBe(APP_VERSION);
    ['README.md', 'public/llms.txt', 'public/llms-full.txt'].forEach((file) =>
      expect(read(file), file).toContain(`v${APP_VERSION}`)
    );
  });
});
