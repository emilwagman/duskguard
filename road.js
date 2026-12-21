import {usesMasonry} from './terrain.js'
import * as T from './three.js'
// Cart traffic wears two parallel ruts in the earth. The adjoining turf, snow
// and broken pavers use a separate color ramp for each part of the campaign.
const surfaces=[
 ['#536233','#bd915d','#d5b279','#866545','#bcb299'],
 ['#dce7ef','#96a7b5','#c1ccce','#59687b','#f4f7f8'],
 ['#a69849','#c5a26b','#e2c98c','#927242','#fff2c6'],
 ['#564334','#94644e','#ba805e','#523537','#cc9973'],
 ['#62504a','#938273','#bdac94','#5b5050','#dac7a4']
]
export function makeRoad(scene){
 const slab=document.createElement('canvas')
 const W=slab.width=1024,H=slab.height=512
 const ctx=slab.getContext('2d')
 const map=new T.CanvasTexture(slab)
 map.wrapS=T.RepeatWrapping;map.repeat.x=120/16;map.anisotropy=4;map.colorSpace=T.SRGBColorSpace
 const floor=new T.Mesh(new T.PlaneGeometry(120,8),new T.MeshStandardMaterial({map,roughness:.98}))
 floor.rotation.x=-Math.PI*.5;floor.position.y=.003
 floor.receiveShadow=true;scene.add(floor)
 const verge=new T.Mesh(new T.BufferGeometry(),new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:false}))
 scene.add(verge)
 let previous
 return (level,stage)=>{
  verge.visible=!usesMasonry(level,stage)
  if(previous===level)return
  previous=level
  verge.geometry.dispose();verge.geometry=bankGeometry(level)
  let seed=3187*level
  const rand=()=>((seed=seed*16807%2147483647)/2147483647)
  const [turf,dirt,dry,mud,rock]=surfaces[level-1]
  function oval(c,x,y,rx,ry,angle=0){
   ctx.fillStyle=c
   for(let j=x+rx>W?-1:0;j<=(x-rx<0?1:0);j++){
    ctx.beginPath();ctx.ellipse(x+j*W,y,rx,ry,angle,0,Math.PI*2);ctx.fill()
   }
  }
  // At portrait size an entire road is about 60 pixels deep. Give each
  // brush mark enough depth to survive the oblique projection and mipmaps.
  const winter=level===2,coast=level===3,forge=level===4,royal=level===5
  const turn=2*Math.PI/W
  const rut=(x,n)=>256+n*69+8*Math.sin(x*turn*2)+4*Math.cos(x*turn*3+1)
  function polygon(color,alpha,points,dx=0){
   ctx.globalAlpha=alpha;ctx.fillStyle=color
   ctx.beginPath()
   for(const [x,y] of points)ctx.lineTo(x+dx,y)
   ctx.closePath();ctx.fill()
  }
  // Pair the last sample with the first so the silhouettes wrap exactly.
  function ribbon(color,alpha,center,radius,rough){
   const left=[],right=[]
   for(let i=0;i<96;i++){
    const x=i*W/96,y=center(x),r=radius(x)
    left.push([x,y-r+rough*(rand()-.5)])
    right.push([x,y+r+rough*(rand()-.5)])
   }
   left.push([W,left[0][1]]);right.push([W,right[0][1]])
   polygon(color,alpha,left.concat(right.reverse()))
  }
  const vergeWidth=x=>169+11*Math.cos(3*x*turn)+7*Math.sin(7*x*turn)
  ctx.globalAlpha=1;ctx.fillStyle=turf;ctx.fillRect(0,0,W,H)
  if(royal){
   // Cut limestone flags, with small clipped corners and bevels.
   // Keep the joints thin on the walking surface and wider at the coping.
   ctx.fillStyle=mud;ctx.fillRect(0,12,W,H-24)
   function sett(x,y,w,h,edge){
    const c=3+rand()*5
    const points=[[x+c,y],[x+w-6,y],[x+w,y+5],[x+w,y+h-c],
     [x+w-c,y+h],[x+5,y+h],[x,y+h-5],[x,y+c]]
    const body=rand()>.42?dry:rock,alpha=edge?.81:.47+rand()*.21
    for(const dx of x+w>W?[0,-W]:[0]){
     polygon(body,alpha,points,dx)
     polygon(rock,edge?.85:.56,[[x+c,y],[x+w-6,y],[x+w-9,y+5],[x+7,y+6]],dx)
     polygon(mud,.37,[[x+2,y+h-6],[x+w,y+h-10],[x+w-c,y+h],[x+5,y+h]],dx)
    }
   }
   for(let j=0;j<7;j++){
    const width=W/(j%2?10:9)
    for(let i=0;i<(j%2?10:9);i++)sett((i+.5*(j%2))*width,68+j*54,width-2,52,false)
   }
   for(let i=0;i<16;i++)for(const y of [15,449])sett(i*64,y,61,48,true)
   // Dust softens the coursing where the boots fall.
   ribbon(dirt,.39,x=>rut(x,0),x=>129+7*Math.cos(x*turn*3),22)
  }else{
   ribbon(mud,.63,x=>rut(x,0),x=>vergeWidth(x)+16,23)
   ribbon(dirt,1,x=>rut(x,0),vergeWidth,17)
   ribbon(dry,.47,x=>rut(x,0),x=>vergeWidth(x)-27,23)
   for(const side of [-1,1]){
    const edge=x=>rut(x,0)+side*(vergeWidth(x)+22)
    if(winter){
     ribbon('#7492b2',.68,edge,x=>22+9*Math.sin(x*turn*6),12)
     ribbon(rock,.96,x=>edge(x)+side*21,x=>20+8*Math.cos(x*turn*5),15)
    }else if(coast){
     ribbon('#f2ce86',.73,edge,x=>24+12*Math.sin(x*turn*4),18)
     ribbon(rock,.49,x=>edge(x)-side*16,x=>7+5*Math.sin(x*turn*3),8)
    }else if(forge){
     ribbon('#432e34',.73,edge,x=>23+11*Math.cos(x*turn*7),27)
    }
    const track=x=>rut(x,side)
    ribbon(mud,winter?.34:.27,track,x=>10+4*Math.sin(x*turn*3),7)
    ribbon(rock,winter?.63:.36,x=>track(x)+15,x=>3+2*Math.cos(x*turn*7),5)
   }
  }
  // Long, sparse strokes at the scale of a boot, concentrated at the
  // two shoulders. Leave the strip under the unit silhouettes quiet.
  for(let i=0;i<850;i++){
   const x=rand()*W,y=rand()*H
   const outer=Math.abs(y-rut(x,0))>145
   ctx.globalAlpha=outer?.12+rand()*.23:.04+rand()*.10
   const color=outer&&!royal?[turf,rock,mud][i%3]:[dry,dirt,mud,rock][i%4]
   oval(color,x,y,5+rand()*31,2+rand()*10,(rand()-.5)*.49)
  }
  if(winter||forge){
   // Broken reflections in the sunken wheel tracks. On the pass, a
   // chalky frost edge encloses the ice. Forge pools catch furnace light.
   for(let i=0;i<6;i++){
    const x=74+165*i+rand()*32,y=rut(x,i%2?1:-1),r=36+rand()*34
    ctx.globalAlpha=.58
    oval(mud,x,y,r+3,17)
    oval(winter?'#aecde1':'#4a464b',x,y,r,14)
    ctx.globalAlpha=.81
    oval(winter?rock:'#f4aa67',x-r*.24,y+6,r*.47,3)
    oval(winter?'#dcebf7':'#9e7d6d',x+r*.34,y-5,r*.32,2)
   }
  }
  for(let j=0;j<400;j++){
   const x=rand()*W,side=rand()<.5?-1:1
   const y=rut(x,0)+side*(118+rand()*109),r=1+rand()**3*6
   ctx.globalAlpha=royal?.18:.47
   oval(mud,x,y+r*.73,r*1.35,r*.95)
   oval(j%2?rock:dry,x,y,r*1.12,r*.8)
  }
  for(let j=0;j<26;j++){
   const x=j*W/26+rand()*7,y=rut(x,0)+(j%2?10:-10)+22*Math.cos(x*turn*3)
   const tilt=(j%2?1:-1)*.172
   ctx.globalAlpha=royal?.095:winter?.32:.21
   oval(mud,x,y,8,6,tilt)
   oval(mud,x-11,y-10*tilt,3,5.8,tilt)
   ctx.globalAlpha=.26
   oval(rock,x,y-5,6,1.9,tilt)
  }
  ctx.globalAlpha=1
  const shade=ctx.createLinearGradient(0,0,0,H)
  shade.addColorStop(0,'#151c2790');shade.addColorStop(.24,'#25211d0a')
  shade.addColorStop(.63,winter?'#fff9ee23':'#ffe7b514')
  shade.addColorStop(.82,'#1b142011');shade.addColorStop(1,'#11161b6a')
  ctx.fillStyle=shade;ctx.fillRect(0,0,W,H)
  map.needsUpdate=true
 }
}

// A continuous cut through the turf, soil and bedrock at the near edge.
// Bake the light into a single static mesh. The road surface, feet and their
// shadows remain on the same plane even where the bank crumbles away.
export function bankGeometry(level){
 const ramp=[
  [0x9ca14b,0x646e32,0x443626,0x644631,0x43332a,0x231e21,0x141820],
  [0xf1f6ff,0xb4c6d6,0x596573,0x4e5060,0x424556,0x2d3041,0x171d2d],
  [0xd3be76,0xa38a4a,0x866344,0xb38a5b,0x795640,0x42343a,0x181b27],
  [0xa45334,0x683e33,0x3f2729,0x713b33,0x452a2f,0x281e27,0x141720],
  [0x847451,0x555032,0x43342e,0x584341,0x3c3033,0x24202b,0x161824]
 ][level-1].map(hex=>new T.Color(hex))
 const pos=[],rgb=[]
 const {sin,cos}=Math
 let seed=4141+level
 const next=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 function tri(a,b,c,light){
  for(const [x,y,z,tint] of [a,b,c]){
   pos.push(x,y,z);rgb.push(tint.r*light,tint.g*light,tint.b*light)
  }
 }
 let last
 for(let j=0;j<=300;j++){
  const x=(j-150)*.28+.13*next()
  const wave=.5+.3*sin(.82*x+level)+.2*cos(x*2.7)
  const lip=.024+.073*wave+.046*next(),z=4.23+.46*wave+.17*next()
  const row=[
   [x,.005,3.8,ramp[1]],[x,lip,z-.14,ramp[0]],[x,lip-.052,z,ramp[1]],
   [x,-.12-.13*next(),z+.03,ramp[2]],
   [x,-.29-.28*wave-.09*next(),z-.13,ramp[3]],
   [x,-.66-.32*wave-.3*next(),z+.19,ramp[4]],
   [x,-1.54-.57*wave-.25*next(),z+.34,ramp[5]],
   [x,-3.3-.76*wave,z+.8,ramp[6]],[x,-12,6,ramp[6]]
  ]
  if(last)for(let i=1;i<row.length;i++){
   const lit=.69+.22*wave+.16*next()
   tri(last[i-1],row[i-1],row[i],lit)
   tri(last[i-1],row[i],last[i],lit*(.72+.35*next()))
  }
  last=row
  if(level===2&&next()<.063){
   // Slender ice gathering where the broken cap projects over the bank.
   for(let j=0;j<3;j++){
    const dx=x+j*.124,r=.047+next()*.048,h=.17+next()*.36
    const tip=[dx+.015,lip-h,z+.19,ramp[1]],ridge=[dx,lip-.052,z+.14,ramp[0]]
    tri([dx-r,lip-.064,z+.08,ramp[1]],ridge,tip,.76)
    tri(ridge,[dx+r,lip-.047,z+.08,ramp[1]],tip,1.04)
   }
  }
  if(level!==2&&next()<(level===4?.13:.21+.53*wave)){
   for(let i=0;i<5;i++){
    const dx=x+next()*.25,h=.05+.18*next(),lean=.22*(next()-.34)
    tri([dx-.035,lip-.04,z-.04,ramp[1]],[dx+.035,lip-.04,z-.04,ramp[1]],[dx+lean,lip+h,z-.02,ramp[0]],.54+.51*next())
   }
  }
  if(next()<.29){
   const y=-.34-next()*.73,w=.08+next()*.24
   const a=[x-w,y,z+.23,ramp[4]],b=[x+.36*w,y+.53*w,z+.28,ramp[3]]
   const c=[x+w,y-.15*w,z+.23,ramp[4]],d=[x-w*.1,y-.82*w,z+.26,ramp[5]]
   tri(a,b,c,1.22);tri(a,c,d,.64)
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 return geo
}
