from playwright.sync_api import sync_playwright
import json
U='http://127.0.0.1:5400';A="JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN";B="DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263"
# figures read from DEX Screener and RugCheck through the live site on Dec 28, 2026
D={A:('JUP',.1922,2.07,654064555,400734.44,487375.32),B:('Bonk',.000001892,1.18,166521279,207320.68,342377.28)}
T={A:{'creator':None,'made':None,'holders':2953178,'rugged':False,'insiders':5705,'changeable':True,'launchpad':None,'locked':0,'risks':[{'name':'Mutable metadata','about':'Token metadata can be changed by the owner','level':'warn'}]},B:{'creator':'9AhKqLR67hwapvG8SA2JFXaCshXc9nALJjpKaHZrsbkw','made':None,'holders':2141884,'rugged':False,'insiders':0,'changeable':True,'launchpad':None,'locked':100,'risks':[{'name':'Mutable metadata','about':'Token metadata can be changed by the owner','level':'warn'}]}}
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome')
    c=b.new_context(viewport={'width':393,'height':852},device_scale_factor=3,is_mobile=True,has_touch=True,permissions=['clipboard-read','clipboard-write','notifications']);g=c.new_page()
    def w(r):
        if r.request.method=='GET':return r.fulfill(json={'on':True,'key':'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM'})
        d=r.request.post_data_json;import time;r.fulfill(json={'id':'11111111-1111-4111-8111-111111111111','token':'t'} if d['act']=='start' else {'ok':True,'checked':time.time()-120,'troubled':False,'events':[]})
    c.route('**/api/watch',w);c.route('**/api/token?*',lambda r:r.fulfill(json=T[r.request.url.split('mint=')[1]]))
    c.route('https://api.dexscreener.com/tokens/**',lambda r:r.fulfill(json=[{'url':'https://dexscreener.com/x','baseToken':{'address':a,'symbol':v[0],'name':v[0]},'priceUsd':str(v[1]) if v[1]>.001 else '0.000001892','liquidity':{'usd':v[4]},'marketCap':v[3],'volume':{'h24':v[5]},'priceChange':{'h24':v[2]}} for a,v in D.items()],headers={'access-control-allow-origin':'*'}))
    c.add_init_script("PushManager.prototype.getSubscription=async()=>null;PushManager.prototype.subscribe=async()=>({endpoint:'https://fcm.googleapis.com/x',getKey:()=>new Uint8Array(16).buffer});Notification.requestPermission=async()=>'granted'")
    B1=lambda t:g.get_by_role('button',name=t,exact=True);S=lambda n:g.screenshot(path=f'p/{n}.png')
    # watcher
    g.goto(U+'/app/agents');B1('Create Watcher').click();g.fill('#aw',A);B1('Save agent').click();g.wait_for_timeout(500);S('w0');bb=B1('Turn it on').bounding_box();print('turn on',bb);B1('Turn it on').click();g.get_by_text('On. We check every 10 minutes').wait_for();g.wait_for_timeout(900);g.evaluate('scrollTo(0,0)');S('w1')
    # coin check: an Analyst with two tools
    g.goto(U+'/app/agents');B1('Create Analyst').click();g.wait_for_timeout(400);g.get_by_role('button',name='Settings').last.click();g.wait_for_timeout(400)
    for l in('Token market','Token safety check','Find tokens','Save a note'):
        x=g.locator('dialog[open] label',has_text=l).locator('input');x.first.uncheck() if x.count() and x.first.is_checked() else None
    B1('Save agent').click();g.wait_for_timeout(400);g.fill('#goal',f'{A} {B}');S('c0');print('run',B1('Run').bounding_box());B1('Run').click();g.get_by_text('Save report').wait_for(timeout=60000);g.wait_for_timeout(500);g.locator('article').screenshot(path='p/c1.png');print(g.inner_text('article')[:1500]);print('art',g.locator('article').bounding_box())
    # share
    g.goto(U+'/app/agents');B1('Create Scout').click();g.wait_for_timeout(500);S('s0');print('share',B1('Share').bounding_box());B1('Share').click();g.wait_for_timeout(500);S('s1');print('copy',B1('Copy link').bounding_box());l=g.input_value('[aria-label="Link to this agent"]');B1('Copy link').click();g.get_by_text('Link copied').wait_for();S('s2')
    g.goto(l);g.reload();g.wait_for_timeout(1200);S('s3');print('add',B1('Add this agent').bounding_box(),g.evaluate('document.documentElement.scrollHeight'));g.screenshot(path='p/s3f.png',full_page=True);B1('Add this agent').click();g.wait_for_timeout(700);g.get_by_role('button',name='Close').last.click();g.wait_for_timeout(500);S('s4');c.close()
    # home page cards
    c=b.new_context(viewport={'width':1440,'height':900},device_scale_factor=3);g=c.new_page();g.goto(U+'/');g.wait_for_timeout(1500);g.add_style_tag(content='.stage,header.top{display:none!important}*{outline:none!important}')
    R=g.locator('article',has_text='You decide what an agent may do');R.scroll_into_view_if_needed();g.wait_for_timeout(600)
    a=R.bounding_box();print('rules',a);sw=lambda grp,t:R.get_by_role('group',name=grp).get_by_role('button',name=t)
    def shot(n):g.evaluate('document.activeElement.blur()');g.wait_for_timeout(450);R.screenshot(path=f'p/{n}.png')
    shot('r0')
    for i,(q,t) in enumerate((('Web search','Allow'),('Solana data','Off'),('Prices','Ask'))):
        x=sw(q,t).bounding_box();print(q,t,round(x['x']-a['x']+x['width']/2),round(x['y']-a['y']+x['height']/2));sw(q,t).click();shot(f'r{i+1}')
    print(R.inner_text())
    I=g.locator('article',has_text="A web page can't give orders");I.scroll_into_view_if_needed();g.wait_for_timeout(500);a=I.bounding_box();R=I;shot('i0');x=I.get_by_role('button').bounding_box();print('inj',a,round(x['x']-a['x']+x['width']/2),round(x['y']-a['y']+x['height']/2));I.get_by_role('button').click();shot('i1');print(I.inner_text());b.close()
