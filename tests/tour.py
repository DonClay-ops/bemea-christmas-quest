import sys, time, json
sys.path.insert(0, 'tests')
from playwright.sync_api import sync_playwright
p = sync_playwright().start()
b = p.chromium.launch(executable_path='/opt/pw-browsers/chromium-1228/chrome-linux64/chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
pg = b.new_page(viewport={'width':960,'height':540})
errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
pg.goto('http://localhost:8765/?test'); pg.wait_for_function('window.__game', timeout=60000)
pg.evaluate("__game.start('Tour'); 1"); time.sleep(3)
for i in range(30):
    if pg.evaluate('__game.state().mode')=='play': break
    pg.evaluate('__game.skipCine()'); time.sleep(1)
pg.evaluate("document.querySelector('#hud').style.display='none'")
views = json.loads(sys.argv[1])
for name, office, x, z, yaw, pitch in views:
    if office != pg.evaluate('__game.game.office'): pg.evaluate(f"__game.game.loadOffice('{office}')"); time.sleep(4)
    pg.evaluate(f"__game.teleport({x},{z},{yaw}); __game.game.player.pitch={pitch}; __game.game.player.apply()")
    time.sleep(7)
    pg.screenshot(path=f'/home/claude/shots/tour_{name}.png')
print(errs)
b.close(); p.stop()
