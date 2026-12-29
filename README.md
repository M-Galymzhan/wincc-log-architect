# Siemens WinCC Log & Storage Architect

Инженерный калькулятор архивов, ресурса флеш-памяти, нагрузки сети и таблиц тегов для **Siemens TIA Portal (V14-V21+)** и **SIMATIC WinCC V7/V8**.

<p align="center">
  <img src="https://img.shields.io/badge/Version-3.2.4-00646E?style=for-the-badge" alt="Version 3.2.4" />
  <img src="https://img.shields.io/badge/Next.js-16.5-black?style=for-the-badge&logo=next.js" alt="Next.js" />
  <img src="https://img.shields.io/badge/React-19.3-blue?style=for-the-badge&logo=react" alt="React" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-4-38B2AC?style=for-the-badge&logo=tailwind-css" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Tests-Vitest-047857?style=for-the-badge&logo=vitest" alt="Vitest" />
</p>

Рабочая версия: https://wincc-log-architect.vercel.app

## Возможности (v3.2.4)

### 1. WinCC Unified (Basic, Comfort MTP700-2200 и PC Runtime)
- Модели: **Unified Basic MTP400-1200** (50 тегов, 10 журналов, журнал и сегмент до 50 МБ, только USB), **Unified Comfort MTP700-2200** (5000 тегов, 50 журналов, цикл от 500 мс) и **PC Runtime**.
- Размер записи по данным Siemens: около 80 Б (32 бита), 106 Б (64 бита), 586 Б (текст), плюс накладные расходы на сегмент. Шаг сегмента SQLite 4 МБ.
- PC Runtime на **SQLite** или **Microsoft SQL Server**: размер одного `.mdf`, +25% `.ldf`, предел SQL Server Express (10 ГБ до 2022, 50 ГБ в 2025).
- Сегментов во всех журналах: рекомендация до 1000 для SQLite и до 3000 для MS SQL. Для TIA Portal V17 и старше проверяется предел 500 000 записей на журнал.

### 2. WinCC Comfort и WinCC RT Advanced
- Лимит записей на журнал **вместе со всеми сегментами**: KTP400 / KP400 10 000, TP/KP700-1200 20 000, TP/KP1500, TP1900 и TP2200 50 000, RT Advanced 500 000.
- Калькулятор показывает, сколько дней данные **реально сохранятся**, и одной кнопкой распределяет теги по нескольким журналам, если один не вмещает срок.
- Проверка 400 сегментов во всех журналах, FAT32 до 32 ГБ, файла до 4 ГБ и цикла от 1 с.

### 3. WinCC Professional и WinCC V7/V8 (Microsoft SQL Server)
- **TagLoggingFast** (цикл до 60 с, около 16 Б) и **TagLoggingSlow** (больше 60 с), тревоги до 4000 Б.
- Размер сегмента `.mdf` по периоду (день, неделя, месяц), предел SQL Server Express, рекомендация Siemens до 200 подключённых сегментов, оценка `.ldf` и IOPS.

### 4. Мастер-теги, импорт и экспорт TIA Portal
- Единая таблица тегов: сглаживание, пределы, агрегация, триггеры, проверка совместимости платформ.
- Импорт `.xlsx`, `.xls`, `.csv`. Листы `Hmi Tags` и `Logging Config` объединяются по имени тега.
- Экспорт сохраняет данные импортированных тегов: соединение, тип ПЛК, путь, масштабирование, пределы, комментарии на языке проекта.
- Поиск, фильтры, массовое редактирование, таблицы на тысячи строк, **Undo/Redo** (`Ctrl+Z` / `Ctrl+Y`).

### 5. Работа на площадке
- Весь расчёт идёт в браузере, данные никуда не отправляются.
- После первого открытия сайт работает без интернета: все вкладки, отчёт, импорт и экспорт.
- Проект хранится в браузере и выгружается в JSON.

## Откуда взяты числа

Все лимиты собраны в одном файле [`src/lib/calculator/siemensLimits.ts`](src/lib/calculator/siemensLimits.ts), у каждого указан документ. Тот же список виден на сайте в таблице «Лимиты в расчёте и их источники».

Инженерными оценками, а не данными Siemens, остаются: ресурс карт 32 ГБ и USB по классу NAND, доля записей после сглаживания, размер записи RDB/CSV, размер `.ldf`, IOPS, число тегов PC Runtime и сетевой трафик.

## Проверенный каталог носителей Siemens (MLFB)

| Артикул (MLFB) | Модель | Емкость | Применение |
| :--- | :--- | :--- | :--- |
| `6AV2181-8XP00-0AX0` | SIMATIC SD Card 2 GB | 2 ГБ | SIMATIC Comfort Panels |
| `6AV6881-0AP40-0AA0` | SIMATIC SD Card 32 GB Indoor | 32 ГБ | Unified Comfort (слот X51) |
| `6AV6881-0AQ40-0AA0` | SIMATIC SD Card 32 GB Outdoor | 32 ГБ | Unified Comfort / Outdoor (слот X51) |
| `6ES7648-0DC60-0AA0` | SIMATIC IPC USB FlashDrive 16 GB | 16 ГБ | Unified Basic / Comfort (USB X61) / IPC |

## Основные источники

- [SIOS 109782859](https://support.industry.siemens.com/cs/ww/en/view/109782859): архивирование в WinCC Unified (V17)
- [SIOS 109768002](https://support.industry.siemens.com/cs/ww/en/view/109768002): переход с Comfort на Unified (V18)
- [SIOS 109746939](https://support.industry.siemens.com/cs/ww/en/view/109746939): архивирование переменных и тревог в WinCC (TIA Portal)
- [SIOS 34473263](https://support.industry.siemens.com/cs/ww/en/view/34473263): сколько сегментов можно подключить к SQL Server
- [docs.tia.siemens.cloud](https://docs.tia.siemens.cloud): технические данные панелей Comfort, Unified Basic и Unified Comfort, Readme WinCC Unified V21
- [ANSI/ISA-18.2 / IEC 62682](https://www.isa.org/standards-and-publications/isa-standards/isa-standards-committees/isa18): управление сигнализацией

## Разработка и тестирование

Нужен Node.js 20.19 или новее.

```bash
npm install
npm run dev        # http://localhost:3000
npm run check      # линтер, типы, тесты и сборка
```

Отдельно: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`. Те же проверки запускает GitHub Actions на каждый push и pull request.

Проверка в браузере (нужен Python с Playwright, сервер должен быть запущен):

```bash
npm run build && npm start
python scripts/e2e_audit.py
```

## История версий

- **v3.2.4** (2026-12-29): Старые английские адреса вида `/?lang=en`, которые ещё показывают поисковики, открывают английскую версию, а не русскую.
- **v3.2.3** (2026-12-29): Экспорт для панелей Comfort проверен импортом в TIA Portal V19 (TP700 Comfort). Исправлены режим опроса, тип текста и кодировка чисел с плавающей точкой: раньше TIA теряла цикл тега, а текстовый тег становился `Real`.
- **v3.2.2** (2026-12-29): Экспорт для WinCC Unified проверен импортом в TIA Portal V19. Исправлены режим опроса, тип текста, длина и таблица тегов: раньше TIA создавала теги без типа, цикла, пределов и комментариев. Соединение по умолчанию не указано: без него теги экспортируются как внутренние, имя вписывают точно как в проекте.
- **v3.2.1** (2026-12-29): Тема не сбрасывается при смене языка. На экранах 1024-1279 px итоги перенесены в нижнюю панель, поля таблиц и журналов читаются на любой ширине. Экспорт TIA указывает соединение только тегам с тегом ПЛК. Окна не сдвигают страницу и не закрываются уведомлениями, описания стартового проекта следуют за языком. Возвращена кнопка «Угостить меня кофе».
- **v3.2.0** (2026-12-29): Лимиты и размеры записей сверены с документацией Siemens V17-V21. Comfort: лимит действует на журнал вместе с сегментами, показан реальный срок хранения, добавлены панели 15-22" и разделение тегов на журналы. Unified: 80/106/586 Б на запись вместо 50 Б, проверки Basic 50 МБ и V17, SQL Server 2025 Express. Импорт и экспорт TIA без потери соединений, типов и параметров архивации. Undo/Redo переживает перезагрузку, правка поля даёт один шаг, повреждённый JSON больше не ломает страницу. Отчёт печатается отдельно от страницы и тёмным по белому. Полная работа без интернета, шрифты внутри проекта, CSP, правильный язык страницы в HTML, CI и лицензия.
- **v3.1.0** (2026-12-03): Пожурнальная спецификация параметров TIA Portal (`Макс. сегмент`, `Макс. журнал`, формат `d.hh:mm:ss`, копирование в 1 клик) для каждого Data / Alarm / Event / Audit лога на вкладках Unified и Comfort; выбор фокуса KPI-рейла по конкретному журналу; ввод длительности сегмента в днях или часах (`дн / ч`) с пресетами и автоподбором `Auto-tune`; исправление наследования глобальной глубины/сегмента журналами и кнопка сброса к глобальным; обратный расчет «поместится ~N дн»; вклад в МБ/зап/с по каждой строке таблицы тегов; путь монтирования X51/X61; настройка `Connection` и раскрытия `Qty (xN)` при экспорте XLSX; массовое добавление и инлайн-редактирование в Мастер-тегах; кнопка сброса проекта с подтверждением и Undo.
- **v3.0.0** (2026-12-02): Полный редизайн Swiss/CAD Workbench с прилипающей панелью KPI и нативными SVG-графиками; поддержка MS SQL Server для Unified PC RT и выбор моделей панелей Unified Basic / Comfort / KTP400 / RT Advanced; поиск, фильтры, массовое редактирование, виртуализация таблиц и Undo/Redo; 10 статических SSR-маршрутов `/ru/...` и `/en/...`; оффлайн PWA Service Worker; переход на Vitest и очистка каталога MLFB/SIOS.
- **v2.18.0** (2026-09-24): Расширенная SEO-структура, `llms.txt`, `llms-full.txt`, маршруты вкладок и проверка ISA-18.2.

## Лицензия

MIT, см. [LICENSE](LICENSE). Проект является независимым инженерным инструментом и не аффилирован с Siemens AG.
