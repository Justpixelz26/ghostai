import sys,cv2,numpy as np,os
from playwright.sync_api import sync_playwright
from shot import page
LEN={1:12,2:13.4,3:12,4:12,5:12.8,6:12}
# fastest moves get more in-between pictures
FAST={1:[(2.3,3.2),(8.7,9.5)],2:[(2.5,3.1),(9,9.7),(11,11.8)],3:[(1.9,2.7),(4.2,5)],4:[(1.7,2.6),(9,9.9)],5:[(.4,1.5),(1.8,2.6),(8.3,9.4)],6:[(1.8,2.6),(4.6,5.9),(9.1,9.7)]}
os.makedirs('fr',exist_ok=True)
with sync_playwright() as p:
    br,g=page(p)
    for v in map(int,sys.argv[1:]):
        for n in range(round(LEN[v]*30)):
            f=f'fr/{v}_{n:04}.jpg'
            if os.path.exists(f):continue
            t=n/30;S=10 if any(a<=t<b for a,b in FAST[v]) else 4;acc=0
            for k in range(S):g.evaluate(f'seek({v},{min(LEN[v]-.01,t+k/S/60):.5f})');acc=acc+cv2.imdecode(np.frombuffer(g.screenshot(type='jpeg',quality=96),np.uint8),1).astype(np.float32)
            cv2.imwrite(f,np.clip(acc/S,0,255).astype(np.uint8),[1,96])
    br.close()
