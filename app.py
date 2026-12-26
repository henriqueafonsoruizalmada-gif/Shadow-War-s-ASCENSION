import hashlib, io, os, re, secrets, sqlite3, subprocess, time
from contextlib import contextmanager
import vision
from fastapi import BackgroundTasks
from datetime import datetime
from zoneinfo import ZoneInfo
from pathlib import Path
from fastapi import FastAPI, Request, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, StrictInt
from PIL import Image, ImageOps, ImageStat

WEB = Path(__file__).parent / 'web'
DB = os.getenv('DB','missoes.sqlite')
ZONE = ZoneInfo(os.getenv('GAME_TZ','America/Sao_Paulo'))
app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
app.mount('/web',StaticFiles(directory=WEB))

def day():
    return datetime.now(ZONE).date().isoformat()

@contextmanager
def database():
    c = sqlite3.connect(DB, timeout=10)
    c.row_factory = sqlite3.Row
    try:
        with c:
            c.execute('begin immediate')
            c.execute("update proofs set state='pending',note='Prazo excedido. Revisão manual necessária.' where state='checking' and deadline<=?",(time.time(),))
            c.execute("delete from proofs where state in ('pending','checking') and date<>?",(day(),))
            yield c
    finally:
        c.close()

with sqlite3.connect(DB) as init:
    init.executescript("""
    create table if not exists deck(slot integer primary key check(slot between 0 and 6),card integer unique check(card between 0 and 21));
    create table if not exists tasks(id integer primary key,title text,weight integer check(weight between 1 and 3),norm text unique,code text,expires integer,attempts integer default 0);
    create table if not exists proofs(task integer,date text,state text,digest text unique,pattern text,photo blob,note text, primary key(task,date));
    """)
    if 'deadline' not in {r[1] for r in init.execute('pragma table_info(proofs)')}:
        init.execute('alter table proofs add column deadline real')
init.close()

def require(condition, message, status=400):
    if not condition:
        raise HTTPException(status,message)

@app.middleware('http')
async def protect(request: Request, call_next):
    from starlette.responses import Response
    if request.method=='POST' and request.headers.get('X-Shadow')!='1':
        return Response(status_code=403)
    r=await call_next(request)
    r.headers['Cache-Control']='no-store'
    r.headers['Content-Security-Policy']="default-src 'self'; img-src 'self' blob:; frame-ancestors 'none'; style-src 'self' 'unsafe-inline'"
    return r

@app.get('/')
def home():
    return FileResponse(WEB/'index.html')

@app.get('/api')
def dashboard():
    with database() as c:
        rows=c.execute("select id,title,weight,state,note,deadline from tasks left join proofs on task=id and date=? order by id",(day(),))
        tasks=[dict(r) for r in rows]
        total=c.execute("select coalesce(sum(weight*10),0) from tasks join proofs on task=id where state='ok'").fetchone()[0]
        return dict(tasks=tasks,total=total,date=day())

class Task(BaseModel):
    title: str=Field(max_length=90)
    weight: int=Field(strict=True,ge=1,le=3)

@app.post('/api/tasks')
def add(t:Task):
    title=' '.join(t.title.split())
    require(title,'Digite a atividade.')
    with database() as c:
        require(c.execute('insert or ignore into tasks(title,weight,norm) values(?,?,?)',(title,t.weight,title.casefold())).rowcount,'Essa missão já existe.')
    return dashboard()

def active(c,i):
    t=c.execute('select * from tasks where id=?',(i,)).fetchone()
    require(t and not c.execute('select 1 from proofs where task=? and date=?',(i,day())).fetchone(),'Missão indisponível.',409)
    return t

@app.post('/api/{i}/code')
def code(i:int):
    with database() as c:
        t=active(c,i)
        if t['expires'] and t['expires']>time.time():
            return dict(code=t['code'],expires=t['expires'])
        pin=str(secrets.randbelow(900000)+100000)
        end=int(time.time())+900
        c.execute('update tasks set code=?,expires=?,attempts=0 where id=?',(pin,end,i))
        return dict(code=pin,expires=end)

def inspect(raw,mime,name,pin):
    fmt={'image/jpeg':('.jpg','.jpeg'),'image/png':('.png',)}
    require(mime in fmt and name.lower().endswith(fmt[mime]),'Envie apenas uma foto JPG ou PNG.')
    require((mime=='image/jpeg' and raw.startswith(b'\xff\xd8\xff') and raw.endswith(b'\xff\xd9')) or
            (mime=='image/png' and raw.startswith(b'\x89PNG\r\n\x1a\n') and raw.endswith(b'IEND\xaeB`\x82')),'Assinatura inválida ou dados anexados.')
    try:
        im=Image.open(io.BytesIO(raw))
        require(im.width*im.height<=25_000_000 and min(im.size)>=480 and getattr(im,'n_frames',1)==1,'Use foto estática de até 25 MP e pelo menos 480 px no lado menor.')
        im.verify()
        im=Image.open(io.BytesIO(raw))
        ex=im.getexif()
        dt=ex.get_ifd(34665).get(36867) or ex.get(306)
        if dt:
            stamp=datetime.strptime(str(dt),'%Y:%m:%d %H:%M:%S').replace(tzinfo=ZONE).timestamp()
            require(-120<=time.time()-stamp<=1020,'Data da foto fora do período da prova.')
        require(not re.search('photoshop|gimp|lightroom|canva',str(ex.get(305,'')),re.I),'Há sinal de edição. Envie o original.')
        im=ImageOps.exif_transpose(im).convert('RGB')
        im.thumbnail((1600,1600))
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(400,'Imagem corrompida ou metadados inconsistentes.')
    gray=im.convert('L')
    require(ImageStat.Stat(gray).stddev[0]>12 and gray.entropy()>3,'Foto sem detalhes suficientes.')
    px=list(gray.resize((17,16)).getdata())
    pattern=''.join(str(int(v>px[k+1])) for k,v in enumerate(px) if k%17!=16)
    out=io.BytesIO()
    im.save(out,'JPEG',quality=90,exif=b'')
    photo=out.getvalue()
    note='Confira o código manualmente'
    try:
        result=subprocess.run(['tesseract','stdin','stdout','--psm','11'],input=photo,capture_output=True,timeout=6)
        if pin in re.sub(rb'\s',b'',result.stdout).decode(errors='ignore'):
            note='Código localizado por OCR'
    except (OSError,subprocess.TimeoutExpired):
        pass
    return hashlib.sha256(raw).hexdigest(), pattern, photo, note

@app.post('/api/{i}/proof')
async def proof(i:int,request:Request,background:BackgroundTasks):
    from starlette.concurrency import run_in_threadpool
    raw=bytearray()
    async for part in request.stream():
        require(len(raw)+len(part)<=10*1024**2,'Limite de 10 MB.',413)
        raw.extend(part)
    deadline=time.time()+100
    with database() as c:
        t=active(c,i)
        require((t['expires'] or 0)>time.time() and t['attempts']<5,'Código expirado ou tentativas esgotadas. Aguarde um novo código.')
        c.execute('update tasks set attempts=attempts+1 where id=?',(i,))
    data=await run_in_threadpool(inspect,bytes(raw),request.headers.get('content-type'),request.headers.get('x-file',''),t['code'])
    with database() as c:
        now=active(c,i)
        require(now['code']==t['code'] and now['expires']>time.time(),'Código expirado.')
        for r in c.execute('select digest,pattern from proofs'):
            require(data[0]!=r[0] and sum(a!=b for a,b in zip(data[1],r[1]))>12,'Esta foto já foi usada ou é muito parecida com outra.')
        require(not c.execute("select 1 from proofs where state='checking'").fetchone(),
                'Há outra análise em andamento. Tente novamente em instantes.',409)
        c.execute("insert into proofs values(?,?,'checking',?,?,?,?,?)",(i,day(),*data,deadline))
    background.add_task(analyze,i,data[0])
    return dashboard()

def moderate(i, digest, approve):
    with database() as c:
        query="update proofs set state='ok',photo=null" if approve else 'delete from proofs'
        require(c.execute(query+" where task=? and date=? and digest=? and state='pending'",(i,day(),digest)).rowcount,'Prova já processada ou expirada.')
        c.execute('update tasks set expires=0 where id=?',(i,))

@app.get('/api/history')
def history():
    with database() as c:
        return [dict(r) for r in c.execute("select title,weight,date from proofs join tasks on task=id where state='ok' order by date desc")]


def analyze(i,digest):
    with database() as c:
        row=c.execute("select * from proofs join tasks on task=id where task=? and digest=? and state='checking'",(i,digest)).fetchone()
    if not row:
        return
    try:
        reason=vision.verify(row['photo'],row['title'],row['code'],row['deadline']-3)
    except Exception:
        reason='Análise automática indisponível. Revisão manual necessária.'
    with database() as c:
        key=(i,digest,row['deadline'])
        match=" where task=? and digest=? and deadline=? and state='checking'"
        if reason:
            c.execute("update proofs set state='pending',note=?"+match,(reason,*key))
        else:
            c.execute("update proofs set state='ok',photo=null,note='Foto aprovada'"+match,key)

@app.post('/api/{i}/retry')
def retry(i:int):
    with database() as c:
        require(c.execute("delete from proofs where task=? and date=? and state='pending'",(i,day())).rowcount,'Atualize a missão.',409)
    return dashboard()

class Deck(BaseModel):
    slots: list[StrictInt | None] = Field(min_length=7, max_length=7, strict=True)

@app.get('/api/deck')
def get_deck():
    slots = [None] * 7
    with database() as c:
        for index, card in c.execute('select slot,card from deck'):
            slots[index] = card
    return {'slots': slots}

@app.post('/api/deck')
def save_deck(deck: Deck):
    cards = [n for n in deck.slots if n is not None]
    require(len(set(cards)) == len(cards) and all(0 <= n < 22 for n in cards),
            'Selecione cartas diferentes da loja.')
    with database() as c:
        c.execute('delete from deck')
        c.executemany('insert into deck values (?,?)',
                      [(i,n) for i,n in enumerate(deck.slots) if n is not None])
    return deck
