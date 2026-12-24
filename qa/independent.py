#!/usr/bin/env python3
"""Independent QA with loopback-only browser requests; needs Python, Playwright, Chromium.
Run from lab02/qa: python independent.py --root ../out --baseline ../public-snapshot.
Only writes evidence in --output. All game saves are synthetic, in temporary browser contexts.
"""
import argparse, contextlib, hashlib, http.server, json, mimetypes, os, re, threading, traceback, urllib.parse
from pathlib import Path
from playwright.sync_api import sync_playwright
ap=argparse.ArgumentParser()
ap.add_argument('--root',type=Path,required=True)
ap.add_argument('--baseline',type=Path,required=True)
ap.add_argument('--output',type=Path,default=Path('evidence'))
ap.add_argument('--chromium',default='/usr/bin/chromium')
ap.add_argument('--only', nargs='*')
args=ap.parse_args()
root=args.root.resolve();base=args.baseline.resolve();out=args.output.resolve();out.mkdir(parents=True,exist_ok=True)
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
 def __init__(self,*a,**kw):super().__init__(*a,directory=str(root),**kw)
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
url='http://127.0.0.1:'+str(server.server_port)
R={'suites':{},'files':{},'layout':{},'resources':{}}
def hashfile(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def check(x,msg):assert x,msg
def browser_context(browser,width=1366,height=768,mobile=False):
 c=browser.new_context(viewport={'width':width,'height':height},is_mobile=mobile,has_touch=mobile,device_scale_factor=1,accept_downloads=True)
 p=c.new_page();errors=[];failed=[];outside=[]
 c.on('page',lambda p:p.on('pageerror',lambda error:errors.append(str(error))))
 p.on('pageerror',lambda error:errors.append(str(error)))
 c.on('response', lambda r: failed.append((r.status,r.url)) if r.status>=400 else None)
 def route(r):
  if r.request.url.startswith(url+'/'):r.continue_()
  elif r.request.url.startswith(('data:','blob:','about:','file:')):r.continue_()
  else:outside.append(r.request.url);r.abort()
 c.route('**/*',route)
 return c,p,errors,failed,outside
def end(c,errors,failed,outside,label):
 R['resources'][label]={'errors':errors,'failed':failed,'external':outside}
 c.close()
 check(not errors,f'JS errors: {errors}')
 check(not failed,f'HTTP errors: {failed}')
 check(not outside,f'Unexpected external load: {outside}')
def layout(p,label):
 a=p.evaluate('''() => ({vw:innerWidth,vh:innerHeight,w:document.documentElement.scrollWidth,h:document.documentElement.scrollHeight})''')
 R['layout'][label]=a
 check(a['w']<=a['vw']+2,f'Horizontal overflow: {a}')
def click(p,selector,mobile):
 if mobile:p.locator(selector).tap()
 else:p.locator(selector).click()
def qa_portfolio(browser,mobile=False):
 label='mobile' if mobile else 'desktop'
 c,p,e,f,o=browser_context(browser,390 if mobile else 1366,844 if mobile else 900,mobile)
 try:
  p.goto(url+'/ubity-lab/')
  p.wait_for_selector('#run')
  layout(p,label)
  p.evaluate("localStorage.setItem('astromine-save-v1','QA_SENTINEL');localStorage.setItem('qa-port','PRESERVE')")
  for mode,expected in [(0,['+0 кредитов','+800 кредитов']),(1,['2 выделено','1 выделено']),(0,['+0 кредитов','+800 кредитов'])]:
   click(p,f'[data-mode="{mode}"]',mobile);click(p,'#run',mobile)
   p.wait_for_function("document.querySelector('#run').textContent.includes('Повторить')")
   got=p.locator('.pair strong').all_text_contents()
   print(label,mode,got,p.locator('.pair small').all_text_contents())
   # Old result may be variable in amount of duplicate active buttons; require exact observed expected.
   check(got==expected,f'mode={mode}, expected {expected}, got {got}')
   check(p.locator('.pair .bad').count()==1 and p.locator('.pair .good').count()==1,'Old/new classification')
   check(p.evaluate("localStorage.getItem('astromine-save-v1')")== 'QA_SENTINEL','Probe wrote game storage')
   check(p.evaluate("localStorage.getItem('qa-port')")== 'PRESERVE','Probe removed unrelated storage')
   check(p.locator("iframe").count()==0,'Probe leaked iframe')
  p.locator('details summary').first.click()
  for img in p.locator('#why img').all():
   check(img.evaluate("x=>x.complete&&x.naturalWidth>0"),"Missing probe screenshot")
  p.locator('#test').screenshot(path=str(out/f'{label}-demo.png'))
  for i,tid in enumerate(p.locator('[data-show]').evaluate_all('xs=>xs.map(x=>x.dataset.show)')):
   b=p.locator('[data-show]').nth(i)
   b.tap() if mobile else b.click()
   d=p.locator('dialog');check(d.is_visible(),f'Case {tid} fails')
   check(len(d.inner_text())>40,f'Case text missing {tid}')
   if d.locator('[data-answer="1"]').count():d.locator('[data-answer="1"]').click();check('Верно' in d.locator('[role=status]').inner_text(),'GERDA KIT exercise')
   if tid=='astro':d.screenshot(path=str(out/f'{label}-astro-case.png'))
   click(p,'dialog form button',mobile);check(not d.is_visible(),f'Case {tid} not closed')
  # all local links in page and in inert templates: static verification to avoid opening external Sites.
  refs=p.evaluate("""() => [...document.querySelectorAll('a[href],img[src],script[src],link[href]'),...Array.from(document.querySelectorAll('template')).flatMap(t=>[...t.content.querySelectorAll('a[href],img[src],script[src],link[href]')])].map(e=>[e.tagName,e.getAttribute('href')||e.getAttribute('src')]).filter(e=>e[1])""")
  local=[];external=[]
  for tag,ref in refs:
   if ref.startswith('#'):
    if ref!='#':check(p.locator(ref).count()==1,f'missing anchor {ref}')
    continue
   target=urllib.parse.urljoin(p.url,ref);parsed=urllib.parse.urlparse(target)
   if not target.startswith(url+'/'):
    external.append(target);continue
   path=root/urllib.parse.unquote(parsed.path.lstrip('/'))
   if path.is_dir():path=path/'index.html'
   check(path.is_file(),f'Broken local reference {ref}')
   local.append(ref)
  R['files'][label]={'local_refs':sorted(set(local)),'external_refs':sorted(set(external))}
  p.goto(url+'/ubity-lab/')
  p.screenshot(path=str(out/f'{label}-homepage.png'),full_page=False)
  layout(p,label+'-after')
 finally:end(c,e,f,o,label)
def qa_game(browser,game,mobile=False):
 label=game+('-mobile' if mobile else '-desktop')
 c,p,e,f,o=browser_context(browser,390 if mobile else 1280,844 if mobile else 720,mobile)
 try:
  p.goto(url+'/'+game+'/')
  if game=='astromine':
   click(p,'#btn-new-game',mobile)
   p.wait_for_selector('#modal-actions button')
   btn=p.locator('#modal-actions button').last
   # Specialist QA tests all variants, here check accessible closure on representative physical screen emulation.
   if mobile:
    btn.scroll_into_view_if_needed();btn.tap()
   else:btn.click()
   p.wait_for_selector('#modal-overlay.hidden',state='attached')
   p.wait_for_selector('#game-screen:not(.hidden)')
   check(p.locator('#tabs .tab').count()==7,'AstroMine nav failed')
  else:
   click(p,'#launchShift',mobile);p.wait_for_selector('#gameScreen:not([hidden])')
   check(p.locator('#board').is_visible(),'Orbit board absent')
   if not mobile:p.keyboard.press('ArrowLeft');p.keyboard.press('Space')
   check(p.locator('#points').inner_text()!='','Orbit telemetry absent')
  layout(p,label);p.screenshot(path=str(out/(label+'.png')))
 finally:end(c,e,f,o,label)
def qa_hashes():
 lab=root/'ubity-lab'
 preserved={}
 for folder in ['old','new']:
  for f in (base/folder).rglob('*'):
   if f.is_file():
    rel=f.relative_to(base);check((lab/rel).is_file() and hashfile(f)==hashfile(lab/rel),f'Probe/source changed: {rel}')
    preserved[str(rel)]=hashfile(f)
 for rel in ['probe.js','orbit/index.html','docs/Ubity-Junior-QA.pdf','docs/Ubity-Portfolio.pdf','docs/Ubity-QA.pdf','docs/QA-evidence.zip','docs/Research.txt','docs/GERDA-PILOT.txt']:
  check(hashfile(base/rel)==hashfile(lab/rel),f'Protected file changed: {rel}')
  preserved[rel]=hashfile(base/rel)
 R['files']['preserved']=preserved
 R['files']['release_sha']={name:hashfile(root/name/'index.html') for name in ['ubity-lab','astromine','orbitfoundry']}
 for folder,files in [('astromine',['index.html','game.js','ui.js','scene.js','styles.css']),('orbitfoundry',['index.html'])]:
  for fn in files:
   check(hashfile(root/folder/fn)==hashfile(lab/'play'/folder/fn),f'Bundled fallback differs from latest {folder}/{fn}')
  canonical=root/folder/('OrbitFoundry.html' if folder=='orbitfoundry' else 'index.html')
  source=base.parent/'base'/('OrbitFoundry-v2.0/OrbitFoundry-v2.0' if folder=='orbitfoundry' else 'astromine-v3.9.2/astromine')
  if source.exists():
   for fn in files:
    check(hashfile(root/folder/fn)==hashfile(source/fn),f'Runtime differs from provided version {folder}/{fn}')
  if folder=='orbitfoundry':check(hashfile(canonical)==hashfile(root/folder/'index.html'),'Orbit canonical HTML != index')
def qa_narrow(browser):
 for width,height in [(320,568),(844,390)]:
  label=f'portfolio-{width}x{height}'
  c,p,e,f,o=browser_context(browser,width,height,True)
  try:
   p.goto(url+'/ubity-lab/');layout(p,label)
   p.locator('[data-show="astro"]').tap()
   d=p.locator('dialog');check(d.is_visible(),'Dialog missing')
   b=d.bounding_box();check(b['width']<=width+2 and b['height']<=height+2,'Dialog exceeds viewport')
   # Scroll dialog to lower action without shifting background.
   d.locator('a').last.scroll_into_view_if_needed()
   p.locator('dialog form button').tap();check(not d.is_visible(),'Dialog close unreachable')
  finally:end(c,e,f,o,label)
def qa_release_gate(browser):
 # Intercepted synthetic GitHub origin; no calls to the public site occur.
 records=[]
 for host,subdir in [('https://ubityk.github.io','/ubity-lab/'),('https://example.invalid','/ubity-lab/'),('https://ubityk.github.io','/preview/')]:
  prod=(host,subdir)==('https://ubityk.github.io','/ubity-lab/')
  c=browser.new_context()
  requests=[];errors=[]
  p=c.new_page();p.on('pageerror',lambda error:errors.append(str(error)))
  def route(r):
   u=urllib.parse.urlparse(r.request.url)
   requests.append([r.request.method,r.request.url])
   if not r.request.url.startswith(host+'/'):r.abort();return
   path=root/urllib.parse.unquote(u.path.lstrip('/').replace('preview/','ubity-lab/',1) if subdir=='/preview/' else u.path.lstrip('/'))
   if path.is_dir():path=path/'index.html'
   if path.is_file():r.fulfill(status=200,content_type=mimetypes.guess_type(path)[0] or 'application/octet-stream',body=path.read_bytes())
   else:r.fulfill(status=404,body='not found')
  c.route('**/*',route)
  p.goto(host+subdir)
  p.wait_for_function("document.querySelectorAll('a[data-launch]').length>=2")
  def expect(name,prefix=''):
   a=p.locator(f'{prefix}a[data-launch="{name}"]')
   check(a.count()>0,f'Missing {name}')
   expected=host+'/'+name+'/' if prod else host+subdir+'play/'+name+'/index.html'
   for href in a.evaluate_all("xs=>xs.map(x=>x.href)"):
    check(href==expected,f'{name} expected {expected}, got {href}')
   fallback=p.locator(f'{prefix}a[href="play/{name}/index.html"]:not([data-launch])')
   check(fallback.count()>0,f'No unconditional local fallback for {name}, prefix={prefix}')
   check(fallback.first.is_visible(),'Fallback is hidden')
  for name,dialog in [('astromine','astro'),('orbitfoundry','orbit')]:
   expect(name)
   p.locator(f'[data-show="{dialog}"]').first.click()
   p.wait_for_timeout(50);expect(name,'dialog ')
   p.locator('dialog form button').click()
  check(not any(m=='HEAD' or '/astromine/' in u and '/ubity-lab/' not in u or '/orbitfoundry/' in u and '/ubity-lab/' not in u for m,u in requests),'Unexpected network availability probe')
  check(not errors,f'JS errors {errors}')
  c.close();records.append({'origin':host,'path':subdir,'primary':'siblings' if prod else 'local','result':'PASS'})
 R['release_gate']=records
def qa_local_fallback(browser):
 c,p,e,f,o=browser_context(browser,1280,720)
 try:
  p.goto(url+'/ubity-lab/')
  local={name:p.locator(f'a[data-launch="{name}"]').first.get_attribute('href') for name in ['astromine','orbitfoundry']}
  check(local=={'astromine':'play/astromine/index.html','orbitfoundry':'play/orbitfoundry/index.html'},f'Unexpected local hrefs {local}')
  p.goto(urllib.parse.urljoin(url+'/ubity-lab/',local['astromine']))
  p.wait_for_selector('#btn-new-game');check(p.locator('#btn-new-game').is_enabled(),'Fallback Astro menu')
  p.goto(urllib.parse.urljoin(url+'/ubity-lab/',local['orbitfoundry']))
  p.wait_for_selector('#launchShift');check(p.locator('#launchShift').is_enabled(),'Fallback Orbit menu')
 finally:end(c,e,f,o,'local-fallback')
 c=browser.new_context()
 p=c.new_page();outside=[]
 c.route('**/*',lambda r:(outside.append(r.request.url),r.abort()) if r.request.url.startswith(('http://','https://')) else r.continue_())
 try:
  p.goto((root/'ubity-lab/index.html').as_uri())
  for name,id in [('astromine','#btn-new-game'),('orbitfoundry','#launchShift')]:
   p.goto((root/'ubity-lab/play'/name/'index.html').as_uri())
   p.wait_for_selector(id);check(p.locator(id).is_enabled(),'Offline menu inaccessible '+name)
  check(not outside,f'Unexpected network in local game {outside}')
 finally:c.close()
def run(name,fn):
 if args.only and name not in args.only:return
 try:fn();R['suites'][name]='PASS'
 except Exception as exc:R['suites'][name]={'FAIL':str(exc),'trace':traceback.format_exc()};print(name,traceback.format_exc())
 finally:(out/'results.json').write_text(json.dumps(R,ensure_ascii=False,indent=2))
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=args.chromium,headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 run('preservation',qa_hashes)
 run('release-gate',lambda:qa_release_gate(browser))
 run('portfolio-desktop',lambda:qa_portfolio(browser))
 run('portfolio-mobile',lambda:qa_portfolio(browser,True))
 run('portfolio-narrow',lambda:qa_narrow(browser))
 run('local-fallback',lambda:qa_local_fallback(browser))
 for game in ['astromine','orbitfoundry']:
  for mobile in [False,True]:run(game+('-mobile' if mobile else '-desktop'),lambda:qa_game(browser,game,mobile))
 browser.close()
server.shutdown()
print(json.dumps(R['suites'],ensure_ascii=False,indent=2))
raise SystemExit(0 if all(x=='PASS' for x in R['suites'].values()) else 1)
