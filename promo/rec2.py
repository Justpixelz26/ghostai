from playwright.sync_api import sync_playwright
import time,json
B='http://127.0.0.1:5400'
W={"query":{"pages":{"68316":{"title":"Heat pump","extract":"A heat pump is a device that uses mechanical or electric energy to transfer heat (as thermal energy) from one space to another. The mechanical heat pump uses electric power to transfer heat by compression. Specifically, it transfers thermal energy by means of a heat pump and refrigeration cycle, cooling one space and warming the other. \nIn winter, a heat pump can move heat from the cool outdoors to warm a house; in summer, it may also be designed to move heat from the house to the warmer outdoors, functioning in the same manner as an air conditioner. As it transfers rather than generates heat, it is more energy-efficient than heating by gas boiler."}}}}
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome')
    # --- phone agent
    c=b.new_context(viewport={'width':393,'height':852},device_scale_factor=3,is_mobile=True,has_touch=True);g=c.new_page()
    c.add_init_script("const f=window.fetch;window.fetch=(u,o)=>{const s=String(u?.url??u);return f(s.includes('Qwen3-0.6B-Q4_K_M.gguf')?'/q.gguf':u,o)}")
    c.route('https://en.wikipedia.org/**',lambda r:r.fulfill(json=W,headers={'access-control-allow-origin':'*'}));c.route('https://hn.algolia.com/**',lambda r:r.abort())
    g.goto(B+'/app/agents');g.get_by_role('button',name='Create Explainer').click();g.wait_for_timeout(500);g.get_by_role('button',name='Settings').last.click();g.wait_for_timeout(500)
    g.get_by_role('tab',name='This browser').click();g.wait_for_timeout(400);g.click('dialog li:has-text("Qwen3 0.6B") button:has-text("Download")');g.wait_for_selector('dialog li:has-text("Qwen3 0.6B") button:has-text("In use")',timeout=200000)
    g.get_by_label('Public web sources').select_option('ask');g.get_by_label('Search discussion').uncheck();g.get_by_role('button',name='Save agent').click();g.wait_for_timeout(600)
    g.fill('#goal','How does a heat pump work?');g.screenshot(path='ph/a.png');g.get_by_role('button',name='Run').click()
    n=0;t0=time.time();st='wait'
    g.get_by_role('button',name='Allow once').wait_for(timeout=120000);g.wait_for_timeout(300)
    g.evaluate("scrollTo(0,0)");g.screenshot(path='ph/ask.png');bb=g.get_by_role('button',name='Allow once').bounding_box();print('allow at',bb,g.evaluate('scrollY'))
    g.get_by_role('button',name='Allow once').tap();t0=time.time();log=[]
    while time.time()-t0<100:
        g.screenshot(path=f'ph/r{n:03}.jpg',type='jpeg',quality=93);log.append(round(time.time()-t0,2));n+=1
        if g.get_by_text('Save report').count():break
        if g.get_by_role('button',name='Allow once').count() and time.time()-t0>2:print('asks again');g.get_by_role('button',name='Allow once').tap()
    json.dump(log,open('ph/log.json','w'));print(n,log[-1]);print(g.inner_text('article')[:1500]);c.close()
    # --- lock note + journey, on the page itself with frozen time
    c=b.new_context(viewport={'width':1440,'height':900},device_scale_factor=2);g=c.new_page();g.goto(B+'/');g.wait_for_timeout(1500)
    g.add_style_tag(content='.stage,header.top{display:none!important}')
    L=g.locator('article:has(.w-lock)');L.scroll_into_view_if_needed();g.wait_for_timeout(600);L.screenshot(path='lk/a.png')
    g.fill('#ln-p','my own secret words');L.screenshot(path='lk/b.png')
    g.clock.install();g.get_by_role('button',name='Encrypt').click()
    for i in range(200):
        g.wait_for_timeout(50)if False else time.sleep(.05);g.clock.run_for(30)
        if g.locator('.w-lock output').count():break
    for i in range(48):
        L.screenshot(path=f'lk/e{i:02}.png');g.clock.run_for(28);time.sleep(.02)
    print('lock done');c.close()
    c=b.new_context(viewport={'width':1440,'height':900},device_scale_factor=2);g=c.new_page();g.goto(B+'/');g.wait_for_timeout(1500);g.add_style_tag(content='.stage,header.top{display:none!important}.jr-n small{font-size:1.02rem!important}')
    J=g.locator('.jr');J.scroll_into_view_if_needed();g.wait_for_timeout(500);print('jr',J.bounding_box(),[g.locator(s).bounding_box() for s in('.jr-n >> nth=0','.jr-w','.jr-n.end','.jr-b button >> nth=1')]);J.screenshot(path='jr/cloud.png')
    print(g.evaluate("document.querySelector('.jr').getAnimations({subtree:true}).map(a=>[a.animationName,JSON.stringify(a.effect.getComputedTiming().duration),a.effect.target.className||a.effect.target.tagName])"))
    q="How do I tell my family I lost my job?"
    for i in range(0,len(q)+1):
        g.fill('.jr textarea',q[:i] or ' ');J.screenshot(path=f'jr/t{i:02}.png')
    g.get_by_role('button',name='GhostAi, in your browser').click();g.wait_for_timeout(900);J.screenshot(path='jr/here.png');c.close();b.close()
