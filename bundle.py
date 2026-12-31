"""Build the offline HTML in the repository root."""
from pathlib import Path
import re
import base64

root=Path(__file__).resolve().parent
dist=root/"dist"
clip=base64.b64encode((root/'samples'/'packing.webm').read_bytes()).decode("ascii")
(dist/"clip.js").write_text("globalThis.PACKING_WEBM='"+clip+"';\n",encoding="utf-8")
def inline(m):
    source=(dist/m.group(1)).read_text(encoding="utf-8")
    assert "</script>" not in source.lower()
    return "<script>\n"+source+"\n</script>"
page=(dist/"index.html").read_text(encoding="utf-8")
page=page.replace('<link rel="stylesheet" href="style.css">',"<style>"+(dist/"style.css").read_text(encoding="utf-8")+"</style>")
page=re.sub(r'<script src="([a-z]+\.js)"></script>',inline,page)
assert '<script src=' not in page and 'rel="stylesheet"' not in page
(root/'Open_ReturnLens.html').write_text(page,encoding="utf-8")
