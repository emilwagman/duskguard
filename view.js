import {joint as markJoint,collapse} from './fall.js'
import {figureLight,inkPass,partMatrix} from './ink.js'
import {campFrame,campProps} from './camp.js'
import {volleyRadius,fireTarget} from './battle.js'
import {mineOrder,beaconLit,aimsAtBeacon,dockX,harbour} from './orders.js'
import {followPoint,aimFocus} from './pan.js'
import {firstClash,bridgeFollow,bridgeShot,hornGuide,axeShot,secondTarget,lookoutShot,shieldShot,reach,ridgeGuard,ridgeShot,shotRise} from './contact.js'
import {convoy} from './convoy.js'
import {weather} from './weather.js'
import {blades} from './trails.js'
import {siege as trebuchet} from './siege.js'
import {makeRoad} from './road.js'
import * as T from './three.js'
import {actors,actorPosition,richMiner,fighterDistance} from './actors.js'
import {terrain} from './terrain.js'
import {valley,sunrise} from './valley.js'
import * as terrainRules from './terrainRules.js'
const $=s=>document.querySelector(s),R=new T.WebGLRenderer({antialias:true,alpha:true}),scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,180)
const clamp=(v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v))
const {sin,cos,PI}=Math
const landscape=valley(scene),trails=blades(scene)
document.body.prepend(R.domElement)
// Sky reflection, warm sun grazing the backs of the helmets and a restrained
// front light. The low light follows the sun in the horizon.
const ambient=new T.HemisphereLight(0xfff8ec,0x92725e,1.66)
const fill=new T.DirectionalLight(0xe4eeff,1.26)
fill.position.set(-4,5,8)
const sun=new T.DirectionalLight(0xffdfad,2.4)
const daylight=[
 [0xfff0d7,0x735951,0xffe1ad,2.38,0xc0d9ff,0xd4d7ed],
 [0xe3f1ff,0xa0aec2,0xffe2c6,1.78,0xd6e6ff,0xd3e0ee],
 [0xfff4de,0xab8063,0xffe4bd,2.21,0xc3e6ff,0xf3dbba],
 [0xc1cfdb,0x967965,0xffd593,1.61,0xe3efff,0x9e998c],
 [0xbcc9ef,0x976956,0xffb67d,2.02,0xc6d6ff,0xd4b1a3]
]
scene.add(ambient,fill,sun,sun.target)
scene.fog=new T.FogExp2(0xffb49c,.0035)
R.shadowMap.enabled=true
R.shadowMap.type=T.PCFSoftShadowMap
sun.castShadow=true
sun.shadow.mapSize.set(1024,1024)
Object.assign(sun.shadow.camera,{left:-31,right:31,top:21,bottom:-21,near:1,far:91})
sun.shadow.camera.updateProjectionMatrix()
sun.shadow.bias=-.0002
sun.shadow.normalBias=.035
const shape=[new T.BoxGeometry(),new T.DodecahedronGeometry(.55),new T.ConeGeometry(.5,1,7),new T.OctahedronGeometry(.65),new T.SphereGeometry(.5,12,8),new T.BoxGeometry(),new T.CylinderGeometry(.5,.5,1,8),new T.OctahedronGeometry(.65)]
const capacities=[4700,2400,1500,1400,600,850,2300,600]
const pools=shape.map((g,i)=>{
 const lit=![4,5,7].includes(i)
 const mesh=new T.InstancedMesh(g,lit?new T.MeshStandardMaterial({flatShading:true,roughness:.72}):new T.MeshBasicMaterial({fog:false}),capacities[i])
 if(lit)mesh.figureWeight=figureLight(mesh)
 mesh.castShadow=lit
 mesh.frustumCulled=false
 scene.add(mesh)
 return mesh
})
const ink=inkPass(R,pools)
const obj=new T.Object3D(),color=new T.Color()
// Thousands of kit parts share the same few pigments. Convert each sRGB
// swatch once instead of repeating three gamma conversions per part.
const swatches=new Map()
function pigment(c){
 if(typeof c!=='number')return color.set(c)
 let tint=swatches.get(c)
 if(!tint){
  if(swatches.size>=512)return color.set(c)
  tint=new T.Color(c);swatches.set(c,tint)
 }
 return tint
}
let pose,figure=0
function draw(i,c,x,y,z,w,h=w,d=w,r=0,a=0){
 const m=pools[i]
 if(m.count>=capacities[i])return
 partMatrix(m.instanceMatrix.array,m.count*16,x,y,z,w,h,d,r,a)
 if(m.figureWeight)m.figureWeight.array[m.count]=figure
 m.setColorAt(m.count++,pigment(c))
 // Retain only the most recent pose, without meters and selection highlights.
 if(pose&&i!==5&&y>.09&&pose.count*10<pose.parts.length){
  const k=pose.count++*10,parts=pose.parts
  parts[k]=i;parts[k+1]=c;parts[k+2]=x-pose.x;parts[k+3]=y;parts[k+4]=z
  parts[k+5]=w;parts[k+6]=h;parts[k+7]=d;parts[k+8]=r;parts[k+9]=a
 }
}
const setRoad=makeRoad(scene)
function radial(stops){
 const texture=document.createElement('canvas')
 texture.width=texture.height=96
 const pen=texture.getContext('2d')
 const gradient=pen.createRadialGradient(48,48,1,48,48,48)
 for(const [n,a] of stops)gradient.addColorStop(n,'rgba(255,255,255,'+a+')')
 pen.fillStyle=gradient;pen.fillRect(0,0,96,96)
 return new T.CanvasTexture(texture)
}
const soft=radial([[0,.8],[.22,.47],[.5,.15],[1,0]])
const penumbra=radial([[0,.69],[.37,.52],[.79,.075],[1,0]])
function batch(map,count,renderOrder,blend=T.NormalBlending){
 const batch=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map,transparent:true,blending:blend,depthWrite:false,fog:false}),count)
 batch.frustumCulled=false;batch.renderOrder=renderOrder;scene.add(batch)
 return batch
}
const lights=batch(soft,165,3,T.AdditiveBlending),shadows=batch(penumbra,135,1),mist=batch(soft,195,2)
const decals=[lights,shadows,mist]
function stamp(batch,c,x,y,z,w,h=w,flat=false){
 if(batch.count>=batch.instanceMatrix.count)return
 obj.position.set(x,y,z);obj.scale.set(w,h,1)
 if(flat)obj.rotation.set(-PI/2,0,0)
 else obj.quaternion.copy(camera.quaternion)
 obj.updateMatrix()
 batch.setMatrixAt(batch.count,obj.matrix);batch.setColorAt(batch.count++,color.set(c))
}
const haze=(c,x,y,z,w,h)=>stamp(mist,c,x,y,z,w,h)
const light=(c,x,y,z,w,h=w)=>stamp(lights,c,x,y,z,w,h)
const shadow=(x,z,w,d)=>stamp(shadows,0x211c23,x,.018,z,w,d,true)
let quality=1,frames=0,elapsed=0
export const canvas=R.domElement
let width,height,focus=-15,follow=true,fx=[],shake=0,win=0,finalX=0
let allowShake=true
export function cameraShake(value){allowShake=value}
const still=matchMedia('(prefers-reduced-motion: reduce)').matches
export let viewportRevision=0
function resize(){
 viewportRevision++
 let innerWidth=Math.max(1,document.documentElement.clientWidth),innerHeight=Math.max(1,document.body.clientHeight)
 let ratio=innerWidth/innerHeight
 height=clamp(13.45/ratio+5.25,12.25,22);width=height*ratio
 R.setPixelRatio(Math.min(devicePixelRatio,1.55)*quality);R.setSize(innerWidth,innerHeight,false)
 Object.assign(camera,{left:-width/2,right:width/2,top:height/2,bottom:-height/2});camera.updateProjectionMatrix()
}
resize();window.onresize=resize;new ResizeObserver(resize).observe(document.body)
export function prepare(level){
 setRoad(level)
 document.body.style.background='#121222'
 const [top,ground,key,power,bounce,fog]=daylight[level-1]
 ambient.color.set(top);ambient.groundColor.set(ground);fill.color.set(bounce)
 sun.color.set(key);sun.intensity=power;sun.position.set(level===2?-24:24,32,-14)
 scene.fog.color.set(fog)
 trails.reset();poses.clear();fallen=[];salvo=[];footfalls=new WeakMap()
 focus=width<17?-17:-15;follow=true;fx=[]; shake=win=0
}
export function track(){follow=true}
export function scout(x){follow=false;focus=x}
export function position(){return {focus,width,follow}}
export function pick(e,b,padding=0,nearby=null){
 const innerWidth=canvas.clientWidth,innerHeight=canvas.clientHeight
 const bell=mineOrder(b)
 if(bell===0||bell===1){
  const at=new T.Vector3(-16.35,3.75,-2.65).project(camera)
  const dx=(at.x+1)*innerWidth/2-e.clientX,dy=(1-at.y)*innerHeight/2-e.clientY
  if(Math.hypot(dx,dy)<=Math.max(23,.95*innerHeight/height))return {bell}
 }
 const seam=b.seam?.(),marked=richMiner(b)
 // The raised arrow above a helmet is also a target. Give the marker
 // a small touch area so it still works with a rear rank behind it.
 const axe=axeShot(b)
 const guide=bridgeFollow(b)||!b.selected&&((ridgeShot(b)||bridgeShot(b)||axe||lookoutShot(b)||shieldShot(b)||hornGuide(b))?.bow||firstClash(b)?.sword)
 let best=Infinity,unit
 for(let u of b.units){
 if(u.type===-1){
  // The wall stands behind the road. Project its face, including the health bar.
  const p=new T.Vector3(u.x,2.52,-1.59).project(camera)
  const dx=Math.abs((p.x+1)*innerWidth/2-e.clientX)
  const dy=Math.abs((1-p.y)*innerHeight/2-e.clientY)
  const scale=innerHeight/height
  if(dx<=2.65*scale+padding&&dy<=2.42*scale+padding)unit=u
  continue
 }
 if(b.inside?.(u))continue
 if(!u.type&&u.side>0&&u!==marked&&u!==seam)continue
 const at=actorPosition(u),p=new T.Vector3()
 let d=fighterDistance(u,p,camera,e,innerWidth,innerHeight,innerHeight/height)
 if(b.selected&&(u===axe?.target||u.vanguard&&u===ridgeShot(b)?.target)&&d<=17)d-=13
 if((u===b.practiceTarget||u===guide)&&Number.isFinite(at.crown)){
  p.set(at.x,at.crown+1.55,4.52).project(camera)
  const marker=Math.hypot((p.x+1)*innerWidth/2-e.clientX,(1-p.y)*innerHeight/2-e.clientY)
  if(u===b.practiceTarget||marker<=22)d=Math.min(d,marker<=22?marker-34:marker)
 }
 if(u.ram){
  for(const [x,y] of [[at.x,2.53],[at.x+1.97,1.24],[at.x-1.6,1.4]]){
   p.set(x,y,at.z).project(camera)
   d=Math.min(d,Math.hypot((p.x+1)*innerWidth/2-e.clientX,(1-p.y)*innerHeight/2-e.clientY))
  }
 }
 if(!u.type&&at.oreY!=null){
  p.set(at.x,at.oreY,at.z).project(camera)
  d=Math.min(d,Math.hypot((p.x+1)*innerWidth/2-e.clientX,(1-p.y)*innerHeight/2-e.clientY))
 }
 const radius=Math.max(26,innerHeight/height*(u.ram?1.66:1.25))
 if(nearby&&u.type>0&&d<=radius+20)nearby.push({u,d})
 if(d<best&&d<radius+padding){best=d;unit=u}
 }
 // Give defenders first refusal over any part of the gate they cover.
 if(!unit&&b.gateReady?.())unit=pick(e,{units:[b.bases[0]]}).unit
 if(!unit&&b.selected&&b.bases[1].hp>0)unit=pick(e,{units:[b.bases[1]]}).unit
 return {unit,x:Math.max(-20,Math.min(20,focus+(e.clientX/innerWidth-.5)*width))}
}
// The simulation removes casualties immediately. A bounded collection of
// visible poses finishes the fall independently of targeting and selection.
const poses=new Map()
let fallen=[],salvo=[],footfalls=new WeakMap(),frameId=0
function joint(key,x,y,a,b){if(pose)markJoint(pose,key,x,y,a,b)}
function beginFighter(u,p,b){
 figure=u.ram?98:255
 ink.begin(u,b,p.door)
 const scale=u.type===4?1.22:1
 shadow(p.x,p.z,1.96*scale,1.04*scale)
 shadow(p.x,p.z,1.01*scale,.61*scale)
 if(still)return
 pose=poses.get(u)
 if(!pose){pose={ram:u.ram,parts:new Float32Array(u.ram?2700:1500)};poses.set(u,pose)}
 pose.count=0;pose.x=p.x;pose.z=p.z;pose.side=u.side;pose.frame=frameId
 if(u.moving){
  const step=Math.floor(u.walk/PI)
  if(footfalls.get(u)!==step&&fx.length<105){
   footfalls.set(u,step)
   dust(p.x-.24*p.facing,p.z,.12,scale*.6)
  }
 }
}
function endFighter(){figure=0;ink.end();pose=null}
function casualties(b,dt){
 for(const [u,p] of poses)if(p.frame!==frameId){
  poses.delete(u)
  if(u.hp<=0&&!b.units.includes(u)&&fallen.length<6){
   if(u.contactAt===u.flash&&u.contactSide)p.side=u.contactSide
   // A Knight sweeps the two ranks apart. Vary landing time by depth
   // so the line does not hit the road as one rigid piece.
   p.launch=u.sweptAt!=null&&u.sweptAt===u.flash?.48+.18*sin(3*p.z+p.x):0
   // At the right edge let the bowman crumple forward into the shot.
   if(b.stage===2&&u.side<0&&u.type===2&&b.time<6&&p.x>focus+width/2-3)p.side=1
   p.age=0;fallen.push(p)
  }
 }
 for(const p of fallen){
  const age=p.age+=dt,duration=p.rig?.gear ? .49+.24*p.launch : .41+.28*p.launch,drop=clamp(age/duration)
  const angle=p.side*(drop*drop*(2-drop)*PI*.5-.115*Math.sin(drop*PI))
  const sn=sin(angle),cs=cos(angle)
  const landing=.12+.08*Math.abs(sin(16*(age-duration)))*clamp(1-(age-duration)*4)
  const base=4*drop*(1-drop)*p.launch+(age<duration?.12:landing)*drop-clamp((age-.96)/.45)*1.24
  const x=p.x-p.side*(.42+1.49*p.launch)*drop
  if(age>=duration&&age-dt<duration)dust(x-p.side,p.z,.13,1.54+p.launch)
  if(age<1.17)shadow(x-p.side*drop,p.z,2+1.01*drop,1.09)
  figure=Math.round((p.ram?98:255)*(1-drop))
  if(p.rig?.gear){collapse(p,draw);continue}
  for(let k=0;k<p.count*10;k+=10){
   const a=p.parts,xx=a[k+2],yy=a[k+3]
   if(p.ram){
    // Splinter the frame down onto the road instead of rotating a human pose.
    const fall=clamp((age-.05*(k%7))/.52)
    const sag=fall*fall
    draw(a[k],a[k+1],p.x+xx*(1+.26*sag),yy*(1-.89*sag)+base,a[k+4],a[k+5],a[k+6],a[k+7],a[k+8]+.26*sag*sin(k),a[k+9])
    continue
   }
   draw(a[k],a[k+1],x+xx*cs-yy*sn,base+xx*sn+yy*cs,a[k+4],a[k+5],a[k+6],a[k+7],a[k+8]+angle,a[k+9])
  }
 }
 figure=0
 if(fallen.length)fallen=fallen.filter(p=>p.age<1.41)
}
function dust(x,z,y,size){
 if(fx.length<210)fx.push({smoke:true,x,y,z,vx:Math.random()*.6,vy:.44,size,age:0,life:.56})
}
function rain(x,z,dir,delay=0){
 for(let q=0;q<3&&salvo.length<90;q++)salvo.push({x:x+(q-1)*.47,z:z+q*.17,dir,age:-delay-.053*q})
}
export function finishScene(b,x){
 win=b.result;finalX=x
 const gate=b.bases.find(g=>g.hp<=0)
 if(gate){shake=.18;burst(win===1?'victory':'defeat',gate.x,0,win)}
}
export function burst(name,x=focus,z=0,side=1,victim){
 let lift=0
 if(victim){
  const at=actorPosition(victim)
  lift=at.lift||0
  if(victim.contactAt===victim.flash&&victim.contactSide)side=victim.contactSide
  x=at.x+(victim.type===-1?1.38:.32)*side
  z=victim.type===-1?-1:at.z
 }
 if(still)return
 if(name==='incoming'){
  // The main wave converges during the countdown. A few late shafts
  // strike the road beside each unguarded unit after the first impact.
  rain(x,z,-1)
 }
 if(Math.abs(focus-x)<width/2)shake=Math.max(shake,name==='heavy'?.115:name==='block'?.044:0)
 // The guard sends a short fan of hot metal back toward the attacker.
 // Replace the random debris here so a successful parry has one clear shape.
 if(name==='parry'&&victim){
  x+=side*.24
  for(let i=0;i<7&&fx.length<235;i++){
   const a=-1.38+i*.48,speed=i%2?4.7:3.1
   fx.push({x,y:1.48,z:z+.87,vx:side*cos(a)*speed,vy:sin(a)*speed+.9,
    age:0,life:i%2?.24:.16,ember:true,guard:true,c:i%2?0xffbe49:0xfffce4})
  }
  return
 }
 // A clean cut reads as a short directional glint. Reserve the
 // larger gold fan for an actual parry and throw chips from timber.
 if(name==='hit'&&victim){
  const timber=victim.type===-1||victim.ram
  const soft=victim.type===0||victim.type===2
  const y=1.28+lift+(victim.type===4?.15:0)
  for(let i=0;i<(timber?5:soft?2:3)&&fx.length<235;i++){
   const a=timber?-.26+i*.37:-.76+i*.83
   const speed=timber?2+i%3:2.86+i*.51
   fx.push({x,y,z:z+.66,vx:(timber?side:-side)*cos(a)*speed,vy:sin(a)*speed+1.23,
    age:0,life:timber?.27:soft?.105:.147,ember:true,chip:timber,cut:true,
    c:timber?(i%2?0x9c663a:0xdfa85d):soft?0xffdda2:i===1?0xffeda2:0xfff9df})
  }
  return
 }
 const big=name==='victory'||name==='defeat'
 const n={hit:4,shaft:3,parry:11,block:6,heavy:13,fall:3,ore:14,gold:5,train:0,victory:64,defeat:48}[name]||0
 if(big||name==='heavy'||name==='train')dust(x,z,.17,big?4:1.04)
 for(let j=0;j<n&&fx.length<235;j++){
  const ember=name==='ore'||name==='gold'||(!big&&name!=='fall'&&j%3!==0)
  const scale=big?10:name==='parry'?6:4
  fx.push({x,y:big?3.4:name==='ore'?.38:name==='fall'?.39:1.21+lift,z:z+.67,
   vx:(Math.random()-.5)*scale*1.6+(victim?side*(name==='block'||name==='parry'?1.9:-1.1):0),vy:Math.random()*scale+(name==='ore'?2:0),
   age:0,life:big?1.48:.14+Math.random()*.25,ember,
   c:ember?(j%2?0xffbe5d:0xfff0c2):[0x725742,0x776b5a,0xb7a58d][j%3]})
 }
}
function debris(b,dt){
 for(const p of fx){
  p.age+=dt;p.x+=p.vx*dt;p.y+=p.vy*dt
  const a=clamp(p.age/p.life)
  if(p.smoke){
   const w=p.size*(.6+a*1.83)
   stamp(mist,b.level===2?0xd9e1e6:0xb29672,p.x,p.y,p.z,w,w*(1-a)*.64)
  }else{
   p.vy-=16*dt
   if(p.cut){
    const len=(1-a)*(p.chip?.28:.39)
    draw(p.chip?1:7,p.c,p.x,p.y,p.z,len,p.chip?.098:.058,.06,Math.atan2(p.vy,p.vx))
   }else if(p.ember){
    draw(p.guard?7:5,p.c,p.x,p.y,p.z,(1-a)*(p.guard?.72:.24),p.guard?.099:.037,.045,Math.atan2(p.vy,p.vx))
    light(0xff9a32,p.x,p.y,p.z,.28*(1-a))
   }else draw(1,p.c,p.x,p.y,p.z,.142,.118,.15,p.age*9)
  }
 }
 if(fx.length)fx=fx.filter(p=>p.y>0&&p.age<p.life)
}
function arrow(x,y,z,dx,dy,javelin=false){
 const r=Math.atan2(dy,dx),ux=cos(r),uy=sin(r)
 if(javelin){
  draw(0,0x966635,x,y,z,1.91,.083,.082,r)
  draw(3,0xd4e1ed,x+.96*ux,y+.96*uy,z,.49,.185,.135,r)
  draw(5,0xffd77b,x+.77*ux,y+.77*uy,z,.135,.117,.11,r)
  draw(0,0x302324,x-.22*ux,y-.22*uy,z,.48,.105,.1,r)
  draw(5,0xe9c570,x-.88*ux,y-.88*uy,z,.143,.102,.107,r)
  return
 }
 draw(0,0x50321d,x,y,z,1.02,.054,.053,r)
 draw(3,0xb7bfca,x+.51*ux,y+.51*uy,z,.265,.123,.093,r)
 draw(5,0xe9dbbc,x-.379*ux,y-.379*uy,z,.203,.102,.069,r)
}
// Use the projectile's actual launch height and trajectory. Project the
// dots onto a plane in front of the ranks so helmets can't hide the aim.
function destination({selected:u,aim,result}){
 if(!u||u.goal==null||aim||result||u.charge!=null)return
 const x=u.goal,z=1.84,dir=Math.sign(x-u.x)
 if(Math.abs(x-u.x)<.55)return
 for(const sign of [-1,1]){
  const angle=-sign*dir*.51
  draw(5,0x38211a,x,.35+sign*.122,z,.66,.2,.08,angle)
  draw(5,0xffdc83,x,.37+sign*.122,z+.06,.56,.106,.08,angle)
 }
}
function aimGuide({selected,aim,result}){
 if(!selected||!aim||result)return
 const target=aim.target?.hp>0?aim.target:null
 const from=actorPosition(selected),to=target?actorPosition(target):aim
 if(!Number.isFinite(to.x))return
 const signal=selected.type===2&&target?.signal
 const z=signal?-1.29:to.z??0,shade=target?0xffdb70:0xff8152,ink=0x34221c
 const ranged=selected.type===2||selected.type===3
 const start=from.x+(ranged?(Math.sign(to.x-from.x)||selected.side)*.59:0)
 const launch=from.throwHeight??from.bowHeight??1.47
 const dx=to.x-start,dz=z-from.z
 const apex=shotRise(dx,selected.type===2),land=signal?3.45:target?.type===-1?1.69:1.19+(to.lift||0)
 const count=clamp(Math.ceil(Math.hypot(dx,dz*.25)/.49),3,26)
 for(let i=1;i<count;i++){
  const p=i/count,x=start+dx*p
  const y=ranged?launch+(land-launch)*p+4*p*(1-p)*apex:.09
  const h=y+(4.5-from.z-dz*p)*.25
  const w=ranged?.132:.28,r=ranged?0:Math.atan2(-dz*.25,dx)
  draw(5,ink,x,h,4.5,w+.067,.164,.035,r)
  draw(5,shade,x,h+.013,4.55,w,.094,.035,r)
 }
 if(!target){
  for(const s of [-1,1]){
   draw(5,ink,to.x,land+(4.5-z)*.25,4.5,.76,.19,.04,s*PI/4)
   draw(5,shade,to.x,land+(4.56-z)*.25,4.56,.66,.102,.04,s*PI/4)
  }
  return
 }
 // Small chevrons mark secondary targets without hiding their weapons.
 for(const v of aim.sweep||[]){
  if(v===target)continue
  const p=actorPosition(v)
  const y=v.type===-1?4.7:(p.crown??2.6)+.52
  for(const s of [-1,1]){
   draw(5,ink,p.x+s*.118,y+1.13,4.52,.41,.178,.035,s*.63)
   draw(5,shade,p.x+s*.118,y+1.155,4.58,.33,.097,.04,s*.63)
  }
 }
 // The broken circle is on the road, with an outlined pair of brackets
 // at chest height to identify the precise target in a dense scrum.
 const radius=target.type===-1?1.24:target.type===4?.93:.74
 for(let i=0;i<16;i++){
  const a=i*PI/8
  draw(5,shade,to.x+radius*sin(a),.067,z+radius*cos(a),radius*.32,.052,.098,0,a)
 }
 for(const side of [-1,1])for(const end of [-1,1]){
  const x=to.x+side*radius,y=land+(4.5-z)*.25+end*.36,r=-side*end*.8
  draw(5,ink,x,y,4.5,.45,.184,.044,r)
  draw(5,shade,x,y+.015,4.56,.35,.103,.044,r)
 }
}
const origins=new WeakMap()
function projectiles(b,dt){
 for(const a of b.shots){
  // Track the current animated target. The derivative gives the arrow pitch.
  if(!origins.has(a)){
   const shooter=!a.high&&b.units.find(u=>u.type===(a.javelin?3:2)&&u.z===a.z&&Math.abs(u.x-a.x)<.24&&u.side!==a.to.side)
   const start=shooter?actorPosition(shooter):a
   const direction=shooter?(Math.sign(a.to.x-start.x)||shooter.side):0
   origins.set(a,{x:start.x+direction*.59,z:start.z,y:start.throwHeight??start.bowHeight??1.47})
  }
  const start=origins.get(a),goal=actorPosition(a.to),p=a.t,dx=goal.x-start.x
  if(a.gateVolley){
   // Fan out from both blue towers, converge on the actual targets.
   for(let j=0;j<4;j++){
    const from=start.x+(j%2?1.7:-1.7),span=goal.x-from
    const arc=1.5+j*.29,land=.88+j*.18
    arrow(from+span*p,4.1+(land-4.1)*p+4*p*(1-p)*arc,start.z+(goal.z-start.z)*p,span,land-4.1+4*arc*(1-2*p))
   }
   continue
  }
  const launch=a.high?4.08:start.y,land=a.signal?3.45:a.to.type===-1?1.69:1.19+(goal.lift||0)
  const longbow=(a.aimed||a.quick||a.second)&&!a.javelin
  const apex=a.cover?1.32:a.high?.11*Math.abs(dx)+.05:shotRise(dx,longbow)
  if((longbow||a.javelin&&a.to.vanguard)&&!still){
   // A narrow tapered streak follows the curved path in depth. Project
   // each segment onto the camera plane so it stays visible over shields.
   const dz=(a.signal?-1.29:goal.z)-start.z
   const span=Math.min(.31,2.1/Math.max(1,Math.abs(dx)))
   const elevation=q=>launch+(land-launch)*q+4*q*(1-q)*apex+(4.5-start.z-dz*q)*.25
   for(let j=0;j<8;j++){
    const q=p-j*span/8
    if(q<=0)break
    const l=Math.max(0,q-span/8),x=dx*(q-l),y=elevation(q)-elevation(l)
    const length=Math.hypot(x,y),r=Math.atan2(y,x)
    const cx=start.x+dx*(q+l)/2,cy=(elevation(q)+elevation(l))/2
    draw(5,0x614224,cx,cy,4.5,length+.018,.136-j*.015,.02,r)
    draw(5,j<4?0xfff4c2:0xffcb61,cx,cy+.008,4.54,length+.014,.082-j*.009,.02,r)
   }
  }
  arrow(start.x+dx*p,launch+(land-launch)*p+4*p*(1-p)*apex,start.z+((a.signal?-1.29:goal.z)-start.z)*p,dx,land-launch+4*apex*(1-2*p),a.javelin)
 }
 if(!still&&b.warning>0&&b.warning<.75){
  // Draw from simulation time so the last shield order works even at 2x.
  for(let i=0;i<24;i++){
   const p=1-b.warning/(.49+.24*(i%7)/6)
   if(p<=0)continue
   const x=b.targetX+((i*13)%24-11.5)*.422
   const z=-1.7+((i*17)%23)*.148
   if(b.stage===1){
    const from=b.bases[1].x+(i%2?1.7:-1.7),dx=x-from
    arrow(from+dx*p,4.1-2.9*p+9*p*(1-p),-2+(z+2)*p,dx,6.1-18*p)
   }else arrow(x+9*(1-p),10.4-5.22*p-3.98*p*p,z,-9,-5.22-7.96*p)
  }
 }
 const target=fireTarget(b,b.previewVolley),fire=target||b.barrage?.fire
 const centre=target?.x??b.previewVolley??b.barrage?.x
 if(centre!=null){
  // Outer stakes show the landing zone. Gold marks the harder centre.
  for(const sign of [-1,1]){
   for(const radius of [volleyRadius,2.5]){
    const x=centre+radius*sign,color=fire?0xff691b:radius===volleyRadius?0xb7e1ff:0xffd06a
    for(let i=-3;i<=3;i++)draw(5,color,x,.07,i*.76,.095,.044,.46)
    draw(5,color,x-sign*.28,.08,2.72,.66,.05,.09)
    draw(5,color,x-sign*.28,.08,-2.72,.66,.05,.09)
   }
  }
  for(let i=-11;i<=11;i++)draw(5,Math.abs(i)<=5?0xffd06a:0xb7e1ff,centre+i*.46,.08,0,.32,.045,.12)
  if(b.barrage&&!still)for(let i=0;i<27;i++){
   const p=1-(b.barrage.at-b.time)/(.5-.024*(i%6))
   if(p<=0)continue
   const x=centre+((i*11)%27-13)*.392
   if(fire)draw(7,0xff8426,x-7*(1-p),9.2-4*p-4.45*p*p,-1.7+(i*7%27)*.127,.16,.41,.16,.58)
   arrow(x-7*(1-p),9.2-4*p-4.45*p*p,-1.7+(i*7%27)*.127,7,-4-8.9*p)
  }
 }
 for(const a of salvo){
  a.age+=dt
  if(a.age<0)continue
  const p=clamp(a.age/.33),dx=5.1*a.dir
  const h=7.6-3.1*p-4*p*p
  arrow(a.x-dx*(1-p),h,a.z,dx,-3.1-8*p)
  if(a.age>=.33&&a.age-dt<.33)dust(a.x,a.z,.12,.64)
 }
 if(salvo.length)salvo=salvo.filter(a=>a.age<.42)
}
function overlays(b,t){
 if(harbour(b)&&b.time>=80){
  const x=dockX,z=-3.2,lit=beaconLit(b)
  for(const s of [-1,1]){
   draw(0,0x563119,x+s*.43,1.46,z,.18,3,.23,s*.08)
   draw(0,0x955734,x,1.5,z+.13,.12,2.52,.11,s*.34)
  }
  for(const y of [.42,2.68])draw(0,0x392722,x,y,z,1.28,.2,.4)
  draw(6,0x362f32,x,2.95,z,1.45,.38,1.35)
  if(lit){
   const f=still?0:sin(t*9)
   for(let i=-1;i<=1;i++)draw(7,0xf85c16,x+i*.32,3.54,z,.51,1.52-.54*Math.abs(i)+f*.16,.49,i*.22)
   draw(7,0xffed91,x,3.46,z+.28,.5,1.04-f*.21,.48)
   light(0xff8a26,x,3.48,z+.46,2.6+f*.23)
   const aimed=aimsAtBeacon(b,b.previewVolley??b.barrage?.x)
   for(const s of [-1,1])draw(5,aimed?0x9bffbe:0xffe491,x+s*.21,4.78+.09*f,z,.58,.15,.14,s*.62)
  }
 }
 terrainRules.roadFlag({b,t,still,draw})

 const line=b.previewLine??(b.order===1?b.line:null)
 if(line!=null){
  if(b.previewLine!=null||b.regroup){
   const cloth=b.previewLine!=null?0xf9cb63:0x366ac1
   draw(0,0x735037,line,1.58,-2.8,.075,3.15,.075)
   draw(1,0xf7cd73,line,3.2,-2.8,.16,.2,.16)
   for(let j=0;j<9;j++){
    const fold=still?0:.08*sin(t*5-j*.63)
    draw(0,j===2?0xffecbd:cloth,line-j*.135,2.77+fold,-2.8+fold,.145,.69-j*.058,.06)
   }
  }
  for(let j=-4;j<=4;j++)draw(5,0xb3daff,line,.06,j*.68,.096,.037,.41)
  for(const v of [-1,1])draw(5,0xe4eeff,line+v*.176,.083,3.124,.45,.055,.116,0,v*.65)
 }
 const marshal=(b.stage===15||b.stage===4||b.stage===5||b.stage===8||b.stage===14)&&b.units.find(u=>u.overhead||u.rushing&&u.impactAt)
 if(marshal){
  const progress=clamp(1-(marshal.impactAt-b.time)/(marshal.impactAt-marshal.windAt))
  const tint=b.order===1&&(!marshal.rushing||ridgeGuard(b,marshal))?0x86caff:progress>.56?0xff6549:0xffbd63
  for(const s of [-1,1]){
   const edge=marshal.aimX+2.35*s
   for(let j=-4;j<=4;j++)draw(5,tint,edge,.077,j*.68,.105,.04,.47)
   draw(5,tint,edge-s*1.175*progress,.07,3.04,2.35*progress+.01,.055,.14)
  }
 }
 if(!(b.warning>0&&Number.isFinite(b.targetX)))return
 const x=b.targetX,shield=b.order===1
 const shade=shield?0x84b7db:0xfeba53
 const beat=still?1:.72+.28*sin(t*12)
 for(const dir of [-1,1]){
  const edge=x+dir*5
  for(let j=-4;j<=4;j++)draw(5,shade,edge,.077,j*.68,.107,.04,.47)
  for(let j=0;j<10;j++)draw(5,shade,x+dir*(j+.5)*.5,.075,2.96,.28,.05,.106)
  light(shade,edge,.13,2.92,1.54*beat,.62)
 }
 // Inward chevrons count down on the road and leave health bars unobscured.
 for(let j=0;j<5;j++)for(const dir of [-1,1]){
  draw(5,shade,x+(j-2)*1.73+.142*dir,.35*beat,3.08,.389,.072,.089,dir*.68)
 }
}
function strikes(b){
 trails.begin()
 for(const u of b.units){
  const p=actorPosition(u)
  if(Math.abs(p.x-focus)>width*.5+3)continue
  const f=u.boss?1.23:u.type===4?1.117:u.type===3?1.045:1
  const since=b.time-u.flash
  if(since>=0&&since<.09)light(0xffdf8f,p.x+(u.contactSide||u.side)*.31,1.26*f+(p.lift||0),p.z+.8,(1-since/.09)*.8*f)
  trails.sample(b,u,p)
  const age=b.time-u.hit
  if(Number.isFinite(p.tipX)&&age>=0&&age<.095){
   const shine=(1-age/.095)*(u.type===4?.94:.66)
   light(0xffedc4,p.tipX,p.tipY,p.tipZ+.16,shine)
  }
 }
 trails.end()
}
function pitch(u,t){
 if(!(u.burnLeft>0)||u.hp<=0)return
 const y=u.ram?2.36:3.85,z=u.ram?u.z+.88:-1.37
 const span=u.ram?1.32:2.08,heat=Math.min(1,u.burnLeft*2)
 // Smoke drifts aft as the carriage rolls. Stagger lifetimes across the
 // roof so there is no band of equal-height flames or synchronised reset.
 for(let i=0;i<9;i++){
  const phase=i*2.39996
  const x=u.x+span*sin(phase)
  const age=(t*.69+i*.618)%1
  const drift=age*(u.ram?1.36:.73)+.16*sin(t*4+phase)
  const w=(.59+age)*heat*sin(PI*age)
  stamp(mist,0x483631,x+drift,y+.2+age*2.7,z-.59,w*1.6,w*1.8)
  const spark=(i*.382+t*(.84+.13*sin(phase)))%1
  const r=.084*heat*sin(PI*spark)
  draw(7,0xffdb87,x+.65*spark+.11*sin(phase+t*8),y+.21+spark*1.92,z+.34,r,r*1.95,r,-.31)
 }
 for(let i=0;i<13;i++){
  const phase=i*2.39996
  const x=u.x+span*(i-6)/6
  const base=y-.13+.14*sin(phase)
  const age=(i*.618+t*(1.4+.42*sin(phase)))%1
  const h=heat*(.48+.85*sin(PI*age))*(1.03+.23*sin(phase*3.2))
  const lean=.22*sin(phase+6*t)+(u.ram?.16:0)
  const d=z+.09*sin(phase)
  draw(7,0xe6420c,x,base+.24*h,d,.62*heat,h,.45,-lean)
  draw(7,0xff8a16,x+lean*.19,base+.32*h,d+.11,.43*heat,h*.83,.34,-lean-.11)
  draw(7,0xffdf6a,x,base+.19*h,d+.23,.34*heat,h*.58,.24,.14-lean)
  if(i%3===1)light(0xff5d0c,x,base+.23,d+.36,1.8*heat,h*1.65)
 }
}
function siege(b,t){
 if(b.bases[1]?.pitchSpent){
  pitch(b.bases[1],t)
  for(const u of b.units)if(u.ram)pitch(u,t)
 }
 if(b.camp&&b.mineX===-16){
  shadow(-16.38,-2.61,4.43,2.77)
  shadow(-15.01,-1.06,2.16,1.11)
 }
 if(b.bases[1]?.mineX&&b.bases[1].loads<b.homeLoads+b.roadLoads)shadow(b.bases[1].mineX-.81,1.21,2.31,1.1)
 if(b.oreLeft)shadow(b.mineX+.81,1.21,2.31,1.1)
 for(const gate of b.bases){
  const hp=gate.hp/gate.max
  const {x}=gate
  shadow(x,-2.28,7.88,3.83)
  shadow(x,-1.69,5.53,1.92)
  // Two sconces and a plume of soot from each breached tower.
  for(const s of [-1,1]){
   const flicker=.88+.094*sin(t*16+s)+.083*sin(t*29+x)
   const xx=x+s*1.2
   if(hp>0){
    draw(6,0x34281c,xx,1.87,-1.55,.069,.48,.074,-.25*s)
    draw(6,0x291e18,xx,2.04,-1.51,.166,.14,.15)
    draw(7,0xffdb79,xx,2.19,-1.51,.126,.31*flicker,.119,.09*sin(t*8))
    light(0xff9a40,xx,2.22,-1.39,1.18*flicker)
   }
   if(hp>=(s===gate.side?.56:.23))continue
   const baseY=hp<=0?.51:3.26
   for(let j=0;j<7;j++){
    const u=(t*.35+j/7+x+30)%1
    const radius=sin(PI*u)*1.89+.08
    stamp(mist,0x514139,x+s*1.88+1.26*u*u,baseY+u*3.97,-2.34,radius,radius*1.3)
    const v=(t*1.44+j/7)%1
    const xx=x+s*1.88+.67*cos(j*2.39)+v*.29
    draw(7,j%2?0xffc054:0xf7863c,xx,baseY+v*.78,-1.96,.29*(1-v),.68*(1-v),.18,-.21)
   }
   light(0xff752b,x+s*1.88,baseY+.21,-1.24,2.13*flicker)
  }
 }
}
const blueHour=new T.Color(0x9eafff),firstSun=new T.Color(0xffcc88)
export function render(b,t,dt,after=0,shot=null,effectTime=dt){
 setRoad(b.level,b.stage)
 if(b.level===5){
  const dawn=sunrise(b)
  if(dawn==null){sun.color.set(daylight[4][2]);sun.intensity=daylight[4][3]}
  else{sun.color.lerpColors(blueHour,firstSun,dawn);sun.intensity=.91+1.86*dawn}
 }
 frameId++
 const ranged=b.selected&&(b.selected.type===2||b.selected.type===3)
 if(!win&&ranged&&b.aim){
  focus=aimFocus(b.selected.x,focus,width,reach[b.selected.type],b.aim.clientX/canvas.clientWidth,dt)
 }else if(b.previewLine==null&&b.previewVolley==null&&follow&&(win||!b.shots.some(a=>a.aimed&&(ranged||a.javelin&&a.to?.vanguard)))){
  let goal=win?finalX:followPoint(b,width)
  // Keep the rearmost bow in the inner 60% even on a narrow phone.
  if(!win&&!b.marked&&b.selected?.type===2&&b.selected.x>0)
   goal=Math.min(goal,actorPosition(b.selected).x+width*.30)
  const followUp=!win&&b.selected?.axeBonus>b.time&&secondTarget(b)
  if(followUp){
   goal=(actorPosition(b.selected).x+actorPosition(followUp).x)*.5
  }else if(!win&&(shot?.lookout||shot?.axe||shot?.ridge)){
   const bow=actorPosition(shot.bow).x,target=actorPosition(shot.target).x
   goal=(bow+target)*.5
  }
  focus+=(goal-focus)*(1-Math.exp(-dt*4.5))
 }
 const limit=Math.max(0,26-width/2)
 focus=clamp(focus,-limit,limit)
 const y=height*.126
 shake=Math.max(0,shake-dt)
 const j=still||!allowShake?0:shake*sin(t*116)
 camera.position.set(focus+j,y+10+j*.55,40);camera.lookAt(focus+j,y+j*.55,0)
 for(const m of pools)m.count=0
 for(const m of decals)m.count=0
 elapsed+=dt;frames++
 if(elapsed>=3){
  const fps=frames/elapsed,was=quality
  if(fps<26)quality=Math.max(.65,quality-.15)
  if(fps>53)quality=Math.min(1,quality+.05)
  if(quality!==was){
   resize()
   // Retain contact shadows on slow GPUs, shed the extra depth pass first.
   if(quality<.86)sun.castShadow=false
   else if(quality>=.99)sun.castShadow=true
  }
  frames=elapsed=0
 }
 const ctx={draw,b,t,focus,width,height,after,shot,selected:b.result?null:b.selected,beginFighter,endFighter,joint,light,haze,still,quality}
 landscape(ctx)
 terrain({...ctx,t:still?0:t})
 weather(ctx)
 convoy(ctx)
 terrainRules.paint(ctx)
 if(b.engine)trebuchet(ctx)
 ink.reset(quality>=.86)
 actors(ctx)
 if(!b.pageant)siege(b,still?0:t)
 overlays(b,t)
 destination(b)
 const bonus=!shot&&bridgeFollow(b)
 if(shot&&!b.selected||bonus){
  const p=actorPosition(bonus||shot.bow)
  const y=p.crown+1.6+(still?0:.08*sin(5*t))
  for(const s of [-1,1]){
   draw(5,0x382012,p.x+s*.145,y,4.52,.5,.226,.044,s*.59)
   draw(5,0xffda62,p.x+s*.145,y+.039,4.58,.416,.129,.049,s*.59)
  }
 }else aimGuide(shot?{selected:shot.bow,aim:shot}:b)
 if(!still){casualties(b,effectTime);strikes(b)}
 projectiles(b,effectTime)
 debris(b,effectTime)
 submit(camera)
 ink.render(camera)
}
const portraitCamera=new T.OrthographicCamera(-1,1,1,-1,.1,180)
export function renderCamp(b,t){
 setRoad(b.level,b.stage)
 const {width:w,height:h,x,y}=campFrame(b,width/height)
 const lens=portraitCamera
 Object.assign(lens,{left:-w/2,right:w/2,top:h/2,bottom:-h/2})
 lens.updateProjectionMatrix()
 lens.position.set(x,y+10,40);lens.lookAt(x,y,0)
 for(const m of pools)m.count=0
 for(const m of decals)m.count=0
 b.time=t
 const ctx={b,t,draw,light,still,focus:x,width:w,height:h,endFighter(){figure=0},beginFighter(u,p){
  figure=155
  shadow(p.x,p.z,1.7,.92);shadow(p.x,p.z,.97,.59)
 }}
 landscape({...ctx,b:{stage:0,level:1},rise:y-h*.126})
 terrain(ctx)
 campProps(ctx)
 actors(ctx)
 submit(lens)
}
function submit(camera){
 for(const m of [...pools,...decals]){
  if(!m.count)continue
  for(const attr of [m.instanceMatrix,m.instanceColor,m.figureWeight]){
   if(!attr)continue
   attr.clearUpdateRanges()
   attr.addUpdateRange(0,m.count*attr.itemSize)
   attr.needsUpdate=true
  }
 }
 R.render(scene,camera)
}

// Render the dispatch into a small viewport of the existing WebGL canvas.
// Map visits must not reset combat focus, effects or the battle camera.
export function renderDispatch(target,b){
 const w=target.clientWidth,h=target.clientHeight
 if(!w||!h||!canvas.width||!canvas.height)return
 const scale=Math.min(2,canvas.width/w,canvas.height/h)
 const sw=Math.floor(w*scale),sh=Math.floor(h*scale)
 if(sw<1||sh<1)return
 if(target.width!==sw||target.height!==sh){target.width=sw;target.height=sh}
 setRoad(b.level,b.stage)
 const hero=b.units[0],ratio=w/h
 const H=b.card?(hero.type===4?1.99:1.75):b.fitting?Math.max(hero.type===4?3.5:hero.type===3?3.14:2.86,(hero.type===3?3.6:2.62)/ratio):Math.max(hero.marshal?4.6:hero.type===4?3.8:3.15,(hero.ram?15:hero.type===3?10:7.7)/ratio)
 const W=H*ratio
 const x=b.card?(hero.type===3?.36:.18):b.fitting?(hero.type===3?.85:.32):-W*(hero.ram?.30:hero.side===1?.285:.32),y=b.card?(hero.type===4?2.12:hero.type===0?1.62:1.85):H*(b.fitting?.444:.415),t=b.time
 const lens=portraitCamera
 Object.assign(lens,{left:-W/2,right:W/2,top:H/2,bottom:-H/2})
 lens.updateProjectionMatrix();lens.position.set(x,y+10,40);lens.lookAt(x,y,0)
 for(const m of pools)m.count=0
 for(const m of decals)m.count=0
 trails.begin();trails.end()
 const ctx={b,t,draw,light,still,portrait:true,focus:x,width:W,height:H,endFighter(){figure=0},beginFighter(u,p){figure=155;shadow(p.x,p.z,1.62,.87)}}
 if(!b.card){
  landscape({...ctx,rise:b.fitting?.43:y-H*.126})
  terrain(ctx)
 }
 actors(ctx)
 if(hero.type===2&&t-hero.hit<.34){
  const flight=(t-hero.hit)*11
  arrow(.87+flight,1.52+flight*.116,.33,1,.116)
 }
 const previous=R.getViewport(new T.Vector4()),d=R.getPixelRatio()
 const shadows=R.shadowMap.enabled
 const hidden=b.card?scene.children.filter(m=>m.visible&&!m.isLight&&!pools.includes(m)):[]
 try{
  for(const m of hidden)m.visible=false
  R.shadowMap.enabled=false
  R.setViewport(0,0,sw/d,sh/d)
  submit(lens)
  target.getContext('2d').drawImage(canvas,0,canvas.height-sh,sw,sh,0,0,sw,sh)
 }finally{
  for(const m of hidden)m.visible=true
  R.setViewport(previous)
  R.shadowMap.enabled=shadows
 }
}
