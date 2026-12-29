import sys
from playwright.sync_api import sync_playwright
def page(p):
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    g=b.new_page(viewport={'width':1080,'height':1080});g.on('console',lambda m:None if 'GL Driver' in m.text or '404' in m.text else print('C',m.text[:200]));g.on('pageerror',lambda e:print('E',e));g.goto('http://127.0.0.1:5601/clips.html');g.evaluate('ready');return b,g
if __name__=='__main__':
    with sync_playwright() as p:
        b,g=page(p)
        for a in sys.argv[2:]:
            n,ts=a.split(':')
            for t in ts.split(','):g.evaluate(f'seek({n},{t})');g.screenshot(path=f'{sys.argv[1]}_{n}_{float(t):05.2f}.jpg',type='jpeg',quality=90)
        b.close()
