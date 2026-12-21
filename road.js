import {usesMasonry} from './terrain.js'
import * as T from './three.js'
// Cart traffic wears two parallel ruts in the earth. The adjoining turf, snow
// and broken pavers use a separate color ramp for each part of the campaign.
const surfaces=[
 ['#6b733f','#a98c65','#c4a679','#715c41','#bcb299'],
 ['#d4dce0','#9e9c92','#c6beb1','#776c61','#eef3f6'],
 ['#b2a25f','#c4a479','#d9be91','#897052','#dfd1af'],
 ['#554f39','#705e49','#988060','#473e33','#9d917b'],
 ['#50533e','#928169','#b4a28a','#635854','#aea391']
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
  ctx.globalAlpha=1
  ctx.fillStyle=turf;ctx.fillRect(0,0,W,H)
  const rut=(x,n)=>256+n*64+7*Math.sin(x*Math.PI/256)+4*Math.cos(x*Math.PI/128+1)
  for(let n=0;n<3;n++){
   ctx.fillStyle=[dirt,mud,dry][n]
   ctx.globalAlpha=[1,.27,.54][n]
   ctx.beginPath()
   for(const s of [-1,1])for(let i=0;i<=128;i++){
    const x=s>0?W-i*8:i*8
    ctx.lineTo(x,rut(x,0)+s*(157-17*n+rand()*22))
   }
   ctx.closePath();ctx.fill()
  }
  // Patchy exposed loam, with the largest areas blending into the shoulder.
  for(let i=0;i<1950;i++){
   const x=rand()*W,y=rand()*H
   ctx.globalAlpha=.05+rand()*.21
   const c=Math.abs(y-rut(x,0))>152?(i%4?turf:rock):[dry,dirt,mud,dry][i%4]
   oval(c,x,y,3+rand()*28,1+rand()*11,rand()-.5)
  }
  if(level===5){
   // The approach to the capital is roughly paved, worn and partly silted up.
   for(let row=0;row<12;row++){
    const y=70+row*31
    for(let i=0;i<19;i++){
     const x=(i+(row%2)*.5)*W/19,w=W/19-2
     ctx.globalAlpha=.46
     ctx.fillStyle=mud;ctx.fillRect(x,y,w,30)
     ctx.fillStyle=rand()<.52?rock:dry;ctx.fillRect(x+1,y+1,w-2,27)
     ctx.fillStyle=rock;ctx.fillRect(x+2,y+2,w-5,2)
     if(rand()<.21)oval(dirt,x,y,46,16)
    }
   }
  }
  for(const s of [-1,1])for(let i=0;i<260;i++){
   const x=rand()*W, y=rut(x,s)+rand()*3
   ctx.globalAlpha=.08+rand()*.14
   oval(mud,x,y,5+rand()*35,2+rand()*5)
   oval(dry,x,y+7,2+rand()*19,1+rand()*2)
  }
  for(let i=0;i<7400;i++){
   const x=rand()*W,y=rand()*H,outside=Math.abs(y-rut(x,0))>148
   ctx.globalAlpha=.25+rand()*.47
   if(outside){
    const c=level===2?rock:i%2?turf:mud
    oval(c,x,y,1+rand()*6,1+rand()*1.5,rand()-.8)
   }else{
    const r=.35+rand()**3*3
    oval(mud,x,y+r*.73,r*1.35,r*.77)
    oval(i%2?rock:dry,x,y,r*1.12,r*.63)
   }
  }
  // Scuffed boot prints and shallow puddles collect in the older cart tracks.
  // Bake these into the regional tile once instead of spawning mesh decals.
  if(level===2||level===4){
   for(let j=0;j<7;j++){
    const x=rand()*W,y=rut(x,j%2?-1:1)+rand()*28-14
    const radius=22+rand()*39
    ctx.globalAlpha=.6
    oval(mud,x,y,radius+4,15)
    oval(level===2?'#aab9c5':'#687171',x,y,radius,12)
    ctx.globalAlpha=.49
    oval('#d9c7aa',x-radius*.2,y+5,radius*.48,1.43)
    oval('#b3bfc7',x+radius*.4,y-4,radius*.31,1.19)
   }
  }
  for(let n=0;n<3;n++)for(let j=0;j<29;j++){
   const x=j*W/29+rand()*7,y=rut(x,n-1)+(j%2?7:-7)+13*Math.cos(x*.018)
   const tilt=(j%2?1:-1)*.172
   ctx.globalAlpha=level===5?.09:.21
   oval(mud,x,y,8,4,tilt)
   oval(mud,x-11,y-10*tilt,3,3.8,tilt)
   ctx.globalAlpha=.13
   oval(rock,x,y-3,6,.83,tilt)
  }
  ctx.globalAlpha=1
  const shade=ctx.createLinearGradient(0,0,0,H)
  shade.addColorStop(0,'#151c2790');shade.addColorStop(.24,'#25211d0a')
  shade.addColorStop(.63,'#ffe7b514');shade.addColorStop(1,'#11161b7a')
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
  [0xc6ad55,0x88713b,0x5c432c,0x80563b,0x52382d,0x2d2226,0x181b27],
  [0x9c7545,0x675137,0x36292a,0x553836,0x392c30,0x241f26,0x141720],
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
  if(level!==2&&next()<.21+.53*wave){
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
