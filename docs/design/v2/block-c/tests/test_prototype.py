from pathlib import Path
from playwright.sync_api import sync_playwright
import os, json
root=Path(__file__).resolve().parent.parent
html=(root/'prototype/standalone.html').read_text()
shots=root/'mockups';shots.mkdir(exist_ok=True)
checks=[]
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':390,'height':844},device_scale_factor=1)
    errors=[];network=[]
    page.set_default_timeout(4500)
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('request',lambda r:network.append(r.url) if r.url.startswith(('http:','https:')) else None)
    def load():page.goto("about:blank");page.set_content(html,wait_until='load')
    def act(a):page.locator(f'#app [data-act="{a}"]').first.click()
    def actor(a):page.locator('#actor-select').select_option(a)
    def plan(i):
        page.locator(f'[data-plan="{i}"]:visible').first.click()
        if page.locator('.mf-sheet[data-mode="preview"]').count():
            assert page.locator('.mf-map').is_visible()
            assert page.locator('#app [data-act="join"]').count()==0
            act('mfOpen')
            assert page.locator('.mf-sheet[data-mode="detail"]').count()==1
            assert page.locator('.mf-map').is_visible()
    def has(text):assert page.locator('#app').inner_text().find(text)>=0,text
    def absent(text):assert text not in page.locator('#app').inner_text(),text
    def shot(name):page.locator('.device').screenshot(path=str(shots/(name+'.png')),animations='disabled')
    def record(s):checks.append(s);print('PASS',s)
    def field(k,v):page.locator(f'[data-draft="{k}"]').fill(v)
    def step1(title,cat='sports'):
        act('create');field('title',title);page.locator(f'[data-cat="{cat}"]').click();field('desc','Actividad completamente ficticia.');act('next')
    load();assert page.locator('.mf-map').is_visible();shot('00_explorar');act('mine');shot('01_mis_planes');act('create');assert page.locator('[data-cat]').count()==12;act('next');has('Completa el nombre');field('title','Taller de fotografía');page.locator('[data-cat="culture"]').click();field('desc','Práctica fotográfica de ejemplo.');shot('02_crear_actividad');act('next');has('Personas que faltan');shot('03_crear_detalles');act('decrement');act('decrement');act('next');shot('04_crear_visibilidad');act('publish');has('Taller de fotografía');has('Faltan 1');has('0/1 cupos cubiertos');record('12 categorías, campos obligatorios, alta de Plan público y creador fuera de cupos')
    actor('dani');act('explore');page.locator('[data-plan="p4"]:visible').first.click();shot('11_mapa_seleccion');act('mfOpen');shot('12_mapa_detalle');act('join');has('Solicitud pendiente');has('0/1 cupos cubiertos');assert page.locator('.mf-map').is_visible();assert page.locator('#app [data-act="chat"]').is_disabled();shot('05_solicitud_pendiente');actor('sam');act('explore');plan('p4');act('join');actor('alex');plan('p4');act('requests');has('Pendientes');shot('06_solicitudes');page.locator('[data-accept]').first.click();has('1/1 cupos cubiertos');assert page.locator('[data-accept]').is_disabled();page.locator('[data-reject]').click();has('Rechazadas');shot('07_grupo_completo');record('Dos solicitudes pendientes no consumen cupos; solo una aceptación, sin sobrecupo, rechazo visible')
    actor('dani');plan('p4');act('chat');page.locator('#message').fill('¡Nos vemos en el punto acordado!');page.get_by_role('button',name='Enviar mensaje').click();has('¡Nos vemos en el punto acordado!');shot('08_chat');actor('alex');plan('p4');act('chat');has('¡Nos vemos en el punto acordado!');actor('sam');plan('p4');has('Solicitud rechazada');assert page.locator('#app [data-act="join"]').is_disabled();assert page.locator('#app [data-act="chat"]').count()==0;record('Chat circunscrito a membresía aceptada; mensaje visible al creador; rechazo no habilita chat')
    actor('dani');act('explore');assert page.locator('[data-plan="p3"]').count()==0;act('code');page.locator('#code-input').fill('INVALIDO');page.get_by_role('button',name='Ver Plan').click();has('Código no válido');page.locator('#code-input').fill('GP-DEMO');page.get_by_role('button',name='Ver Plan').click();has('Noche de juegos de mesa');absent('Punto privado ficticio B');assert page.locator('#app [data-act="chat"]').count()==0;shot('09_invitacion_privada');act('join');absent('Punto privado ficticio B');actor('alex');plan('p3');act('requests');page.locator('[data-accept]').click();actor('dani');plan('p3');absent('Punto privado ficticio B');act('chat');has('Chat del Plan');actor('alex');plan('p3');act('share');actor('dani');plan('p3');has('Punto privado ficticio B');actor('sam');act('code');page.locator('#code-input').fill('GP-DEMO');page.get_by_role('button',name='Ver Plan').click();absent('Punto privado ficticio B');actor('alex');plan('p3');act('share');actor('dani');plan('p3');absent('Punto privado ficticio B');record('Plan privado fuera de explorar; código no concede membresía; ubicación privada solo aceptados con autorización revocable')
    actor('cris');assert page.locator('#app [data-act="create"]').is_disabled();assert page.locator('#app [data-act="code"]').is_disabled();plan('p1');assert page.locator('#app [data-act="join"]').is_disabled();absent('Punto público ficticio A');absent('Alex · ejemplo');record('Cuenta pendiente: no crear, solicitar, código, chat ni identidades/ubicación exacta')
    load();actor('dani');act('explore');plan('p1');act('join');act('withdraw');has('Solicitud retirada');act('join');has('Solicitud pendiente');record('Retiro de solicitud y nuevo intento (propuesta de interacción)')
    record('Explorar público integrado con mapa, vista previa, detalle y solicitud sin perder la escena')
    for w,h in [(320,640),(390,844),(480,900)]:
        page.set_viewport_size({'width':w,'height':h});load();assert page.locator('.mf-map').bounding_box()['height']>=125;shot(f'11_mapa_{w}');plan('p2');assert page.locator('.mf-map').bounding_box()['height']>=110;shot(f'12_detalle_{w}');act('create');assert page.locator('[data-cat]').count()==12;assert page.locator('.device').evaluate('(n)=>n.scrollWidth<=n.clientWidth+1');assert page.locator('.screen').evaluate('(n)=>n.scrollWidth<=n.clientWidth+1');assert page.locator('#app [data-act="next"]').is_visible();shot(f'10_crear_{w}');record(f'Viewport {w}×{h}: sin desbordamiento horizontal y CTA visible')
    assert not errors,errors;assert not network,network;record('Sin errores JavaScript ni solicitudes HTTP(S) observadas')
    browser.close()
(root/'tests/results.json').write_text(json.dumps({'checks':checks,'count':len(checks),'errors':errors,'externalRequests':network},ensure_ascii=False,indent=2)+'\n')
