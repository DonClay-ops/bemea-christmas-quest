import sys, time, json
from playwright.sync_api import sync_playwright
p = sync_playwright().start()
b = p.chromium.launch(executable_path='/opt/pw-browsers/chromium-1228/chrome-linux64/chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
pg = b.new_page(viewport={'width':960,'height':540})
errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
pg.goto('http://localhost:8765/?test'); pg.wait_for_function('window.__game', timeout=60000)
pg.evaluate("__game.setQuality('medium')"); time.sleep(8)
pg.screenshot(path='/home/claude/shots/t2_menu.png')
pg.evaluate("__game.start('Tour'); 1"); time.sleep(3)
for i in range(30):
    if pg.evaluate('__game.state().mode')=='play': break
    pg.evaluate('__game.skipCine()'); time.sleep(1)
pg.evaluate("for (let i=1;i<=6;i++){__game.store.set('levelDone:'+i); __game.store.addKey(i);} __game.store.run.level=7; __game.game.magic=0.7; __game.game.loadOffice('903');")
time.sleep(4)
views=[["recep",-1.5,8.5,0.5,0.05],["ops",-11,-1.5,0.6,0.08],["fin",10,7.5,-2.3,0.1]]
for name,x,z,yaw,pitch in views:
    pg.evaluate(f"__game.teleport({x},{z},{yaw}); __game.game.player.pitch={pitch}; __game.game.player.apply(); __game.game.magic=0.7")
    time.sleep(9); pg.screenshot(path=f'/home/claude/shots/t2_{name}.png')
pg.evaluate("for (let i=7;i<=9;i++){__game.store.set('levelDone:'+i); __game.store.addKey(i);} __game.store.set('L10:insert'); __game.store.run.level=10; __game.game.loadOffice('207')"); time.sleep(4)
pg.evaluate("__game.teleport(5.5,-15.5,0.75); __game.game.player.pitch=0.05; __game.game.player.apply(); __game.game.magic=1")
time.sleep(9); pg.screenshot(path='/home/claude/shots/t2_chamber.png')
print(errs)
b.close(); p.stop()
