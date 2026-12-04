# Siemens WinCC Log & Storage Architect

Инженерный калькулятор архивов, ресурса флеш-памяти, нагрузки сети и таблиц тегов для **Siemens TIA Portal (V14-V21+)** и **SIMATIC WinCC V7/V8**.

<p align="center">
  <img src="https://img.shields.io/badge/Version-3.1.0-00646E?style=for-the-badge" alt="Version 3.1.0" />
  <img src="https://img.shields.io/badge/Next.js-16.3.4-black?style=for-the-badge&logo=next.js" alt="Next.js" />
  <img src="https://img.shields.io/badge/React-19.2.8-blue?style=for-the-badge&logo=react" alt="React" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-4-38B2AC?style=for-the-badge&logo=tailwind-css" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Tests-Vitest-047857?style=for-the-badge&logo=vitest" alt="Vitest" />
</p>

## Возможности (v3.1.0)

### 1. WinCC Unified (Basic, Comfort MTP700-2200 и PC Runtime)
- Выбор конкретной аппаратной модели: **Unified Basic MTP400-1200** (лимит 50 тегов, только USB), **Unified Comfort MTP700-2200** (5 000 тегов, 50 журналов, 400 сегментов/журнал, цикл >= 500 мс) и **WinCC Unified PC Runtime**.
- Переключатель движка БД на PC Runtime: **SQLite WAL** или **Microsoft SQL Server** (расчет 1 сегмента `.mdf`, +25% `.ldf`, проверка лимита SQL Express 10 ГБ на сегмент).
- Точное моделирование сегментов SQLite с шагом 4 МБ и расчетом износа Flash от реального объема записываемых байт (WAL Write Amplification 1.5x).
- Корректная привязка слотов: **X50** (System), **X51** (Data SD, NTFS/FAT32), **USB X61-X64** (FAT32/NTFS/exFAT).

### 2. WinCC Comfort и WinCC RT Advanced
- Лимиты записей по моделям: **KTP400 Comfort** (10 000 зап./файл), **TP/KP700-2200 Comfort** (50 000 зап./файл), **WinCC RT Advanced PC** (500 000 зап./файл).
- Проверка общего лимита **400 сегментов** суммарно по всем журналам, ограничения **FAT32 <= 32 ГБ** и макс. размера файла 4 ГБ, а также фактической глубины кольцевого архива.

### 3. WinCC Professional и WinCC V7/V8 (Microsoft SQL Server)
- Разделение на **TagLoggingFast** (цикл <= 60 с, бинарное сжатие ~16 Б) и **TagLoggingSlow** (> 60 с).
- Расчет размера отдельного сегмента `.mdf` по периоду (`day` / `week` / `month`), проверка порога SQL Express 10 ГБ на сегмент и рекомендации Siemens <= 200 подключенных сегментов.
- Оценка журнала транзакций `.ldf` (+25%) и нагрузки IOPS для массивов NVMe RAID 10, SATA SSD RAID 1 и HDD RAID 1.

### 4. Мастер-теги, импорт и экспорт TIA Portal
- Единая таблица тегов со сглаживанием (**Swinging Door**, абсолютная/относительная дельта, пределы, агрегация) и проверкой совместимости платформ.
- Поиск, фильтрация, массовое редактирование выбранных строк, виртуализация больших списков (> 80 строк), история **Undo/Redo (`Ctrl+Z` / `Ctrl+Y`)**.
- Ленивый импорт `.xlsx`, `.xls` и `.csv` с выбором листа Excel, парсингом циклов EN/RU/DE и поддержкой RFC 4180 / UTF-8 / UTF-16 / Windows-1251.
- Прямой экспорт в Excel для TIA Portal (30 колонок для Unified, 27 колонок для Comfort, триггеры дискретных тревог `Word` для Comfort, лист `Logging Config`) и безопасный CSV с защитой от формульных инъекций.

## Проверенный каталог носителей Siemens (MLFB)

| Артикул (MLFB) | Модель | Емкость | Применение |
| :--- | :--- | :--- | :--- |
| `6AV2181-8XP00-0AX0` | SIMATIC SD Card 2 GB | 2 ГБ (SLC) | SIMATIC Comfort Panels |
| `6AV6881-0AP40-0AA0` | SIMATIC SD Card 32 GB Indoor | 32 ГБ | Unified Comfort (слот X51) |
| `6AV6881-0AQ40-0AA0` | SIMATIC SD Card 32 GB Outdoor | 32 ГБ | Unified Comfort / Outdoor (слот X51) |
| `6ES7648-0DC60-0AA0` | SIMATIC IPC USB FlashDrive 16 GB | 16 ГБ | Unified Basic / Comfort (USB X61) / IPC |

## Справочные источники (SIOS и стандарты)

- [SIOS 109782859](https://support.industry.siemens.com/cs/document/109782859/) — SIMATIC WinCC Unified System: Logging
- [SIOS 109828368](https://support.industry.siemens.com/cs/document/109828368/) — SIMATIC WinCC Unified V19 System Manual
- [SIOS 109746939](https://support.industry.siemens.com/cs/document/109746939/) — Logging Process Values and Alarms with WinCC (TIA Portal)
- [ANSI/ISA-18.2 / IEC 62682](https://www.isa.org/standards-and-publications/isa-standards/isa-standards-committees/isa18) — Management of Alarm Systems for the Process Industries

## Разработка и тестирование

```bash
npm install
npm run dev
npm test
npm run lint
npm run build
```

## История версий

- **v3.1.0** (2026-12-03): Пожурнальная спецификация параметров TIA Portal (`Макс. сегмент`, `Макс. журнал`, формат `d.hh:mm:ss`, копирование в 1 клик) для каждого Data / Alarm / Event / Audit лога на вкладках Unified и Comfort; выбор фокуса KPI-рейла по конкретному журналу; ввод длительности сегмента в днях или часах (`дн / ч`) с пресетами и автоподбором `Auto-tune`; исправление наследования глобальной глубины/сегмента журналами и кнопка сброса к глобальным; обратный расчет «поместится ~N дн»; вклад в МБ/зап/с по каждой строке таблицы тегов; путь монтирования X51/X61; настройка `Connection` и раскрытия `Qty (xN)` при экспорте XLSX; массовое добавление и инлайн-редактирование в Мастер-тегах; кнопка сброса проекта с подтверждением и Undo.
- **v3.0.0** (2026-12-02): Полный редизайн Swiss/CAD Workbench с прилипающей панелью KPI и нативными SVG-графиками; поддержка MS SQL Server для Unified PC RT и выбор моделей панелей Unified Basic / Comfort / KTP400 / RT Advanced; поиск, фильтры, массовое редактирование, виртуализация таблиц и Undo/Redo; 10 статических SSR-маршрутов `/ru/...` и `/en/...`; оффлайн PWA Service Worker; переход на Vitest и очистка каталога MLFB/SIOS.
- **v2.18.0** (2026-09-24): Расширенная SEO-структура, `llms.txt`, `llms-full.txt`, маршруты вкладок и проверка ISA-18.2.

## Лицензия

MIT. Проект является независимым инженерным инструментом и не аффилирован с Siemens AG.
