from pathlib import Path
from playwright.sync_api import sync_playwright
import os,json
root=Path(__file__).resolve().parents[1];html=(root/'prototype/standalone.html').read_text();out=root/'mockups';results=[];errors=[];external=[]
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
 for w,h in [(320,640),(390,844),(480,900)]:
  p=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=1);p.set_default_timeout(5000);p.on('pageerror',lambda e:errors.append(str(e)));p.on('request',lambda r:external.append(r.url) if r.url.startswith(('http:','https:')) else None);p.set_content(html);p.locator('#count').wait_for();p.locator('.topbar img').evaluate('(n)=>n.decode()')
  def act(a):p.locator(f'[data-act="{a}"]').first.click();p.wait_for_timeout(60)
  def mode(m,l):assert p.locator('.sheet').get_attribute('data-mode')==m;assert p.locator('.sheet').get_attribute('data-level')==str(l);assert p.locator('.map-zone').is_visible();assert p.locator('.map-zone').bounding_box()['height']>=120;assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
  def shot(n):p.screenshot(path=str(out/f'{n}_{w}.png'),animations='disabled')
  def scenario(name):p.locator('#tools').click();p.locator(f'dialog [data-scenario={name}]').click();p.wait_for_timeout(50)
  mode('list',0);assert p.locator('.map-zone').bounding_box()['height']>p.locator('.sheet').bounding_box()['height']*2;assert p.locator('[data-category]').count()==13;shot('01_mapa')
  original=p.locator('.map-zone').element_handle();act('zoomIn');assert 'scale(1.25)' in p.locator('.map-world').get_attribute('style');act('center');
  p.locator('[data-pin=p1]').click();p.wait_for_timeout(70);mode('preview',1);assert 'Pichanga' in p.locator('.preview-copy').inner_text();assert p.locator('[data-act=join]').count()==0;assert original.evaluate('(el)=>el.isConnected');shot('02_seleccion')
  act('openDetail');mode('detail',2);assert p.locator('[data-act=join]').is_enabled();assert '2 de 5 cupos cubiertos' in p.locator('.detail-panel-body').inner_text();assert original.evaluate('(el)=>el.isConnected');shot('03_detalle')
  act('join');p.get_by_role('button',name='Cancelar').click();assert p.locator('[data-act=join]').is_enabled();act('join');p.get_by_role('button',name='Simular solicitud').click();assert p.get_by_role('button',name='Solicitud enviada').is_disabled();assert '2 de 5 cupos cubiertos' in p.locator('.detail-panel-body').inner_text();act('collapse');mode('preview',1);act('back');mode('list',0)
  act('expand');mode('list',1);act('expand');mode('list',2);shot('04_lista_expandida');p.locator('[data-detail=p2]').click();mode('preview',1);act('back');mode('list',0)
  # Drag the panel upward; physical pointer, no private state manipulation.
  handle=p.locator('.sheet-handle').bounding_box();p.mouse.move(handle['x']+handle['width']/2,handle['y']+handle['height']/2);p.mouse.down();p.mouse.move(handle['x']+handle['width']/2,handle['y']-65,steps=5);p.mouse.up();mode('list',1)
  p.locator('#search').fill('Cálculo');assert p.locator('#pins button').count()==1;p.locator('#search').fill('');act('filters');p.locator('#today').check();act('applyFilters');assert p.locator('#pins button').count()==3
  scenario('verified');p.locator('[data-category=food]').click();assert p.locator('#pins button').count()==0;assert p.get_by_text('No encontramos planes').is_visible();act('clear');assert p.locator('#pins button').count()==6
  scenario('limited');assert p.locator('.create').is_disabled();assert p.locator('.pin.approx').count()==6;p.locator('[data-pin=p1]').click();act('openDetail');mode('detail',2);assert p.get_by_role('button',name='Verificación requerida').is_disabled();assert 'Cancha pública de ejemplo' not in p.locator('.detail-panel-body').inner_text();assert 'Alex · ejemplo' not in p.locator('.detail-panel-body').inner_text();shot('05_limitada')
  scenario('verified');p.locator('[data-category=billiards]').click();p.locator('[data-pin=p6]').click();act('openDetail');assert p.get_by_role('button',name='Plan completo').is_disabled();scenario('error');act('retry');mode('list',0);scenario('denied');assert 'Sin ubicación' in p.locator('.map-status').inner_text();scenario('empty');act('clear');assert p.locator('#pins button').count()==6
  results.append(f'{w}×{h}: mapa protagonista, selección y detalle en la misma escena, panel y arrastre, filtros 12 categorías, solicitud pendiente, vista limitada, grupo lleno y recuperación.');print('PASS',results[-1],flush=True);p.close()
 browser.close()
assert not errors,errors;assert not external,external
(root/'VALIDACION_HTML.md').write_text('# Validación Map-First — Chromium\n\n'+'\n'.join('- '+r for r in results)+'\n- 0 errores JavaScript y 0 solicitudes HTTP(S) observadas.\n\nMapa ilustrativo; no Mapbox, multitáctil, Android, backend ni permisos reales.\n')
(root/'tests/results.json').write_text(json.dumps({'checks':results,'errors':errors,'externalRequests':external},ensure_ascii=False,indent=2))
