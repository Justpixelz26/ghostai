import sys,time
from playwright.sync_api import sync_playwright
def page(p):
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-gpu-vsync'])
    g=b.new_page(viewport={'width':1920,'height':1080});g.on('console',lambda m:print('C',m.text[:200]));g.on('pageerror',lambda e:print('E',e));g.goto('http://127.0.0.1:5600/film.html');g.evaluate('ready');return b,g
if __name__=='__main__':
    with sync_playwright() as p:
        b,g=page(p)
        for t in sys.argv[2].split(','):
            a=time.time();g.evaluate(f'seek({t})');g.screenshot(path=f'{sys.argv[1]}_{float(t):05.2f}.jpg',type='jpeg',quality=92);print(t,round(time.time()-a,2),end=' ')
        b.close()
