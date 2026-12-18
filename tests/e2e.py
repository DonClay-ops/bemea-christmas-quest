"""End-to-end playthrough of all ten levels in headless Chromium (software WebGL).
Each step teleports next to an interactable, triggers the same handler as pressing E,
advances dialogue, and solves puzzles by clicking their real buttons (window.__auto).
Run:  python -m http.server 8765 -d dist  &  python tests/e2e.py
"""
import sys, time, json
from playwright.sync_api import sync_playwright

URL = 'http://localhost:8765/?test'
CHROME = '/opt/pw-browsers/chromium-1228/chrome-linux64/chrome'
SHOTS = sys.argv[1] if len(sys.argv) > 1 else 'shots'
results = []

def check(name, cond, detail=''):
    results.append((name, bool(cond), detail))
    print(('PASS ' if cond else 'FAIL ') + name + (f' :: {detail}' if detail else ''), flush=True)

DRIVER = r"""
window.__drive = async (id) => {
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  let done = false, err = null;
  __game.interact(id).then(() => done = true, e => { done = true; err = String(e); });
  const t0 = performance.now();
  while (!done) {
    await sleep(50);
    if (performance.now() - t0 > 90000) return 'TIMEOUT';
    if (!document.querySelector('#dialogue').classList.contains('hidden')) { __game.advance(); continue; }
    if (window.__auto) { const a = window.__auto; window.__auto = null; await a(); continue; }
    if (!document.querySelector('#cine').classList.contains('hidden')) { __game.skipCine(); }
  }
  // let follow-up dialogue/cinematics (e.g. after completeLevel) finish
  for (let i = 0; i < 200; i++) {
    await sleep(50);
    if (!document.querySelector('#dialogue').classList.contains('hidden')) { __game.advance(); i = 0; continue; }
    if (!document.querySelector('#cine').classList.contains('hidden')) { __game.skipCine(); i = 0; continue; }
    if (window.__auto) { const a = window.__auto; window.__auto = null; await a(); i = 0; continue; } // e.g. level 5's stage game opens on its own
    if (i > 8) break;
  }
  return err || 'ok';
};
window.__settle = async () => {
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  for (let i = 0; i < 400; i++) {
    await sleep(50);
    if (!document.querySelector('#dialogue').classList.contains('hidden')) { __game.advance(); i = 0; continue; }
    if (!document.querySelector('#cine').classList.contains('hidden')) { __game.skipCine(); i = 0; continue; }
    if (window.__auto) { const a = window.__auto; window.__auto = null; await a(); i = 0; continue; }
    if (i > 10) break;
  }
};
"""

LEVEL_SCRIPTS = {
    1: ['npc:jilna', 'L1:ornament', 'L1:gift', 'L1:poster', 'L1:drawer', 'npc:jilna', 'L1:computer'],
    2: ['npc:altaf', 'npc:sohail', 'L2:ledger', 'L2:sticky', 'L2:vault'],
    3: ['npc:zeshan', 'npc:daniel', 'L3:warehouse'],
    4: ['npc:arslan', 'npc:tanver', 'npc:supriya', 'npc:muteeb', 'L4:dash'],
    5: ['npc:swetha', 'L5:frag1', 'L5:frag2', 'L5:frag3', 'npc:shilpa:1', 'npc:mubeen'],
    6: ['npc:clay', 'L6:asset1', 'L6:asset2', 'L6:asset3', 'npc:angel', 'npc:fazil', 'npc:tasneem', 'npc:fafroune'],
    7: ['L7:panel', 'L7:sym:snowflake', 'L7:sym:star', 'L7:sym:bell', 'L7:sym:tree', 'L7:panel', 'L7:lift'],
    8: ['npc:sairam', 'L8:doc1', 'L8:doc2', 'L8:doc3', 'npc:akhil', 'npc:zakir', 'npc:jawad'],
    9: ['npc:claire', 'L9:hrdoc1', 'L9:hrdoc2', 'npc:mir', 'npc:umair', 'npc:claire', 'L9:shelf'],
    10: ['ZONE', 'L10:slots', 'L10:chest'],
}

def main():
    p = sync_playwright().start()
    b = p.chromium.launch(executable_path=CHROME, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    ctx = b.new_context(viewport={'width': 1024, 'height': 600})
    pg = ctx.new_page()
    errs = []
    pg.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e) + ' ' + (e.stack or '')[:500]))
    pg.on('console', lambda m: errs.append('console.error ' + m.text) if m.type == 'error' else None)
    pg.goto(URL); pg.wait_for_function('window.__game', timeout=90000); time.sleep(1)
    pg.evaluate(DRIVER)
    check('Boot: game object and main menu', pg.evaluate("getComputedStyle(document.querySelector('#menu')).display") == 'flex')
    check('Boot: software GL detected -> low quality', pg.evaluate('__game.stats().quality') == 'low', pg.evaluate('__game.game.gpuName'))

    # ---- start a new adventure (intro cinematic is skippable)
    pg.evaluate("__game.start('QA Elf')")
    pg.evaluate('__settle()')
    st = pg.evaluate('__game.state()')
    check('Start: in play mode, level 1, office 903', st['mode'] == 'play' and st['level'] == 1 and st['office'] == '903', json.dumps(st)[:200])

    # ---- movement + collision: walk forward (towards the reception desk) and confirm we stop before it
    pg.evaluate('__game.teleport(0, 8.6, 0)')
    # step the controller deterministically (headless frame rate is ~1 fps), holding W for 5 s of game time
    pg.keyboard.down('KeyW')
    z = pg.evaluate("(()=>{const g=__game.game; for(let i=0;i<100;i++) g.update(0.05, 0.05); return g.player.pos.z})()")
    pg.keyboard.up('KeyW')
    check('Movement: W moves the player forward', z < 8.4, f'z={z}')
    check('Collision: reception desk blocks the player', z > 4.5, f'z={z}')

    # ---- hint costs points
    pg.evaluate("__game.hint()"); time.sleep(0.3)
    pg.evaluate("document.querySelector('#modal-body .btn.gold').click()"); time.sleep(0.3)
    pg.evaluate("__game.closeModal()"); time.sleep(0.2)
    check('Hints: hint counter increments', pg.evaluate('__game.state().hints') == 1)

    pg.screenshot(path=f'{SHOTS}/l1_reception.png')
    for lvl in range(1, 11):
        for step in LEVEL_SCRIPTS[lvl]:
            if step == 'ZONE':
                pg.evaluate('__game.teleport(0, -11, 0)'); pg.wait_for_function("__game.state().flags.includes('L10:enter')", timeout=60000); pg.evaluate('__settle()')
                check('L10: chamber entry zone fires', 'L10:enter' in pg.evaluate('__game.state().flags'))
                continue
            r = pg.evaluate(f"__drive('{step}')")
            if r != 'ok': check(f'L{lvl} step {step}', False, r)
        pg.evaluate('__settle()')
        st = pg.evaluate('__game.state()')
        check(f'Level {lvl} complete + key collected', f'levelDone:{lvl}' in st['flags'] and lvl in st['keys'], f"keys={st['keys']} level={st['level']}")
        if lvl == 4: pg.screenshot(path=f'{SHOTS}/l4_ops_synced.png')
        if lvl == 6:
            pg.screenshot(path=f'{SHOTS}/l6_sales.png')
            bad = []
            for npc in ['jilna','altaf','sohail','zeshan','daniel','tanver','supriya','shilpa:0','muteeb','arslan','shilpa:1','swetha','mubeen','clay','fafroune','angel','tasneem','fazil']:
                if pg.evaluate(f"__drive('npc:{npc}')") != 'ok': bad.append(npc)
            check('All 18 Office 903 character placements respond to interaction (17 people; Shilpa has 2 role placements)', not bad, str(bad))
            for fn in ['mapModal', 'inventoryModal', 'pauseMenu', 'settingsModal', 'howToPlay']:
                pg.evaluate(f"__game.{fn}()"); time.sleep(0.3)
                ok = pg.evaluate("!document.querySelector('#modal').classList.contains('hidden')")
                pg.evaluate("__game.closeModal()"); time.sleep(0.2)
                check(f'UI: {fn} opens', ok)
        if lvl == 7:
            check('Elevator transition loads Office 207', st['office'] == '207', st['office'])
            pg.screenshot(path=f'{SHOTS}/l8_office207.png')
            # hidden presents in 903 can no longer be reached; collect 207 ones later
        if lvl == 9:
            pg.screenshot(path=f'{SHOTS}/l9_chamber_open.png')
            bad = [n for n in ['claire','sairam','akhil','mir','zakir','jawad','umair'] if pg.evaluate(f"__drive('npc:{n}')") != 'ok']
            check('All 7 Office 207 employees respond to interaction', not bad, str(bad))
        if lvl == 3:
            # collect the five hidden presents in Office 903 + an easter egg
            for pid in ['present:p903-1', 'present:p903-2', 'present:p903-3', 'present:p903-4', 'present:p903-5']:
                pg.evaluate(f"__drive('{pid}')")
            check('Hidden presents (903) collected', pg.evaluate('__game.state().presents') == 5)
        if lvl == 8:
            for pid in ['present:p207-1', 'present:p207-2', 'present:p207-3', 'present:p207-4', 'present:p207-5']:
                pg.evaluate(f"__drive('{pid}')")
            check('Hidden presents (207) collected', pg.evaluate('__game.state().presents') == 10)
            # save / resume test: reload the page and continue
            pg.evaluate('__game.game.update(0.016)')
            before = pg.evaluate('__game.state()')
            pg.reload(); pg.wait_for_function('window.__game', timeout=90000); time.sleep(1); pg.evaluate(DRIVER)
            pg.evaluate('__game.continueGame()'); time.sleep(1)
            after = pg.evaluate('__game.state()')
            check('Save & resume after reload (level, keys, office, presents)', after['level'] == before['level'] and after['keys'] == before['keys'] and after['office'] == '207' and after['presents'] == 10, f"{before['level']}/{after['level']} {after['office']}")
            # restart-level test on level 9 (before doing it): take one step then restart
            pg.evaluate("__drive('npc:claire')")
            pg.evaluate("__game.restartLevel()"); time.sleep(0.5)
            st9 = pg.evaluate('__game.state()')
            check('Restart level clears only current-level progress', 'L9:claire' not in st9['flags'] and st9['keys'] == before['keys'], str(st9['keys']))
        if lvl == 10:
            time.sleep(14)  # finale sequence (names, then final card)
            pg.screenshot(path=f'{SHOTS}/finale.png')
    st = pg.evaluate('__game.state()')
    check('Adventure completed', st['completed'] is True)
    card = pg.evaluate("document.querySelector('.final-card')?.innerText || ''")
    check('Final screen shows stats + ranking', 'Total score' in card and 'Final ranking' in card, card.replace('\n', ' | ')[:300])
    check('All 10 keys tracked', sorted(st['keys']) == list(range(1, 11)), str(st['keys']))
    # leaderboard demo
    pg.evaluate("__game.leaderboard()"); time.sleep(1)
    lb = pg.evaluate("document.querySelector('#modal-body').innerText")
    check('Leaderboard (demo mode) lists the player and is labelled DEMONSTRATION', 'QA Elf' in lb and 'DEMONSTRATION' in lb)
    pg.screenshot(path=f'{SHOTS}/leaderboard.png')
    pg.evaluate("__game.closeModal()")
    # every employee interacted? check NPC count per office
    check('No uncaught page errors', not errs, '\n'.join(errs[:5]))
    b.close(); p.stop()
    fails = [r for r in results if not r[1]]
    print(f'\n{len(results) - len(fails)}/{len(results)} checks passed')
    json.dump([{'check': n, 'pass': ok, 'detail': d} for n, ok, d in results], open(f'{SHOTS}/e2e_results.json', 'w'), indent=1)
    sys.exit(1 if fails else 0)

main()
