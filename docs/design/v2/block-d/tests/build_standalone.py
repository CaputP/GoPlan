from pathlib import Path
import base64
r=Path(__file__).resolve().parent.parent;p=r/'prototype'
h=(p/'index.html').read_text().replace('<link rel="stylesheet" href="styles.css">','<style>'+(p/'styles.css').read_text()+'</style>').replace('<script src="icons.js"></script>','<script>'+(p/'icons.js').read_text()+'</script>').replace('<script src="app.js"></script>','<script>'+(p/'app.js').read_text()+'</script>');h=h.replace('../assets/goplan-isotype.svg','data:image/svg+xml;base64,'+base64.b64encode((r/'assets/goplan-isotype.svg').read_bytes()).decode());(p/'standalone.html').write_text(h)
