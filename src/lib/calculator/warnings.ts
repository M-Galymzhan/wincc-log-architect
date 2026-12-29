import type { EngineIssue, IssueSeverity, Language } from '../types';

/** Collects localized engine messages together with an explicit severity. */
export class IssueCollector {
  readonly issues: EngineIssue[] = [];

  constructor(private readonly lang: Language) {}

  private push(severity: IssueSeverity, ru: string, en: string) {
    this.issues.push({ severity, message: this.lang === 'ru' ? ru : en });
  }

  critical(ru: string, en: string) {
    this.push('critical', ru, en);
  }

  warn(ru: string, en: string) {
    this.push('warning', ru, en);
  }

  get messages(): string[] {
    return this.issues.map((issue) => issue.message);
  }
}
