import { Language } from './types';

export interface TranslationDictionary {
  tabUnified: string;
  tabComfort: string;
  tabComfortBadge: string;
  tabProfessional: string;
  tabProfessionalBadge: string;
  tabMasterTags: string;
  tabMasterTagsBadge: string;
  tabHasWarnings: string;

  btnCancel: string;
  btnExportJson: string;
  btnExportTia: string;
  btnImportJson: string;
  btnIndustryPresets: string;
  btnPrint: string;
  btnReport: string;
  btnTiaCheatSheet: string;

  modeCyclic: string;
  modeOnChange: string;

  modalBulkTitle: string;
  bulkCount: string;
  bulkNamePrefix: string;
  bulkCycle: string;
  bulkMode: string;
  bulkDataType: string;
  bulkBtnAdd: string;

  modalBulkAlarmTitle: string;
  bulkAlarmLog: string;
  bulkAlarmCount: string;
  bulkAlarmPrefix: string;
  bulkAlarmClass: string;
  bulkAlarmTrigger: string;
  bulkAlarmEventsPerDay: string;
  bulkAlarmBtnSubmit: string;
  alarmClassAlarm: string;
  alarmClassWarning: string;
  alarmClassEvent: string;
  triggerDigital: string;
  triggerAnalog: string;

  exportTiaDropdownTitle: string;
  exportTiaXlsxLabel: string;
  exportTiaXlsxBadge: string;
  exportTiaXlsxDesc: string;
  exportTiaScriptLabel: string;
  exportTiaScriptDesc: string;
  exportTiaCsvLabel: string;
  exportTiaCsvBadge: string;
  exportTiaCsvDesc: string;

  importModalTitle: string;
  importModalSubtitle: string;
  importDropTitle: string;
  importDropHint: string;
  importDetectedTags: string;
  importToastError: string;
  importModeOptionTitle: string;
  importModeAppend: string;
  importModeReplace: string;
  importPreviewTitle: string;
  importColName: string;
  importColType: string;
  importColMode: string;
  importColCycle: string;
  importBtnSubmit: string;

  presetModalTitle: string;
  presetModalSub: string;
  presetTagCount: string;
  presetApplyBtn: string;

  selectDataLogModalTitle: string;
  selectDataLogModalDesc: string;
  selectDataLogKeepConfig: string;
  selectDataLogAllTo: string;
  selectDataLogBtnCancel: string;
  selectDataLogBtnConfirm: string;

  cheatTitle: string;
  cheatTabProperties: string;
  cheatTabChecklist: string;
  cheatTipMultiple4Mb: string;
  cheatTipTotalLog: string;
  cheatTipSegmentPeriod: string;
  cheatTipRetention: string;
  cheatTipStoragePathPc: string;
  cheatTipRecordsPerLog: string;
  cheatTipSequenceFiles: string;
  cheatTipFormat: string;
  cheatTipProTotalDb: string;
  comfortHardwareLimitText: string;

  storageChecklistTitle: string;
  storageChecklistSubtitle: string;
  storageChecklistRule1Title: string;
  storageChecklistRule1Badge: string;
  storageChecklistRule1Desc: string;
  storageChecklistRule2Title: string;
  storageChecklistRule2Badge: string;
  storageChecklistRule2Desc: string;
  storageChecklistRule3Title: string;
  storageChecklistRule3Badge: string;
  storageChecklistRule3Desc: string;
  storageChecklistRule4Title: string;
  storageChecklistRule4Badge: string;
  storageChecklistRule4Desc: string;
  storageChecklistRule5Title: string;
  storageChecklistRule5Badge: string;
  storageChecklistRule5Desc: string;
  storageChecklistRule6Title: string;
  storageChecklistRule6Badge: string;
  storageChecklistRule6Desc: string;

  proPeriodDay: string;
  proPeriodWeek: string;
  proPeriodMonth: string;

  reportTitle: string;
  reportSubtitle: string;
  reportViewActive: string;
  reportViewAll: string;
  reportDate: string;
  reportProjectName: string;
  reportEngineer: string;
  reportTargetPlatform: string;
  reportRetention: string;
  reportTotalTagsRate: string;
  reportEntriesPerDay: string;
  reportSqliteSegment: string;
  reportTotalArchive: string;
  reportStorageUsage: string;
  reportFlashEndurance: string;
  reportDeviceFormat: string;
  reportRecordsPerLog: string;
  reportFilesCount: string;
  reportSqlEdition: string;
  reportTotalMdf: string;
  reportTotalDisk: string;

  mlfbCardTitle: string;
  mlfbSiemensArticle: string;

  networkCardTitle: string;
  networkReportTitle: string;
  networkBandwidth: string;
  networkSaturation: string;
  networkDailyVolume: string;
  networkMonthlyVolume: string;
  networkPacketsPerSec: string;
  networkStatusSafe: string;
  networkStatusWarning: string;
  networkStatusCritical: string;


  flashLifeOverflow: string;
  flashLifeZeroWrites: string;

  toastCopied: string;
  toastExportXlsx: string;
  toastExportCsv: string;

  faqTitle: string;
  methodologyHeading: string;
  methodologyIntro: string;
  siosRefTitle: string;
  supportTitle: string;
  supportDesc: string;
  supportBtn: string;
  supportHint: string;
  shareBtn: string;
  feedbackBtn: string;
  feedbackHint: string;
  articleLink: string;

  formulaSqliteTitle: string;
  formulaSqliteMath: string;
  formulaSqliteDesc: string;
  formulaFlashTitle: string;
  formulaFlashMath: string;
  formulaFlashDesc: string;
  formulaComfortTitle: string;
  formulaComfortMath: string;
  formulaComfortDesc: string;
  formulaProTitle: string;
  formulaProMath: string;
  formulaProDesc: string;
  formulaAlarmTitle: string;
  formulaAlarmMath: string;
  formulaAlarmDesc: string;
}

export const translations: Record<Language, TranslationDictionary> = {
  ru: {
    tabUnified: 'WinCC Unified',
    tabComfort: 'WinCC Comfort',
    tabComfortBadge: 'RDB / CSV',
    tabProfessional: 'WinCC Pro / V7-V8',
    tabProfessionalBadge: 'MS SQL',
    tabMasterTags: 'Мастер-теги',
    tabMasterTagsBadge: 'TIA Hub',
    tabHasWarnings: 'Есть предупреждения',

    btnCancel: 'Отмена',
    btnExportJson: 'Сохранить проект (JSON)',
    btnExportTia: 'Экспорт тегов в TIA Portal',
    btnImportJson: 'Загрузить проект (JSON)',
    btnIndustryPresets: 'Отраслевые шаблоны',
    btnPrint: 'Печать / PDF',
    btnReport: 'Отчёт',
    btnTiaCheatSheet: 'Шпаргалка TIA',

    modeCyclic: 'Циклически',
    modeOnChange: 'По изменению',

    modalBulkTitle: 'Пакетное добавление тегов',
    bulkCount: 'Количество тегов',
    bulkNamePrefix: 'Префикс имени тега',
    bulkCycle: 'Цикл архивации (сек)',
    bulkMode: 'Режим записи',
    bulkDataType: 'Тип данных',
    bulkBtnAdd: 'Добавить',

    modalBulkAlarmTitle: 'Добавить группу тревог',
    bulkAlarmLog: 'Журнал тревог (Alarm Log)',
    bulkAlarmCount: 'Количество сигналов тревог',
    bulkAlarmPrefix: 'Префикс имени сигнала',
    bulkAlarmClass: 'Класс сообщения',
    bulkAlarmTrigger: 'Тип триггера',
    bulkAlarmEventsPerDay: 'Событий в сутки на сигнал',
    bulkAlarmBtnSubmit: 'Добавить тревоги',
    alarmClassAlarm: 'Alarm (Авария)',
    alarmClassWarning: 'Warning (Предупреждение)',
    alarmClassEvent: 'Event (Событие)',
    triggerDigital: 'Дискретный (Digital)',
    triggerAnalog: 'Аналоговый (Analog)',

    exportTiaDropdownTitle: 'Формат экспорта TIA Portal',
    exportTiaXlsxLabel: 'Excel для TIA Portal (.xlsx)',
    exportTiaXlsxBadge: 'Рекомендуется',
    exportTiaXlsxDesc: 'Листы Hmi Tags, Substitute Value Usage и Logging Config (для обратного импорта)',
    exportTiaScriptLabel: 'Скрипт для TIA Portal (.ps1)',
    exportTiaScriptDesc: 'Создаёт журналы, сегменты и теги архивации в открытом проекте',
    exportTiaCsvLabel: 'Таблица CSV (UTF-8 BOM)',
    exportTiaCsvBadge: 'CSV',
    exportTiaCsvDesc: 'Все параметры архивации, разделитель точка с запятой',

    importModalTitle: 'Импорт тегов из TIA Portal',
    importModalSubtitle: 'Поддерживаются выгрузки Hmi Tags в форматах .xlsx, .xls и .csv',
    importDropTitle: 'Перетащите файл сюда или нажмите для выбора',
    importDropHint: 'Поддерживаются .xlsx, .xls, .csv (до 15 МБ, до 20 000 строк)',
    importDetectedTags: 'Найдено тегов:',
    importToastError: 'Не удалось разобрать файл',
    importModeOptionTitle: 'Действие при импорте',
    importModeAppend: 'Добавить к текущему списку',
    importModeReplace: 'Заменить текущий список',
    importPreviewTitle: 'Предпросмотр (первые {n} строк)',
    importColName: 'Имя тега',
    importColType: 'Тип',
    importColMode: 'Режим',
    importColCycle: 'Цикл',
    importBtnSubmit: 'Импортировать ({n})',

    presetModalTitle: 'Отраслевые шаблоны архивации',
    presetModalSub: 'Готовые наборы тегов для типовых промышленных объектов',
    presetTagCount: 'тегов',
    presetApplyBtn: 'Применить',

    selectDataLogModalTitle: 'Выбор журнала назначения',
    selectDataLogModalDesc: 'доступно журналов: {n}',
    selectDataLogKeepConfig: 'По свойствам тегов (Data log)',
    selectDataLogAllTo: 'Или поместить все теги в один журнал:',
    selectDataLogBtnCancel: 'Отмена',
    selectDataLogBtnConfirm: 'Перенести',

    cheatTitle: 'Шпаргалка свойств TIA Portal',
    cheatTabProperties: 'Параметры журналов',
    cheatTabChecklist: 'Чек-лист носителей',
    cheatTipMultiple4Mb: 'Шаг выделения сегмента SQLite 4 МБ',
    cheatTipTotalLog: 'Максимальный размер всех сегментов журнала',
    cheatTipSegmentPeriod: 'Время одного сегмента (д.чч:мм:сс)',
    cheatTipRetention: 'Срок хранения архива (д.чч:мм:сс)',
    cheatTipStoragePathPc: 'Локальный каталог архивов на ПК WinCC Runtime',
    cheatTipRecordsPerLog: 'Записей в одном сегменте журнала',
    cheatTipSequenceFiles: 'Записей в сегменте × сегментов не больше лимита журнала',
    cheatTipFormat: 'Рекомендуется бинарный RDB на панелях Comfort',
    cheatTipProTotalDb: 'Суммарный объем MDF + LDF с учетом запаса',
    comfortHardwareLimitText: 'Windows CE 6.0 поддерживает SDHC до 32 ГБ (FAT32, файл <= 4 ГБ).',

    storageChecklistTitle: 'Чек-лист подготовки носителей SIMATIC',
    storageChecklistSubtitle: 'Проверка перед пусконаладкой архивов',
    storageChecklistRule1Title: 'Таблица разделов MBR',
    storageChecklistRule1Badge: 'MBR (1 раздел)',
    storageChecklistRule1Desc: 'Используйте разметку MBR с одним основным разделом. Таблица GPT не поддерживается панелями HMI.',
    storageChecklistRule2Title: 'Файловая система слота',
    storageChecklistRule2Badge: 'NTFS / FAT32',
    storageChecklistRule2Desc: 'Слот X51 на Unified Comfort поддерживает NTFS и FAT32. Порты USB X61-X64 поддерживают FAT32, NTFS и exFAT. Панели Comfort (WinCE 6.0) требуют FAT32.',
    storageChecklistRule3Title: 'Размер кластера',
    storageChecklistRule3Badge: '4 КБ / 32 КБ',
    storageChecklistRule3Desc: 'Форматируйте носитель со стандартным размером кластера 4 КБ (NTFS) или 32 КБ (FAT32) без включения сжатия диска.',
    storageChecklistRule4Title: 'Только ASCII в путях и именах',
    storageChecklistRule4Badge: 'ASCII',
    storageChecklistRule4Desc: 'Имена журналов и пути должны содержать только латинские буквы, цифры и подчеркивания. Путь Unified Comfort SD: /media/simatic/X51, USB: /media/simatic/X61.',
    storageChecklistRule5Title: 'Безопасное извлечение',
    storageChecklistRule5Badge: 'CloseAllLogs',
    storageChecklistRule5Desc: 'Останавливайте архивацию системной функцией StopLogging / CloseAllLogs перед извлечением карты, чтобы избежать повреждения SQLite и RDB.',
    storageChecklistRule6Title: 'Защита питания и Lock',
    storageChecklistRule6Badge: '24 В ИБП / PLP',
    storageChecklistRule6Desc: 'Проверьте положение ползунка Write-Protect на SD-карте и обеспечьте буферное питание 24 В (SITOP UPS) для корректного закрытия транзакций.',

    proPeriodDay: '1 сутки',
    proPeriodWeek: '1 неделя',
    proPeriodMonth: '1 месяц',

    reportTitle: 'Инженерный отчёт по расчёту архивов',
    reportSubtitle: 'Спецификация хранилищ и параметров TIA Portal',
    reportViewActive: 'Текущая вкладка',
    reportViewAll: 'Все платформы',
    reportDate: 'Дата:',
    reportProjectName: 'Проект:',
    reportEngineer: 'Инженер:',
    reportTargetPlatform: 'Модель / платформа',
    reportRetention: 'Срок хранения',
    reportTotalTagsRate: 'Тегов / нагрузка',
    reportEntriesPerDay: 'Записей в сутки',
    reportSqliteSegment: 'Макс. сегмент SQLite',
    reportTotalArchive: 'Итоговый объем',
    reportStorageUsage: 'Заполнение носителя',
    reportFlashEndurance: 'Ресурс Flash',
    reportDeviceFormat: 'Устройство / формат',
    reportRecordsPerLog: 'Записей в сегменте',
    reportFilesCount: 'Сегментов всего',
    reportSqlEdition: 'Редакция SQL Server',
    reportTotalMdf: 'Базы данных MDF',
    reportTotalDisk: 'Место на диске (MDF + LDF)',

    mlfbCardTitle: 'Спецификация носителей (MLFB)',
    mlfbSiemensArticle: 'Артикул (MLFB)',

    networkCardTitle: 'Оценка сетевого трафика ПЛК - HMI',
    networkReportTitle: 'Пропускная способность Industrial Ethernet',
    networkBandwidth: 'Поток данных',
    networkSaturation: 'Загрузка 100BASE-TX',
    networkDailyVolume: 'За сутки',
    networkMonthlyVolume: 'За месяц',
    networkPacketsPerSec: 'Пакеты S7',
    networkStatusSafe: 'Норма',
    networkStatusWarning: 'Повышенная',
    networkStatusCritical: 'Перегрузка',


    flashLifeOverflow: 'Переполнение носителя',
    flashLifeZeroWrites: 'Нет записи',

    toastCopied: 'Скопировано в буфер обмена',
    toastExportXlsx: 'Файл Excel (.xlsx) сформирован',
    toastExportCsv: 'Файл CSV сформирован',

    faqTitle: 'Частые вопросы',
    methodologyHeading: 'Расчётные формулы и ограничения',
    methodologyIntro: 'Лимиты и размеры записей взяты из документации Siemens, пороги тревог из ISA-18.2. Там, где Siemens не публикует число, стоит инженерная оценка: это отмечено в таблице источников.',
    siosRefTitle: 'Документация Siemens и стандарты',
    supportTitle: 'Поддержать проект',
    supportDesc: 'Если калькулятор сэкономил вам время при проектировании или пусконаладке, угостите автора кофе. Это помогает развивать инструмент.',
    supportBtn: 'Угостить меня кофе',
    supportHint: 'Угостить автора кофе (Ko-fi)',
    shareBtn: 'Поделиться',
    feedbackBtn: 'Сообщить об ошибке',
    feedbackHint: 'Нашли неверное число или не хватает функции? Напишите автору. Откроется GitHub, нужна учётная запись.',
    articleLink: 'Почему архив Comfort хранит пять часов вместо месяца: разбор с примерами',

    formulaSqliteTitle: 'Сегмент SQLite WAL (шаг 4 МБ)',
    formulaSqliteMath: 'Segment = CEIL((Daily_MB * Hours / 24 * Headroom + 0.5 MB) / 4 MB) * 4 MB',
    formulaSqliteDesc: 'Запись занимает около 80 Б (32 бита), 106 Б (64 бита) или 586 Б (текст), на сегмент добавляется 0,5 МБ. Во всех журналах рекомендуется до 1000 сегментов.',
    formulaFlashTitle: 'Оценка ресурса Flash (TBW)',
    formulaFlashMath: 'Years = (Capacity_GB * PE_Cycles) / (Daily_Written_GB * 365)',
    formulaFlashDesc: 'Суточная запись считается по записанным байтам с коэффициентом 1,5 для SQLite. Ресурс карты 2 ГБ взят из паспорта, для остальных носителей из выбранного класса NAND, поэтому срок остаётся оценкой.',
    formulaComfortTitle: 'Журналы Comfort / RT Advanced',
    formulaComfortMath: 'Days = MIN(Requested, Records_Per_Segment * Segments / Entries_Per_Day)',
    formulaComfortDesc: 'Записей в сегменте × сегментов не больше лимита журнала: 10 000 (KTP400), 20 000 (7-12" и TP1500 Outdoor), 50 000 (15-22"), 500 000 (RT Advanced).',
    formulaProTitle: 'Сегменты MS SQL (WinCC Pro / V7-V8)',
    formulaProMath: 'Fast (<= 60s): ~16 B | Slow (> 60s): 32-80 B | LDF = +25% MDF',
    formulaProDesc: 'Предел SQL Server Express (10 ГБ до 2022, 50 ГБ в 2025) проверяется для каждого сегмента .mdf. Тревога занимает до 4000 Б. Рекомендуется до 200 подключённых сегментов.',
    formulaAlarmTitle: 'Нагрузка тревог ISA-18.2 / IEC 62682',
    formulaAlarmMath: '<= 6/ч норма | 6-12/ч управляемо | 12-30/ч тяжело | > 30/ч лавина',
    formulaAlarmDesc: 'Высокая частота тревог перегружает оператора и ускоряет износ носителя; требуется настройка гистерезиса и задержек.',
  },
  en: {
    tabUnified: 'WinCC Unified',
    tabComfort: 'WinCC Comfort',
    tabComfortBadge: 'RDB / CSV',
    tabProfessional: 'WinCC Pro / V7-V8',
    tabProfessionalBadge: 'MS SQL',
    tabMasterTags: 'Master Tags',
    tabMasterTagsBadge: 'TIA Hub',
    tabHasWarnings: 'Has warnings',

    btnCancel: 'Cancel',
    btnExportJson: 'Export project (JSON)',
    btnExportTia: 'Export tags to TIA Portal',
    btnImportJson: 'Import project (JSON)',
    btnIndustryPresets: 'Industry presets',
    btnPrint: 'Print / PDF',
    btnReport: 'Report',
    btnTiaCheatSheet: 'TIA Cheat Sheet',

    modeCyclic: 'Cyclic',
    modeOnChange: 'On change',

    modalBulkTitle: 'Bulk Add Logging Tags',
    bulkCount: 'Tag count',
    bulkNamePrefix: 'Tag name prefix',
    bulkCycle: 'Logging cycle (s)',
    bulkMode: 'Logging mode',
    bulkDataType: 'Data type',
    bulkBtnAdd: 'Add tags',

    modalBulkAlarmTitle: 'Add Alarm Group',
    bulkAlarmLog: 'Target Alarm Log',
    bulkAlarmCount: 'Alarm signal count',
    bulkAlarmPrefix: 'Signal name prefix',
    bulkAlarmClass: 'Alarm class',
    bulkAlarmTrigger: 'Trigger type',
    bulkAlarmEventsPerDay: 'Events per day per signal',
    bulkAlarmBtnSubmit: 'Add alarms',
    alarmClassAlarm: 'Alarm',
    alarmClassWarning: 'Warning',
    alarmClassEvent: 'Event',
    triggerDigital: 'Digital (Discrete)',
    triggerAnalog: 'Analog',

    exportTiaDropdownTitle: 'TIA Portal Export Format',
    exportTiaXlsxLabel: 'TIA Portal Excel (.xlsx)',
    exportTiaXlsxBadge: 'Recommended',
    exportTiaXlsxDesc: 'Sheets Hmi Tags, Substitute Value Usage, and Logging Config (for re-import)',
    exportTiaScriptLabel: 'TIA Portal Script (.ps1)',
    exportTiaScriptDesc: 'Creates logs, segments and logging tags in the open project',
    exportTiaCsvLabel: 'CSV Table (UTF-8 BOM)',
    exportTiaCsvBadge: 'CSV',
    exportTiaCsvDesc: 'All logging parameters, semicolon-delimited',

    importModalTitle: 'Import Tags from TIA Portal',
    importModalSubtitle: 'Supports Hmi Tags exports in .xlsx, .xls, and .csv formats',
    importDropTitle: 'Drop file here or click to browse',
    importDropHint: 'Accepts .xlsx, .xls, .csv (up to 15 MB, 20,000 rows)',
    importDetectedTags: 'Detected tags:',
    importToastError: 'Could not parse file',
    importModeOptionTitle: 'Import mode',
    importModeAppend: 'Append to existing list',
    importModeReplace: 'Replace existing list',
    importPreviewTitle: 'Preview (first {n} rows)',
    importColName: 'Tag name',
    importColType: 'Type',
    importColMode: 'Mode',
    importColCycle: 'Cycle',
    importBtnSubmit: 'Import ({n})',

    presetModalTitle: 'Industry Archiving Presets',
    presetModalSub: 'Ready-to-use tag profiles for typical industrial installations',
    presetTagCount: 'tags',
    presetApplyBtn: 'Apply',

    selectDataLogModalTitle: 'Select Target Data Log',
    selectDataLogModalDesc: '{n} data logs configured',
    selectDataLogKeepConfig: 'Route by tag Data log property',
    selectDataLogAllTo: 'Or route all tags into a single log:',
    selectDataLogBtnCancel: 'Cancel',
    selectDataLogBtnConfirm: 'Push tags',

    cheatTitle: 'TIA Portal Properties Cheat Sheet',
    cheatTabProperties: 'Log Properties',
    cheatTabChecklist: 'Storage Checklist',
    cheatTipMultiple4Mb: 'SQLite segment allocation uses 4 MB steps',
    cheatTipTotalLog: 'Maximum combined size of all segments in this log',
    cheatTipSegmentPeriod: 'Single segment duration (d.hh:mm:ss)',
    cheatTipRetention: 'Total log retention period (d.hh:mm:ss)',
    cheatTipStoragePathPc: 'Local log directory on WinCC Runtime PC',
    cheatTipRecordsPerLog: 'Entries in one log segment',
    cheatTipSequenceFiles: 'Records per segment × segments must stay within the log limit',
    cheatTipFormat: 'Binary RDB is recommended on Comfort Panels',
    cheatTipProTotalDb: 'Combined MDF + LDF footprint with headroom',
    comfortHardwareLimitText: 'Windows CE 6.0 supports SDHC up to 32 GB (FAT32, file <= 4 GB).',

    storageChecklistTitle: 'SIMATIC Storage Commissioning Checklist',
    storageChecklistSubtitle: 'Pre-commissioning verification items',
    storageChecklistRule1Title: 'MBR Partition Table',
    storageChecklistRule1Badge: 'MBR (1 partition)',
    storageChecklistRule1Desc: 'Format with an MBR partition table and a single primary partition. GPT is unsupported on HMI panels.',
    storageChecklistRule2Title: 'Slot File System',
    storageChecklistRule2Badge: 'NTFS / FAT32',
    storageChecklistRule2Desc: 'Unified Comfort Slot X51 supports NTFS and FAT32. USB ports X61-X64 support FAT32, NTFS, and exFAT. Comfort Panels (WinCE 6.0) require FAT32.',
    storageChecklistRule3Title: 'Allocation Unit Size',
    storageChecklistRule3Badge: '4 KB / 32 KB',
    storageChecklistRule3Desc: 'Format with standard 4 KB clusters (NTFS) or 32 KB clusters (FAT32) and leave disk compression disabled.',
    storageChecklistRule4Title: 'ASCII-Only Names & Paths',
    storageChecklistRule4Badge: 'ASCII',
    storageChecklistRule4Desc: 'Use only Latin letters, digits, and underscores in log names and paths. Unified Comfort SD path: /media/simatic/X51, USB: /media/simatic/X61.',
    storageChecklistRule5Title: 'Safe Media Removal',
    storageChecklistRule5Badge: 'CloseAllLogs',
    storageChecklistRule5Desc: 'Call StopLogging / CloseAllLogs before removing storage media to prevent SQLite or RDB file corruption.',
    storageChecklistRule6Title: 'Power Backup & Lock Switch',
    storageChecklistRule6Badge: '24V UPS / PLP',
    storageChecklistRule6Desc: 'Verify the SD card write-protect slider and buffer panel power with a 24 V DC UPS (such as SITOP UPS) for clean shutdowns.',

    proPeriodDay: '1 day',
    proPeriodWeek: '1 week',
    proPeriodMonth: '1 month',

    reportTitle: 'Engineering Archive Sizing Report',
    reportSubtitle: 'Storage Specification & TIA Portal Parameters',
    reportViewActive: 'Active tab',
    reportViewAll: 'All platforms',
    reportDate: 'Date:',
    reportProjectName: 'Project:',
    reportEngineer: 'Engineer:',
    reportTargetPlatform: 'Device / platform',
    reportRetention: 'Retention',
    reportTotalTagsRate: 'Tags / rate',
    reportEntriesPerDay: 'Entries per day',
    reportSqliteSegment: 'Max SQLite segment',
    reportTotalArchive: 'Total archive',
    reportStorageUsage: 'Storage usage',
    reportFlashEndurance: 'Flash lifespan',
    reportDeviceFormat: 'Device / format',
    reportRecordsPerLog: 'Records per segment',
    reportFilesCount: 'Total segments',
    reportSqlEdition: 'SQL Server edition',
    reportTotalMdf: 'MDF databases',
    reportTotalDisk: 'Disk footprint (MDF + LDF)',

    mlfbCardTitle: 'Storage Media Bill of Materials (MLFB)',
    mlfbSiemensArticle: 'Order No. (MLFB)',

    networkCardTitle: 'PLC - HMI Polling Bandwidth',
    networkReportTitle: 'Industrial Ethernet Bandwidth Assessment',
    networkBandwidth: 'Throughput',
    networkSaturation: '100BASE-TX load',
    networkDailyVolume: 'Daily',
    networkMonthlyVolume: 'Monthly',
    networkPacketsPerSec: 'S7 packets',
    networkStatusSafe: 'Normal',
    networkStatusWarning: 'Elevated',
    networkStatusCritical: 'Overload',


    flashLifeOverflow: 'Storage overflow',
    flashLifeZeroWrites: 'No writes',

    toastCopied: 'Copied to clipboard',
    toastExportXlsx: 'Excel workbook (.xlsx) exported',
    toastExportCsv: 'CSV file exported',

    faqTitle: 'Frequently Asked Questions',
    methodologyHeading: 'Calculation Formulas & Limits',
    methodologyIntro: 'Limits and entry sizes come from the Siemens documentation, alarm thresholds from ISA-18.2. Where Siemens publishes no figure, an engineering estimate is used and marked in the table of sources.',
    siosRefTitle: 'Siemens documentation and standards',
    supportTitle: 'Support the project',
    supportDesc: 'If this calculator saved you time on a design or commissioning job, buy the author a coffee. It helps to keep the tool growing.',
    supportBtn: 'Buy me a coffee',
    supportHint: 'Buy the author a coffee (Ko-fi)',
    shareBtn: 'Share',
    feedbackBtn: 'Report a problem',
    feedbackHint: 'Found a wrong number or a missing feature? Tell the author. GitHub opens, an account is needed.',
    articleLink: 'Why a Comfort Panel log keeps five hours instead of a month: worked examples',

    formulaSqliteTitle: 'SQLite WAL Segment (4 MB Step)',
    formulaSqliteMath: 'Segment = CEIL((Daily_MB * Hours / 24 * Headroom + 0.5 MB) / 4 MB) * 4 MB',
    formulaSqliteDesc: 'An entry takes about 80 B (32-bit), 106 B (64-bit) or 586 B (text), plus 0.5 MB per segment. Up to 1,000 segments in all logs are recommended.',
    formulaFlashTitle: 'Flash Endurance (TBW)',
    formulaFlashMath: 'Years = (Capacity_GB * PE_Cycles) / (Daily_Written_GB * 365)',
    formulaFlashDesc: 'Daily writes are the logged bytes times 1.5 for SQLite. Endurance of the 2 GB card comes from its data sheet, for other media from the selected NAND class, so the lifespan is an estimate.',
    formulaComfortTitle: 'Comfort / RT Advanced Logs',
    formulaComfortMath: 'Days = MIN(Requested, Records_Per_Segment * Segments / Entries_Per_Day)',
    formulaComfortDesc: 'Records per segment × segments must stay within the log limit: 10,000 (KTP400), 20,000 (7-12" and TP1500 Outdoor), 50,000 (15-22"), 500,000 (RT Advanced).',
    formulaProTitle: 'MS SQL Segments (WinCC Pro / V7-V8)',
    formulaProMath: 'Fast (<= 60s): ~16 B | Slow (> 60s): 32-80 B | LDF = +25% MDF',
    formulaProDesc: 'The SQL Server Express limit (10 GB up to 2022, 50 GB in 2025) is checked for every .mdf segment. An alarm takes up to 4,000 B. At most 200 attached segments are recommended.',
    formulaAlarmTitle: 'Alarm Load (ISA-18.2 / IEC 62682)',
    formulaAlarmMath: '<= 6/h acceptable | 6-12/h manageable | 12-30/h demanding | > 30/h overload',
    formulaAlarmDesc: 'Excessive alarm rates overload operators and increase storage wear; apply deadbands and on-delay filters.',
  },
};

export function formatPlural(
  n: number,
  lang: Language,
  ruForms: [string, string, string],
  enForms: [string, string]
): string {
  const abs = Math.abs(Math.trunc(n));
  if (lang === 'en') {
    return `${n.toLocaleString('en-US')} ${abs === 1 ? enForms[0] : enForms[1]}`;
  }
  const mod100 = abs % 100;
  const mod10 = abs % 10;
  let form = ruForms[2];
  if (mod100 < 11 || mod100 > 19) {
    if (mod10 === 1) form = ruForms[0];
    else if (mod10 >= 2 && mod10 <= 4) form = ruForms[1];
  }
  return `${n.toLocaleString('ru-RU')} ${form}`;
}
