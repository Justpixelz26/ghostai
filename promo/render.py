import sys,cv2,numpy as np,os
from playwright.sync_api import sync_playwright
from shot import page
a,b=int(sys.argv[1]),int(sys.argv[2]);S=4;os.makedirs('fr',exist_ok=True)
with sync_playwright() as p:
    br,g=page(p)
    for n in range(a,b):
        f=f'fr/{n:04}.jpg'
        if os.path.exists(f):continue
        S=16 if any(x<=n<y for x,y in((62,90),(130,152),(217,235),(284,306),(345,374),(374,392),(472,494),(495,506),(522,540),(616,646))) else 4
        acc=0
        still=False
        for k in range(S):
            g.evaluate(f'seek({min(25.99,n/30+k/S/60):.5f})');im=cv2.imdecode(np.frombuffer(g.screenshot(type='jpeg',quality=96),np.uint8),1).astype(np.float32);acc=acc+im
        im=acc/S;cv2.imwrite(f,np.clip(im+np.random.default_rng(n).normal(0,.8,im.shape[:2])[...,None],0,255).astype(np.uint8),[1,96])
    br.close()
