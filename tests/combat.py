"""Deterministic Chromium smoke tests for rendering, combat, touch and boarding."""

import shutil
from pathlib import Path

from playwright.sync_api import sync_playwright

HTML = (Path(__file__).resolve().parents[1] / "index.html").read_text(encoding="utf-8")

# Give the test pilot access to the same mission clock as the rendered game.
# The shipped game does not expose the player's position or a way to skip combat.
HOOK = "function aimTarget() {"
assert HTML.count(HOOK) == 1
INSTRUMENTED = HTML.replace(HOOK, """
    window.raidTest = {player, reactor, update, keys, live, lineOfSight, frame,
                       state: () => [time, ending, !!program]};
""" + HOOK)


def load(browser, errors, mobile=False):
    page = browser.new_page(
        viewport={"width": 390, "height": 844} if mobile else {"width": 1100, "height": 660},
        has_touch=mobile, is_mobile=mobile,
    )
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script("""
        // Drive the actual update and render functions directly, including on software GPUs.
        window.requestAnimationFrame = () => 1;
        let seed = 246;
        Math.random = () => (seed = (Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
    """)
    page.route("**/*", lambda route: route.fulfill(body=INSTRUMENTED, content_type="text/html"))
    page.goto("http://localhost/game?renderer=" + ("canvas" if mobile else "gpu"))
    assert page.evaluate("homeOpen && document.getElementById('home').offsetWidth > 0")
    assert page.evaluate("fallback") == mobile
    page.evaluate("render()")
    return page


def combat(page):
    page.evaluate("document.getElementById('sortie').click()")
    assert page.evaluate("fighterPilot() && raidAvailable(stationTarget())")
    page.keyboard.press("j")
    assert page.evaluate("!boarding.active && locked === stationTarget()")
    page.keyboard.down("d")
    page.keyboard.down("b")
    page.keyboard.down("x")
    page.evaluate("()=>{for(let i=0;i<6;i++)update(1/30);render()}")
    assert page.evaluate("pilotShip.yaw<0 && pilotShip.bank>0 && pilotShip.boost<100 && pilotShip.evadeTime>0")
    for key in "dbx":
        page.keyboard.up(key)
    page.keyboard.press("f")
    assert page.evaluate("bridgeActive()")
    page.evaluate("render()")
    page.keyboard.press("h")
    assert page.evaluate("bridgeActive() && !fighterPilot()")
    page.keyboard.down("w")
    page.keyboard.down("q")
    assert page.evaluate("""() => {
        const h=pilotShip.p[1],z=pilotShip.p[2];
        for(let i=0;i<15;i++)update(1/30);
        render();
        return pilotShip.p[1]>h && pilotShip.p[2]>z
    }""")
    page.keyboard.up("q")
    page.keyboard.up("w")
    page.keyboard.press("f")
    page.keyboard.press("v")
    assert page.evaluate("mode==='tactical' && !bridgeActive()")
    assert page.evaluate("gl.getError() === gl.NO_ERROR")
    # A center just behind the near plane still has visible wing geometry.
    assert page.evaluate("""() => {
        camera();
        const contact = ships.find(s=>s.team && s.wing);
        contact.p=add(cam.eye,mul(cam.f,.5));
        render();
        $('pilot').click();
        $('fleetToggle').click();
        document.querySelector('#fleet [data-id="2"]').click();
        return pilotShip===ships[1] && pilotShip.type==='carrier' && !fallback;
    }""")
    print("PASS WebGL, boost, evade, yaw, cockpit, bridge, command handoff")


def raid(page):
    # Fly to the boarding range using actual flight and hostile AI, without teleporting.
    assert page.evaluate("""() => {
        launchSortie();
        for(let i=0;i<310 && fighterPilot() && dist(stationTarget().p,pilotShip.p)>532;i++)update(1/30);
        updateUI();render();
        return fighterPilot() && dist(stationTarget().p,pilotShip.p)<=540;
    }""")
    page.keyboard.press("j")
    assert page.evaluate("boarding.active && paused && raidTest.state()[2]")
    before = page.evaluate("elapsed")
    page.evaluate("raidTest.frame(performance.now())")
    page.keyboard.press("Escape")
    assert page.evaluate("!boarding.active && !paused && stationTarget().parts.weapons === 100")
    page.keyboard.press("j")
    assert page.evaluate("""() => {
        const g=raidTest,p=g.player;
        for(let i=0;i<2600 && g.state()[1]===null;i++){
            const enemies=g.live();
            const t=enemies.find(e=>g.lineOfSight(p,e)) || (!enemies.length && g.reactor);
            g.keys.clear();
            if(t){p.yaw=Math.atan2(t.x-p.x,t.z-p.z);g.keys.add(' ')}
            else {p.yaw=0;g.keys.add('w')}
            g.update(.02);
        }
        g.update(2);
        g.frame(performance.now());
        return g.state()[1] && !boarding.active && !paused && !g.live().length &&
            !stationTarget().parts.shield && !stationTarget().parts.weapons &&
            !raidAvailable(stationTarget()) && !g.reactor.hp;
    }""")
    assert page.evaluate("elapsed") == before
    page.evaluate("restoreSave(captureSave())")
    assert page.evaluate("paused && !raidAvailable(stationTarget())")
    print("PASS station approach, retreat, guards, reactor, return and save")


def fleet(page):
    page.evaluate("showHome(); $('skirmish').click()")
    for size in [5, 15, 25]:
        result = page.evaluate("""size => {
            reset();
            document.querySelector('[data-size="'+size+'"]').click();
            $('start').click();
            if(scenario!==size || !started || homeOpen || galaxyOpen)throw Error('skirmish did not start');
            $('launchAll').click();
            let peak=0;
            for(let i=0;i<6000 && !finished;i++){
                if(i%100===0){reinforce(0);launchAll()}
                update(.05);
                if(i===300)render();
                peak=Math.max(peak,ships.filter(s=>s.alive).length);
                if(i%400===0 && !finished)validateSave(captureSave());
            }
            return [finished,peak,ships.length,elapsed,ships.every(s=>s.p.every(Number.isFinite))];
        }""", size)
        done, peak, total, elapsed, valid = result
        assert done and valid and peak > size * 2, result
        print(f"PASS {size} vs {size}, peak {peak} units, {total} total, {elapsed:.2f}s")


def touch(page):
    page.locator("#sortie").tap(force=True)
    page.evaluate("updateUI();render()")
    assert page.evaluate("fighterPilot() && fallback")
    assert page.evaluate("""() => {
        const yaw = pilotShip.yaw;
        dragFighter(pilotShip,50,-15,W,H);
        update(.05);
        return pilotShip.yaw<yaw && pilotShip.pitch>0;
    }""")
    page.locator("#pilotView").tap(force=True)
    assert page.evaluate("bridgeActive()")
    page.set_viewport_size({"width": 844, "height": 390})
    page.evaluate("resize();updateUI();render()")
    assert page.evaluate("W>H && document.querySelector('#firepad').offsetWidth>0")
    page.evaluate("pilotShip.p=[0,10,520];updateUI()")
    page.locator("#enterRaid").tap(force=True)
    page.evaluate("raidTest.frame(performance.now())")
    assert page.evaluate("boarding.active && !raidTest.state()[2]")
    page.locator("#raidFire").tap(force=True)
    assert page.evaluate("raidTest.player.heat>0")
    page.locator("#raidExit").tap(force=True)
    assert page.evaluate("!boarding.active && !paused")
    page.evaluate("beginRaid()")
    assert page.evaluate("""() => {
        const g=raidTest;
        for(let i=0;i<3000 && g.state()[1]===null;i++)g.update(.02);
        g.update(2);g.frame(performance.now());
        return g.state()[1]===false && !boarding.active && !paused && raidAvailable(stationTarget());
    }""")
    print("PASS Canvas, portrait/landscape, touch controls, raid defeat, re-entry")


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"), args=["--enable-unsafe-swiftshader"])
        errors = []
        desktop = load(browser, errors)
        combat(desktop)
        raid(desktop)
        fleet(desktop)
        desktop.close()
        touch(load(browser, errors, mobile=True))
        browser.close()
        assert not errors, errors
