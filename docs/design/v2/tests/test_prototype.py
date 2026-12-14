from playwright.sync_api import sync_playwright
from pathlib import Path
root=Path(__file__).resolve().parents[1]; out=root/'mockups'; html=root/'prototype/standalone.html'
results=[]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=__import__('os').environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox']); page=None
 errors=[]; external=[]
 def fresh(w,h):
  page=b.new_page(viewport={'width':w,'height':h},device_scale_factor=2,locale='es-PE');page.set_default_timeout(3500);page.on('pageerror',lambda e:errors.append(str(e)));page.on('request',lambda r:external.append(r.url) if r.url.startswith(('http://','https://')) else None);return page
 for width,height in [(390,844),(320,640),(480,900)]:
  page=fresh(width,height);page.set_content(html.read_text());page.locator('h1').wait_for();page.locator('.brand img').evaluate('(e)=>e.decode()');assert page.evaluate('document.documentElement.scrollWidth<=innerWidth');page.screenshot(path=str(out/f'01_bienvenida_{width}.png'),full_page=True)
  page.get_by_role('button',name='Continuar con Google').click();page.get_by_role('button',name='Cancelar').click();assert page.locator('h1').inner_text().startswith('Encuentra');page.get_by_role('button',name='Continuar con Google').click();page.get_by_role('button',name='Usar cuenta de ejemplo').click();assert page.locator('#email').get_attribute('readonly') is not None
  if width==390:page.screenshot(path=str(out/'02_datos_personales.png'),full_page=True)
  page.locator('#name').fill('');page.get_by_role('button',name='Continuar',exact=False).click();assert 'nombres válidos' in page.locator('#error').inner_text();page.locator('#name').fill('Alex');page.get_by_role('button',name='Continuar',exact=False).click();assert page.locator('h1').inner_text()=='Tu vida universitaria';page.get_by_role('button',name='Guardar perfil').click();assert 'Selecciona' in page.locator('#error').inner_text();page.locator('#university').select_option('u1');page.locator('#career').fill('Ingeniería de Sistemas');
  if width==390:page.screenshot(path=str(out/'03_datos_universitarios.png'),full_page=True)
  page.get_by_role('button',name='Guardar perfil').click();assert 'Verifica tu identidad' in page.locator('h1').inner_text();assert page.get_by_text('Sin iniciar',exact=True).count()==2
  if width==390:page.screenshot(path=str(out/'04_verificaciones.png'),full_page=True)
  page.get_by_role('button',name='Ver pasos de verificación').first.click();page.get_by_role('button',name='Simular solicitud en revisión').click();assert page.get_by_text('En revisión',exact=True).count()==1;assert page.get_by_text('Sin iniciar',exact=True).count()==1
  page.get_by_role('button',name='Ver pasos de verificación').click();page.get_by_role('button',name='Simular solicitud en revisión').click();assert page.get_by_text('En revisión',exact=True).count()==2;assert page.get_by_text('Perfil completo · acceso social bloqueado').is_visible();assert page.evaluate('document.documentElement.scrollWidth<=innerWidth');
  if width==390:page.screenshot(path=str(out/'05_revision_pendiente.png'),full_page=True)
  page.get_by_role('button',name='Cerrar sesión de demostración').click();assert page.locator('h1').inner_text().startswith('Encuentra');results.append(f'{width}×{height}: acceso simulado, cancelación, campos, catálogo, estado independiente, logout y ancho OK');print(results[-1],flush=True);page.close()
 page=fresh(1024,950);page.set_content(html.read_text());page.get_by_role('button',name='Perfil sin foto').click();page.get_by_role('button',name='Continuar',exact=False).click();assert 'Falta una foto' in page.locator('#error').inner_text();page.get_by_role('button',name='Google no disponible').click();assert page.get_by_role('button',name='Continuar con Google').is_disabled();page.get_by_role('button',name='Revisión rechazada').click();assert page.get_by_text('Rechazada',exact=True).is_visible();page.get_by_role('button',name='Flujo normal').click();page.screenshot(path=str(out/'06_escritorio_revision.png'),full_page=True);results.append('Escenarios escritorio: foto ausente, Google deshabilitado, revisión rechazada OK')
 assert not errors,errors;assert not external,external
 results.append('HTML autónomo renderizado con set_content (navegación file:// y localhost bloqueada por política del navegador de pruebas); 0 errores JS y 0 solicitudes externas HTTP(S) observadas. HTML separado: revisión estática, no ejecutado por URL.')
 b.close()
(root/'VALIDACION_HTML.md').write_text('# Validación local — Chromium\n\n'+ '\n'.join('- '+r for r in results)+'\n\nPruebas de prototipo, no de Flutter ni backend. No se evaluó todavía escala de texto 1.3, teclado Android ni activo oficial Google.\n')
print('\n'.join(results))
