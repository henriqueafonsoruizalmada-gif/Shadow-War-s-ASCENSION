from pathlib import Path
import base64,re,zipfile
d=Path('dist')
def uri(f,t):return 'data:'+t+';base64,'+base64.b64encode(f.read_bytes()).decode()
css=next(d.glob('assets/*.css')).read_text()
for t in ['font/woff2','image/png']:
 f=next(d.glob('assets/*.'+t.split('/')[1]))
 css=css.replace('./'+f.name,uri(f,t))
js=next(d.glob('assets/*.js')).read_text().replace('./k.glb',uri(d/'k.glb','model/gltf-binary'))
assert 'data:model/gltf-binary' in js
html=re.sub(r'<script.*?</script>\s*<link[^>]+>',lambda m:'<style>'+css+'</style><script type="module">'+js+'</script>',(d/'index.html').read_text())
Path('dist/Panteao.html').write_text(html)
with zipfile.ZipFile('Panteao.zip','w',8) as z:z.writestr('Panteao.html',html)
