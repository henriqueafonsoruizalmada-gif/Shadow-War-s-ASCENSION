(()=>{
// Os índices são IDs persistidos e posições na imagem de cartas.
const catalog=[
 ['Cavaleiro Negro',6,4800,580,1.2,32],
 ['Medusa',5,3200,420,1,28],
 ['Rei Vampiro',7,6500,720,1,40],
 ['Rei Demônio',8,8000,980,.8,36],
 ['Dragão de Gelo',8,9500,880,.6,72],
 ['Dragão de Fogo',8,9500,950,.6,76],
 ['Dragão de Terra',8,10000,860,.6,64],
 ['Dragão de Raios',8,9000,940,.7,78],
 ['Dragão do Vento',8,8500,820,.7,88],
 ['Dragão de Água',8,7200,840,.7,70],
 ['Troll da Montanha',6,7200,640,.9,30],
 ['Ogro',5,5500,560,.8,34],
 ['Atirador de Elite',4,2400,760,.4,38],
 ['Mago de Fogo',5,2800,520,1,36],
 ['Mago de Gelo',5,2800,500,1,36],
 ['Mago de Água',5,2900,480,1,36],
 ['Mago de Raios',5,2800,540,0,36],
 ['Exército de Zumbis',6,1200,160,.8,26],
 ['Chuva de Meteoros',6,4,'6 m de raio',4500],
 ['Tsunami',7,5,'8 m em linha',4800],
 ['Tornado de Vento',5,4,'6 m de raio',3200],
 ['Vulcão em Erupção',7,3,'7 m de raio',6600]
]
const rarity=i=>i===12?'Rara':(i>=2&&i<=9||[18,19,21].includes(i))?'Lendária':'Épica'
const art=i=>'<div class="art" style="background-position:'+((i%4)*100/3)+'% '+(Math.floor(i/4)*20)+'%"><b title="Custo de batalha">'+catalog[i][1]+'</b></div>'
const detail=$('detail')
let slots=[], target=-1,filter=0,busy=false
function draw(){
 const n=slots.filter(x=>x!==null).length
 $('count').textContent=n+' / 7'
 $('hint').textContent=target>=0?'Selecione uma carta na loja para o espaço '+(target+1)+'.':n===7?'Deck completo. Escolha uma carta na loja para trocar.':'Escolha cartas na loja. O número roxo é o custo de batalha.'
 $('slots').replaceChildren(...slots.map((id,k)=>{
  const b=document.createElement('button')
  b.className='slot'+(target===k?' chosen':'')
  b.innerHTML=id===null?'<span>＋</span><small>Espaço '+(k+1)+'</small>':art(id)+'<em>'+catalog[id][0]+'</em>'
  b.onclick=()=>{
   if(id!==null)return show(id)
   target=target===k?-1:k;draw()
   $('shop').scrollIntoView({block:'nearest'})
  }
  return b
 }))
 $('shop').replaceChildren()
 catalog.forEach(([name],i)=>{
  if(filter===1&&i>=18||filter===2&&i<18)return
  const b=document.createElement('button')
  b.className='card '+rarity(i)
  b.innerHTML=art(i)+'<em>'+name+'</em><small>'+rarity(i)+'</small>'+(slots.includes(i)?'<strong>✓ No deck</strong>':'')
  b.onclick=()=>show(i)
  $('shop').append(b)
 })
}
async function save(k,id){
 if(busy)return
 busy=true
 const next=slots.slice()
 next[k]=id
 try{
  slots=(await api('/deck',JSON.stringify({slots:next}),{'Content-Type':'application/json'})).slots
  target=-1;draw();detail.close()
 }catch(e){$('deckError').textContent=e.message}
 finally{busy=false}
}
function show(i){
 const [name,cost,a,b,c,d]=catalog[i]
 const pos=slots.indexOf(i), empty=target>=0?target:slots.indexOf(null)
 const per=i===17?' por unidade':''
 const stats=i<18?[['Vida'+per,a],['Dano'+per,b],['Rajadas/s',c.toFixed(2).replace('.',',')],['Velocidade',d+' km/h']]:
 [['Duração',a+' s'],['Área',b],['Dano total',c]]
 if(i===21)stats.push(['Dano por segundo',2200])
 detail.innerHTML='<button id="dismiss" aria-label="Fechar">×</button>'+art(i)+'<h2>'+name+'</h2><small>'+rarity(i)+' · Custo '+cost+(i===17?' · 15 unidades':'')+'</small><dl>'+
 stats.map(([key,value])=>'<div><dt>'+key+'</dt><dd>'+value.toLocaleString('pt-BR')+'</dd></div>').join('')+'</dl><div id="actions"></div><p id="deckError" role="alert"></p>'
 $('dismiss').onclick=()=>detail.close()
 function action(label,k,id){
  const btn=document.createElement('button')
  btn.className='gold';btn.textContent=label;btn.onclick=()=>save(k,id)
  $('actions').append(btn)
 }
 if(pos>=0)action('Remover do deck',pos,null)
 else if(empty>=0)action('Adicionar ao deck',empty,i)
 else{
  $('actions').textContent='Substituir qual carta?'
  slots.forEach((id,k)=>action(catalog[id][0],k,i))
 }
 detail.showModal()
}
Array.from($('filters').children).forEach((button,i)=>button.onclick=()=>{
 filter=i
 for(const el of $('filters').children)el.classList.toggle('on',el===button)
 draw()
})
async function route(){
 const showing=location.hash==='#deck'
 $('missions').hidden=showing
 $('collection').hidden=!showing
 $('cards').classList.toggle('on',showing)
 document.title='Shadow War’s • '+(showing?'Deck e loja':location.hash==='#history'?'Histórico':'Missões')
 past=location.hash==='#history'
 if(!showing){detail.close();return run(render)()}
 $('history').classList.remove('on')
 $('quests').classList.remove('on')
 try{slots=(await api('/deck')).slots;target=-1;draw()}
 catch{$('hint').textContent='Não foi possível carregar o deck. Recarregue a página.'}
}
for(const [key,hash] of Object.entries({cards:'deck',quests:'missions',history:'history'}))$(key).onclick=()=>{location.hash=hash}
window.addEventListener('hashchange',route)
route()
})()
