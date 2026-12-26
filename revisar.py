"""Console de revisão separado da interface do jogador."""
from app import database, moderate
from http.server import BaseHTTPRequestHandler, HTTPServer
import secrets, html, base64

key='/'+secrets.token_urlsafe(24)
class Review(BaseHTTPRequestHandler):
    def log_message(self,*args):
        pass

    def do_GET(self):
        if self.path!=key:
            return self.send_error(404)
        page='<meta charset=utf-8><title>Revisão</title><h1>Provas pendentes</h1><p>Confira a atividade, o código físico, a data e sinais de montagem. Na dúvida, recuse.</p>'
        with database() as c:
            for r in c.execute("select * from proofs join tasks on task=id where state='pending'"):
                page+=f"""<hr><h2>{html.escape(r['title'])} — {r['code']}</h2>
                <p>{r['date']} · {r['note']}</p>
                <img style="max-width:90%;max-height:65vh" src="data:image/jpeg;base64,{base64.b64encode(r['photo']).decode()}">
                <form method=post action="{key}/{r['id']}/{r['digest']}">
                <button name=vote value=yes>Aprovar (+{10*r['weight']})</button>
                <button name=vote value=no>Recusar e solicitar nova foto</button></form>"""
        self.send_response(200)
        self.send_header('Content-Type','text/html; charset=utf-8')
        self.send_header('Cache-Control','no-store')
        self.send_header('Referrer-Policy','no-referrer')
        self.send_header('X-Frame-Options','DENY')
        self.end_headers()
        self.wfile.write(page.encode())

    def do_POST(self):
        from fastapi import HTTPException
        if not self.path.startswith(key+'/'):
            return self.send_error(403)
        try:
            _,_,i,digest=self.path.split('/')
            vote=self.rfile.read(min(16,max(0,int(self.headers['Content-Length']))))
            if vote not in (b'vote=yes',b'vote=no'):
                return self.send_error(400)
            moderate(int(i),digest,vote==b'vote=yes')
        except (ValueError,HTTPException,TypeError):
            return self.send_error(409)
        self.send_response(303)
        self.send_header('Location',key)
        self.end_headers()

server=HTTPServer(('127.0.0.1',8041),Review)
print('Acesso exclusivo do revisor: http://127.0.0.1:8041'+key,flush=True)
server.serve_forever()
