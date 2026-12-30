import type { Language } from './types';
import type { ArticleContent } from './retentionArticle';

/** Numbers of the tables are compared with the calculators in tests/unit/sdCardArticle.test.ts. */
export const SD_CARD_ARTICLE: Record<Language, ArticleContent> = {
  ru: {
    title: 'Заполнилась карта SD-X51 на Unified Comfort: что проверить',
    description:
      'Почему журналы WinCC Unified занимают всю карту SD-X51: предел 1000 МБ у нового журнала, шаг сегмента 4 МБ и расчёт пределов под карту 2 и 32 ГБ.',
    h1: 'Почему заполняется карта SD-X51 на панели Unified Comfort',
    blocks: [
      {
        type: 'p',
        text: 'Панель MTP700 Unified Comfort сообщает, что на карте SD-X51 мало места. Карта на 2 ГБ, на ней журнал данных и журнал тревог, а записей немного.',
      },
      {
        type: 'p',
        text: 'Сначала проверьте предел размера каждого журнала. В TIA Portal V19 новый журнал данных и новый журнал тревог получили **по 1000 МБ** (проверено на MTP1000 Unified Comfort). Два таких журнала могут вырасти до 2000 МБ, а карта 2 ГБ вмещает около 1907 МБ.',
      },
      { type: 'h2', id: 'limits', text: 'Сложите пределы всех журналов' },
      {
        type: 'p',
        text: 'Журнал удаляет старые сегменты, когда достигает срока хранения или предела размера. Если сумма пределов больше карты, место может закончиться раньше, чем сработает хотя бы один из них.',
      },
      {
        type: 'table',
        id: 'fit',
        caption: 'Журналы с пределом 1000 МБ',
        head: ['Журналов', 'Вместе, МБ', 'Карта 2 ГБ', 'Карта 32 ГБ'],
        rows: [
          ['1', '1000', 'да', 'да'],
          ['2', '2000', 'нет', 'да'],
          ['30', '30 000', 'нет', 'да'],
          ['31', '31 000', 'нет', 'нет'],
        ],
      },
      {
        type: 'p',
        text: 'Производители считают 1 ГБ как миллиард байт, поэтому на карте 2 ГБ помещается 1907 МБ, а на карте 32 ГБ около 30 517 МБ. Audit Trail считается отдельным журналом. Другие файлы на карте тоже занимают место.',
      },
      { type: 'h2', id: 'segments', text: 'Короткие сегменты занимают лишнее место' },
      {
        type: 'p',
        text: 'Запись тревоги небольшая: по [данным Siemens](@unified_comfort_v20), около 300 байт и не меньше 1 байта на каждый символ текста и язык. Но сегмент SQLite всегда [кратен 4 МБ](@unified_logging_v17), даже если записей в нём мало.',
      },
      {
        type: 'table',
        id: 'alarm-segments',
        caption: 'Журнал тревог: 1000 записей в сутки, текст 60 символов, 90 дней',
        head: ['Сегмент', 'Размер, МБ', 'Сегментов', 'Журнал, МБ'],
        rows: [
          ['1 день', '4', '90', '360'],
          ['7 дней', '4', '13', '52'],
          ['30 дней', '16', '3', '48'],
        ],
      },
      {
        type: 'p',
        text: 'Для редких записей удобен сегмент в неделю. Не делайте сегментов меньше трёх на весь срок: при удалении старого пропадёт большая часть истории.',
      },
      { type: 'h2', id: 'tags', text: 'Журнал данных растёт быстрее' },
      {
        type: 'table',
        id: 'tags',
        caption: '100 тегов Real, 30 дней, сегмент 1 день, запас 30%',
        head: ['Цикл', 'Архив, ГБ', 'Карта 2 ГБ', 'Карта 32 ГБ'],
        rows: [
          ['1 с', '25,2', 'нет', 'да'],
          ['5 с', '5,0', 'нет', 'да'],
          ['10 с', '2,6', 'нет', 'да'],
          ['60 с', '0,5', 'да', 'да'],
        ],
      },
      {
        type: 'p',
        text: 'Для быстрого цикла карты 2 ГБ не хватит. Уменьшать предел журнала имеет смысл, только если устроит более короткая история: при пределе вдвое меньше нужного сохранится примерно половина срока.',
      },
      { type: 'h2', id: 'steps', text: 'Что сделать' },
      {
        type: 'list',
        ordered: true,
        items: [
          'Скопируйте архив с карты, если он нужен. Как панель обходится со старыми данными после изменения настроек, здесь не проверено.',
          'В TIA Portal откройте **HMI → Logs** и выпишите `Maximum log size` каждого журнала.',
          'Введите эти числа в [калькуляторе](/unified): блок «Носитель архива и ресурс памяти», кнопка «Проверить, заполнится ли носитель».',
          'Если пределы не помещаются, поставьте расчётные. Оставьте на карте свободное место.',
          'Если не помещается и расчётный размер, увеличьте цикл, сократите срок или возьмите карту больше. Кнопка «Подобрать под срок» найдёт подходящий цикл.',
        ],
      },
      { type: 'h2', id: 'sources', text: 'Откуда числа' },
      {
        type: 'p',
        text: 'Размер записей и шаг 4 МБ взяты из документов Siemens, предел 1000 МБ прочитан в проекте TIA Portal V19. Размеры архивов рассчитаны калькулятором с запасом 30% и на панели не измерялись.',
      },
      {
        type: 'p',
        text: 'У панелей Comfort (не Unified) другой предел: по числу записей. О нём есть [отдельный разбор](/wincc-log-retention).',
      },
    ],
  },
  en: {
    title: 'SD-X51 card full on a Unified Comfort Panel: what to check',
    description:
      'Why WinCC Unified logs fill the SD-X51 card: the 1000 MB limit of a new log, 4 MB segments, and how to set limits for a 2 GB or 32 GB card.',
    h1: 'Why the SD-X51 card of a Unified Comfort Panel fills up',
    blocks: [
      {
        type: 'p',
        text: 'An MTP700 Unified Comfort reports low disk space on SD-X51. The card has 2 GB and holds a data log and an alarm log, and there are not many entries.',
      },
      {
        type: 'p',
        text: 'Check the size limit of each log first. In TIA Portal V19 a new data log and a new alarm log got **1000 MB each** (tested with an MTP1000 Unified Comfort). Two such logs can grow to 2000 MB, and a 2 GB card holds about 1907 MB.',
      },
      { type: 'h2', id: 'limits', text: 'Add up the limits of all logs' },
      {
        type: 'p',
        text: 'A log deletes old segments when it reaches its retention or its size limit. If the limits add up to more than the card, the space can run out before any of them is reached.',
      },
      {
        type: 'table',
        id: 'fit',
        caption: 'Logs with a limit of 1000 MB',
        head: ['Logs', 'Total, MB', '2 GB card', '32 GB card'],
        rows: [
          ['1', '1000', 'yes', 'yes'],
          ['2', '2000', 'no', 'yes'],
          ['30', '30,000', 'no', 'yes'],
          ['31', '31,000', 'no', 'no'],
        ],
      },
      {
        type: 'p',
        text: 'Manufacturers count 1 GB as one billion bytes, so a 2 GB card holds 1907 MB and a 32 GB card about 30,517 MB. The audit trail counts as a separate log. Other files on the card take space too.',
      },
      { type: 'h2', id: 'segments', text: 'Short segments waste space' },
      {
        type: 'p',
        text: 'An alarm entry is small: [Siemens states](@unified_comfort_v20) about 300 bytes plus at least 1 byte per character of text and language. But an SQLite segment is always [a multiple of 4 MB](@unified_logging_v17), even with few entries in it.',
      },
      {
        type: 'table',
        id: 'alarm-segments',
        caption: 'Alarm log: 1000 entries a day, 60 characters of text, 90 days',
        head: ['Segment', 'Size, MB', 'Segments', 'Log, MB'],
        rows: [
          ['1 day', '4', '90', '360'],
          ['7 days', '4', '13', '52'],
          ['30 days', '16', '3', '48'],
        ],
      },
      {
        type: 'p',
        text: 'Weekly segments work well for rare entries. Keep at least three segments over the whole retention: with fewer, deleting the oldest one removes most of the history.',
      },
      { type: 'h2', id: 'tags', text: 'The data log grows faster' },
      {
        type: 'table',
        id: 'tags',
        caption: '100 Real tags, 30 days, 1-day segments, 30% headroom',
        head: ['Cycle', 'Archive, GB', '2 GB card', '32 GB card'],
        rows: [
          ['1 s', '25.2', 'no', 'yes'],
          ['5 s', '5.0', 'no', 'yes'],
          ['10 s', '2.6', 'no', 'yes'],
          ['60 s', '0.5', 'yes', 'yes'],
        ],
      },
      {
        type: 'p',
        text: 'A 2 GB card is not enough for a fast cycle. Lowering the log limit only helps if a shorter history is acceptable: with half of the needed size, about half of the retention is kept.',
      },
      { type: 'h2', id: 'steps', text: 'What to do' },
      {
        type: 'list',
        ordered: true,
        items: [
          'Copy the archive from the card if you need it. How the panel treats old data after the settings change was not tested here.',
          'In TIA Portal open **HMI → Logs** and note the `Maximum log size` of each log.',
          'Enter these numbers in the [calculator](/unified): section "Storage Medium & Flash Endurance", button "Check if the medium will fill up".',
          'If the limits do not fit, use the calculated sizes. Leave some free space on the card.',
          'If the calculated size does not fit either, use a longer cycle, a shorter retention, or a larger card. The button "Find settings for a retention" finds a suitable cycle.',
        ],
      },
      { type: 'h2', id: 'sources', text: 'Where the numbers come from' },
      {
        type: 'p',
        text: 'The entry sizes and the 4 MB step come from Siemens documents; the 1000 MB limit was read in a TIA Portal V19 project. The archive sizes are calculated with 30% headroom and were not measured on a panel.',
      },
      {
        type: 'p',
        text: 'Comfort Panels (not Unified) have a different limit, the number of entries. See the [separate article](/wincc-log-retention).',
      },
    ],
  },
};
