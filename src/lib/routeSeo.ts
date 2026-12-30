import { APP_VERSION } from './version';
import type { Metadata } from 'next';
import { ActiveTab, Language } from './types';
import type { RouteFaqItem } from '../components/SeoFaqSection';

export const SITE_URL = 'https://wincc-log-architect.vercel.app';


export interface RouteSeoConfig {
  tab: ActiveTab;
  segment: '' | 'unified' | 'comfort' | 'professional' | 'master-tags';
  title: string;
  description: string;
  h1: string;
  subheading: string;
  guideHeading: string;
  guideIntro: string;
  breadcrumbName: string;
  faq: RouteFaqItem[];
}

const ROUTE_DATA: Record<Language, Record<ActiveTab | 'home', RouteSeoConfig>> = {
  ru: {
    home: {
      tab: 'unified',
      segment: '',
      title: 'Калькулятор архивов Siemens WinCC Unified, Comfort и Pro',
      description:
        'Расчет архивов SQLite, MS SQL, RDB и CSV для TIA Portal: сегменты 4 МБ, ресурс SD-карт, нагрузка сети S7comm, ISA-18.2 и экспорт XLSX.',
      h1: 'Калькулятор архивов и памяти Siemens WinCC',
      subheading:
        'Расчет сегментов SQLite и MS SQL, износа промышленных SD-карт, лимитов панелей SIMATIC и экспорт таблиц тегов для TIA Portal.',
      guideHeading: 'Методика расчета архивов WinCC и лимиты TIA Portal',
      guideIntro:
        'Расчёт выполняется в браузере по документации Siemens (TIA Portal V17-V21) и стандарту ISA-18.2. Источник каждого лимита указан в таблице «Лимиты в расчёте».',
      breadcrumbName: 'Главная',
      faq: [
        {
          question: 'Как выбрать объем SD-карты для SIMATIC Unified Comfort?',
          answer:
            'Для круглосуточной записи SQLite в слот X51 выбирайте промышленные карты с большим ресурсом перезаписи (например, SIMATIC SD Card 32 GB Indoor 6AV6881-0AP40-0AA0) и оставляйте не менее 20% свободного объема для равномерного износа.',
        },
        {
          question: 'Почему размер сегмента WinCC Unified кратен 4 МБ?',
          answer:
            'WinCC Unified выделяет место под сегменты SQLite блоками по 4 МБ. Число сегментов во всех журналах Siemens рекомендует держать не выше 1000, для MS SQL не выше 3000.',
        },
        {
          question: 'Поддерживает ли калькулятор MS SQL Server для Unified PC Runtime?',
          answer:
            'Да. При выборе WinCC Unified PC Runtime можно переключить движок с SQLite WAL на Microsoft SQL Server и проверить размер одного сегмента .mdf на предел SQL Server Express: 10 ГБ до версии 2022 и 50 ГБ в версии 2025.',
        },
        {
          question: 'Как импортировать и экспортировать теги из TIA Portal?',
          answer:
            'Калькулятор читает выгрузки Hmi Tags в форматах .xlsx, .xls и .csv и создаёт файл .xlsx с листами Hmi Tags, Substitute Value Usage и Logging Config. Соединение, тип ПЛК, путь и масштабирование импортированных тегов сохраняются.',
        },
      ],
    },
    unified: {
      tab: 'unified',
      segment: 'unified',
      title: 'Калькулятор WinCC Unified: SQLite, MS SQL и SD-карты',
      description:
        'Расчет архивов WinCC Unified Basic, Comfort MTP700-2200 и PC Runtime: сегменты SQLite 4 МБ, MS SQL, слот X51, USB X61 и ресурс Flash.',
      h1: 'Калькулятор архивов WinCC Unified (SQLite и MS SQL)',
      subheading:
        'Проверка лимитов панелей Unified Basic (50 тегов), Unified Comfort (5 000 тегов) и Unified PC Runtime с расчетом износа NAND и сегментов.',
      guideHeading: 'Архивация в WinCC Unified: SQLite WAL, слот X51 и PC Runtime',
      guideIntro:
        'Панели SIMATIC Unified Comfort используют слот X51 для карты данных (слот X50 зарезервирован под систему), а порты USB X61-X64 поддерживают FAT32, NTFS и exFAT.',
      breadcrumbName: 'WinCC Unified',
      faq: [
        {
          question: 'В какой слот панели Unified Comfort вставляется SD-карта архивов?',
          answer:
            'Карта для Data Logs и Alarm Logs устанавливается в слот X51 (Data). Слот X50 предназначен только для системной карты SIMATIC. Панели Unified Basic (MTP400-1200) не имеют слота SD и пишут только на USB.',
        },
        {
          question: 'Какую файловую систему выбрать для USB-накопителя в порту X61?',
          answer:
            'На панелях Unified Comfort порты USB X61-X64 поддерживают FAT32, NTFS и exFAT. Для надежной круглосуточной записи SQLite рекомендуется NTFS и промышленный накопитель с защитой от потери питания (PLP).',
        },
        {
          question: 'Сколько записей в секунду выдерживает SQLite в Unified Comfort?',
          answer:
            'Siemens советует переходить на Microsoft SQL Server, когда меняется больше 500 значений в секунду. Калькулятор предупреждает уже с 300 записей в секунду, чтобы остался запас.',
        },
        {
          question: 'Какие ограничения действуют на число журналов и сегментов Unified?',
          answer:
            'Unified Comfort: до 5000 архивных тегов и до 50 журналов. Unified Basic: 50 тегов, 10 журналов, журнал и сегмент до 50 МБ. Минимальный цикл 500 мс. До TIA Portal V17 в журнале было не больше 500 000 записей, с V18 это ограничение снято.',
        },
        {
          question: 'Как создать журналы и теги архивации в TIA Portal V19 без ручного ввода?',
          answer:
            'На вкладке WinCC Unified выберите «Экспорт TIA», затем «Скрипт для TIA Portal». Скрипт PowerShell через TIA Openness создаёт в открытом проекте журналы, сегменты и теги архивации из расчёта. Существующее он не меняет, при ошибке отменяет изменения и сам проект не сохраняет. Проверено в TIA Portal V19 на MTP1000 Unified Comfort.',
        },
      ],
    },
    comfort: {
      tab: 'comfort',
      segment: 'comfort',
      title: 'Калькулятор WinCC Comfort и RT Advanced: RDB, CSV, SD',
      description:
        'Расчет архивов SIMATIC Comfort KTP400, TP/KP700-2200 и WinCC RT Advanced: лимиты 10/20/50 тыс. и 500 тыс. записей на журнал, 400 сегментов, FAT32 32 ГБ.',
      h1: 'Калькулятор архивов WinCC Comfort и RT Advanced',
      subheading:
        'Сколько дней данные реально сохранятся: лимиты записей KTP400 (10 тыс.), панелей 7-12" (20 тыс.), 15-22" (50 тыс.) и RT Advanced (500 тыс.) вместе с сегментами.',
      guideHeading: 'Особенности архивирования на панелях SIMATIC Comfort (WinCE 6.0)',
      guideIntro:
        'Панели Comfort работают под управлением Windows CE 6.0, поддерживают карты SDHC до 32 ГБ (FAT32, файл до 4 ГБ) и не более 400 сегментов суммарно по всем журналам.',
      breadcrumbName: 'WinCC Comfort / Advanced',
      faq: [
        {
          question: 'Сколько записей помещается в один журнал Comfort Panel?',
          answer:
            'KTP400 и KP400: 10 000. TP/KP700-1200 и TP1500 Comfort Outdoor: 20 000. TP/KP1500, TP1900 и TP2200: 50 000. WinCC RT Advanced: 500 000. Лимит действует на журнал вместе со всеми его сегментами, поэтому сегменты не увеличивают срок хранения. Чтобы хранить дольше, разделите теги на несколько журналов или увеличьте цикл.',
        },
        {
          question: 'Что лучше выбрать для Comfort Panel: формат RDB или CSV?',
          answer:
            'Бинарный формат RDB работает быстрее, занимает меньше места на SD-карте и надежнее для отрисовки трендов на панели. CSV удобен для прямого открытия в Excel, но увеличивает нагрузку на Flash.',
        },
        {
          question: 'Почему для дискретных тревог Comfort при экспорте используется тип Word?',
          answer:
            'В WinCC Comfort и RT Advanced триггером дискретных сообщений (Discrete Alarms) выступает 16-битный тег Word/Int/UInt, а не одиночный Bool.',
        },
        {
          question: 'Какую SD-карту поддерживает панель SIMATIC Comfort?',
          answer:
            'Поддерживаются карты SDHC объемом до 32 ГБ с файловой системой FAT32 (например, промышленная SIMATIC SD Card 2 GB 6AV2181-8XP00-0AX0). Карты SDXC более 32 ГБ не распознаются.',
        },
      ],
    },
    professional: {
      tab: 'professional',
      segment: 'professional',
      title: 'Калькулятор WinCC Professional и V7/V8: MS SQL Server',
      description:
        'Расчет баз TagLoggingFast (<=60с), TagLoggingSlow (>60с), AlarmLogging, MDF/LDF, IOPS, пределов SQL Server Express 10 и 50 ГБ и 200 сегментов.',
      h1: 'Калькулятор SQL Server для WinCC Professional и V7/V8',
      subheading:
        'Расчёт размера одного сегмента .mdf, числа подключённых сегментов (рекомендация до 200), журнала транзакций .ldf и требуемых IOPS дискового массива.',
      guideHeading: 'Сегментация Microsoft SQL Server в WinCC Professional и WinCC V7/V8',
      guideIntro:
        'Теги с циклом архивации до 1 минуты (<= 60 с) попадают в бинарно сжатый архив TagLoggingFast (~16 Б/запись), а более редкие (> 60 с) в TagLoggingSlow.',
      breadcrumbName: 'WinCC Professional / V7-V8',
      faq: [
        {
          question: 'Как работает ограничение базы в SQL Server Express для WinCC?',
          answer:
            'SQL Server Express ограничивает размер одной базы: 10 ГБ до версии 2022 и 50 ГБ в версии 2025. Каждый сегмент WinCC хранится в своей базе (.mdf), поэтому предел действует на сегмент, а не на весь архив. Уменьшение периода сегмента с месяца до недели или суток снижает размер каждого .mdf.',
        },
        {
          question: 'Сколько сегментов можно держать одновременно подключенными в WinCC?',
          answer:
            'Siemens (SIOS 34473263) рекомендует не больше 200 одновременно подключённых сегментов в сумме по TagLoggingFast, TagLoggingSlow и AlarmLogging: иначе падает скорость SQL Server. Размер одного сегмента на сервере там же рекомендован до 2 ГБ. Документ написан для PCS 7.',
        },
        {
          question: 'По какому порогу WinCC разделяет теги на TagLoggingFast и TagLoggingSlow?',
          answer:
            'Циклы архивации меньше или равные 60 секундам (1 минуте) по умолчанию направляются в TagLoggingFast со сжатием (~16 байт на запись). Циклы свыше 60 секунд записываются в TagLoggingSlow.',
        },
        {
          question: 'Зачем учитывать журнал транзакций .ldf и нагрузку IOPS?',
          answer:
            'SQL Server резервирует дополнительно около 20-25% пространства под файлы транзакций .ldf. При интенсивной записи нескольких тысяч значений в секунду классический HDD RAID 1 становится узким местом, требуется SSD RAID 1 или NVMe RAID 10.',
        },
      ],
    },
    master_tags: {
      tab: 'master_tags',
      segment: 'master-tags',
      title: 'Редактор мастер-тегов TIA Portal: сглаживание и экспорт',
      description:
        'Настройка сглаживания Swinging Door, зоны нечувствительности, пределов и режимов опроса тегов TIA Portal с проверкой совместимости и экспортом XLSX.',
      h1: 'Мастер-таблица тегов архивации TIA Portal',
      subheading:
        'Единая настройка сглаживания (Swinging Door, Deadband), пределов и режимов записи с проверкой совместимости Unified, Comfort и Professional.',
      guideHeading: 'Оптимизация объема архивов через сглаживание и фильтрацию тегов',
      guideIntro:
        'Зона нечувствительности (Deadband) и Swinging Door отбрасывают точки, которые почти не меняют тренд. Калькулятор принимает долю оставшихся записей как оценку: точная зависит от шума сигнала и заданной дельты.',
      breadcrumbName: 'Мастер-теги',
      faq: [
        {
          question: 'Как алгоритм Swinging Door экономит память SD-карты и SQL?',
          answer:
            'Swinging Door записывает точку только тогда, когда отклонение тренда от линейного коридора превышает заданную дельту, либо истекает максимальное время принудительной записи.',
        },
        {
          question: 'Что происходит при переносе тегов со сглаживанием в WinCC Comfort?',
          answer:
            'Панели WinCC Comfort не поддерживают Swinging Door, фильтрацию пределов и режим On demand в свойствах тега. При переносе калькулятор показывает список несовместимых параметров и безопасно адаптирует теги.',
        },
        {
          question: 'Можно ли выгрузить таблицу мастер-тегов напрямую в TIA Portal?',
          answer:
            'Да. Кнопка экспорта формирует книгу Excel (.xlsx) с листами Hmi Tags, Substitute Value Usage и Logging Config, а также CSV с защитой кодировки UTF-8 BOM.',
        },
        {
          question: 'Учитывается ли эффект сглаживания повторно в калькуляторе Unified?',
          answer:
            'Нет. Доля записей после сглаживания и пределов применяется один раз. Минимальный и максимальный интервал учитываются отдельно: первый ограничивает частоту сверху, второй задаёт обязательную запись.',
        },
      ],
    },
  },
  en: {
    home: {
      tab: 'unified',
      segment: '',
      title: 'Siemens WinCC Unified, Comfort & Pro Archive Calculator',
      description:
        'Size SQLite, MS SQL, RDB, and CSV archives for TIA Portal: 4 MB segments, industrial SD wear, S7comm network load, ISA-18.2, and XLSX export.',
      h1: 'Siemens WinCC Log & Storage Architect',
      subheading:
        'Calculate SQLite and MS SQL archive footprints, industrial SD card endurance, SIMATIC panel limits, and export TIA Portal tag tables.',
      guideHeading: 'WinCC Archive Sizing Methodology & TIA Portal Limits',
      guideIntro:
        'All calculations run in your browser and follow the Siemens documentation (TIA Portal V17-V21) and ANSI/ISA-18.2. The source of every limit is listed in the table "Limits used in the calculation".',
      breadcrumbName: 'Home',
      faq: [
        {
          question: 'Which SD card should I select for SIMATIC Unified Comfort logging?',
          answer:
            'Use an industrial card with high write endurance in Data Slot X51 (such as SIMATIC SD Card 32 GB Indoor 6AV6881-0AP40-0AA0) and keep at least 20% free space for wear leveling.',
        },
        {
          question: 'Why are WinCC Unified SQLite segments rounded to 4 MB increments?',
          answer:
            'WinCC Unified allocates SQLite segments in 4 MB steps. Siemens recommends at most 1,000 segments in all logs together, or 3,000 with MS SQL.',
        },
        {
          question: 'Does the calculator support MS SQL Server on WinCC Unified PC Runtime?',
          answer:
            'Yes. When WinCC Unified PC Runtime is selected, you can switch between SQLite WAL and Microsoft SQL Server and check individual .mdf segment sizes against the SQL Server Express limit: 10 GB up to version 2022 and 50 GB in version 2025.',
        },
        {
          question: 'How does TIA Portal Excel import and export work?',
          answer:
            'The workbench reads Hmi Tags exports (.xlsx, .xls, .csv) and creates a workbook with Hmi Tags, Substitute Value Usage, and Logging Config sheets. Connection, PLC type, path, and scaling of imported tags are preserved.',
        },
      ],
    },
    unified: {
      tab: 'unified',
      segment: 'unified',
      title: 'WinCC Unified Calculator: SQLite, MS SQL & SD Card Sizing',
      description:
        'Size WinCC Unified Basic, Comfort MTP700-2200, and PC Runtime logs: 4 MB SQLite segments, MS SQL .mdf/.ldf, Slot X51, USB X61, and Flash life.',
      h1: 'WinCC Unified Archive Calculator (SQLite & MS SQL)',
      subheading:
        'Validate Unified Basic (50 tags), Unified Comfort (5,000 tags), and PC Runtime logging limits with NAND endurance and segment sizing.',
      guideHeading: 'WinCC Unified Logging: SQLite WAL, Slot X51 & PC Runtime',
      guideIntro:
        'SIMATIC Unified Comfort Panels reserve Slot X50 for the system card and Slot X51 for data logs, while USB ports X61-X64 support FAT32, NTFS, and exFAT.',
      breadcrumbName: 'WinCC Unified',
      faq: [
        {
          question: 'Which SD card slot stores logs on a Unified Comfort Panel?',
          answer:
            'Install your logging card in Slot X51 (Data). Slot X50 is dedicated to the SIMATIC System Card. Unified Basic Panels (MTP400-1200) have no SD slot and log to USB only.',
        },
        {
          question: 'Which file systems work on Unified Comfort USB ports X61-X64?',
          answer:
            'USB ports X61-X64 support FAT32, NTFS, and exFAT. For 24/7 SQLite logging, NTFS on an industrial drive with Power-Loss Protection (PLP) is recommended.',
        },
        {
          question: 'What write rate can SQLite sustain on a Unified Comfort Panel?',
          answer:
            'Siemens advises Microsoft SQL Server above 500 value changes per second. The calculator warns from 300 records per second to leave a margin.',
        },
        {
          question: 'What are the tag and segment caps on Unified Comfort Panels?',
          answer:
            'Unified Comfort: up to 5,000 logging tags and 50 logs. Unified Basic: 50 tags, 10 logs, and at most 50 MB per log and segment. The shortest cycle is 500 ms. Up to TIA Portal V17 a log held at most 500,000 entries; V18 removed that limit.',
        },
        {
          question: 'How do I create logs and logging tags in TIA Portal V19 without typing them in?',
          answer:
            'On the WinCC Unified tab choose Export TIA, then TIA Portal Script. The PowerShell script uses TIA Openness to create the calculated logs, segments, and logging tags in the open project. It leaves existing objects unchanged, rolls back on an error, and does not save the project. Checked in TIA Portal V19 on MTP1000 Unified Comfort.',
        },
      ],
    },
    comfort: {
      tab: 'comfort',
      segment: 'comfort',
      title: 'WinCC Comfort & RT Advanced Calculator: RDB, CSV & SD',
      description:
        'Calculate SIMATIC Comfort KTP400, TP/KP700-2200, and WinCC RT Advanced archives: 10k/20k/50k and 500k entries per log, 400 segments in total, FAT32 32 GB SDHC.',
      h1: 'WinCC Comfort & RT Advanced Archive Calculator',
      subheading:
        'See how long data is really kept: entry limits of KTP400 (10k), 7-12" panels (20k), 15-22" panels (50k), and RT Advanced (500k), all segments included.',
      guideHeading: 'SIMATIC Comfort Panel Logging Rules (Windows CE 6.0)',
      guideIntro:
        'Comfort Panels run Windows CE 6.0, support SDHC cards up to 32 GB formatted as FAT32 (4 GB max file size), and allow up to 400 total segments across all logs.',
      breadcrumbName: 'WinCC Comfort / Advanced',
      faq: [
        {
          question: 'How many records fit into one Comfort Panel log?',
          answer:
            'KTP400 and KP400: 10,000. TP/KP700-1200 and TP1500 Comfort Outdoor: 20,000. TP/KP1500, TP1900, and TP2200: 50,000. WinCC RT Advanced: 500,000. The limit covers the log with all its segments, so more segments do not extend the retention. To keep data longer, split the tags into several logs or use a longer cycle.',
        },
        {
          question: 'Should I choose RDB or CSV on a Comfort Panel?',
          answer:
            'RDB binary logs use less storage, load trends faster on the panel, and cause lower Flash write amplification than ASCII CSV files.',
        },
        {
          question: 'Why are Comfort discrete alarm triggers exported as Word instead of Bool?',
          answer:
            'WinCC Comfort and RT Advanced require 16-bit Word, Int, or UInt trigger tags for Discrete Alarms rather than standalone Bool tags.',
        },
        {
          question: 'What is the maximum SD card size for SIMATIC Comfort Panels?',
          answer:
            'Comfort Panels accept SDHC cards up to 32 GB formatted in FAT32 (such as SIMATIC SD Card 2 GB 6AV2181-8XP00-0AX0). SDXC cards above 32 GB are not supported.',
        },
      ],
    },
    professional: {
      tab: 'professional',
      segment: 'professional',
      title: 'WinCC Professional & V7/V8 SQL Server Archive Calculator',
      description:
        'Size TagLoggingFast (<=60s), TagLoggingSlow (>60s), AlarmLogging, MDF/LDF, IOPS, SQL Server Express limits of 10 and 50 GB, and 200 segments.',
      h1: 'WinCC Professional & V7/V8 SQL Server Calculator',
      subheading:
        'Calculate single .mdf segment sizes, attached segment counts (200-segment guideline), .ldf transaction overhead, and server storage IOPS.',
      guideHeading: 'SQL Server Archive Segmentation in WinCC Professional & V7/V8',
      guideIntro:
        'Tags archived at intervals of 60 seconds or faster route to binary-compressed TagLoggingFast (~16 B/entry), while slower intervals route to TagLoggingSlow.',
      breadcrumbName: 'WinCC Professional / V7-V8',
      faq: [
        {
          question: 'How does the SQL Server Express limit apply to WinCC archives?',
          answer:
            'SQL Server Express limits the size of one database: 10 GB up to version 2022 and 50 GB in version 2025. Every WinCC segment is a database of its own (.mdf), so the limit applies to a segment, not to the whole archive. Shorter segment periods keep each .mdf smaller.',
        },
        {
          question: 'How many SQL archive segments can stay attached simultaneously?',
          answer:
            'Siemens (SIOS 34473263) recommends at most 200 attached segments in TagLoggingFast, TagLoggingSlow, and AlarmLogging together, otherwise SQL Server slows down. The same document, written for PCS 7, recommends segments of at most 2 GB on the server.',
        },
        {
          question: 'Where is the boundary between TagLoggingFast and TagLoggingSlow?',
          answer:
            'Logging cycles less than or equal to 60 seconds (1 minute) default to compressed TagLoggingFast (~16 bytes per value). Cycles above 60 seconds use TagLoggingSlow.',
        },
        {
          question: 'Why include .ldf overhead and disk IOPS in SCADA sizing?',
          answer:
            'SQL Server requires roughly 20-25% additional space for .ldf transaction logs. High write rates quickly saturate 7.2k RPM HDD RAID 1 arrays, making SSD RAID 1 or NVMe RAID 10 necessary.',
        },
      ],
    },
    master_tags: {
      tab: 'master_tags',
      segment: 'master-tags',
      title: 'TIA Portal Master Logging Tags: Smoothing & XLSX Export',
      description:
        'Configure Swinging Door smoothing, deadband, limits, and logging modes for TIA Portal tags with cross-platform compatibility checks and XLSX export.',
      h1: 'TIA Portal Master Logging Tags Editor',
      subheading:
        'Tune Swinging Door smoothing, deadband thresholds, and trigger rules once, check Unified/Comfort/Pro compatibility, and export directly to XLSX.',
      guideHeading: 'Reducing Archive Storage with Smoothing & Limit Filters',
      guideIntro:
        'Deadband and Swinging Door drop points that barely change the trend. The calculator treats the share of remaining records as an estimate: the real one depends on signal noise and the configured delta.',
      breadcrumbName: 'Master Tags',
      faq: [
        {
          question: 'How does Swinging Door compression reduce archive size?',
          answer:
            'Swinging Door stores a new data point only when the signal slope diverges beyond the configured deviation corridor or the maximum forced-log interval expires.',
        },
        {
          question: 'What happens when pushing smoothed tags to WinCC Comfort?',
          answer:
            'Comfort Panels do not support Swinging Door smoothing, limit scoping, or property-level On-demand logging. The compatibility dialog lists every affected tag before adapting.',
        },
        {
          question: 'Can I export Master Tags directly to TIA Portal without switching tabs?',
          answer:
            'Yes. Export directly to a TIA-structured .xlsx workbook (Hmi Tags, Substitute Value Usage, Logging Config) or formula-safe UTF-8 BOM CSV.',
        },
        {
          question: 'Is smoothing applied twice when tags move into WinCC Unified?',
          answer:
            'No. The share left after smoothing and limits is applied once. Minimum and maximum time are handled separately: the first caps the rate, the second forces a record.',
        },
      ],
    },
  },
};

export function getRouteSeo(lang: Language, routeKey: ActiveTab | 'home'): RouteSeoConfig {
  return ROUTE_DATA[lang][routeKey];
}

export function buildRouteMetadata(lang: Language, routeKey: ActiveTab | 'home'): Metadata {
  const cfg = getRouteSeo(lang, routeKey);
  return buildPageMetadata(lang, cfg.segment, cfg.title, cfg.description);
}

export function buildPageMetadata(lang: Language, segment: string, title: string, description: string): Metadata {
  const pathSuffix = segment ? `/${segment}` : '';
  const canonicalPath = `/${lang}${pathSuffix}`;
  const ruPath = `/ru${pathSuffix}`;
  const enPath = `/en${pathSuffix}`;

  return {
    title,
    description,
    alternates: {
      canonical: `${SITE_URL}${canonicalPath}`,
      languages: {
        ru: `${SITE_URL}${ruPath}`,
        en: `${SITE_URL}${enPath}`,
        'x-default': `${SITE_URL}${enPath}`,
      },
    },
    openGraph: {
      type: 'website',
      url: `${SITE_URL}${canonicalPath}`,
      siteName: 'WinCC Log & Storage Architect',
      title,
      description,
      locale: lang === 'ru' ? 'ru_RU' : 'en_US',
      images: [
        {
          url: `${SITE_URL}/opengraph-image`,
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [`${SITE_URL}/opengraph-image`],
    },
  };
}

export function buildRouteJsonLd(lang: Language, routeKey: ActiveTab | 'home') {
  const cfg = getRouteSeo(lang, routeKey);
  const pathSuffix = cfg.segment ? `/${cfg.segment}` : '';
  const url = `${SITE_URL}/${lang}${pathSuffix}`;
  const homeUrl = `${SITE_URL}/${lang}`;

  const breadcrumbs =
    cfg.segment === ''
      ? [
          {
            '@type': 'ListItem',
            position: 1,
            name: cfg.breadcrumbName,
            item: homeUrl,
          },
        ]
      : [
          {
            '@type': 'ListItem',
            position: 1,
            name: lang === 'ru' ? 'Главная' : 'Home',
            item: homeUrl,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: cfg.breadcrumbName,
            item: url,
          },
        ];

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebApplication',
        name: 'Siemens WinCC Log & Storage Architect',
        url,
        applicationCategory: 'UtilitiesApplication',
        operatingSystem: 'Web, Windows, Linux, macOS',
        softwareVersion: APP_VERSION,
        inLanguage: lang,
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
        },
        description: cfg.description,
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: breadcrumbs,
      },
      {
        '@type': 'FAQPage',
        mainEntity: cfg.faq.map((item) => ({
          '@type': 'Question',
          name: item.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: item.answer,
          },
        })),
      },
    ],
  };
}
