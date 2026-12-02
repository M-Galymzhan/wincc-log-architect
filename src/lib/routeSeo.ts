import type { Metadata } from 'next';
import { ActiveTab, Language } from './types';
import type { RouteFaqItem } from '../components/SeoFaqSection';

export const SITE_URL = 'https://wincc-log-architect.vercel.app';
export const APP_VERSION = '3.0.0';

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
        'Расчет выполняется локально в браузере по справочным данным Siemens SIOS 109782859, 109828368, 109746939 и стандарту сигнализации ISA-18.2.',
      breadcrumbName: 'Главная',
      faq: [
        {
          question: 'Как выбрать объем SD-карты для SIMATIC Unified Comfort?',
          answer:
            'Для круглосуточной записи SQLite в слот X51 выбирайте промышленные карты с SLC или pSLC NAND (например, SIMATIC SD Card 32 GB Indoor 6AV6881-0AP40-0AA0) и оставляйте не менее 20% свободного объема для равномерного износа.',
        },
        {
          question: 'Почему размер сегмента WinCC Unified кратен 4 МБ?',
          answer:
            'Движок логирования WinCC Unified выделяет место под файлы сегментов SQLite блоками с шагом 4 МБ, а число сегментов в одном журнале ограничено 400 файлами.',
        },
        {
          question: 'Поддерживает ли калькулятор MS SQL Server для Unified PC Runtime?',
          answer:
            'Да. При выборе WinCC Unified PC Runtime можно переключить движок с SQLite WAL на Microsoft SQL Server и проверить размер одного сегмента .mdf на лимит SQL Server Express 10 ГБ.',
        },
        {
          question: 'Как импортировать и экспортировать теги из TIA Portal?',
          answer:
            'Калькулятор читает стандартные выгрузки Hmi Tags в форматах .xlsx, .xls и .csv, а также формирует готовый файл .xlsx с листами Hmi Tags, Substitute Value Usage и Logging Config.',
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
            'Для стабильной работы SQLite на панели рекомендуется держать нагрузку до 300 записей в секунду и не превышать 500 записей в секунду. При большей нагрузке используйте PC Runtime с MS SQL Server.',
        },
        {
          question: 'Какие ограничения действуют на число журналов и сегментов Unified?',
          answer:
            'Для Unified Comfort лимит составляет до 5 000 архивных тегов, до 50 журналов и не более 400 сегментов на один журнал. Минимальный цикл циклического логирования на панели равен 500 мс.',
        },
      ],
    },
    comfort: {
      tab: 'comfort',
      segment: 'comfort',
      title: 'Калькулятор WinCC Comfort и RT Advanced: RDB, CSV, SD',
      description:
        'Расчет архивов SIMATIC Comfort KTP400, TP/KP700-2200 и WinCC RT Advanced: лимиты 10k/50k/500k записей, 400 сегментов, FAT32 32 ГБ.',
      h1: 'Калькулятор архивов WinCC Comfort и RT Advanced',
      subheading:
        'Расчет числа файлов RDB/CSV, реальной глубины кольцевого архива, лимитов записей KTP400 (10k), Comfort (50k) и RT Advanced (500k).',
      guideHeading: 'Особенности архивирования на панелях SIMATIC Comfort (WinCE 6.0)',
      guideIntro:
        'Панели Comfort работают под управлением Windows CE 6.0, поддерживают карты SDHC до 32 ГБ (FAT32, файл до 4 ГБ) и не более 400 сегментов суммарно по всем журналам.',
      breadcrumbName: 'WinCC Comfort / Advanced',
      faq: [
        {
          question: 'Сколько записей помещается в один файл журнала Comfort Panel?',
          answer:
            'На KTP400 Comfort лимит составляет 10 000 записей на файл, на панелях TP/KP700-2200 Comfort до 50 000 записей, а на ПК-станции WinCC RT Advanced до 500 000 записей на один журнал.',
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
            'Поддерживаются карты SDHC объемом до 32 ГБ с файловой системой FAT32 (например, промышленная SIMATIC SD Card 2 GB 6AV2181-8XP00-0AX0 с SLC NAND). Карты SDXC более 32 ГБ не распознаются.',
        },
      ],
    },
    professional: {
      tab: 'professional',
      segment: 'professional',
      title: 'Калькулятор WinCC Professional и V7/V8: MS SQL Server',
      description:
        'Расчет баз TagLoggingFast (<=60с), TagLoggingSlow (>60с), AlarmLogging, MDF/LDF, IOPS и лимитов SQL Server Express 10 ГБ и 200 сегментов.',
      h1: 'Калькулятор SQL Server для WinCC Professional и V7/V8',
      subheading:
        'Расчет размера одного сегмента .mdf, числа подключенных сегментов (лимит 200), журнала транзакций .ldf и требуемых IOPS дискового массива.',
      guideHeading: 'Сегментация Microsoft SQL Server в WinCC Professional и WinCC V7/V8',
      guideIntro:
        'Теги с циклом архивации до 1 минуты (<= 60 с) попадают в бинарно сжатый архив TagLoggingFast (~16 Б/запись), а более редкие (> 60 с) в TagLoggingSlow.',
      breadcrumbName: 'WinCC Professional / V7-V8',
      faq: [
        {
          question: 'Как работает ограничение 10 ГБ в SQL Server Express для WinCC?',
          answer:
            'Ограничение SQL Server Express 10 ГБ действует на каждый отдельный файл базы данных (.mdf) одного сегмента, а не на весь архив целиком. Уменьшение периода сегмента с месяца до недели или суток снижает размер каждого .mdf.',
        },
        {
          question: 'Сколько сегментов можно держать одновременно подключенными в WinCC?',
          answer:
            'Siemens рекомендует держать не более 200 одновременно подключенных сегментов суммарно по TagLoggingFast, TagLoggingSlow и AlarmLogging, чтобы не снижать скорость выборок SQL Server.',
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
        'Правильно настроенная зона нечувствительности (Deadband) и алгоритм Swinging Door сокращают число записей в базе данных на 60-85% без потери технологической точности тренда.',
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
            'Нет. Коэффициент сжатия сглаживания и пределов применяется один раз при расчете эффективной частоты записи, чтобы итоговый объем архива не занижался искусственно.',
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
        'All calculations run locally in your browser using Siemens SIOS 109782859, 109828368, 109746939 reference parameters and ANSI/ISA-18.2 alarm metrics.',
      breadcrumbName: 'Home',
      faq: [
        {
          question: 'Which SD card should I select for SIMATIC Unified Comfort logging?',
          answer:
            'Use an industrial SLC or pSLC NAND card in Data Slot X51 (such as SIMATIC SD Card 32 GB Indoor 6AV6881-0AP40-0AA0) and keep at least 20% free space for wear leveling.',
        },
        {
          question: 'Why are WinCC Unified SQLite segments rounded to 4 MB increments?',
          answer:
            'WinCC Unified allocates SQLite log segments in 4 MB steps, with a system ceiling of 400 segments per log to keep runtime query performance predictable.',
        },
        {
          question: 'Does the calculator support MS SQL Server on WinCC Unified PC Runtime?',
          answer:
            'Yes. When WinCC Unified PC Runtime is selected, you can switch between SQLite WAL and Microsoft SQL Server and check individual .mdf segment sizes against the 10 GB SQL Express limit.',
        },
        {
          question: 'How does TIA Portal Excel import and export work?',
          answer:
            'The workbench reads standard Hmi Tags exports (.xlsx, .xls, .csv) and generates an Excel workbook containing Hmi Tags, Substitute Value Usage, and Logging Config sheets.',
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
            'Keep continuous writes under 300 records/s (500 records/s ceiling) for stable SQLite WAL operation on panels. Higher workloads require Unified PC Runtime with MS SQL Server.',
        },
        {
          question: 'What are the tag and segment caps on Unified Comfort Panels?',
          answer:
            'Unified Comfort supports up to 5,000 logging tags, up to 50 logs, 400 segments per log, and a minimum cyclic logging interval of 500 ms.',
        },
      ],
    },
    comfort: {
      tab: 'comfort',
      segment: 'comfort',
      title: 'WinCC Comfort & RT Advanced Calculator: RDB, CSV & SD',
      description:
        'Calculate SIMATIC Comfort KTP400, TP/KP700-2200, and WinCC RT Advanced archives: 10k/50k/500k limits, 400 total segments, and FAT32 32 GB SDHC.',
      h1: 'WinCC Comfort & RT Advanced Archive Calculator',
      subheading:
        'Size RDB/CSV log sequences, verify effective circular retention days, and enforce KTP400 (10k), Comfort (50k), and RT Advanced (500k) limits.',
      guideHeading: 'SIMATIC Comfort Panel Logging Rules (Windows CE 6.0)',
      guideIntro:
        'Comfort Panels run Windows CE 6.0, support SDHC cards up to 32 GB formatted as FAT32 (4 GB max file size), and allow up to 400 total segments across all logs.',
      breadcrumbName: 'WinCC Comfort / Advanced',
      faq: [
        {
          question: 'How many records fit into one Comfort Panel log file?',
          answer:
            'KTP400 Comfort supports up to 10,000 records per log, TP/KP700-2200 Comfort up to 50,000 records per log, and WinCC RT Advanced PC up to 500,000 records per log.',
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
        'Size TagLoggingFast (<=60s), TagLoggingSlow (>60s), AlarmLogging, MDF/LDF, IOPS, SQL Server Express 10 GB per segment, and 200-segment limits.',
      h1: 'WinCC Professional & V7/V8 SQL Server Calculator',
      subheading:
        'Calculate single .mdf segment sizes, attached segment counts (200-segment guideline), .ldf transaction overhead, and server storage IOPS.',
      guideHeading: 'SQL Server Archive Segmentation in WinCC Professional & V7/V8',
      guideIntro:
        'Tags archived at intervals of 60 seconds or faster route to binary-compressed TagLoggingFast (~16 B/entry), while slower intervals route to TagLoggingSlow.',
      breadcrumbName: 'WinCC Professional / V7-V8',
      faq: [
        {
          question: 'How does the 10 GB SQL Server Express cap apply to WinCC archives?',
          answer:
            'The 10 GB Express limit applies to each individual segment database (.mdf), not the sum of all archived history. Shorter segment periods (weekly or daily) keep each .mdf below 10 GB.',
        },
        {
          question: 'How many SQL archive segments can stay attached simultaneously?',
          answer:
            'Siemens recommends keeping the combined count of attached TagLoggingFast, TagLoggingSlow, and AlarmLogging segments at or below 200 for responsive queries.',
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
        'Deadband and Swinging Door compression typically cut archive write volume by 60-85% while preserving trend fidelity for process diagnostics.',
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
            'No. The smoothing and limit reduction factor is applied once during rate calculation so storage projections stay accurate.',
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
  const pathSuffix = cfg.segment ? `/${cfg.segment}` : '';
  const canonicalPath = `/${lang}${pathSuffix}`;
  const ruPath = `/ru${pathSuffix}`;
  const enPath = `/en${pathSuffix}`;

  return {
    title: cfg.title,
    description: cfg.description,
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
      title: cfg.title,
      description: cfg.description,
      locale: lang === 'ru' ? 'ru_RU' : 'en_US',
      images: [
        {
          url: `${SITE_URL}/opengraph-image`,
          width: 1200,
          height: 630,
          alt: cfg.title,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: cfg.title,
      description: cfg.description,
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
