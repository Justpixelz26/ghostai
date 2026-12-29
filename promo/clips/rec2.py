from playwright.sync_api import sync_playwright
import time,json
B='http://127.0.0.1:5400';QS=["Give me 3 cheap ideas for a rainy Saturday with kids.","Write a short text to cancel dinner tonight.","How do I calm down before a job interview?"]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome');c=b.new_context(viewport={'width':520,'height':640},device_scale_factor=3);g=c.new_page()
    c.add_init_script("const f=window.fetch;window.fetch=(u,o)=>{const s=String(u?.url??u);return f(s.includes('Qwen3-0.6B-Q4_K_M.gguf')?'/q.gguf':u,o)}")
    g.goto(B+'/app');g.wait_for_timeout(1500);g.click('button:has-text("Choose a model") >> nth=0');g.wait_for_timeout(800);g.click('dialog li:has-text("Qwen3 0.6B") button:has-text("Download")')
    g.wait_for_selector('dialog li:has-text("Qwen3 0.6B") button:has-text("In use")',timeout=200000);g.click('text=Start chatting');g.wait_for_timeout(600)
    for k,q in enumerate(QS):
        c.set_offline(False)
        if k:g.get_by_role('button',name='Show chats').click();g.wait_for_timeout(500);g.get_by_role('button',name='New chat').last.click();g.wait_for_timeout(600)
        g.fill('[aria-label="Your message"]',q);g.screenshot(path=f'of/{k}_ready.png');c.set_offline(True);g.click('[aria-label="Send"]');t0=time.time();log=[];n=0
        while time.time()-t0<45:
            s=g.locator('[aria-label="Answer"]').last.inner_text() if g.locator('[aria-label="Answer"]').count() else ''
            g.screenshot(path=f'of/{k}_{n:03}.jpg',type='jpeg',quality=93);log.append(round(time.time()-t0,3));n+=1
            if 'Processed on this device' in s:break
        json.dump(log,open(f'of/{k}.json','w'));print('##',q,n,log[-1],g.evaluate('navigator.onLine'));print(s)
    b.close()
