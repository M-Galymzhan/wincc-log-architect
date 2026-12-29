# Siemens WinCC Log & Storage Architect: тексты для публикаций

Черновики постов для v3.2.0. Числа в них сверены с `src/lib/calculator/siemensLimits.ts`. Перед публикацией проверьте, что версия на сайте не старее.

---

## 1. Reddit: r/PLC и r/SCADA

**Title:**

> I built a free offline calculator for WinCC archives (Unified, Comfort, Professional). It shows how long your data is really kept

**Body:**

```markdown
Hi everyone,

Sizing WinCC logs keeps catching people out, so I put the rules into one free tool:

1. **Comfort Panels count all log segments together.** A TP1200 log holds 20,000 entries including its segments. Ten tags logged every 10 s fill it in about 5.5 hours, however many segments you configure.
2. **Unified needs about 80 bytes per value** (586 for text), and SQLite segments grow in 4 MB steps.
3. **SQL Server Express limits one database, not the whole archive:** 10 GB up to 2022, 50 GB in 2025. In WinCC Professional every segment is its own database.

What it does:
- shows the retention you really get and splits Comfort tags into several logs if one is not enough
- imports the Hmi Tags export of TIA Portal and writes it back without losing connections, PLC types or comments
- estimates Flash lifespan, network load and alarm load (ISA-18.2)
- works without internet after the first visit; nothing leaves your browser

Every limit has a link to its source. Values Siemens does not publish are marked as estimates.

App: https://wincc-log-architect.vercel.app/en
Source (MIT): https://github.com/M-Galymzhan/wincc-log-architect

I would be glad to hear about cases where the numbers do not match your plant.
```

---

## 2. Форум Siemens Industry Online Support

**Subject:**

> Open-source calculator for WinCC log sizing (Unified, Comfort, Professional)

**Post:**

```text
Dear Community,

I have published a free open-source tool that sizes WinCC logs and shows the retention that is really reached:
https://wincc-log-architect.vercel.app/en
Source code: https://github.com/M-Galymzhan/wincc-log-architect

The limits follow the Siemens documentation, and the tool lists the source of each one:
- Comfort Panels and RT Advanced: performance features in the WinCC V20/V21 manuals, entry 109746939
- WinCC Unified: entries 109782859 (V17) and 109768002 (V18), performance features V20, readme V21
- Segments connected to the SQL Server: entry 34473263

Values that are not published, such as the endurance of the 32 GB card, are marked as estimates.

The tool runs in the browser and works without a network. It is an independent project and is not affiliated with Siemens AG.
Corrections and real project data are welcome.
```

---

## 3. Статья для Хабра

**Хабы:** АСУ ТП, Промышленное программирование, Хранение данных.

**Заголовок:** «Почему архив на панели Comfort хранит пять часов вместо месяца: считаем журналы WinCC»

**План:**

1. Ошибка, с которой всё начинается: лимит записей действует на журнал вместе с сегментами. Пример для TP1200: 10 тегов по 10 с, 86 400 записей в сутки, лимит 20 000.
2. Что делать: увеличить цикл, писать по изменению, разделить теги на журналы. Когда не помогает ничего и нужен Unified или ПК.
3. Unified: 80, 106 и 586 байт на запись, шаг сегмента 4 МБ, почему нужно не меньше трёх сегментов.
4. SQL Server Express: предел действует на базу, а у WinCC каждый сегмент в своей базе. Что изменилось в версии 2025.
5. Ресурс карты памяти: что опубликовано в паспорте (карта 2 ГБ, больше 100 000 циклов) и что приходится оценивать.
6. Инструмент: ссылка, исходный код, таблица источников.

---

## 4. Каталоги

| Площадка | Что сделать |
| :--- | :--- |
| `awesome-industrial-automation` на GitHub | Pull request с одной строкой описания |
| Темы репозитория на GitHub | `tia-portal`, `wincc`, `simatic`, `scada`, `hmi` |
| PLCtalk, MrPLC | Ответ в темах об архивах WinCC, где вопрос действительно об этом |
| Telegram-каналы об АСУ ТП | Короткий анонс со ссылкой на статью |
