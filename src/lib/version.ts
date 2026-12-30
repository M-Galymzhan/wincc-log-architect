/** Application version. Kept equal to package.json by tests/unit/i18nAndSeo.test.ts. */
export const APP_VERSION = '3.6.0';

/** Donation page of the author. */
export const SUPPORT_URL = 'https://ko-fi.com/glmm1';

const ISSUES_URL = 'https://github.com/M-Galymzhan/wincc-log-architect/issues/new';

/** A new GitHub issue with the version and the page filled in. Project data is never added. */
export function feedbackUrl(lang: 'ru' | 'en', page: string): string {
  const body =
    lang === 'ru'
      ? `**Что не так или чего не хватает:**\n\n\n**Как должно быть (если знаете, со ссылкой на документ Siemens):**\n\n\n---\nВерсия ${APP_VERSION}, страница /${lang}/${page}`
      : `**What is wrong or missing:**\n\n\n**What you expected (with a Siemens document, if you know it):**\n\n\n---\nVersion ${APP_VERSION}, page /${lang}/${page}`;
  return `${ISSUES_URL}?${new URLSearchParams({ body })}`;
}
