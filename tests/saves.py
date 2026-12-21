"""Run with python tests/saves.py from a clone containing commit 1963716.

Requires Python Playwright and either a system Chromium or Playwright's Chromium.
The two versions run under one local origin in an isolated browser profile.
"""

import json
import shutil
import subprocess
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
BASE = "1963716"


def old_saves(page):
    """Exercise the actual RC's campaign, tactical and flight code to make fixtures."""
    return page.evaluate("""() => {
        const saves = {};
        const record = (name, slot) => {
            if (started) for (let i=0; i<12; i++) update(.05);
            paused = true;
            saves[name] = validateSave(captureSave());
            if (slot) {
                openSaves();
                $('slotWrite'+slot).click();
                closeSaves();
            }
        };
        // Occupy Orion, collect the chapter reward and save a damaged roster.
        gsel='C';
        deployCampaign(1);
        claimStory('energy');
        gp('C').roster[0].hp -= 100;
        saveGalaxy();
        record('campaign', 1);
        gsource='B';
        gsel='D';
        deployCampaign(4);
        orderMove([210,20,-350]);
        record('attack', 2);
        restoreSave(saves.campaign);
        advanceTurn();
        $('defend').click();
        record('defense', 3);
        restoreSave(saves.campaign);
        setupAssault();
        damagePart(stationTarget(), 'shield', 24);
        boardFighter();
        keys.add('b');
        keys.add('q');
        record('assault');
        restoreSave(saves.campaign);
        closeGalaxy();
        scenario=25;
        reset();
        start();
        launchAll();
        boardFighter();
        keys.add('x');
        keys.add('d');
        record('fighter');
        return saves;
    }""")


def comparable(save):
    return {k: v for k, v in save.items() if k != "savedAt"}


def check_restore(page, expected):
    assert page.evaluate("!homeOpen && !saveModal && paused")
    assert page.evaluate("galaxyOpen") == (expected["battle"] is None)
    restored = page.evaluate("validateSave(captureSave())")
    assert comparable(restored) == comparable(expected), "Snapshot changed on restore"
    if expected["battle"]:
        # Resume through the simulation, then pause again before the next frame.
        elapsed = page.evaluate("""() => {
            paused = false;
            for (let i=0; i<10; i++) update(.05);
            paused = true;
            return validateSave(captureSave()).battle.elapsed;
        }""")
        assert elapsed > expected["battle"]["elapsed"]


def upload(page, data):
    page.locator("#saveImport").set_input_files(
        {"name": "backup.json", "mimeType": "application/json", "buffer": data}
    )


def exercise(page, old, saves):
    assert saves["campaign"]["galaxy"]["story"]["chapter"] == 1
    assert saves["attack"]["battle"]["campaign"]["target"] == "D"
    assert saves["defense"]["battle"]["campaign"]["kind"] == "defense"
    assert saves["fighter"]["battle"]["scenario"] == 25
    assert any(s["type"] == "station" and s["parts"]["shield"] == 76
               for s in saves["assault"]["battle"]["ships"])
    for name in ("fighter", "assault"):
        battle = saves[name]["battle"]
        assert battle["mode"] == "pilot"
        assert next(s for s in battle["ships"] if s["id"] == battle["pilot"])["type"] == "fighter"

    assert page.evaluate("galaxy") == saves["campaign"]["galaxy"]
    for slot, name in enumerate(("campaign", "attack", "defense"), 1):
        if slot == 1:
            page.click("#homeLoad")
        else:
            page.evaluate("openSaves()")
        page.click(f"#slotLoad{slot}")
        check_restore(page, saves[name])
        print(f"PASS slot {slot}: {name}")

    for name in ("fighter", "assault"):
        page.evaluate("openSaves()")
        upload(page, json.dumps(saves[name], ensure_ascii=False).encode())
        page.locator("#savePanel").wait_for(state="hidden")
        check_restore(page, saves[name])
        print(f"PASS JSON: {name}")

    page.evaluate("openSaves()")
    page.click("#slotWrite3")
    written = page.evaluate("readSlot(3)")
    assert written["battle"]["elapsed"] > saves["assault"]["battle"]["elapsed"]
    with page.expect_download() as download:
        page.click("#saveExport")
    exported = json.loads(download.value.path().read_bytes())
    assert comparable(exported) == comparable(written)
    # The new export must also pass the old loader, including its flight limits.
    old.evaluate("data => restoreSave(data)", exported)
    assert comparable(old.evaluate("captureSave()")) == comparable(exported)
    page.click("#slotLoad3")
    check_restore(page, written)
    print("PASS overwrite, export, RC restore and reload")

    page.evaluate("openSaves()")
    before = comparable(page.evaluate("captureSave()"))
    storage = page.evaluate("({...localStorage})")
    invalid = [
        b"{",
        json.dumps({**written, "version": 42}).encode(),
        json.dumps({**written, "battle": {**written["battle"], "pilot": -1}}).encode(),
        b"x" * 1_000_001,
    ]
    for payload in invalid:
        page.evaluate("saveStatus('')")
        upload(page, payload)
        page.wait_for_function("$('saveStatus').textContent.startsWith('読み込み失敗')")
        assert page.evaluate("saveModal && paused")
        assert before == comparable(page.evaluate("captureSave()"))
        assert storage == page.evaluate("({...localStorage})")
    print("PASS rejected malformed, unsupported, dangling-reference and oversized imports")


def main():
    errors = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        context = browser.new_context()
        old, page = context.new_page(), context.new_page()
        rc = subprocess.check_output(["git", "show", f"{BASE}:index.html"], cwd=ROOT)

        def load(tab, source):
            tab.set_default_timeout(10_000)
            tab.on("pageerror", lambda error: errors.append(str(error)))
            tab.on("dialog", lambda dialog: dialog.accept())
            tab.route("**/*", lambda route: route.fulfill(body=source, content_type="text/html"))
            tab.goto("http://localhost/index.html?renderer=canvas")

        load(old, rc)
        saves = old_saves(old)
        load(page, (ROOT / "index.html").read_bytes())
        exercise(page, old, saves)
        assert not errors, errors
        assert page.evaluate("!frameFailures && $('err').hidden")
        browser.close()


if __name__ == "__main__":
    main()
