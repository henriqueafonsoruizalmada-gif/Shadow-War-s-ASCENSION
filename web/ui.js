const $=id=>document.getElementById(id), modal=document.querySelector('dialog')
let past=false, current, url, sending=false
async function api(path,body,headers={}){
 const res=await fetch('/api'+path,body===undefined?{}:{method:'POST',headers:{'X-Shadow':'1',...headers},body})
 const data=await res.json()
 if(!res.ok)throw Error(typeof data.detail==='string'?data.detail:'Verifique os dados.')
 return data
}
function run(action){
 return async e=>{e?.preventDefault();$('message').textContent=$('error').textContent=''
 try{await action()}catch(err){$(modal.open?'error':'message').textContent=err.message}}
}
async function render(){
 const data=await api(''), list=past?await api('/history'):data.tasks
 if(location.hash==="#deck"){$("balance").textContent=data.total;return}
 $('balance').textContent=data.total
 $('board').hidden=past
 $('quests').classList.toggle('on',!past)
 $('history').classList.toggle('on',past)
 document.querySelector('#missions h1').textContent=past?'Histórico':'Missões diárias'
 $('subtitle').textContent=past?'Suas recompensas aprovadas.':'Selecione uma missão e envie uma foto para conquistar moedas.'
 const done=list.filter(t=>t.state==='ok').length
 $('counter').textContent=done+' de '+list.length+' concluídas'
 $('meter').max=list.length||1;$('meter').value=done
 $('clock').textContent=data.date.split('-').reverse().join('/')
 $('rows').replaceChildren()
 if(!list.length)$('rows').textContent=past?'Nenhuma recompensa recebida.':'Adicione sua primeira missão para começar.'
 for(const t of list){
 const row=document.createElement('button')
 row.className='row';row.disabled=past||['checking','ok'].includes(t.state)
 row.innerHTML='<span></span><small></small><b></b><i>✦</i>'
 row.firstChild.textContent=t.title
 row.children[1].textContent=past?t.date.split('-').reverse().join('/'):('Peso '+t.weight+' · '+({checking:'Analisando…',pending:'Revisão manual',ok:'✓ Concluída'}[t.state]||'Enviar foto'))
 row.children[2].textContent='+'+t.weight*10
 row.onclick=run(async()=>{
 if(t.state==='pending'){
 if(!confirm('Remover a foto em revisão e enviar outra?'))return
 await api('/'+t.id+'/retry','')
 }
 const x=await api('/'+t.id+'/code','')
 current=t.id;$('pin').textContent=x.code;$('subject').textContent=t.title
 $('limit').textContent='Válido até '+new Date(x.expires*1000).toLocaleTimeString('pt-BR')
 $('file').value='';$('preview').hidden=true;modal.showModal()
 })
 $('rows').append(row)
 if(t.state==='pending'){
 const note=document.createElement('p')
 note.textContent=t.note+' Clique na missão para substituir a foto ou aguarde o revisor.'
 $('rows').append(note)
 }
 if(t.state==='checking'){
 const note=document.createElement('p')
 note.textContent='Verificando a foto e a atividade. Limite de 100 segundos.'
 $('rows').append(note)
 }
 }
}
$('create').onsubmit=run(async()=>{await api('/tasks',JSON.stringify({title:$('title').value,weight:+$('weight').value}),{'Content-Type':'application/json'});$('title').value='';await render()})
$('quests').onclick=run(()=>{past=false;return render()})
$('history').onclick=run(()=>{past=true;return render()})
$('close').onclick=()=>modal.close()
$('file').onchange=()=>{URL.revokeObjectURL(url);const f=$('file').files[0];$('preview').hidden=!f;if(f)$('preview').src=url=URL.createObjectURL(f)}
$('send').onclick=run(async()=>{
 const f=$('file').files[0]
 if(!f||f.size>10485760)throw Error('Selecione uma foto de até 10 MB.')
 if(sending)return
 sending=true;$('send').textContent='Verificando…'
 try{await api('/'+current+'/proof',f,{'X-File':'foto.'+f.name.split('.').pop().replace(/[^a-z0-9]/gi,'')});modal.close();await render()}
 finally{sending=false;$('send').textContent='Enviar foto'}
})
run(render)()
setInterval(()=>{if(!modal.open&&!document.hidden)render().catch(()=>{})},3000)
