import os
import re
import sys
from playwright.sync_api import sync_playwright

BASE_URL = os.environ.get("E2E_BASE_URL", "http://127.0.0.1:3000")
ARTIFACT_DIR = os.environ.get("E2E_ARTIFACT_DIR", os.path.join(os.getcwd(), ".e2e-screenshots"))
os.makedirs(ARTIFACT_DIR, exist_ok=True)

ROUTES = [
    "/ru",
    "/en",
    "/ru/unified",
    "/en/unified",
    "/ru/comfort",
    "/en/comfort",
    "/ru/professional",
    "/en/professional",
    "/ru/master-tags",
    "/en/master-tags",
]

LEGACY_REDIRECTS = [
    ("/", "/ru"),
    ("/unified", "/ru/unified"),
    ("/comfort", "/ru/comfort"),
    ("/professional", "/ru/professional"),
    ("/master-tags", "/ru/master-tags"),
]

CYRILLIC_RE = re.compile(r"[А-Яа-яЁё]")


def main():
    failures = []

    with sync_playwright() as p:
        launch_kwargs = {"headless": True}
        local_app = os.environ.get("LOCALAPPDATA", "")
        candidates = [
            os.path.join(local_app, "ms-playwright", "chromium-1223", "chrome-win64", "chrome.exe"),
            os.path.join(local_app, "ms-playwright", "chromium-1223", "chrome-win", "chrome.exe"),
            os.path.join(local_app, "ms-playwright", "chromium_headless_shell-1223", "chrome-headless-shell-win64", "chrome-headless-shell.exe"),
            os.path.join(local_app, "ms-playwright", "chromium_headless_shell-1223", "chrome-win", "headless_shell.exe"),
        ]
        found_exe = next((c for c in candidates if os.path.exists(c)), None)
        if found_exe:
            launch_kwargs["executable_path"] = found_exe
        else:
            launch_kwargs["channel"] = "msedge"
        browser = p.chromium.launch(**launch_kwargs)

        # 1. Verify legacy redirects
        ctx_req = browser.new_context()
        for src, expected_path in LEGACY_REDIRECTS:
            resp = ctx_req.request.get(f"{BASE_URL}{src}", max_redirects=0)
            loc = resp.headers.get("location", "")
            if resp.status not in (301, 302, 307, 308) or not loc.endswith(expected_path):
                failures.append(f"Redirect {src}: expected redirect to {expected_path}, got {resp.status} -> {loc}")
            else:
                print(f"[PASS] Redirect {src} -> {loc} ({resp.status})")
        ctx_req.close()

        # 2. Audit all 10 static SSR routes on desktop 1440x900
        context = browser.new_context(viewport={"width": 1440, "height": 900})
        page = context.new_page()

        console_errors = []
        page_errors = []
        page.on("console", lambda msg: console_errors.append(msg.text) if msg.type == "error" else None)
        page.on("pageerror", lambda err: page_errors.append(str(err)))

        seen_h1s = {}
        for route in ROUTES:
            console_errors.clear()
            page_errors.clear()
            resp = page.goto(f"{BASE_URL}{route}", wait_until="networkidle")
            if not resp or resp.status != 200:
                failures.append(f"Route {route}: HTTP {resp.status if resp else 'None'}")
                continue

            h1_text = page.locator("h1").first.inner_text().strip()
            title = page.title().strip()
            if not h1_text or not title:
                failures.append(f"Route {route}: missing h1 or title")

            # Check duplicate microdata FAQPage is absent and JSON-LD is present
            microdata_faq = page.locator('[itemtype="https://schema.org/FAQPage"]').count()
            jsonld_count = page.locator('script[type="application/ld+json"]').count()
            hreflang_ru = page.locator('link[rel="alternate"][hreflang="ru"]').count()
            hreflang_en = page.locator('link[rel="alternate"][hreflang="en"]').count()

            if microdata_faq != 0:
                failures.append(f"Route {route}: duplicate microdata FAQPage found ({microdata_faq})")
            if jsonld_count < 1:
                failures.append(f"Route {route}: missing JSON-LD script")
            if hreflang_ru < 1 or hreflang_en < 1:
                failures.append(f"Route {route}: missing mutual hreflang links (ru={hreflang_ru}, en={hreflang_en})")

            # Check overflow on 1440px
            overflow = page.evaluate("() => document.documentElement.scrollWidth > window.innerWidth")
            if overflow:
                failures.append(f"Route {route} (1440px): horizontal overflow detected")

            # Check zero Cyrillic leakage on /en routes (ignore language switcher text "RU"/"EN" - Latin anyway)
            if route.startswith("/en"):
                body_text = page.locator("main").inner_text()
                if CYRILLIC_RE.search(body_text):
                    match = CYRILLIC_RE.search(body_text)
                    idx = match.start()
                    snippet = body_text[max(0, idx - 25) : idx + 35].replace("\n", " ")
                    failures.append(f"Route {route}: Cyrillic leak in EN main text near '{snippet}'")

            if console_errors or page_errors:
                msg = f"Route {route}: console/page errors: {console_errors + page_errors}"
                failures.append(msg)
                print(f"[FAIL] {msg}")
            else:
                print(f"[PASS] SSR {route} | H1: {h1_text[:48]} | JSON-LD={jsonld_count}")
            seen_h1s[route] = h1_text

        # 3. Interactive tests
        # 3a. Unified PC RT -> MS SQL Server switch
        page.goto(f"{BASE_URL}/en/unified", wait_until="networkidle")
        page.select_option("#unified-device-model", "pc_rt")
        page.get_by_role("button", name="MS SQL Server").click()
        page.wait_for_timeout(150)
        main_txt = page.locator("main").inner_text()
        if "MDF + LDF" not in main_txt or "SQL Transaction LDF" not in main_txt:
            failures.append("Unified PC RT MS SQL switch did not update KPI rail to MDF + LDF")
        else:
            print("[PASS] Unified PC RT MS SQL Server mode updates KPIs live")

        page.screenshot(path=os.path.join(ARTIFACT_DIR, "desktop_en_unified_dark.png"), full_page=False)

        # 3b. Add tag + Undo (Ctrl+Z)
        add_btn = page.get_by_role("button", name="Add tag")
        initial_rows = page.locator("tbody tr").count()
        add_btn.click()
        page.wait_for_timeout(100)
        after_add_rows = page.locator("tbody tr").count()
        page.locator("h1").click()  # ensure focus not inside input
        page.keyboard.press("Control+z")
        page.wait_for_timeout(150)
        after_undo_rows = page.locator("tbody tr").count()
        if after_add_rows != initial_rows + 1 or after_undo_rows != initial_rows:
            failures.append(f"Undo/Redo check failed: initial={initial_rows}, after_add={after_add_rows}, after_undo={after_undo_rows}")
        else:
            print(f"[PASS] Add tag + Ctrl+Z Undo ({initial_rows} -> {after_add_rows} -> {after_undo_rows})")

        # 3c. Comfort buffered numeric input 25000 without cursor jump
        page.goto(f"{BASE_URL}/ru/comfort", wait_until="networkidle")
        rec_input = page.locator("#comfort-records-per-log")
        rec_input.click()
        rec_input.fill("")
        rec_input.type("25000")
        rec_input.blur()
        page.wait_for_timeout(100)
        val = rec_input.input_value()
        if val != "25000":
            failures.append(f"Comfort buffered numeric input expected '25000', got '{val}'")
        else:
            print("[PASS] Comfort buffered NumericInput accepts '25000' without clamping")

        # 3d. ReportModal opened from MasterTagsTab is NOT blank
        page.goto(f"{BASE_URL}/ru/master-tags", wait_until="networkidle")
        page.get_by_role("button", name="Отчет").click()
        page.wait_for_timeout(200)
        dialog_txt = page.locator('[role="dialog"]').inner_text()
        if "1. WinCC Unified" not in dialog_txt or "2. WinCC Comfort" not in dialog_txt:
            failures.append("ReportModal opened from Master Tags was missing platform summaries")
        else:
            print("[PASS] ReportModal from Master Tags renders all platform sections cleanly")
        page.keyboard.press("Escape")

        # 3e. v3.1.0 Per-log TIA table, Days/Hours SegmentDurationInput & Global Retention Inheritance
        page.goto(f"{BASE_URL}/ru/unified", wait_until="networkidle")
        u_main = page.locator("main").inner_text()
        for expected_log in ("Trend_Logs", "Alarms_log", "Events_log"):
            if expected_log not in u_main:
                failures.append(f"Unified per-log TIA table missing '{expected_log}'")
        # Click '7 дн' segment preset -> verify TIA TimeSpan 7.00:00:00 (168 ч)
        page.get_by_role("button", name="7 дн", exact=True).last.click()
        page.wait_for_timeout(150)
        u_after_7d = page.locator("main").inner_text()
        if "7.00:00:00" not in u_after_7d:
            failures.append("SegmentDurationInput 7d preset did not render TIA TimeSpan '7.00:00:00'")
        else:
            print("[PASS] SegmentDurationInput 7d preset updates TIA TimeSpan to 7.00:00:00")

        # Verify global retentionDays change propagates immediately to total archive size
        kpi_before = page.locator("aside").inner_text()
        page.get_by_role("button", name="90 дн", exact=True).first.click()
        page.wait_for_timeout(150)
        kpi_after = page.locator("aside").inner_text()
        if kpi_before == kpi_after:
            failures.append("Changing global retentionDays to 90d did not update KPI rail (inheritance bug)")
        else:
            print("[PASS] Global retentionDays change propagates immediately to per-log totals")
        page.screenshot(path=os.path.join(ARTIFACT_DIR, "desktop_ru_unified_v31_dark.png"), full_page=True)

        # 3f. Professional screenshot (Desktop Dark)
        page.goto(f"{BASE_URL}/ru/professional", wait_until="networkidle")
        page.screenshot(path=os.path.join(ARTIFACT_DIR, "desktop_ru_professional_dark.png"), full_page=False)

        # 3g. Light mode persistence across reload + Desktop Light screenshot
        page.goto(f"{BASE_URL}/ru/unified", wait_until="networkidle")
        page.get_by_role("button", name="Светлая тема").click()
        page.wait_for_timeout(150)
        page.reload(wait_until="networkidle")
        is_dark = page.evaluate("() => document.documentElement.classList.contains('dark')")
        if is_dark:
            failures.append("Light theme did not persist across reload (FOUC/persistence issue)")
            print("[FAIL] Light theme did not persist across reload")
        else:
            print("[PASS] Light theme persists cleanly across reload")
        page.screenshot(path=os.path.join(ARTIFACT_DIR, "desktop_ru_unified_light.png"), full_page=False)

        # Restore dark theme if currently light
        if not is_dark:
            page.get_by_role("button", name="Темная тема").click()

        # 4. Mobile 375x812 checks (Dark + Light + Drawer)
        mobile_ctx = browser.new_context(viewport={"width": 375, "height": 812})
        m_page = mobile_ctx.new_page()
        m_page.goto(f"{BASE_URL}/ru/unified", wait_until="networkidle")
        m_overflow = m_page.evaluate("() => document.documentElement.scrollWidth > window.innerWidth")
        if m_overflow:
            sw = m_page.evaluate("() => document.documentElement.scrollWidth")
            failures.append(f"Mobile 375px /ru/unified overflow: scrollWidth={sw} > 375")
        else:
            print("[PASS] Mobile 375px /ru/unified has zero horizontal overflow")
        m_page.screenshot(path=os.path.join(ARTIFACT_DIR, "mobile_ru_unified_dark.png"), full_page=False)

        # Open mobile KPI Drawer
        m_page.get_by_role("button", name=re.compile("Итоги")).click()
        m_page.wait_for_timeout(200)
        if m_page.locator('[role="dialog"]').count() < 1:
            failures.append("Mobile KPI summary drawer did not open")
        else:
            print("[PASS] Mobile sticky bottom bar opens KPI summary Drawer")
        m_page.screenshot(path=os.path.join(ARTIFACT_DIR, "mobile_ru_kpi_drawer.png"), full_page=False)
        m_page.keyboard.press("Escape")
        mobile_ctx.close()

        # 5. Offline PWA Service Worker verification
        pwa_ctx = browser.new_context(viewport={"width": 1280, "height": 800})
        pwa_page = pwa_ctx.new_page()
        pwa_page.goto(f"{BASE_URL}/ru/unified", wait_until="networkidle")
        sw_ready = pwa_page.evaluate(
            """async () => {
                if (!('serviceWorker' in navigator)) return false;
                const reg = await navigator.serviceWorker.ready;
                return Boolean(reg && reg.active);
            }"""
        )
        # Second navigation so SW controls page and caches assets
        pwa_page.reload(wait_until="networkidle")
        pwa_ctx.set_offline(True)
        try:
            pwa_page.reload(wait_until="domcontentloaded", timeout=10000)
            offline_h1 = pwa_page.locator("h1").first.inner_text().strip()
            if not offline_h1:
                failures.append("Offline PWA reload rendered empty h1")
            else:
                print(f"[PASS] Offline PWA Service Worker active={sw_ready}, offline reload H1='{offline_h1[:40]}'")
        except Exception as exc:
            failures.append(f"Offline PWA reload failed: {exc}")
        finally:
            pwa_ctx.set_offline(False)
            pwa_ctx.close()

        context.close()
        browser.close()

    if failures:
        print("\n=== E2E AUDIT FAILURES ===")
        for f in failures:
            print(" -", f)
        sys.exit(1)

    print("\n=== ALL E2E PLAYWRIGHT CHECKS PASSED ===")


if __name__ == "__main__":
    main()
