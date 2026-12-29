# real chat, real model, network really off. saves timed frames
from playwright.sync_api import sync_playwright
import time,json,sys
B='http://127.0.0.1:5400'
QS=["How do I ask my boss for a week off?","How do I tell a friend I can't lend them money?"]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome');c=b.new_context(viewport={'width':1280,'height':720},device_scale_factor=2);g=c.new_page()
    c.add_init_script("const f=window.fetch;window.fetch=(u,o)=>{const s=String(u?.url??u);return f(s.includes('Qwen3-0.6B-Q4_K_M.gguf')?'/q.gguf':u,o)}")
    g.goto(B+'/app');g.wait_for_timeout(1500);g.click('text=Choose a model >> nth=0');g.wait_for_timeout(800);g.click('dialog li:has-text("Qwen3 0.6B") button:has-text("Download")')
    g.wait_for_selector('dialog li:has-text("Qwen3 0.6B") button:has-text("In use")',timeout=200000);g.click('text=Start chatting');g.wait_for_timeout(600)
    for q in QS:
        if q!=QS[0]:c.set_offline(False);g.get_by_role('button',name='New chat').first.click();g.wait_for_timeout(500)
        k=QS.index(q)
        g.fill('[aria-label="Your message"]',q);g.screenshot(path=f'off/{k}_ready.png')
        c.set_offline(True);print('online?',g.evaluate('navigator.onLine'));g.click('[aria-label="Send"]');t0=time.time();log=[];n=0
        while time.time()-t0<60:
            s=g.locator('[aria-label="Answer"]').last.inner_text() if g.locator('[aria-label="Answer"]').count() else ''
            g.screenshot(path=f'off/{k}_{n:03}.jpg',type='jpeg',quality=93);log.append(round(time.time()-t0,3));n+=1
            if 'Processed on this device' in s:break
        json.dump(log,open(f'off/{k}.json','w'));print(q,n,log[-1]);print(s)
    b.close()
