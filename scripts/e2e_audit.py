"""Browser checks of a running production build.

    npm run build && npm start
    python scripts/e2e_audit.py

E2E_BASE_URL overrides the address, E2E_ARTIFACT_DIR the folder for screenshots.
Needs Python with Playwright; uses its Chromium and falls back to Microsoft Edge.
E2E_BROWSER sets the path to another Chromium. Names of checks can be given as
arguments, for example: python scripts/e2e_audit.py offline mobile
"""

import json
import os
import re
import sys
import tempfile
from contextlib import contextmanager
from pathlib import Path

from playwright.sync_api import Error, Page, sync_playwright

BASE_URL = os.environ.get("E2E_BASE_URL", "http://127.0.0.1:3000")
ARTIFACT_DIR = Path(os.environ.get("E2E_ARTIFACT_DIR", ".e2e-screenshots"))
SECTIONS = ["", "/unified", "/comfort", "/professional", "/master-tags"]
ARTICLE = "/wincc-log-retention"
ARTICLES = [ARTICLE, "/unified-sd-card-full"]
ROUTES = [f"/{lang}{section}" for lang in ("ru", "en") for section in [*SECTIONS, *ARTICLES]]
CYRILLIC = re.compile(r"[А-Яа-яЁё]")

failures: list[str] = []


def check(condition: bool, name: str, details: str = "") -> None:
    print(f"[{'PASS' if condition else 'FAIL'}] {name}{f': {details}' if details and not condition else ''}")
    if not condition:
        failures.append(f"{name}: {details}" if details else name)
    if not condition and os.environ.get("GITHUB_ACTIONS"):
        # An annotation is readable without signing in, the log is not
        text = f"{name}: {details}"[:600].replace("%", "%25").replace("\r", "").replace("\n", " | ")
        print(f"::error title=Browser check::{text}")


@contextmanager
def scenario(browser, name: str, **options):
    """A fresh browser profile. An exception fails the scenario, not the whole run."""
    options.setdefault("viewport", {"width": 1440, "height": 900})
    context = browser.new_context(**options)
    page = context.new_page()
    errors: list[str] = []
    page.on("pageerror", lambda err: errors.append(str(err)[:200]))
    try:
        yield page
        check(not errors, f"{name}: no page errors", "; ".join(errors))
    except (Error, AssertionError) as exc:
        page.screenshot(path=ARTIFACT_DIR / f"failed_{re.sub(r'[^a-z0-9]+', '_', name.lower())}.png")
        check(False, name, str(exc).split("\n")[0])
    finally:
        context.close()


def open_page(page: Page, path: str) -> None:
    page.goto(f"{BASE_URL}{path}", wait_until="networkidle")
    page.locator("main h2").first.wait_for()


def rail(page: Page) -> str:
    return page.locator("aside").inner_text()


def undo(page: Page, redo: bool = False) -> None:
    page.evaluate("document.activeElement?.blur()")
    page.keyboard.press("Control+y" if redo else "Control+z")
    page.wait_for_timeout(120)


def project_menu(page: Page, item: str) -> None:
    page.get_by_role("button", name="Проект", exact=True).click()
    page.get_by_role("menuitem", name=item).click()


def first_name(page: Page):
    return page.get_by_label("Имя тега", exact=True).first


def check_static(browser) -> None:
    request = browser.new_context().request
    for source in ["/", *SECTIONS[1:], *ARTICLES]:
        response = request.get(f"{BASE_URL}{source}", max_redirects=0)
        target = f"/ru{source if source != '/' else ''}"
        location = response.headers.get("location", "")
        check(response.status == 308 and location.endswith(target), f"redirect {source}", f"{response.status} {location}")
        # Addresses of the English version before v3.0.0
        old = request.get(f"{BASE_URL}{source}?lang=en", max_redirects=0)
        path = old.headers.get("location", "").split("?")[0]
        check(old.status == 308 and path.endswith(target.replace("/ru", "/en", 1)), f"redirect {source}?lang=en", path)
    for path in ("/nowhere", "/ru/nowhere", "/de/unified"):
        response = request.get(f"{BASE_URL}{path}", max_redirects=0)
        check(response.status == 404 and 'href="/ru"' in response.text(), f"404 page {path}", str(response.status))
    for route in ROUTES:
        html = request.get(f"{BASE_URL}{route}").text()
        check(f'<html lang="{route[1:3]}"' in html, f"language in the HTML of {route}")
    headers = request.get(f"{BASE_URL}/ru").headers
    check("default-src 'self'" in headers.get("content-security-policy", ""), "content security policy")


def check_routes(browser) -> None:
    with scenario(browser, "routes") as page:
        console: list[str] = []
        page.on("console", lambda msg: console.append(msg.text[:200]) if msg.type == "error" else None)
        for route in ROUTES:
            console.clear()
            open_page(page, route)
            body = page.locator("main").inner_text()
            leak = CYRILLIC.search(body) if route.startswith("/en") else None
            problems = [
                problem
                for condition, problem in [
                    (page.locator('script[type="application/ld+json"]').count() != 1, "JSON-LD"),
                    (page.locator('link[rel="alternate"][hreflang]').count() < 3, "hreflang"),
                    (page.evaluate("document.documentElement.scrollWidth > innerWidth"), "horizontal overflow"),
                    (leak is not None, f"Russian text: {body[max(0, leak.start() - 30):leak.start() + 30]!r}" if leak else ""),
                    ("NaN" in body or "Infinity" in body, "NaN or Infinity"),
                    (bool(console), f"console errors {console}"),
                ]
                if condition
            ]
            check(not problems, f"page {route}", "; ".join(problems))
            check(page.locator('main a[href="https://ko-fi.com/glmm1"]').is_visible(), f"coffee button of {route}")
            check("Критично:" not in body and "Critical:" not in body, f"starter project of {route} has no critical remarks")


def check_history(browser) -> None:
    with scenario(browser, "history") as page:
        open_page(page, "/ru/unified")
        count = page.get_by_label("Количество тегов").first
        original = count.input_value()
        count.click()
        page.keyboard.press("Control+a")
        page.keyboard.type("123", delay=60)
        undo(page)
        check(count.input_value() == original, "typing a number is one undo step", count.input_value())
        undo(page, redo=True)
        check(count.input_value() == "123", "redo", count.input_value())

        undo(page)
        count.focus()
        page.evaluate("document.activeElement.blur()")
        undo(page, redo=True)
        check(count.input_value() == "123", "redo survives focus and blur", count.input_value())

        page.wait_for_timeout(500)
        undo(page)
        page.wait_for_timeout(500)
        page.reload(wait_until="networkidle")
        check(count.input_value() == original, "undo survives a reload", count.input_value())

        first_name(page).fill("Edited_Just_Now")
        page.get_by_role("link", name="EN", exact=True).first.click()
        page.wait_for_url("**/en/unified")
        name = page.get_by_label("Tag name", exact=True).first
        name.wait_for()
        check(name.input_value() == "Edited_Just_Now", "last edit survives a language switch", name.input_value())
        check(page.evaluate("document.documentElement.lang") == "en", "page language after the switch")

    with scenario(browser, "toast undo") as page:
        open_page(page, "/ru/unified")
        rows = page.locator("tbody tr")
        before = rows.count()
        page.get_by_role("button", name=re.compile("^Удалить Header")).first.click()
        undo_button = page.get_by_role("status").get_by_role("button", name="Отменить", exact=True)
        check(undo_button.count() == 1, "toast offers to undo a deletion")
        page.get_by_label("Количество тегов").first.fill("77")
        check(undo_button.count() == 0, "toast does not undo newer edits")
        undo(page)
        undo(page)
        check(rows.count() == before, "deleted row is back")


def check_robustness(browser) -> None:
    with scenario(browser, "damaged project file") as page:
        open_page(page, "/ru/unified")
        damaged = {"unifiedTags": [None, {"count": "x"}], "unifiedConfig": {"dataLogs": [None], "retentionDays": "y"}, "comfortTags": 5}
        with page.expect_file_chooser() as chooser:
            project_menu(page, "Загрузить проект (JSON)")
        chooser.value.set_files({"name": "bad.json", "mimeType": "application/json", "buffer": json.dumps(damaged).encode()})
        page.get_by_text("Проект загружен из JSON").wait_for()
        check(page.locator("h1").count() == 1 and "NaN" not in rail(page), "damaged project file does not break the page")

        with page.expect_download():
            project_menu(page, "Сохранить проект (JSON)")
        page.wait_for_timeout(200)
        check(page.get_by_text("Проект сохранён в JSON").count() == 1, "one toast for the JSON export")

    with scenario(browser, "broken storage") as page:
        page.add_init_script("localStorage.setItem('wincc_project_data', '{\"unifiedTags\": [null, 3], \"unifiedConfig\": 7}')")
        open_page(page, "/ru/unified")
        check(page.locator("h1").count() == 1, "damaged browser storage does not break the page")


def check_tables(browser) -> None:
    with scenario(browser, "large table") as page:
        open_page(page, "/ru/unified")
        page.get_by_role("button", name="Пакет +N").click()
        dialog = page.get_by_role("dialog")
        dialog.locator("input").first.fill("400")
        dialog.get_by_role("radio").nth(1).check()
        dialog.get_by_role("button", name="Добавить", exact=True).click()
        page.get_by_text("Добавлено тегов: 400").wait_for()
        box = page.locator("div.overflow-y-auto:has(> table)")
        box.evaluate("el => { el.scrollTop = el.scrollHeight }")
        page.wait_for_timeout(200)
        check(page.get_by_label("Имя тега", exact=True).last.input_value().endswith("400"), "scrolled to the last row")
        search = page.get_by_label("Поиск тегов")
        search.fill("Header")
        page.wait_for_timeout(300)
        search.fill("")
        page.wait_for_timeout(300)
        check(first_name(page).is_visible() and first_name(page).input_value() == "Header_Pressure", "table is not blank after a search")

    with scenario(browser, "deleted log") as page:
        open_page(page, "/ru/unified")
        total = page.get_by_role("button", name=re.compile("Теги архива")).inner_text()
        page.get_by_role("button", name="Data Log", exact=True).click()
        page.get_by_label("Журнал данных").first.select_option(index=1)
        page.get_by_role("button", name=re.compile("Удалить журнал DataLog_2")).click()
        check(page.get_by_role("button", name=re.compile("Теги архива")).inner_text() == total, "tags of a deleted log stay in the result")


def check_comfort(browser) -> None:
    with scenario(browser, "comfort limits") as page:
        open_page(page, "/ru/comfort")
        cycle = page.get_by_label("Цикл архивации в секундах").first
        cycle.fill("60")
        page.wait_for_timeout(200)
        check("Критично:" in rail(page), "overflowing log is reported")
        page.screenshot(path=ARTIFACT_DIR / "comfort_limit.png")
        page.get_by_role("button", name="Разделить на журналы").click()
        page.wait_for_timeout(200)
        text = rail(page)
        check("Критично:" not in text and "7.0 дн" in text, "splitting into logs restores the retention", text[:200])
        page.screenshot(path=ARTIFACT_DIR / "comfort_split.png", full_page=True)
        cycle.fill("1")
        page.get_by_role("button", name="Разделить на журналы").click()
        check(page.get_by_text("Разделить нельзя").count() == 1, "explains why a tag cannot be split")


def check_exchange(browser) -> None:
    with scenario(browser, "TIA exchange") as page:
        open_page(page, "/ru/unified")
        first_name(page).fill("Renamed_Tag")
        page.get_by_role("button", name="Экспорт TIA").first.click()
        with page.expect_download() as download:
            page.get_by_role("menuitem").first.click()
        path = Path(tempfile.mkdtemp()) / "tags.xlsx"
        download.value.save_as(path)
        rows = page.locator("tbody tr").count()

        page.get_by_role("button", name="Экспорт TIA").first.click()
        page.get_by_role("menuitem", name=re.compile("Скрипт для TIA Portal")).click()
        dialog = page.get_by_role("dialog")
        with page.expect_download() as download:
            dialog.get_by_role("button", name=re.compile("Скачать скрипт")).click()
        script = Path(tempfile.mkdtemp()) / "logs.ps1"
        download.value.save_as(script)
        body = script.read_bytes()
        check(download.value.suggested_filename == "WinCC_Logs_TIA_V19.ps1", "TIA Openness script name", download.value.suggested_filename)
        check(body.startswith(b"\xef\xbb\xbf#") and b'"Trend_Logs"' in body, "TIA Openness script holds the logs and a BOM")
        check(dialog.count() == 1, "instructions stay open after the download")
        page.keyboard.press("Escape")

        page.get_by_role("button", name="Очистить").first.click()
        page.get_by_role("dialog").get_by_role("button", name="Очистить").click()
        page.get_by_role("button", name="Импорт TIA").click()
        page.locator("#tia-import-file-input").set_input_files(path)
        page.get_by_role("button", name=re.compile("Импортировать")).click()
        page.get_by_text(re.compile("Импортировано тегов")).wait_for()
        modes = page.get_by_label("Режим записи")
        check(first_name(page).input_value() == "Renamed_Tag", "edited name goes to the export", first_name(page).input_value())
        check(modes.last.input_value() == "onchange", "logging mode survives export and import", modes.last.input_value())
        check(modes.count() == rows - page.locator("aside tbody tr").count() or modes.count() == 4, "all tags are back", str(modes.count()))

        page.get_by_role("button", name="Импорт TIA").click()
        page.locator("#tia-import-file-input").set_input_files(
            {"name": "empty.csv", "mimeType": "text/csv", "buffer": b"foo;bar\r\n1;2\r\n"}
        )
        page.get_by_role("alert").first.wait_for()
        check(page.locator("label .text-emerald-700").count() == 0, "failed import is not shown as a success")

        sample = Path(__file__).resolve().parent.parent / "test_impTeg.xlsx"
        if sample.exists():
            page.locator("#tia-import-file-input").set_input_files(sample)
            page.get_by_text("В файле нет параметров архивации").wait_for()
            check(True, "TIA export without logging parameters is explained")


def check_share(browser) -> None:
    with scenario(browser, "share link") as page:
        open_page(page, "/ru/unified")
        first_name(page).fill("Shared_Tag")
        page.get_by_role("button", name="Поделиться").first.click()
        field = page.get_by_label("Ссылка на расчёт")
        page.wait_for_function("el => el.value.includes('#calc=')", arg=field.element_handle())
        link = field.input_value()
        check("Shared_Tag" not in link and "/ru/unified#calc=1." in link, "link to the calculation", link[:60])
        feedback = page.locator("main").get_by_role("link", name="Сообщить об ошибке").get_attribute("href")
        check(feedback.startswith("https://github.com/M-Galymzhan/wincc-log-architect/issues/new?body="), "feedback link", feedback)

    with scenario(browser, "open a shared link") as page:
        page.goto(link, wait_until="networkidle")
        page.get_by_text("Открыт расчёт из ссылки").wait_for()
        check(first_name(page).input_value() == "Shared_Tag", "new visitor sees the shared calculation at once")
        check("#calc" not in page.url, "the link data leaves the address bar", page.url[:60])

        first_name(page).fill("My_Own_Tag")
        page.wait_for_timeout(500)
        page.goto(link, wait_until="networkidle")
        dialog = page.get_by_role("dialog")
        dialog.get_by_role("button", name="Оставить мой").last.click()
        check(first_name(page).input_value() == "My_Own_Tag", "own calculation is kept on request")
        page.evaluate("link => { location.hash = link.split('#')[1]; }", link)
        dialog.get_by_role("button", name="Открыть", exact=True).click()
        check(first_name(page).input_value() == "Shared_Tag", "own calculation is replaced after a confirmation")
        undo(page)
        check(first_name(page).input_value() == "My_Own_Tag", "opening a link can be undone")

        page.goto(link[: len(link) // 2], wait_until="networkidle")
        page.get_by_text("Ссылка на расчёт повреждена").wait_for()
        check(first_name(page).input_value() == "My_Own_Tag", "damaged link changes nothing")


def check_starter(browser) -> None:
    starter = "Пример расчёта"
    with scenario(browser, "starter example") as page:
        open_page(page, "/ru/unified")
        notice = page.get_by_role("region", name=starter)
        check(notice.count() == 1 and "280 тегов" in notice.inner_text(), "a new visitor is told about the example")
        add = page.get_by_role("button", name="Добавить тег").bounding_box()["y"]
        check(add < 1000, "tags are close to the top", f"{add:.0f}px")
        notice.get_by_role("button", name="Импорт из TIA").click()
        page.get_by_role("dialog").wait_for()
        page.keyboard.press("Escape")
        first_name(page).fill("My_Tag")
        check(notice.count() == 0, "the notice leaves after the first edit")
        undo(page)
        notice.get_by_role("button", name="Начать с нуля").click()
        check(page.get_by_label("Имя тега", exact=True).count() == 0 and notice.count() == 0, "starting from scratch empties the list")
        check("(0)" in page.get_by_role("button", name=re.compile("^Тревоги")).inner_text(), "example alarms leave too")
        check("NaN" not in rail(page), "empty calculation has no NaN")
        undo(page)
        check(notice.count() == 1, "removing the example can be undone")
        for section in ("/comfort", "/professional", "/master-tags"):
            open_page(page, f"/ru{section}")
            notice.get_by_role("button", name="Начать с нуля").click()
            check(notice.count() == 0 and "NaN" not in page.locator("main").inner_text(), f"{section} starts from scratch")

    with scenario(browser, "import over the example") as page:
        open_page(page, "/ru/unified")
        page.get_by_role("button", name="Экспорт TIA").first.click()
        with page.expect_download() as download:
            page.get_by_role("menuitem").first.click()
        path = Path(tempfile.mkdtemp()) / "tags.xlsx"
        download.value.save_as(path)
        page.get_by_role("button", name="Импорт из TIA").click()
        page.locator("#tia-import-file-input").set_input_files(path)
        page.get_by_role("button", name=re.compile("Импортировать")).click()
        page.get_by_text(re.compile("Импортировано тегов")).wait_for()
        check(page.get_by_label("Имя тега", exact=True).count() == 4, "imported tags take the place of the example")


def check_unified(browser) -> None:
    with scenario(browser, "unified platforms") as page:
        open_page(page, "/en/unified")
        page.select_option("#unified-device-model", "pc_rt")
        page.get_by_role("button", name="MS SQL Server").click()
        page.locator("#unified-retention-days").fill("1")
        page.wait_for_timeout(200)
        text = rail(page)
        check("MDF + LDF" in text and "SQL Transaction LDF" in text, "MS SQL mode")
        check(not re.search(r"\d\.\d{3,} (?:MB|GB)", page.locator("main").inner_text()), "sizes are rounded")
        page.select_option("#unified-sql-edition", "express_2025")
        check("50 GB" in rail(page), "limit of SQL Server 2025 Express")

        page.select_option("#unified-device-model", "ubp_mtp700")
        page.wait_for_timeout(200)
        check("50 MB" in rail(page), "Unified Basic log size limit")

        page.goto(f"{BASE_URL}/ru/unified", wait_until="networkidle")
        page.select_option("#unified-device-model", "ucp_mtp1200")
        page.select_option("#unified-tia-version", "v17_or_older")
        page.wait_for_timeout(200)
        check("500" in rail(page) and "V17" in rail(page), "entry limit of TIA Portal V17")
        before = rail(page)
        page.get_by_role("button", name="90 дн", exact=True).first.click()
        page.wait_for_timeout(200)
        check(rail(page) != before, "global retention reaches every log")
        page.get_by_role("button", name="Автоподбор сегмента").click()
        page.get_by_text(re.compile("Подобран оптимальный сегмент")).wait_for()


# Sets the letters of a name to 6.7 px whatever width the system draws, returns the hidden height
LETTER_67_PX = """e => {
    const probe = document.createElement('span');
    const style = getComputedStyle(e);
    probe.style.cssText = 'position:absolute;white-space:pre;letter-spacing:0';
    probe.style.font = style.font;
    probe.textContent = 'M'.repeat(100);
    document.body.append(probe);
    e.style.letterSpacing = `${6.7 - probe.getBoundingClientRect().width / 100}px`;
    probe.remove();
    const over = e.scrollHeight - e.clientHeight;
    e.style.letterSpacing = '';
    return over;
}"""


def check_tia_project(page: Page) -> None:
    """Reader script, a file of a TIA project, findings, transfer and undo."""
    before = first_name(page).input_value()
    page.get_by_role("button", name="Проверить проект TIA").click()
    dialog = page.get_by_role("dialog")
    with page.expect_download() as download:
        dialog.get_by_role("button", name=re.compile("Скачать скрипт")).click()
    script = Path(tempfile.mkdtemp()) / "read.ps1"
    download.value.save_as(script)
    body = script.read_bytes()
    check(body.startswith(b"\xef\xbb\xbf#") and b".Create(" not in body, "reader script has a BOM and creates nothing")

    field = page.locator("#tia-project-file")
    field.set_input_files({"name": "x.json", "mimeType": "application/json", "buffer": b"{}"})
    dialog.get_by_role("alert").wait_for()
    log = {"hours": 720, "maxMb": 1000, "segHours": 24, "segMb": 100, "device": "SDX51"}
    project = {
        "format": "wincc-log-architect/tia-logs", "version": 1, "project": "Demo", "device": "HMI_1 / HMI_RT_1",
        "types": ["MTP1000 Unified Comfort"], "tagCount": 4, "skipped": 0,
        "dataLogs": [{"name": "Trend", **log}], "alarmLogs": [{"name": "Alarms", "classes": [], **log}], "auditLogs": [],
        "tags": [{"name": f"Line_{i}", "type": "Real", "log": "Trend", "mode": "Cyclic", "cycle": "T1s", "factor": 1} for i in range(1, 5)],
    }
    field.set_input_files({"name": "p.json", "mimeType": "application/json", "buffer": json.dumps(project).encode()})
    issues = dialog.locator("#tia-project-issues")
    issues.wait_for()
    text = issues.inner_text()
    check("не назначен класс: Alarms" in text and "Trend" in text, "findings of a TIA project", text[:300])
    check(dialog.get_by_role("alert").count() == 0, "the error goes away with a good file")
    dialog.locator("#tia-storage-size").fill("2")
    page.wait_for_timeout(200)
    check("Он может заполниться" in issues.inner_text(), "card size changes the findings")
    changing = {"type": "Real", "log": "Trend", "mode": "OnChange", "smoothing": "SwingingDoor", "delta": 1}
    worst = {**project, "tags": [{"name": f"Door_{i}", "minSec": 1, "maxSec": 900, **changing} for i in range(5)]}
    field.set_input_files({"name": "w.json", "mimeType": "application/json", "buffer": json.dumps(worst).encode()})
    page.wait_for_timeout(300)
    check("мал для худшего случая" in issues.inner_text() and "В худшем случае" in dialog.inner_text(), "worst case of a TIA project", issues.inner_text()[:300])
    page.screenshot(path=ARTIFACT_DIR / "tia_worst.png")
    field.set_input_files({"name": "p.json", "mimeType": "application/json", "buffer": json.dumps(project).encode()})
    page.wait_for_timeout(300)
    page.screenshot(path=ARTIFACT_DIR / "tia_project.png")
    for width in (360, 768):
        page.set_viewport_size({"width": width, "height": 800})
        page.wait_for_timeout(150)
        check(
            page.evaluate("(() => { const d = document.querySelector('[role=dialog]'); return d.scrollWidth <= d.clientWidth + 1; })()"),
            f"TIA project dialog fits {width}px",
        )
        page.screenshot(path=ARTIFACT_DIR / f"tia_project_{width}.png")
    page.set_viewport_size({"width": 1440, "height": 900})
    dialog.get_by_role("button", name="Открыть в калькуляторе").click()
    dialog.wait_for(state="detached")
    check(first_name(page).input_value() == "Line_1" and "4 тег" in rail(page), "TIA project opens in the calculator", rail(page)[:200])
    undo(page)
    check(first_name(page).input_value() == before, "undo brings the calculator back")

    # 52 characters, the longest name that needs no tooltip
    long_name = "Demo_Conveyor_Drive_1_AI_DB_ai.status.actualSpeed_Av"
    worst["tags"][0]["name"] = long_name
    page.get_by_role("button", name="Проверить проект TIA").click()
    field.set_input_files({"name": "w.json", "mimeType": "application/json", "buffer": json.dumps(worst).encode()})
    dialog.get_by_role("button", name="Открыть в калькуляторе").click()
    dialog.wait_for(state="detached")
    section = page.locator("section", has_text="Уставки по каждому журналу")
    check("худший 1 080 МБ" in section.inner_text().replace("\u00a0", " "), "settings table shows the worst case", section.inner_text()[:400])
    for width in (360, 768, 1280, 1440):
        page.set_viewport_size({"width": width, "height": 900})
        page.wait_for_timeout(200)
        box = first_name(page).evaluate("e => [e.scrollHeight - e.clientHeight, e.scrollWidth - e.clientWidth, e.clientHeight]")
        check(box[0] <= 1 and box[1] <= 1, f"long tag name is fully visible at {width}px", str(box))
        # A letter is about 6.1 px wide on Windows and 6.5 px on Linux; the column has room for 6.7 px
        rounded = first_name(page).evaluate(LETTER_67_PX)
        check(rounded <= 1, f"long tag name fits with wider letters at {width}px", str(rounded))
        heights = page.evaluate("[...document.querySelectorAll('tr[data-card]')].map(r => Math.round(r.offsetHeight))")
        check(max(heights) - min(heights) <= 1, f"a long name keeps the row height at {width}px", str(heights))
        first_name(page).scroll_into_view_if_needed()
        page.screenshot(path=ARTIFACT_DIR / f"long_name_{width}.png")
    section.scroll_into_view_if_needed()
    page.screenshot(path=ARTIFACT_DIR / "worst_table.png")
    first_name(page).press("End")
    first_name(page).press("Enter")
    check(first_name(page).input_value() == long_name, "Enter adds no line to a tag name")

    page.get_by_role("button", name="Экспорт TIA").first.click()
    page.get_by_role("menuitem", name=re.compile("Скрипт для TIA Portal")).click()
    for label, size in (("Обычная работа", b'"maxMb":120,'), ("Худший случай", b'"maxMb":1080,')):
        dialog.get_by_role("radio", name=re.compile(label)).check()
        with page.expect_download() as download:
            dialog.get_by_role("button", name=re.compile("Скачать скрипт")).click()
        script = Path(tempfile.mkdtemp()) / "write.ps1"
        download.value.save_as(script)
        check(size in script.read_bytes(), f"script size: {label}")
    page.screenshot(path=ARTIFACT_DIR / "script_worst.png")
    page.keyboard.press("Escape")

    page.get_by_role("button", name="Проверить, заполнится ли носитель").click()
    dialog.get_by_role("button", name="По худшему случаю").click()
    check(dialog.locator("input").first.input_value() == "1080", "limit dialog fills in the worst case")
    page.screenshot(path=ARTIFACT_DIR / "limit_worst.png")
    page.keyboard.press("Escape")
    undo(page)


def check_plan(browser) -> None:
    with scenario(browser, "plan unified") as page:
        open_page(page, "/ru/unified")
        before = rail(page)
        page.get_by_role("button", name="Подобрать под срок").click()
        dialog = page.get_by_role("dialog")
        result = dialog.locator("#plan-result")
        dialog.get_by_role("radio").nth(1).check()
        dialog.locator("#plan-count").fill("100")
        dialog.locator("#plan-retention").fill("90")
        page.wait_for_timeout(200)
        text = result.inner_text()
        check("писать реже" in text and "носитель от" in text, "plan slows the cycle and names the medium", text[:200])
        page.screenshot(path=ARTIFACT_DIR / "plan_unified.png")
        dialog.locator("#plan-count").fill("6000")
        page.wait_for_timeout(200)
        apply = dialog.get_by_role("button", name=re.compile("применить", re.I))
        check("не удалось" in result.inner_text() and apply.is_disabled(), "impossible plan cannot be applied")
        dialog.locator("#plan-count").fill("100")
        page.wait_for_timeout(200)
        apply.click()
        dialog.wait_for(state="detached")
        check(page.locator("#unified-retention-days").input_value() == "90", "plan sets the retention")
        check("100 тегов" in rail(page), "plan replaces the tags", rail(page)[:200])
        undo(page)
        check(rail(page) == before, "plan is undone in one step")

        page.get_by_role("button", name="Проверить, заполнится ли носитель").click()
        dialog = page.get_by_role("dialog")
        page.select_option("#storage-medium-unified", "sd_32g_indoor", force=True)
        check("поместятся" in dialog.locator("#limit-result").inner_text(), "limits of 1000 MB fit a 32 GB card")
        dialog.locator("input").first.fill("40000")
        page.wait_for_timeout(200)
        check("может заполниться" in dialog.locator("#limit-result").inner_text(), "limits larger than the card are reported")
        page.screenshot(path=ARTIFACT_DIR / "limit_check.png")
        dialog.locator("input").first.fill("1")
        page.wait_for_timeout(200)
        check("весь срок не сохранят" in dialog.inner_text() and "Предел мал" in dialog.inner_text(), "limit that is too small is reported")
        dialog.get_by_role("button", name="Подставить расчётные").click()
        check("Предел мал" not in dialog.inner_text(), "calculated sizes are accepted")
        dialog.locator("input").first.fill("40000")
        dialog.get_by_role("button", name="Сохранить в проект").click()
        check("Он может заполниться" in rail(page), "saved limits give a warning", rail(page)[:300])
        for width in (360, 768, 1024, 1280, 1440):
            page.set_viewport_size({"width": width, "height": 900})
            cut = page.evaluate(
                "[...document.querySelectorAll('nav a [data-tab-name]')].filter(e => e.scrollWidth > e.clientWidth).map(e => e.innerText)"
            )
            check(not cut, f"tab names with a warning fit {width}px", "; ".join(cut))
        page.wait_for_timeout(1200)
        page.reload(wait_until="networkidle")
        page.get_by_role("button", name="Проверить, заполнится ли носитель").click()
        dialog = page.get_by_role("dialog")
        check(dialog.locator("input").first.input_value() == "40000", "limits survive a reload")
        dialog.get_by_role("button", name="Убрать пределы").click()
        check("Он может заполниться" not in rail(page), "limits can be removed")

        check_tia_project(page)

        entry = page.get_by_text("Одна тревога займёт около")
        check("360" in entry.inner_text(), "alarm size without settings")
        page.locator("#alarm-text-chars").fill("100")
        page.locator("#alarm-languages").fill("3")
        page.get_by_label("Тексты на кириллице").check()
        page.wait_for_timeout(200)
        check("900" in entry.inner_text(), "alarm size follows text and languages", entry.inner_text())

    with scenario(browser, "plan comfort") as page:
        open_page(page, "/en/comfort")
        page.get_by_role("button", name="Find settings for a retention").click()
        dialog = page.get_by_role("dialog")
        dialog.locator("#plan-retention").fill("30")
        page.wait_for_timeout(200)
        check(not CYRILLIC.search(dialog.inner_text()), "English plan has no Russian text")
        page.screenshot(path=ARTIFACT_DIR / "plan_comfort.png")
        dialog.get_by_role("button", name="Apply", exact=True).click()
        page.wait_for_timeout(200)
        text = rail(page)
        check("30 d" in text and "Critical:" not in text, "Comfort plan keeps the whole period", text[:300])

    with scenario(browser, "plan phone", viewport={"width": 360, "height": 780}, has_touch=True, is_mobile=True) as page:
        for path, button in (("/ru/unified", "Подобрать под срок"), ("/ru/unified", "Проверить, заполнится ли носитель"), ("/ru/comfort", "Подобрать под срок")):
            open_page(page, path)
            page.get_by_role("button", name=button).click()
            dialog = page.get_by_role("dialog")
            dialog.wait_for()
            page.wait_for_timeout(300)
            cut = dialog.evaluate(
                "d => [...d.querySelectorAll('*')].filter(e => e.getBoundingClientRect().right > innerWidth + 1).length"
            )
            check(cut == 0, f"{path} «{button}» fits a phone", str(cut))
            page.screenshot(path=ARTIFACT_DIR / f"phone_{path[4:]}_{len(button)}.png")

    with scenario(browser, "units") as page:
        for section in SECTIONS[1:]:
            open_page(page, f"/ru{section}")
            text = page.locator("aside").inner_text()
            mixed = re.findall(r"\d ?(?:MB|GB|TB|Mbps|Kbps|/s)\b", text)
            check(not mixed, f"{section} summary uses Russian units", ", ".join(mixed[:5]))


def check_master(browser) -> None:
    with scenario(browser, "master tags") as page:
        open_page(page, "/ru/master-tags")
        page.get_by_role("button", name=re.compile("Редактировать MainBearing1")).click()
        drawer = page.get_by_role("dialog")
        # TIA Portal compares "greater" with the low limit and "less" with the high one
        low, high = drawer.get_by_label("Нижний предел"), drawer.get_by_label("Верхний предел")
        check(low.count() == 1 and low.input_value() == "85" and high.count() == 0, "\"greater\" uses the low limit")
        drawer.get_by_label("Фильтр пределов").select_option("less")
        check(high.count() == 1 and low.count() == 0, "\"less\" uses the high limit")
        drawer.get_by_label("Режим архивирования").select_option("ondemand")
        check(drawer.get_by_label("Бит триггера").count() == 1, "trigger settings")
        page.screenshot(path=ARTIFACT_DIR / "master_inspector.png")
        page.keyboard.press("Escape")
        page.get_by_role("button", name="→ Unified").click()
        page.get_by_role("dialog").get_by_role("button", name=re.compile("Перенести")).click()
        page.wait_for_url("**/ru/unified")
        page.get_by_label("Имя тега", exact=True).first.wait_for()
        check(page.get_by_label("Режим записи").count() == 7, "all master tags reach the calculator")

        page.get_by_role("button", name=re.compile("^Отч[её]т")).first.click()
        report = page.get_by_role("dialog")
        report.get_by_role("button", name="Все платформы").click()
        text = report.inner_text()
        check(all(s in text for s in ("1. WinCC Unified", "2. WinCC Comfort", "3. WinCC Professional", "Замечан")), "report covers all platforms and remarks")
        page.screenshot(path=ARTIFACT_DIR / "report.png")

        page.emulate_media(media="print")
        shade = report.get_by_text("SIMATIC Unified Comfort (MTP1200)").evaluate(
            """el => {
                const context = document.createElement('canvas').getContext('2d');
                context.fillStyle = getComputedStyle(el).color;
                context.fillRect(0, 0, 1, 1);
                return Math.max(...context.getImageData(0, 0, 1, 1).data.slice(0, 3));
            }"""
        )
        check(shade < 90, "report is printed in dark text on white", str(shade))
        check(not page.locator("h1").is_visible(), "only the report is printed")
        page.emulate_media(media="screen")


def check_offline(browser) -> None:
    with scenario(browser, "offline") as page:
        headings = {}
        reader = browser.new_context(service_workers="block").new_page()
        for route in ROUTES:
            reader.goto(f"{BASE_URL}{route}", wait_until="domcontentloaded")
            headings[route] = reader.locator("h1").inner_text()
        reader.context.close()

        # Only one page is visited while the network is available
        open_page(page, "/ru/unified")
        page.evaluate("navigator.serviceWorker.ready.then(() => true)")
        page.wait_for_function(
            """async () => {
                const files = await (await fetch('/precache.json')).json();
                const cache = await caches.open((await caches.keys())[0]);
                const stored = await Promise.all(files.map(url => cache.match(url)));
                return files.length > 30 && stored.every(Boolean);
            }""",
            timeout=60_000,
        )
        page.context.set_offline(True)
        for route in ROUTES:
            page.goto(f"{BASE_URL}{route}", wait_until="domcontentloaded")
            page.locator("main h2").first.wait_for(timeout=15_000)
            check(page.locator("h1").inner_text() == headings[route], f"offline {route}", page.locator("h1").inner_text())
        check(
            page.evaluate(
                "document.fonts.ready.then(() => new Set([...document.fonts].filter(f => f.status === 'loaded').map(f => f.family)).size)"
            )
            == 2,
            "offline fonts",
        )
        open_page(page, "/ru/comfort")
        page.get_by_role("link", name=re.compile("WinCC Pro")).first.click()
        page.wait_for_url("**/ru/professional")
        check(True, "offline navigation between tabs")
        page.get_by_role("button", name="Экспорт TIA").first.click()
        with page.expect_download(timeout=15_000):
            page.get_by_role("menuitem").first.click()
        check(True, "offline Excel export")
        page.get_by_role("button", name=re.compile("^Отч[её]т")).first.click()
        page.get_by_role("dialog").wait_for()
        check(True, "offline report")
        page.keyboard.press("Escape")
        page.get_by_role("button", name=re.compile("Импорт TIA")).click()
        page.locator("#tia-import-file-input").set_input_files(
            {"name": "tags.csv", "mimeType": "text/csv", "buffer": "Name;DataType\r\nPump_1;Real\r\n".encode()}
        )
        page.get_by_role("button", name=re.compile("Импортировать")).wait_for()
        check(True, "offline import")


def check_mobile(browser) -> None:
    with scenario(browser, "mobile", viewport={"width": 375, "height": 812}, has_touch=True, is_mobile=True) as page:
        for section in SECTIONS[1:]:
            open_page(page, f"/ru{section}")
            width = page.evaluate("document.documentElement.scrollWidth")
            check(width <= 375, f"mobile {section} fits the screen", f"{width}px")
            page.screenshot(path=ARTIFACT_DIR / f"mobile_{section[1:]}.png")
        open_page(page, "/ru/unified")
        page.get_by_role("button", name=re.compile("Итоги")).click()
        page.get_by_role("dialog").wait_for()
        page.wait_for_timeout(300)
        page.screenshot(path=ARTIFACT_DIR / "mobile_drawer.png")
        check(True, "mobile summary opens")

    with scenario(browser, "mobile cards", viewport={"width": 360, "height": 780}, has_touch=True, is_mobile=True) as page:
        cards = """() => [...document.querySelectorAll('tr[data-card]')].flatMap(card => {
            const box = card.getBoundingClientRect();
            return [...card.querySelectorAll('td, input, textarea, select, button')].filter(el => {
                const r = el.getBoundingClientRect();
                return r.right > Math.min(box.right, innerWidth) + 1 || r.bottom > box.bottom + 1 || r.width < 14;
            }).map(el => el.ariaLabel || el.dataset.label || el.tagName);
        })"""
        for section in SECTIONS[1:]:
            open_page(page, f"/ru{section}")
            check(page.locator("tr[data-card]").count() > 0 and not page.evaluate(cards), f"{section} cards hold every field", str(page.evaluate(cards)[:5]))
            page.locator("tr[data-card]").first.scroll_into_view_if_needed()
            page.screenshot(path=ARTIFACT_DIR / f"cards_{section[1:]}.png")
            page.get_by_role("button", name="Пакет +N").click()
            dialog = page.get_by_role("dialog")
            dialog.locator("input").first.fill("300")
            dialog.get_by_role("radio").nth(1).check()
            dialog.get_by_role("button", name="Добавить", exact=True).click()
            page.wait_for_timeout(300)
            box = page.locator("div.overflow-y-auto:has(> table)")
            box.evaluate("el => { el.scrollTop = el.scrollHeight }")
            page.wait_for_timeout(300)
            found = page.evaluate(cards)
            check(not found, f"{section} cards of a long list hold every field", str(found[:5]))
            check("300" in page.locator("tr[data-card]").last.evaluate("el => el.innerText + [...el.querySelectorAll('input, textarea')].map(i => i.value)"), f"{section} long list scrolls to the last card")
        open_page(page, "/ru/unified")
        page.get_by_role("button", name=re.compile("^Тревоги")).click()
        check(not page.evaluate(cards), "alarm cards hold every field", str(page.evaluate(cards)[:5]))
        page.locator("tr[data-card]").first.scroll_into_view_if_needed()
        page.screenshot(path=ARTIFACT_DIR / "cards_alarms.png")


def check_theme(browser) -> None:
    with scenario(browser, "theme") as page:
        for section in SECTIONS[1:]:
            open_page(page, f"/ru{section}")
            page.screenshot(path=ARTIFACT_DIR / f"dark_{section[1:]}.png", full_page=True)
        page.get_by_role("button", name="Светлая тема").click()
        page.reload(wait_until="networkidle")
        check(not page.evaluate("document.documentElement.classList.contains('dark')"), "light theme survives a reload")
        for section in SECTIONS[1:]:
            open_page(page, f"/ru{section}")
            page.screenshot(path=ARTIFACT_DIR / f"light_{section[1:]}.png", full_page=True)

    for theme in ("dark", "light"):
        with scenario(browser, f"{theme} theme and language") as page:
            open_page(page, "/ru/unified")
            if theme == "light":
                page.get_by_role("button", name="Светлая тема").click()
            for name, path in (("EN", "**/en/unified"), ("RU", "**/ru/unified")):
                page.get_by_role("link", name=name, exact=True).first.click()
                page.wait_for_url(path)
                page.wait_for_timeout(500)
                is_dark = page.evaluate("document.documentElement.classList.contains('dark')")
                check(is_dark == (theme == "dark"), f"{theme} theme stays after switching to {name}")
            page.get_by_role("link", name="EN", exact=True).first.click()
            page.wait_for_url("**/en/unified")
            page.get_by_label("Tag description").first.wait_for()
            check(
                not CYRILLIC.search(page.get_by_label("Tag description").first.input_value()),
                "starter descriptions follow the language",
            )


def check_layout(browser) -> None:
    """Names must stay readable and pages must not scroll sideways at any width."""
    for width in (360, 640, 768, 1024, 1180, 1280, 1366, 1536, 1920):
        with scenario(browser, f"width {width}", viewport={"width": width, "height": 800}) as page:
            views = [(section, False) for section in SECTIONS[1:]] + [(section, True) for section in SECTIONS[1:4]]
            for section, alarms in views:
                open_page(page, f"/ru{section}")
                if alarms:
                    page.get_by_role("button", name=re.compile("^Тревоги")).click()
                problems = page.evaluate(
                    """() => {
                        const found = [];
                        if (document.documentElement.scrollWidth > innerWidth) found.push('page scrolls sideways');
                        const brand = document.querySelector('header a[href="/ru"] span');
                        if (innerWidth >= 1024 && brand.scrollWidth > brand.clientWidth) found.push('site name is cut');
                        const canvas = document.createElement('canvas').getContext('2d');
                        document.querySelectorAll('main input[type=text], main select').forEach(el => {
                            if (!el.offsetParent) return;
                            const style = getComputedStyle(el);
                            const text = el.tagName === 'SELECT' ? el.selectedOptions[0]?.text : el.value;
                            canvas.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
                            const room = el.getBoundingClientRect().width - 2 - parseFloat(style.paddingLeft)
                                - parseFloat(style.paddingRight) - (el.tagName === 'SELECT' ? 18 : 0);
                            const need = canvas.measureText(text || '').width;
                            if (room < Math.min(need, 70) - 1) {
                                const label = el.ariaLabel || el.labels?.[0]?.innerText || el.id;
                                found.push(`${label}: "${text}" in ${Math.round(room)}px of ${Math.round(need)}px`);
                            }
                        });
                        return [...new Set(found)];
                    }"""
                )
                check(not problems, f"{width}px {section}{' alarms' if alarms else ''}", "; ".join(problems[:6]))


def check_article(browser) -> None:
    for width in (360, 768, 1440):
        with scenario(browser, f"article {width}", viewport={"width": width, "height": 800}) as page:
            for lang, article in [(lang, article) for lang in ("ru", "en") for article in ARTICLES]:
                open_page(page, f"/{lang}{article}")
                check(
                    not page.evaluate("document.documentElement.scrollWidth > innerWidth"),
                    f"{article} {lang} {width}px does not scroll sideways",
                )
                cut = page.evaluate(
                    "[...document.querySelectorAll('article [role=region], article pre')]"
                    ".filter(e => e.scrollWidth > e.clientWidth).map(e => e.ariaLabel || e.textContent.slice(0, 30))"
                )
                check(not cut, f"{article} {lang} {width}px tables fit the screen", "; ".join(cut))
                text = page.locator("main").inner_text()
                check(not re.search(r"\*\*|`|\]\(", text), f"{article} {lang} {width}px has no raw markup")
    with scenario(browser, "article links") as page:
        open_page(page, "/ru/comfort")
        page.locator(f'main a[href="/ru{ARTICLE}"]').click()
        page.wait_for_url(f"**/ru{ARTICLE}")
        page.locator("article h1").wait_for()
        dark = page.evaluate("document.documentElement.classList.contains('dark')")
        page.get_by_role("link", name="English").click()
        page.wait_for_url(f"**/en{ARTICLE}")
        page.get_by_role("link", name="Русский").wait_for()
        check(page.evaluate("document.documentElement.lang") == "en", "article switches the language")
        check(page.evaluate("document.documentElement.classList.contains('dark')") == dark, "article keeps the theme")
        page.locator('article a[href="/en/unified"]').first.click()
        page.wait_for_url("**/en/unified")
        page.get_by_role("button", name="Add tag").first.wait_for()
        check(True, "article opens the calculator")


def check_dialogs(browser) -> None:
    with scenario(browser, "dialogs", viewport={"width": 1280, "height": 800}) as page:
        open_page(page, "/ru/unified")
        page.get_by_role("button", name="Очистить").first.click()
        page.get_by_role("dialog").get_by_role("button", name="Очистить").click()
        page.get_by_role("status").wait_for()
        before = page.locator("h1").bounding_box()["x"]
        page.get_by_role("button", name="Шпаргалка").click()
        dialog = page.get_by_role("dialog")
        dialog.wait_for()
        page.wait_for_timeout(300)
        check(page.locator("h1").bounding_box()["x"] == before, "page does not jump when a dialog opens")
        toast = page.get_by_role("status").bounding_box()
        covered = page.evaluate(
            "([x, y]) => !document.elementFromPoint(x, y)?.closest('[role=status]')",
            [toast["x"] + 20, toast["y"] + 20],
        )
        check(covered, "notification does not cover a dialog")


def launch(playwright):
    custom = os.environ.get("E2E_BROWSER")
    if custom:
        return playwright.chromium.launch(executable_path=custom, args=["--no-sandbox", "--no-proxy-server"])
    try:
        return playwright.chromium.launch()
    except Error:
        return playwright.chromium.launch(channel="msedge")


def main() -> None:
    ARTIFACT_DIR.mkdir(parents=True, exist_ok=True)
    checks = [
        check_static,
        check_routes,
        check_history,
        check_robustness,
        check_tables,
        check_comfort,
        check_exchange,
        check_share,
        check_starter,
        check_unified,
        check_plan,
        check_master,
        check_offline,
        check_mobile,
        check_theme,
        check_layout,
        check_article,
        check_dialogs,
    ]
    wanted = sys.argv[1:]
    with sync_playwright() as playwright:
        browser = launch(playwright)
        for run in checks:
            if not wanted or run.__name__.removeprefix("check_") in wanted:
                run(browser)
        browser.close()

    if failures:
        print(f"\n{len(failures)} CHECKS FAILED")
        for failure in failures:
            print(" -", failure)
        sys.exit(1)
    print("\nALL CHECKS PASSED")


if __name__ == "__main__":
    main()
