from pathlib import Path
import base64
p=Path(__file__).resolve().parent.parent; q=p/'prototype'
def data(name):return 'data:image/svg+xml;base64,'+base64.b64encode((p/'assets'/name).read_bytes()).decode()
html=(q/'index.html').read_text();css=(q/'styles.css').read_text().replace('../assets/map-schematic.svg',data('map-schematic.svg'));html=html.replace('<link rel="stylesheet" href="styles.css">','<style>'+css+'</style>').replace('../assets/goplan-isotype.svg',data('goplan-isotype.svg')).replace('<script src="icons.js"></script>','<script>'+(q/'icons.js').read_text()+'</script>').replace('<script src="app.js"></script>','<script>'+(q/'app.js').read_text().replace('../assets/goplan-isotype.svg',data('goplan-isotype.svg'))+'</script>');(q/'standalone.html').write_text(html)
