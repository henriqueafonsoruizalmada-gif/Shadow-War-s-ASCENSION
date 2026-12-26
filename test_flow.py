import io, os, tempfile
from PIL import Image
from fastapi.testclient import TestClient
with tempfile.TemporaryDirectory() as folder:
    os.environ['DB']=folder+'/test.sqlite'
    import app
    app.vision.verify=lambda *args: "Inconclusivo"
    client=TestClient(app.app,headers={'X-Shadow':'1'})
    def upload(n,b):
        return client.post(f'/api/{n}/proof',content=b,headers={'Content-Type':'image/jpeg','X-File':'a.jpg'})
    def state():
        return client.get('/api').json()
    for i in range(1,4):
        assert client.post('/api/tasks',json={'title':str(i),'weight':i}).is_success
        assert upload(i,b'').is_error
        assert client.post(f'/api/{i}/code').is_success
        assert upload(i,b'%PDF').is_error
        assert upload(i,b'\x00\x00\x00\x18ftypmp42').is_error
        if i>1:
            assert upload(i,data).is_error
        out=io.BytesIO()
        Image.effect_noise((520,520),80).save(out,'JPEG')
        data=out.getvalue()
        res=upload(i,data)
        assert res.is_success,res.text
        assert state()['total']==sum(range(i))*10
        with app.database() as c:
            h=c.execute("select digest from proofs where task=?",(i,)).fetchone()[0]
        app.moderate(i,h,True)
        assert upload(i,data).is_error
        assert state()['total']==sum(range(i+1))*10
    def timeout(*args): raise TimeoutError
    for n,check in [(4,timeout),(5,lambda *args:None)]:
        app.vision.verify=check
        client.post("/api/tasks",json={"title":str(n),"weight":2})
        client.post(f"/api/{n}/code")
        out=io.BytesIO()
        Image.effect_noise((510,510),70).save(out,"JPEG")
        assert upload(n,out.getvalue()).is_success
        assert state()["tasks"][-1]["state"]==("pending" if n==4 else "ok")
        if n==4: assert client.post("/api/4/retry").is_success
    app.day=lambda:'2030-01-01'
    assert state()['total']==80 and not any(t['state'] for t in state()['tasks'])

    for cards in [[0,1,2,3,4,5,6,7],[1]*7,[22]+[None]*6]:
        assert client.post('/api/deck',json={'slots':cards}).is_error
    cards=[21,None,4,5,2,1,0]
    assert client.post('/api/deck',json={'slots':cards}).is_success
    assert client.get('/api/deck').json()['slots']==cards
    assert state()['total']==80
    print('OK')
