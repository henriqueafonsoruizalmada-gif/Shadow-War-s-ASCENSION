import '@fontsource/cinzel/latin-500.css'
import './style.css'
import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js'
const $=s=>document.querySelector(s),canvas=$('canvas'),scene=new T.Scene(),camera=new T.PerspectiveCamera(32,1,.01,20)
const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
renderer.setPixelRatio(Math.min(devicePixelRatio,2))
const controls=new OrbitControls(camera,canvas)
controls.enablePan=false
controls.minDistance=.55
controls.maxDistance=3
controls.target.y=.5
function reset(){
 camera.position.set(.16,.54,Math.max(2.08,1.65/camera.aspect))
 controls.update()
}
function resize(){
 const {clientWidth:w,clientHeight:h}=$('main')
 renderer.setSize(w,h,false)
 camera.aspect=w/h
 camera.updateProjectionMatrix()
 reset()
}
resize()
window.addEventListener("resize",resize)
$('#reset').onclick=reset
for(const [id,f] of [['plus',.8],['minus',1.25]])$('#'+id).onclick=()=>{
 camera.position.sub(controls.target).multiplyScalar(f).add(controls.target)
 controls.update()
}
$('#full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
let index=0
const slots=Array.from({length:7},(_,i)=>{
 const b=document.createElement('button')
 b.title=i?'Espaço '+(i+1)+' reservado':'Kaybrion'
 if(i)b.innerHTML='<svg><use href="#lock"/></svg>'
 b.onclick=()=>select(i)
 $('section').append(b)
 return b
})
function select(i){
 index=(i+7)%7
 slots.forEach((b,k)=>b.setAttribute('aria-current',k===index))
 document.body.classList.toggle('locked',!!index)
 $('h1').textContent=index?'Em breve':'Kaybrion'
 $('p').textContent=index?'Espaço 0'+(index+1)+' de 07':'Deus do Espaço e do Tempo'
}
select(0)
$('#next').onclick=()=>select(index+1)
$('#prev').onclick=()=>select(index-1)
window.onkeydown=e=>{if(e.key==='ArrowRight')select(index+1);if(e.key==='ArrowLeft')select(index-1)}
scene.add(new T.HemisphereLight(0xe6ecff,0xbab6ff,1.6))
function light(x,y,z,color,power){
 const l=new T.DirectionalLight(color,power)
 l.position.set(x,y,z);scene.add(l)
}
light(2,3,3,0xffeeee,2)
light(-2,2,-2,0x70bdff,5)
const aurora=new T.Group()
scene.add(aurora)
$('#aura').onclick=e=>e.currentTarget.setAttribute('aria-pressed',aurora.visible=!aurora.visible)
const {scene:model}=await new GLTFLoader().loadAsync('./k.glb')
let body
model.traverse(o=>{if(o.isSkinnedMesh)body=o})
model.scale.setScalar(1/.9806)
scene.add(model)
model.updateMatrixWorld(true)
const bone=name=>body.skeleton.getBoneByName('mixamorig'+name)
const vec=(...args)=>new T.Vector3(...args)
const world=o=>o.getWorldPosition(vec())
// Apply absolute offsets from the T pose, independently of bone-local axes.
const rest=new Map(body.skeleton.bones.map(b=>[b,b.getWorldQuaternion(new T.Quaternion())]))
function pose(name,rotation){
 const b=bone(name)
 b.quaternion.copy(b.parent.getWorldQuaternion(new T.Quaternion()).invert()).multiply(rotation).multiply(rest.get(b))
}
function aim(name,end,x,y,z){
 const axis=world(bone(end)).sub(world(bone(name))).normalize()
 return new T.Quaternion().setFromUnitVectors(axis,vec(x,y,z).normalize())
}
const angles=(x,y,z)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z,'ZYX'))
const upper=aim('LeftArm','LeftForeArm',.5,-.86,-.09)
const lower=aim('LeftForeArm','LeftHand',.72,-.19,.68)
const loose=aim('RightArm','RightForeArm',-.39,-.91,-.1)
const relaxed=aim('RightForeArm','RightHand',-.13,-.96,.27)
const hand=bone('LeftHand')
const anchor=hand.worldToLocal(world(hand).add(vec(.055,-.027,0)))
for(const [digit,f] of ['Index','Middle','Ring','Pinky'].entries()){
 for(let j=1;j<=3;j++){
  const curl=angles(0,0,-[0,1.02,2.12,2.74][j]-digit*.045)
  pose('LeftHand'+f+j,curl)
  pose('RightHand'+f+j,angles(0,0,j*.18+digit*.05))
 }
}
pose('LeftHandThumb1',angles(.2,-.48,-.82))
pose('LeftHandThumb2',angles(.2,-.94,-.45))
pose('LeftHandThumb3',angles(.2,-1.35,.06))
pose('LeftArm',upper)
pose('LeftForeArm',lower.multiply(angles(.87,0,0)))
pose('LeftHand',angles(Math.PI/2,-.77,0))
pose('RightArm',loose)
pose('RightForeArm',relaxed)
pose('RightHand',angles(.18,.22,1.48))
const arm=bone('RightArm'),elbow=bone('RightForeArm')
const shoulderBase=arm.quaternion.clone(),elbowBase=elbow.quaternion.clone()
function idle(ms){
 const breath=Math.sin(ms*.00155)
 arm.quaternion.copy(shoulderBase).multiply(angles(.028*breath,0,.017*breath))
 elbow.quaternion.copy(elbowBase).multiply(angles(0,0,.045*Math.sin(ms*.00155-.6)))
}
const mat=body.material
mat.flatShading=true
mat.normalMap=null
mat.color.setScalar(1)
mat.roughness=1
mat.onBeforeCompile=s=>{
 s.vertexShader='varying vec3 localPos;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlocalPos=position;')
 s.fragmentShader='varying vec3 localPos;\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
 vec3 c=diffuseColor.rgb;
 vec3 q=floor(localPos*340.);
 float star=fract(sin(dot(q,vec3(12.9898,78.233,41.3)))*43758.5453);
 if(localPos.y<.79 && localPos.y>.31 && c.b>1.45*c.r && c.b>.018){
 diffuseColor.rgb=c*vec3(1.1,1.15,1.55)+vec3(.003,.008,.055)+step(.984,star)*vec3(.35,.55,1.);
 }`)
}
function glowTexture(){
 const c=document.createElement('canvas');c.width=c.height=128
 const ctx=c.getContext('2d'),g=ctx.createRadialGradient(64,64,0,64,64,64)
 g.addColorStop(0,'white');g.addColorStop(.25,'#ffffff70');g.addColorStop(1,'#ffffff00')
 ctx.fillStyle=g;ctx.fillRect(0,0,128,128)
 return new T.CanvasTexture(c)
}
const glow=glowTexture(),staff=new T.Group()
staff.position.copy(hand.localToWorld(anchor));staff.position.y=0;scene.add(staff);hand.attach(staff)
const blue=new T.MeshStandardMaterial({color:0x1554bf,emissive:0x051e65,metalness:.45,roughness:.28,flatShading:true})
blue.onBeforeCompile=s=>{
 s.vertexShader='varying vec3 point;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npoint=position;')
 s.fragmentShader='varying vec3 point;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 float cloud=sin(point.y*64.+point.x*122.+sin(point.y*108.+point.z*110.));
 float spark=fract(sin(dot(floor(point*510.),vec3(33.23,78.23,17.8)))*31732.1);
 diffuseColor.rgb=vec3(.002,.009,.1)+vec3(.01,.16,.75)*pow(.5+.5*cloud,4.)+step(.976,spark)*vec3(.5,.8,1.);
 totalEmissiveRadiance*=.27;`)
}
function part(g,y,m=blue){
 const obj=new T.Mesh(g,m);obj.position.y=y;staff.add(obj)
 obj.add(new T.LineSegments(new T.EdgesGeometry(g),new T.LineBasicMaterial({color:0x6adfff,transparent:true,opacity:.65})))
 return obj
}
for(const [r,h,y] of [[.013,.77,.405],[.022,.046,.034],[.017,.03,.071],[.017,.035,.763],[.023,.034,.794]])part(new T.CylinderGeometry(r,r,h,10),y)
part(new T.TorusGeometry(.077,.016,4,8),.89).rotation.z=Math.PI/8
part(new T.OctahedronGeometry(.026),.89,new T.MeshBasicMaterial({color:0xdcffff})).scale.y=1.9
const halo=new T.Sprite(new T.SpriteMaterial({map:glow,color:0x37baff,blending:T.AdditiveBlending,depthWrite:false}))
halo.position.y=.89;halo.scale.setScalar(.26);staff.add(halo)
// Two soft ribbons confined to a radius smaller than the staff offset.
for(let side=0;side<2;side++){
 const verts=[],uv=[],ids=[],dust=[]
 for(let i=0;i<=320;i++){
 const t=i/320,a=t*11+side*Math.PI,r=.239-.05*Math.cos(t*6.28)
 const x=r*Math.sin(a),z=r*Math.cos(a),y=.05+t*.74
 for(const j of [-1,1]){verts.push(x,y+.064*j,z);uv.push(t,j)}
 if(i){let k=i*2;ids.push(k-2,k-1,k,k,k-1,k+1)}
 dust.push(x,y+(Math.random()-.5)*.086,z)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(verts,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ids)
 const opts={transparent:true,depthWrite:false,blending:T.AdditiveBlending}
 aurora.add(new T.Mesh(g,new T.ShaderMaterial({...opts,side:T.DoubleSide,
 vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`varying vec2 v;void main(){
 float d=abs(v.y+.19*sin(v.x*28.));
 float f=pow(max(0.,1.-d),3.)+.4*exp(-80.*d)+.19*exp(-100.*abs(d-.3));
 vec3 col=mix(vec3(.09,.87,1.),vec3(.79,.13,1.),.5+.5*sin(v.x*19.+${side}.0*3.14));
 gl_FragColor=vec4(col,f*.66*smoothstep(0.,.1,min(v.x,1.-v.x)));}`})))
 const dg=new T.BufferGeometry();dg.setAttribute('position',new T.Float32BufferAttribute(dust,3))
 aurora.add(new T.Points(dg,new T.PointsMaterial({...opts,map:glow,size:.012,color:0xa4eaff})))
}
const portrait=document.createElement('canvas');portrait.width=portrait.height=180
renderer.render(scene,camera)
const size=canvas.height*.25
portrait.getContext('2d').drawImage(canvas,(canvas.width-size)/2,canvas.height*.055,size,size,0,0,180,180)
slots[0].style.background='url('+portrait.toDataURL()+') center/cover,radial-gradient(#7adfff,#21347b,#030e23)'
renderer.setAnimationLoop(ms=>{if(!index){idle(ms);aurora.rotation.y=ms*.00029;renderer.render(scene,camera)}})
