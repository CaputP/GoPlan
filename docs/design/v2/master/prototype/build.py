from pathlib import Path
import json,base64
p=Path(__file__).resolve().parent
files={"identity":"identity.html","map":"map-participation.html","account":"account.html"}
data={k:base64.b64encode((p/v).read_bytes()).decode() for k,v in files.items()}
(p/"standalone.html").write_text((p/"shell.template.html").read_text().replace("__ENCODED__",json.dumps(data)))
