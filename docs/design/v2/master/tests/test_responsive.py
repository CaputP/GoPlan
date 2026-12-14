from playwright.sync_api import sync_playwright
from pathlib import Path
path=Path(__file__).resolve().parents[1]/'prototype'/'standalone.html'; results=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for w,h in [(320,640),(390,844),(480,900)]:
  p=b.new_page(viewport={'width':w,'height':h}); p.set_default_timeout(4000); errors=[]; p.on('pageerror',lambda e:errors.append(str(e)));p.set_content(path.read_text(),wait_until='load');p.wait_for_function("document.querySelector('#status').textContent==='Sin sesión de demostración'");a=p.frame_locator('#identity');c=p.frame_locator('#map');d=p.frame_locator('#account');assert a.locator('[data-action=google]').is_visible();a.locator('[data-action=google]').click();a.locator('[data-action=accept-demo]').click();a.locator('[data-action=next-personal]').click();a.locator('#university').select_option('u1');a.locator('#career').fill('Sistemas');a.locator('[data-action=save]').click();a.locator('[data-action=integrated-map]').click();assert c.locator('.mf-map').is_visible();assert c.locator('[data-act=create]').is_disabled();c.locator('[data-act=profile]').click();assert d.get_by_text('Alex Ejemplo',exact=True).is_visible();p.locator('#tools summary').click();p.locator('#approve').click();assert d.get_by_text('Aprobada',exact=True).count()==2;d.locator('[data-act=profile]').count();p.locator('#actor').select_option('dani');assert c.locator('.mf-map').is_visible();assert c.locator('[data-act=create]').is_enabled();assert p.evaluate('document.documentElement.scrollWidth<=innerWidth');assert not errors;results.append({'width':w,'height':h,'result':'pass'});p.close()
 b.close()
print(results)
