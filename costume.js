import * as T from 'three'
const v=(...p)=>new T.Vector3(...p)
const skin=new T.MeshStandardMaterial({color:0xdecfe0,roughness:.8})
// Wrist-relative dimensions in thousandths of character height.
export function hands(scene,grip,free){
 for(const joint of [grip,free]){
  const group=new T.Group()
  group.position.copy(joint.getWorldPosition(v()))
  group.scale.setScalar(.001)
  scene.add(group)
  function pad(x,y,z,w,h,d,tilt=0){
   const m=new T.Mesh(new T.SphereGeometry(1,16,12),skin)
   m.position.set(x,y,z);m.scale.set(w,h,d);m.rotation.y=tilt;group.add(m)
  }
  function digit(points,r){
   const curve=new T.CatmullRomCurve3(points.map(p=>v(...p)))
   const tube=new T.TubeGeometry(curve,18,r,10)
   group.add(new T.Mesh(tube,skin))
   pad(...points.at(-1),r,r,r)
  }
  pad(0,0,0,24,22,24)
  if(joint===grip){
   pad(29,0,12,36,28,16,-.33)
   for(let i=0;i<4;i++){
    const y=18-i*12
    digit([[47,y,17],[64,y,19],[70,y,34],[62,y,49],[43+[2,0,2,7][i],y-2,51]],i===3?5.45:5.95)
   }
   digit([[14,9,12],[24,19,30],[33,26,43],[47,25,46]],7.4)
  }else{
   pad(-2,-20,5,15,27,26)
   for(let i=0;i<4;i++){
    const z=23-i*12
    const y=-[70,75,71,62][i]
    digit([[-4,-33,z],[-3,-47,z],[0,y+9,z-2],[6,y,z-4]],5.65-i*.18)
   }
   digit([[2,-11,19],[8,-22,29],[14,-34,31],[15,-41,27]],7)
  }
  joint.attach(group)
 }
}
export const galaxy=`
vec3 galaxy(vec3 p){
 float line=sin(27.*p.x-36.*p.y+10.*p.z+1.2*sin(41.*p.y));
 vec3 q=floor(p*420.);
 float seed=fract(sin(dot(q,vec3(12.9898,78.233,41.3)))*43758.5453);
 vec3 base=vec3(.0015,.003,.021)+vec3(.002,.008,.056)*pow(.5+.5*line,4.);
 float flare=length(fract(mat2(8.,-3.,3.,10.)*p.xy+vec2(.04,.36))-.5);
 return base+vec3(.12,.39,1.)*(step(.988,seed)+2.2*exp(-flare*54.)+.32*exp(-flare*11.));
}`
// Two overlapping pairs of swept coat panels with luminous piping.
export function coat(scene){
 const fabric=new T.ShaderMaterial({side:T.DoubleSide,
 vertexShader:`varying vec3 p;varying vec2 f;
 void main(){p=position;f=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:galaxy+`
 varying vec3 p;varying vec2 f;
 void main(){
 float edge=min(f.x,1.-f.x);
 vec3 c=galaxy(p)+vec3(.004,.026,.42)*pow(f.y,3.);
 c+=vec3(.14,.56,1.)*(2.*exp(-edge*42.)+.36*exp(-edge*12.));
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`})
 for(const sign of [-1,1])for(const back of [0,1]){
  const g=new T.PlaneGeometry(1,1,24,64)
  const {position,uv}=g.attributes
  for(let i=0;i<position.count;i++){
   const u=uv.getX(i),t=1-uv.getY(i)
   const sweep=Math.sin(t*1.52)**1.55
   const width=(.046+.052*Math.sin(t*3.14))*(1-t**5)
   const x=.061+(.239-.081*back)*sweep+(u-.5)*width
   const y=.546-t*(.46+.025*back)+.044*Math.sin(t*Math.PI)*(u-.5)
   const z=(back?-.06:.068)-(.2-.04*back)*t-.047*u+.034*Math.sin(t*5+u*2)
   position.setXYZ(i,sign*x,y,z);uv.setY(i,t)
  }
  scene.add(new T.Mesh(g,fabric))
 }
}
