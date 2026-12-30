import type { Language } from './types';

export const ARTICLE_SEGMENT = 'wincc-log-retention';
export const ARTICLE_PUBLISHED = '2026-12-30';

/**
 * Inline markup of the texts: **bold**, `code`, [label](/comfort) for a page of this site in the
 * same language and [label](@comfort_v21) for a document from SOURCE_DOCUMENTS.
 */
export type ArticleBlock =
  | { type: 'h2'; id: string; text: string }
  | { type: 'p'; text: string }
  | { type: 'code'; text: string }
  | { type: 'list'; ordered?: boolean; items: string[] }
  | { type: 'table'; id: string; caption: string; head: string[]; rows: string[][] };

export interface ArticleContent {
  title: string;
  description: string;
  h1: string;
  blocks: ArticleBlock[];
}

/** Numbers of the tables are compared with the calculators in tests/unit/retentionArticle.test.ts. */
export const RETENTION_ARTICLE: Record<Language, ArticleContent> = {
  ru: {
    title: 'Сколько хранит архив WinCC: Comfort, Unified, SQL Server',
    description:
      'Почему журнал на панели Comfort хранит пять часов вместо месяца и как посчитать срок хранения и объём архива WinCC Unified и Professional.',
    h1: 'Почему архив на панели Comfort хранит пять часов вместо месяца',
    blocks: [
      {
        type: 'p',
        text: 'Обычная задача: панель TP1200 Comfort, десять аналоговых сигналов, запись раз в 10 секунд, хранить месяц. В панели карта на 2 ГБ, в журнале десять сегментов. Места с огромным запасом.',
      },
      {
        type: 'p',
        text: 'В архиве окажутся последние **5 часов 33 минуты**, а на карте будет занято меньше мегабайта.',
      },
      {
        type: 'p',
        text: 'Дело в пределе по числу записей: он действует на журнал вместе со всеми сегментами. Ниже показано, как посчитать реальный срок для Comfort, Unified и Professional, какие числа взяты из документов Siemens, а какие оценены.',
      },
      { type: 'h2', id: 'comfort', text: 'Comfort: предел считается вместе с сегментами' },
      {
        type: 'p',
        text: 'Сколько записей помещается в один журнал, указано в технических данных [Comfort Panel](@comfort_v21) и [Runtime Advanced](@rt_advanced_v20):',
      },
      {
        type: 'table',
        id: 'limits',
        caption: 'Предел записей на журнал',
        head: ['Устройство', 'Записей вместе с сегментами'],
        rows: [
          ['KTP400, KP400 Comfort', '10 000'],
          ['Comfort 7–12", TP1500 Comfort Outdoor', '20 000'],
          ['Comfort 15–22"', '50 000'],
          ['WinCC RT Advanced', '500 000'],
        ],
      },
      {
        type: 'p',
        text: 'Легко решить, что 20 000 записей относятся к одному сегменту и десять сегментов дадут 200 000. Это не так: число записей в сегменте, умноженное на число сегментов, не должно превышать предел журнала.',
      },
      {
        type: 'code',
        text: '10 тегов / 10 с = 1 запись в секунду\n1 × 86 400 = 86 400 записей в сутки\n20 000 / 86 400 × 24 ч = 5,56 часа',
      },
      {
        type: 'p',
        text: 'Один сегмент на 20 000 записей, десять по 2 000 или сорок по 500 дадут одни и те же 5,56 часа. Сегменты всё равно полезны: при заполнении удаляется один старый сегмент, а не большая часть истории.',
      },
      {
        type: 'table',
        id: 'comfort-retention',
        caption: 'Срок хранения для десяти тегов в одном журнале',
        head: ['Цикл', 'KTP400', '7–12"', '15–22"'],
        rows: [
          ['1 с', '17 мин', '33 мин', '1,4 ч'],
          ['10 с', '2,8 ч', '5,6 ч', '13,9 ч'],
          ['1 мин', '16,7 ч', '1,4 сут', '3,5 сут'],
          ['5 мин', '3,5 сут', '6,9 сут', '17,4 сут'],
          ['10 мин', '6,9 сут', '13,9 сут', '34,7 сут'],
        ],
      },
      {
        type: 'p',
        text: 'Большая карта здесь не помогает. Размер записи Siemens не публикует; при оценке 32 байта для `Real` в формате RDB 20 000 записей займут около 0,6 МБ.',
      },
      { type: 'h2', id: 'longer', text: 'Как хранить дольше на панели Comfort' },
      {
        type: 'list',
        items: [
          '**Увеличить цикл.** Для температуры подшипника или уровня в ёмкости запись раз в 10 секунд часто избыточна.',
          '**Писать по изменению.** Подходит медленным сигналам с разумной зоной нечувствительности. Без неё шумящий датчик может писать чаще, чем по циклу.',
          '**Разделить теги по журналам.** Предел действует на один журнал, а на панели 7–22" их может быть 50, на KTP400 только 10. Сегментов на все журналы вместе не больше 400.',
        ],
      },
      {
        type: 'table',
        id: 'comfort-split',
        caption: 'Сколько журналов нужно десяти тегам на панели 7–12"',
        head: ['Цикл', 'Хранить 7 суток', 'Хранить 30 суток'],
        rows: [
          ['10 с', 'не поместится', 'не поместится'],
          ['1 мин', '10', 'не поместится'],
          ['3 мин', '2', '10'],
          ['5 мин', '2', '5'],
          ['10 мин', '1', '3'],
        ],
      },
      {
        type: 'p',
        text: '«Не поместится» значит, что даже один тег в собственном журнале исчерпает предел раньше срока. Самый короткий цикл легко проверить:',
      },
      {
        type: 'code',
        text: 'цикл = срок хранения в секундах / предел записей\n2 592 000 / 20 000 ≈ 130 с',
      },
      {
        type: 'p',
        text: 'Калькулятор оставляет 2% запаса и получает 133 секунды. Если нужен месяц с десятисекундным циклом, это уже задача для Unified или ПК. Свои теги можно проверить и разделить по журналам [в калькуляторе Comfort](/comfort).',
      },
      { type: 'h2', id: 'unified', text: 'Unified: важен объём и длина сегмента' },
      {
        type: 'p',
        text: 'Начиная с V18 предела по числу записей в журнале Unified нет ([SIOS 109768002](@unified_migration_v18)). До V17 включительно он был: 500 000 записей вместе с сегментами. Дальше считаются байты, размер записи указан в [технических данных Unified Comfort](@unified_comfort_v20):',
      },
      {
        type: 'table',
        id: 'unified-entry',
        caption: 'Размер одной записи Unified',
        head: ['Тип значения', 'Размер'],
        rows: [
          ['Bool, Int, DInt, Real, LReal', 'около 80 Б'],
          ['LInt, LWord, LTime, DateTime', 'около 106 Б'],
          ['Текст', 'около 586 Б'],
        ],
      },
      {
        type: 'p',
        text: 'Один бит состояния занимает в архиве те же 80 байт, что и `Real`. А сегмент SQLite растёт шагами по 4 МБ ([SIOS 109782859](@unified_logging_v17)), поэтому слишком короткие сегменты тратят место впустую:',
      },
      {
        type: 'table',
        id: 'unified-segments',
        caption: 'Десять тегов по 10 секунд, 30 суток, запас 30%',
        head: ['Длина сегмента', 'Размер сегмента', 'Сегментов', 'Всего'],
        rows: [
          ['24 часа', '12 МБ', '30', '360 МБ'],
          ['1 час', '4 МБ', '720', '2880 МБ'],
        ],
      },
      {
        type: 'p',
        text: 'Данные те же, места нужно в восемь раз больше. Нагрузка посерьёзнее, 100 тегов `Real` раз в секунду, займёт за месяц около 25 ГБ, за год около 307 ГБ.',
      },
      {
        type: 'list',
        items: [
          '**Unified Basic:** до 50 тегов архивации и 10 журналов, журнал и сегмент не больше 50 МБ.',
          '**Минимальный цикл:** 500 мс.',
          '**Сегменты SQLite:** рекомендовано до 1000 во всех журналах.',
          '**Не меньше трёх сегментов на журнал** (совет калькулятора): при переполнении удаляется целый сегмент, и если их два, уходит половина истории.',
        ],
      },
      { type: 'p', text: 'Посчитать свои теги: [калькулятор Unified](/unified).' },
      { type: 'h2', id: 'professional', text: 'Professional и V7/V8: предел на базу, а не на архив' },
      {
        type: 'p',
        text: 'Здесь архив лежит в Microsoft SQL Server. Редакция Express ограничивает размер базы: 10 ГБ в версиях до 2022 включительно и [50 ГБ в SQL Server 2025](@mssql_2025). Но каждый сегмент архива WinCC хранится в собственной базе со своим файлом `.mdf`, поэтому всё решает период сегмента.',
      },
      {
        type: 'table',
        id: 'professional',
        caption: '300 тегов Real раз в секунду, 90 суток, запас 25%, 16 байт на запись (оценка)',
        head: ['Период сегмента', 'Размер сегмента', 'Сегментов', 'Проходит в Express до 2022'],
        rows: [
          ['Месяц', '14,5 ГБ', '3', 'нет'],
          ['Неделя', '3,4 ГБ', '13', 'да'],
          ['Сутки', '0,5 ГБ', '90', 'да'],
        ],
      },
      {
        type: 'p',
        text: 'Для PCS 7, который построен на WinCC, Siemens даёт ещё два ориентира ([SIOS 34473263](@sql_segments_200)): сегмент на сервере не больше 2 ГБ и не больше 200 подключённых сегментов по всем архивам. Недельный сегмент из примера крупнее 2 ГБ, поэтому здесь лучше суточный. При хранении год суточных сегментов будет 365, и старые придётся выгружать в резервную копию.',
      },
      { type: 'p', text: 'Посчитать свою базу: [калькулятор Professional](/professional).' },
      { type: 'h2', id: 'openness', text: 'Как перенести настройки в TIA Portal' },
      {
        type: 'p',
        text: 'Теги HMI импортируются из Excel через «HMI tags → Show all tags». Настроек архивации в этом листе нет. Журналы, сегменты и теги архивации Unified можно создать скриптом через TIA Openness. При проверке в TIA Portal V19 на MTP1000 Unified Comfort выяснилось:',
      },
      {
        type: 'list',
        items: [
          '**В новом проекте архивация выключена.** Основную базу один раз выбирают вручную в «Runtime settings → Storage system», отдельно для тегов и тревог, на том же носителе, что и журналы.',
          '**Цикл `T1min` не принимается.** Минута задаётся как `T10s` с множителем 6.',
          '**Пределы легко перепутать.** Для условия «больше» работает нижний предел, для «меньше» верхний.',
          '**Одна отклонённая настройка не даёт записать остальные** в той же транзакции: нужны откат и повтор без неё.',
          '**После импорта смотрите и журнал, и таблицу.** Сообщение «tag(s) imported» появляется и тогда, когда тип, цикл или комментарий потеряны.',
        ],
      },
      {
        type: 'p',
        text: 'Скрипт для V19 собирает [калькулятор Unified](/unified), меню «Экспорт TIA». Запускайте его на копии проекта. Загрузка в панель, TIA V18 и V21, Unified Basic и PC Runtime пока не проверены.',
      },
      { type: 'h2', id: 'summary', text: 'Коротко' },
      {
        type: 'list',
        ordered: true,
        items: [
          'На Comfort считайте записи, а не мегабайты. Сегменты срок не увеличивают.',
          'На Unified считайте мегабайты и не делайте сегменты слишком короткими.',
          'На SQL Server следите за размером одного сегмента и числом подключённых.',
          'Расчёт не заменяет проверку на вашем оборудовании.',
        ],
      },
    ],
  },
  en: {
    title: 'WinCC Log Retention: Comfort, Unified and SQL Server',
    description:
      'Why a Comfort Panel log keeps five hours instead of a month, and how to calculate the retention and size of WinCC Unified and Professional logs.',
    h1: 'Why a Comfort Panel log keeps five hours instead of a month',
    blocks: [
      {
        type: 'p',
        text: 'A common task: a TP1200 Comfort, ten analog signals, one record every 10 seconds, one month of history. The panel has a 2 GB card and the log has ten segments. Plenty of space.',
      },
      {
        type: 'p',
        text: 'The log will hold the last **5 hours 33 minutes**, and less than one megabyte of the card will be used.',
      },
      {
        type: 'p',
        text: 'The reason is the limit on the number of entries: it covers the log with all its segments. This page shows how to calculate the real retention for Comfort, Unified and Professional, which numbers come from Siemens documents and which are estimates.',
      },
      { type: 'h2', id: 'comfort', text: 'Comfort: the limit includes all segments' },
      {
        type: 'p',
        text: 'The number of entries per log is listed in the performance features of the [Comfort Panels](@comfort_v21) and [Runtime Advanced](@rt_advanced_v20):',
      },
      {
        type: 'table',
        id: 'limits',
        caption: 'Entry limit per log',
        head: ['Device', 'Entries including segments'],
        rows: [
          ['KTP400, KP400 Comfort', '10,000'],
          ['Comfort 7-12", TP1500 Comfort Outdoor', '20,000'],
          ['Comfort 15-22"', '50,000'],
          ['WinCC RT Advanced', '500,000'],
        ],
      },
      {
        type: 'p',
        text: 'It is easy to assume that 20,000 entries apply to one segment and that ten segments give 200,000. They do not: entries per segment multiplied by the number of segments must stay within the limit of the log.',
      },
      {
        type: 'code',
        text: '10 tags / 10 s = 1 entry per second\n1 × 86,400 = 86,400 entries per day\n20,000 / 86,400 × 24 h = 5.56 hours',
      },
      {
        type: 'p',
        text: 'One segment of 20,000 entries, ten of 2,000 or forty of 500 all give the same 5.56 hours. Segments are still useful: when the log is full, one old segment is deleted instead of most of the history.',
      },
      {
        type: 'table',
        id: 'comfort-retention',
        caption: 'Retention of ten tags in one log',
        head: ['Cycle', 'KTP400', '7-12"', '15-22"'],
        rows: [
          ['1 s', '17 min', '33 min', '1.4 h'],
          ['10 s', '2.8 h', '5.6 h', '13.9 h'],
          ['1 min', '16.7 h', '1.4 days', '3.5 days'],
          ['5 min', '3.5 days', '6.9 days', '17.4 days'],
          ['10 min', '6.9 days', '13.9 days', '34.7 days'],
        ],
      },
      {
        type: 'p',
        text: 'A larger card does not help. Siemens does not publish the entry size; with an estimate of 32 bytes for a `Real` in RDB format, 20,000 entries take about 0.6 MB.',
      },
      { type: 'h2', id: 'longer', text: 'How to keep data longer on a Comfort Panel' },
      {
        type: 'list',
        items: [
          '**Use a longer cycle.** For a bearing temperature or a tank level, one record every 10 seconds is often more than needed.',
          '**Log on change.** This suits slow signals with a sensible deadband. Without one, a noisy sensor may write more often than a cycle would.',
          '**Split the tags into several logs.** The limit applies to one log, and a 7-22" panel allows 50 of them (a KTP400 only 10). All logs together may have up to 400 segments.',
        ],
      },
      {
        type: 'table',
        id: 'comfort-split',
        caption: 'Logs needed for ten tags on a 7-12" panel',
        head: ['Cycle', 'Keep 7 days', 'Keep 30 days'],
        rows: [
          ['10 s', 'does not fit', 'does not fit'],
          ['1 min', '10', 'does not fit'],
          ['3 min', '2', '10'],
          ['5 min', '2', '5'],
          ['10 min', '1', '3'],
        ],
      },
      {
        type: 'p',
        text: '"Does not fit" means that even a single tag in its own log reaches the limit too early. The shortest possible cycle is easy to check:',
      },
      {
        type: 'code',
        text: 'cycle = retention in seconds / entry limit\n2,592,000 / 20,000 ≈ 130 s',
      },
      {
        type: 'p',
        text: 'The calculator keeps a 2% reserve and arrives at 133 seconds. A month of history at a 10-second cycle is a job for Unified or a PC. Check your own tags and split them into logs [in the Comfort calculator](/comfort).',
      },
      { type: 'h2', id: 'unified', text: 'Unified: size and segment length matter' },
      {
        type: 'p',
        text: 'Since V18 a Unified log has no limit on the number of entries ([SIOS 109768002](@unified_migration_v18)). Up to V17 the limit was 500,000 entries including segments. What counts now is bytes, and the entry size is given in the [performance features of Unified Comfort](@unified_comfort_v20):',
      },
      {
        type: 'table',
        id: 'unified-entry',
        caption: 'Size of one Unified entry',
        head: ['Value type', 'Size'],
        rows: [
          ['Bool, Int, DInt, Real, LReal', 'about 80 B'],
          ['LInt, LWord, LTime, DateTime', 'about 106 B'],
          ['Text', 'about 586 B'],
        ],
      },
      {
        type: 'p',
        text: 'A single status bit takes the same 80 bytes as a `Real`. An SQLite segment grows in steps of 4 MB ([SIOS 109782859](@unified_logging_v17)), so segments that are too short waste space:',
      },
      {
        type: 'table',
        id: 'unified-segments',
        caption: 'Ten tags every 10 seconds, 30 days, 30% reserve',
        head: ['Segment length', 'Segment size', 'Segments', 'Total'],
        rows: [
          ['24 hours', '12 MB', '30', '360 MB'],
          ['1 hour', '4 MB', '720', '2880 MB'],
        ],
      },
      {
        type: 'p',
        text: 'The data is the same, but it needs eight times the space. A heavier load of 100 `Real` tags every second takes about 25 GB per month and about 307 GB per year.',
      },
      {
        type: 'list',
        items: [
          '**Unified Basic:** up to 50 logging tags and 10 logs, at most 50 MB per log and segment.',
          '**Shortest cycle:** 500 ms.',
          '**SQLite segments:** up to 1,000 recommended in all logs.',
          '**At least three segments per log** (advice of the calculator): a full log deletes a whole segment, and with two of them half of the history is gone.',
        ],
      },
      { type: 'p', text: 'Calculate your own tags: [Unified calculator](/unified).' },
      { type: 'h2', id: 'professional', text: 'Professional and V7/V8: the limit is per database, not per archive' },
      {
        type: 'p',
        text: 'Here the archive is stored in Microsoft SQL Server. The Express edition limits the size of a database: 10 GB up to version 2022 and [50 GB in SQL Server 2025](@mssql_2025). However, every WinCC archive segment is a database of its own with its own `.mdf` file, so the segment period decides.',
      },
      {
        type: 'table',
        id: 'professional',
        caption: '300 Real tags every second, 90 days, 25% reserve, 16 bytes per entry (estimate)',
        head: ['Segment period', 'Segment size', 'Segments', 'Fits Express up to 2022'],
        rows: [
          ['Month', '14.5 GB', '3', 'no'],
          ['Week', '3.4 GB', '13', 'yes'],
          ['Day', '0.5 GB', '90', 'yes'],
        ],
      },
      {
        type: 'p',
        text: 'For PCS 7, which is built on WinCC, Siemens gives two more guidelines ([SIOS 34473263](@sql_segments_200)): a segment on the server of no more than 2 GB and no more than 200 attached segments in all archives. The weekly segment in the example is larger than 2 GB, so a daily one is better here. A full year would mean 365 daily segments, and the old ones have to be moved to a backup.',
      },
      { type: 'p', text: 'Calculate your own database: [Professional calculator](/professional).' },
      { type: 'h2', id: 'openness', text: 'How to bring the settings into TIA Portal' },
      {
        type: 'p',
        text: 'HMI tags are imported from Excel through "HMI tags → Show all tags". That sheet has no logging settings. For Unified, a TIA Openness script can create the logs, segments and logging tags. A test in TIA Portal V19 with an MTP1000 Unified Comfort showed:',
      },
      {
        type: 'list',
        items: [
          '**Logging is off in a new project.** The main database is selected once by hand in "Runtime settings → Storage system", separately for tags and alarms, on the same medium as the logs.',
          '**The cycle `T1min` is rejected.** One minute is entered as `T10s` with a factor of 6.',
          '**The limits are easy to mix up.** The condition "greater" uses the low limit, "less" uses the high limit.',
          '**One rejected setting blocks all the others** in the same transaction: roll back and repeat without it.',
          '**After an import, check both the log and the table.** The message "tag(s) imported" appears even when the type, cycle or comment is lost.',
        ],
      },
      {
        type: 'p',
        text: 'The [Unified calculator](/unified) creates the script for V19 in the "Export TIA" menu. Run it on a copy of the project. Download to a panel, TIA V18 and V21, Unified Basic and PC Runtime have not been tested yet.',
      },
      { type: 'h2', id: 'summary', text: 'In short' },
      {
        type: 'list',
        ordered: true,
        items: [
          'On Comfort, count entries, not megabytes. Segments do not extend the retention.',
          'On Unified, count megabytes and do not make segments too short.',
          'On SQL Server, watch the size of one segment and the number of attached segments.',
          'A calculation does not replace a test on your own equipment.',
        ],
      },
    ],
  },
};
