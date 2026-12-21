import {fordSiege,holdsFord} from './orders.js'
import {skyline,turnMill,sailTide,workWheel} from './skyline.js'
import * as T from './three.js'
// Each crest is a height field in world space. Bake skylight and aerial
// perspective into its vertices so no distant geometry needs a shadow pass.
const regions=[
 // zenith, horizon, high crags, pasture, thicket, river, sunlight
 [0x5591bc,0xffebc3,0x425f82,0x8eae4b,0x0d4042,0x64a6ac,0xffedb5],
 [0x526fa1,0xffe0c8,0x4b709c,0xb6ccd9,0x23475b,0x699aba,0xfff1de],
 [0x397fae,0xffe3b2,0x426987,0xc1aa53,0x394e31,0x389da9,0xffe9aa],
 [0x434e68,0xffc48e,0x5c5770,0xa87950,0x483939,0x7d848b,0xffc782],
 [0x3f4a78,0xffb395,0x58537a,0x836254,0x38354b,0x887d96,0xffce98]
]
const sat=x=>Math.min(1,Math.max(0,x))
const {sin,cos,abs,max}=Math,C=n=>new T.Color(n)
// The gate stores the time of the rally so review, resume and live
// rendering agree, even after the Marshal falls or the gate breaks.
export function sunrise(b){
 if(b.stage!==15||b.watch||b.daily)return null
 if(b.pageant)return .78+.22*sat(b.time/16)
 const gate=b.bases[1]
 if(!gate)return null
 if(gate.dawnAt==null)return .29*sat((1-gate.hp/gate.max)/.48)
 const t=sat((b.time-gate.dawnAt)/12)
 return .29+.49*t*t*(3-2*t)
}
export function valley(scene){
 const night=[0x101833,0x956076,0xff8461,0x38467a].map(C)
 const morning=[0x587fb2,0xffdb9c,0xffeba5,0xffebcc].map(C)
 const palette=regions[4].map(C)

 const lamps=[],flags=[]
 let held=null
 let previous,groups=[],sky,landmark,ripples
 const surface=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:false})
 function build(stage,level){
  for(const g of groups){scene.remove(g);g.geometry.dispose()}
  groups=[];landmark=null;lamps.length=0;flags.length=0;held=null
  const [blue,haze,rock,grass,pine,water,gold]=(stage===0?[0x455077,0xffb073,0x524660,0x807045,0x263832,0x826369,0xffce88]:regions[level-1]).map(C)
  const west=stage===1
  if(west){
   blue.set(0x1d3e99);haze.set(0xf1dfbb);rock.set(0x536e9a)
   grass.set(0x86a759);pine.set(0x0b493e);water.set(0x468897)
  }else if(level===2){
   // A clear blue winter morning, a rose sunset and an overcast pass.
   blue.set([0x21459b,0x3e4779,0x244775][stage-4])
   haze.set([0xffecc9,0xffbd9a,0xc9e1eb][stage-4])
   rock.set(0x35537c);pine.set(0x103f4a);grass.set(0xbfd9e7)
  }else if(level===3){
   blue.set(0x175999);grass.set(0xbcb45a);water.set(0x227e94)
   pine.set(0x174637);rock.set(0x3c6179);haze.set(0xffe6aa)
  }else if(stage===14){
   blue.set(0x383975);haze.set(0xffc692);grass.set(0x9a6e53);pine.set(0x432d4b)
  }else if(stage===11){
   blue.set(0x465e72);haze.set(0xecd6b6);grass.set(0x857a55);gold.set(0xffe6ad)
  }else if(stage===12){
   blue.set(0x282e50);haze.set(0xe38668);rock.set(0x52415a);grass.set(0x845044);gold.set(0xffac55)
  }
  const shade=C([0x56748c,0x6481a2,0x567088,0x605770,0x504e78][level-1])
  const snowLight=C(0xfaf8f1).lerp(gold,.11),snowBlue=C(0x9cb5d3).lerp(shade,.17)
  const dusk=level>=4
  const glow=shade.clone().lerp(haze,dusk?.52:.6)
  let seed=stage*1723
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  if(!sky){
   sky=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    depthWrite:false,depthTest:false,
    uniforms:{folio:{value:0},dawn:{value:-1},blue:{value:blue},haze:{value:haze},sun:{value:gold},drift:{value:0},aspect:{value:1},centre:{value:0}},
    vertexShader:'varying vec2 p; void main(){p=uv; gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`varying vec2 p; uniform vec3 blue,haze,sun; uniform float folio,aspect,centre,drift,dawn;
    float hash(vec2 v){
     vec3 q=fract(vec3(v.xyx)*vec3(.1031,.1030,.0973));
     q+=dot(q,q.yzx+33.33);
     return fract((q.x+q.y)*q.z);
    }
    float skyNoise(vec2 v){
     vec2 b=floor(v),f=fract(v);f=f*f*(3.-2.*f);
     return mix(mix(hash(b),hash(b+vec2(1.,0.)),f.x),mix(hash(b+vec2(0.,1.)),hash(b+1.),f.x),f.y);
    }
    void main(){
     float rise=dawn<0.?1.:smoothstep(.25,.95,dawn);
     float d=length((p-vec2(centre,mix(.625,.82,rise)))*vec2(aspect,1.));
     vec3 col=mix(haze,blue,smoothstep(.57,1.01,p.y));
     if(p.y>.59){
      // A warm band along each cloud's upper edge, with cool undersides.
      // Shared low-frequency samples bend the smaller tufts into long banks.
      vec2 uv=vec2((p.x-centre)*aspect*3.1+drift,p.y*14.);
      float bank=skyNoise(uv);
      vec2 tuft=uv*2.4+vec2(bank,bank*.52);
      float detail=skyNoise(tuft);
      float shape=bank*.57+detail*.29+skyNoise(tuft*2.6)*.14;
      float cloud=smoothstep(.47,.67,shape)*smoothstep(.59,.78,p.y);
      float light=smoothstep(-.012,.025,-dFdy(shape)/max(.4,dFdy(p.y)*520.)+.013*(detail-.5));
      vec3 silver=mix(mix(blue,haze,.44),mix(haze,sun,.47),light);
      col=mix(col,silver,cloud*.69);
      float glow=exp(-5.4*d);
      if(dawn>=0.&&dawn<.56){
       vec2 grid=vec2((p.x-centre)*aspect,p.y)*69.;
       float star=hash(floor(grid));
       float point=1.-smoothstep(.01,.115,length(fract(grid)-.5));
       col+=vec3(.69,.78,1.)*point*step(.954,star)*(1.-cloud)*(1.-smoothstep(.16,.56,dawn));
      }
      col=mix(col,sun,(.39*glow+.46*glow*glow*glow)*(.16+.84*rise));
      col=mix(col,mix(sun,vec3(1.),.29),.94*(1.-smoothstep(.035,.038,d)));
     }
     if(folio>.5){
      // A hammered gold roundel. Construct the paired rays in screen
      // units so the sun stays circular as the phone viewport changes.
      vec2 uv=(p-vec2(centre,.788))*vec2(aspect,1.)*1.29;
      float r=length(uv),a=atan(uv.y,uv.x+.00001);
      float wash=smoothstep(.55,.925,p.y);
      col=folio<1.5?mix(haze,mix(blue,vec3(.012,.036,.235),.58),wash):mix(haze,blue,wash);
      col+=.013*(hash(floor(gl_FragCoord.xy*.7))-.5);
      float aa=max(.00065,fwidth(r));
      float tooth=pow(max(0.,cos(16.*a)),1.7);
      float spike=.043+tooth*(.013+.011*cos(8.*a));
      float foil=1.-smoothstep(spike-aa,spike+aa,r);
      vec3 metal=mix(vec3(.96,.50,.056),vec3(1.,.846,.36),smoothstep(-.046,.045,uv.x+uv.y));
      col=mix(col,metal,foil);
      col=mix(col,blue,.83*(1.-smoothstep(.0007,.0007+aa,abs(r-.037))));
      col=mix(col,vec3(1.,.86,.39),1.-smoothstep(.00035,.00035+aa,abs(r-.071)));
     }
     gl_FragColor=vec4(col,1.);
     #include <colorspace_fragment>
    }`
   }))
   sky.renderOrder=-999;sky.frustumCulled=false;scene.add(sky)
  }
  sky.material.uniforms.folio.value=stage>=1&&stage<=3?1:stage>=4&&stage<=14?2:0
  sky.material.uniforms.blue.value=blue
  sky.material.uniforms.haze.value=haze;sky.material.uniforms.sun.value=gold
  for(let layer=0;layer<3;layer++){
   const pos=[],rgb=[],distance=[34,18,4.2][layer],span=[23,16,14][layer]
   const phase=stage*1.94+layer*7
   const site=-1.85,bridge=stage===2||stage===13
   function hill(x,v){
    const a=x*(bridge&&!layer?.158:.22)+phase+v*.78
    if(!layer){
     const peak=1-abs(sin(a*.65+.21*cos(a*3)))
     const spine=.42*sin(3.1*a)+.23*cos(7*a)+.105*sin(x*3.7-v*5)
     const ridge=1-abs(2*v-1)**1.39
     return 3.59+ridge*([3.15,4.6,2.7,3.54,3.19][level-1]*peak+spine+.92)
    }
    if(layer===1){
     const u=x-site,rise=2.37+v*1.14+sin(v*Math.PI)*(1.27+1.12*sin(a)+.32*sin(2.2*a)+.19*cos(4*a))
     // A headland of eroded limestone supports the three coastal
     // beacons. Keep a wide reach of open water on either side.
     if(level===3){
      const ledge=abs(u+.44*sin(1.7*u+v))+.85*abs(v-.5)
      const bluff=4.62-.049*u*u-8.1*(v-.5)**2-1.6*sat((ledge-2.36)*1.6)
      const cove=stage===9?sat((4.35-abs(u-5.95))*.92):0
      const spit=rise-1.44+.12*sin(x*2+phase)-2.4*cove
      return max(bluff,spit)-1.4*sat((.24-v)*6)
     }
     if(bridge){
      // A concave cut through two long shelves, with the road following
      // the crest. Keep the two abutments level at the edge of the span.
      const bank=abs(u),t=sat((bank-2.36)/1.24)
      const shelf=4.61-(u<0?.035:.065)*(bank-3.6)**2-7.4*(v-.5)**2+.12*sin((bank-3.6)*2.1)
      const bed=2.7+.12*cos(u*2+phase)
      const w=sat((9-bank)/2.9)
      return rise+(bed+(shelf-bed)*t*t*(3-2*t)-rise)*w*w*(3-2*w)
     }
     const saddle=4.68-.055*u*u+.2*sin(u)**2
     const w=sat((8-abs(u))*.32)
     return rise+(saddle-8.5*(v-.5)**2-rise)*w
    }
    if(west){
     // The first field rises directly from the turf behind the road.
     // Broad folds leave an unbroken band of light behind the infantry.
     const ridge=.56+.3*sin(.37*x+phase)+.16*cos(x*.74+v*3)
     return .41+v*2.7+sin(v*Math.PI)*ridge+.12*v*cos(a*2)
    }
    if(level===3){
     // Low dunes let the water meet the near shore on both sides
     // of the headland. The road side stays clear behind the units.
     return .52+v*1.91+v*.19*cos(.6*x+phase)+.28*sin(Math.PI*v)
    }
    return .45+v*2.75+sin(v*Math.PI)*(.63+.55*sin(a)+.14*cos(2*a))+.29*v*cos(a*2)
   }
   function point(x,v,h=hill(x,v)){
    const d=distance+span*v
    return new T.Vector3(x,h-d*.25,-d)
   }
   const normal=new T.Vector3(),edge=new T.Vector3(),key=new T.Vector3(level===2?-.81:.81,.54,-.22).normalize()
   function tri(a,b,c,base,fog){
    normal.subVectors(b,a).cross(edge.subVectors(c,a)).normalize()
    const light=normal.dot(key)
    const col=base.clone().multiplyScalar(.73+.54*light).lerp(gold,.09*max(0,light)).lerp(glow,fog*.83)
    for(const p of [a,b,c]){pos.push(p.x,p.y,p.z);rgb.push(col.r,col.g,col.b)}
   }
   // Keep the landscape in the same three static batches. Shared vertex
   // gradients let light stretch across the facets instead of checkerboarding.
   const painted=(a,b,c,light=0)=>{
    let v=1
    if(light){
     normal.subVectors(b,a).cross(edge.subVectors(c,a)).normalize()
     v+=light*(normal.dot(key)-.33)
    }
    for(const p of [a,b,c]){
     pos.push(p.x,p.y,p.z)
     rgb.push(p.tint.r*v,p.tint.g*v,p.tint.b*v)
    }
   }
   const waterline=v=>2.79+v*1.23-max(0,.224-v)*4
   if(!layer){
    // A second, higher, haze-softened watershed appears through the passes.
    let low,high
    for(let i=0;i<=224;i++){
     const x=(i-112)*.36,a=x*.49+phase
     const h=4.7+1.41*(1-abs(sin(.43*a)))+.29*sin(1.7*a)+.19*sin(3*a)+.1*sin(6.7*a)
     const foot=point(x,1.08,3.5),crest=point(x,1.08,h)
     foot.tint=haze.clone().lerp(blue,.15)
     crest.tint=shade.clone().lerp(haze,.56+.045*sin(x*3))
     if(i){painted(low,foot,crest);painted(low,crest,high)}
     low=foot;high=crest
    }
   }
   if(layer===1){
    // This surface crosses the shore in world space. A dark far bank
    // reflects the mountains, giving way to shallow, sunlit turquoise.
    let prev
    for(let j=0;j<=5;j++){
     const row=[],v=level===3&&j===0?-.11:.025+j*.199
     for(let i=0;i<=80;i++){
      const x=i-40,q=point(x,v,waterline(v))
      const shimmer=.5+.5*cos(x*.59+phase+v*.6)
      q.tint=water.clone().lerp(shade,.52*v*v).lerp(haze,.1+.11*shimmer*(1-v))
      row.push(q)
      if(i&&j){painted(prev[i-1],prev[i],q);painted(prev[i-1],q,row[i-1])}
     }
     prev=row
    }
   }
   const terraces=[],line=[],n=layer?112:158,m=layer===1?13:14
   for(let j=0;j<=m;j++){
    const row=[]
    for(let i=0;i<=n;i++){
     const x=(i-n/2+rand()*.46)*78.4/n,v=(j+(j&&j<m?rand()*.5:0))/m
     const h=hill(x,v)+(rand()-.5)*[.19,.084,.031][layer]
     const q=point(x,v,h)
     if(!layer){
      const ridge=.5+.5*cos(x*.87+phase+v*2.2)
      const face=sat(.34+.51*(hill(x-.31,v)-hill(x+.31,v))*(level===2?-1:1)+.27*ridge)
      const snow=sat((h-[6.47,5.2,6.6,6.55,6.16][level-1]+.28*sin(x*2.1)+.21*cos(x*4.3+v))*3)
      const ice=snowBlue.clone().lerp(snowLight,face)
      const mist=sat((5.54-h)*.35)
      q.tint=rock.clone().multiplyScalar(.43+.7*face).lerp(gold,.11*face)
       .lerp(ice,snow).lerp(west?blue:glow,west?.08:.12+.38*mist).lerp(haze,.04+.22*mist)
     }else if(layer===1){
      const gap=h-waterline(v)
      const sunlit=.5+.5*cos(.48*x+phase+v*4.2)
      q.tint=grass.clone().lerp(pine,.64-.38*sunlit).lerp(gold,.07*sunlit)
       .lerp(glow,west?.096:.25+.12*v).lerp(haze,.11+.21*sat(1-abs(gap)*2.5))
      // Shade the crest under the settlement, warming the facing bank.
      const town=bridge?abs(abs(x-site)-3.9):abs(x-site)
      const contact=sat(1-abs(v-.433)*6.8)*sat(1-town*.29)
      q.tint.lerp(pine,.46*contact)
      if(level===3){
       const chalk=C(0xb9a589).lerp(haze,.23+.17*sin(3*x+v))
       q.tint.lerp(chalk,sat((4.3-h)*3.3)).lerp(snowLight,.25*sat(1-abs(gap)*3.8))
      }
     }else if(west){
      const sunlit=.5+.5*cos(.4*x+phase+4*v+.46*cos(1.13*x))
      const pasture=grass.clone().lerp(pine,.09+.48*(1-sunlit))
       .lerp(gold,.07+.14*sunlit).lerp(glow,.14*v).lerp(haze,.068)
      // Follow the shadow cast by the grass verge onto the packed track.
      const rise=sat((v-.008)*4.9)
      q.tint=C(0x5c6137).lerp(pasture,rise*rise*(3-2*rise))
     }else{
      const sunlit=.5+.5*sin(x*.32+phase+4*v+sin(x*.48))
      const field=.5+.5*sin(x*.85+3*sin(v*1.9+phase)+.46*cos(x*.97))
      const warmth=.5+.5*cos(.47*x+v*5)
      q.tint=grass.clone().lerp(pine,.03+.49*v*(1-sunlit)+.13*field)
       .lerp(shade,.12*(1-sunlit)).lerp(gold,.19*sunlit+.07*warmth)
       .lerp(haze,.34-.25*v)
     }
     row.push(q)
     if(!i||!j)continue
     if(layer===1&&abs(x-site)<9)terraces.push([line[i-1],line[i],q],[line[i-1],q,row[i-1]])
     const light=[.21,.19,.075][layer]
     painted(line[i-1],line[i],q,light)
     painted(line[i-1],q,row[i-1],light)
    }
    line.splice(0,line.length,...row)
   }
   if(layer===2){
    // Offset the field strips along the slope. A separate local pattern
    // keeps distant silhouettes stable when a field changes shape.
    const frost=level===2
    const crop=west?C(0xc9a453):grass.clone().lerp(gold,frost?.19:.38).lerp(glow,.14)
    const hedge=pine.clone().lerp(grass,.36).lerp(glow,.29)
    const trail=gold.clone().lerp(haze,.27).lerp(shade,.21)
    function terrainPoint(x,v,col){
     const p=point(x,v,hill(x,v)+.048)
     p.tint=col
     return p
    }
    function strip(xa,xb,n,position,color){
     let a,b
     for(let k=0;k<=n;k++){
      const t=k/n,x=xa+(xb-xa)*t
      const [left,right]=position(x,t)
      const c=terrainPoint(x,left,color),d=terrainPoint(x,right,color)
      if(k){painted(a,c,d);painted(a,d,b)}
      a=c;b=d
     }
    }
    for(let i=-5;i<=5&&level!==3;i++){
     const x0=i*5.84+sin(stage*.78+i*17)
     const depth=west?.55+.094*sin(2*i+phase):.49+.12*sin(2*i+phase)
     const boundary=(x,t)=>depth+.022*sin(x*.93+phase)+.066*t
     // Thin field boundaries follow the ground and taper at each end.
     const band=(x,t)=>west?.162+.038*cos(x*.61+phase):.10+.035*cos(x*.61+phase)
     if(!frost&&level!==3&&(west||i%3!==0)){
      if(west){
       // The alternating fallow and planted strips sit on the same hillside.
       strip(x0-.08,x0+4.98,22,(x,t)=>[boundary(x,t)-.063,boundary(x,t)-.013],C(0x899448))
       strip(x0+.08,x0+4.7,22,(x,t)=>[boundary(x,t)+band(x,t)+.01,boundary(x,t)+band(x,t)+.092],C(0x75914c))
      }
      strip(x0,x0+4.9,22,(x,t)=>[boundary(x,t),boundary(x,t)+band(x,t)],crop)
      for(let j=1;j<=3;j++)strip(x0,x0+4.9,22,(x,t)=>{
       const v=boundary(x,t)+band(x,t)*j/4
       return [v,v+(west?.014:.008)]
      },crop.clone().lerp(hedge,west?.43:.23))
     }
     strip(x0,x0+4.9,22,(x,t)=>{
      const v=boundary(x,t)
      return [v-.019*sin(t*Math.PI),v]
     },hedge.clone().lerp(grass,frost?.72:.36))
    }
    // A cart track wanders up the valley towards the settlement.
    let a,b
    for(let j=0;j<=56&&level!==3;j++){
     const v=west?.015+.93*j/56:.12+.76*j/56
     const x=site+(.74*sin(v*13+stage)+.46*cos(v*8))*(1.9-v)
     const w=(.265-.2*v)*(bridge?sat((.89-v)*6):1)
     const color=west?trail.clone().lerp(C(0x96794b),.63*(1-v)):trail.clone().lerp(grass,sat((.44-v)*2.8))
     const c=terrainPoint(x-w,v,color),d=terrainPoint(x+w,v,color)
     if(bridge){c.y+=.036;d.y+=.036}
     if(j){painted(a,c,d);painted(a,d,b)}
     a=c;b=d
    }
   }
   if(layer===1){
    // Sample the actual triangles, including their random displacement.
    // Slopes at the cliff edge can drop by more than a house height.
    function ground(x,v){
     const z=-distance-span*v
     for(const [a,b,c] of terraces){
      const dx=x-a.x,dz=z-a.z
      const bx=b.x-a.x,bz=b.z-a.z,cx=c.x-a.x,cz=c.z-a.z
      const det=bx*cz-bz*cx
      if(abs(det)<1e-8)continue
      const s=(dx*cz-dz*cx)/det,t=(bx*dz-bz*dx)/det
      if(s>=-1e-7&&t>=-1e-7&&s+t<1.0000001)return a.y+s*(b.y-a.y)+t*(c.y-a.y)-z*.25
     }
     return hill(x,v)
    }
    if(level===3){
     // Buttresses eroded into the chalk. Intersect the sampled
     // hillside along its seaward lip, ending in broken white water.
     const limestone=C(0xe5cc98),wet=C(0x736962),foam=C(0xfffce0)
     for(let j=-8;j<=8;j++){
      const x=site+.31*j+.083*sin(3.43*j),v=.136+.026*sin(2.6*j+stage)+.057*(j/8)**2
      const top=ground(x,v+.1),sea=waterline(v)
      if(top<sea+.26)continue
      const peak=top-.035-.27*(1+sin(j*2.35+stage))
      const q=(dx,dv,y)=>point(x+dx,v+dv,y)
      const l=q(-.21,.034,peak-.19),r=q(.21,.034,peak-.16)
      const a=q(-.23,-.025,sea-.36),b=q(.23,-.025,sea-.36)
      const c=q(.112*sin(j),-.044,sea-.43),d=q(.11*cos(j*2.1),-.013,peak-.04)
      const col=limestone.clone().lerp(wet,.23+.13*sin(1.7*j))
      tri(l,a,c,col,.38);tri(l,c,d,col,.38)
      tri(d,c,b,col,.33);tri(d,b,r,col,.33)
      tri(l,d,r,limestone,.4)
      const surf=(dx,dv)=>q(dx,dv,waterline(v+dv)+.037)
      tri(surf(-.34,-.057),surf(.34,-.053),surf(.06,-.071),foam,.37)
      if(j%2)tri(surf(-.23,-.086),surf(.18,-.086),surf(.03,-.094),foam,.46)
     }
    }
    function cottage(x,v,w,h){
     if(west){h*=.84;w*=1.08}
     const edge=v-w*.3/span
     const foot=[-.5,0,.5].map(a=>ground(x+w*a,edge))
     const low=Math.min(...foot),high=max(...foot)
     if(low<waterline(v)+.08||high-low>.38)return
     const y=high-.044
     const p=point(x,v,y)
     const corner=(a,b,c)=>new T.Vector3(p.x+w*a,p.y+h*b,p.z+w*c)
     const roof=level===2?snowLight:C(level===1?0x87432c:level===3?0x97452b:0x493b47)
     const lime=C(0xe4c696),wood=C(0x463436),rock=C(0x766452)
     const footY=(low-y-.29)/h
     function wall(a,b,c,d,paint){
      tri(a,b,c,paint,.225);tri(a,c,d,paint,.225)
     }
     const face=(l,r,b,t,paint,z=.32)=>wall(corner(l,b,z),corner(r,b,z),corner(r,t,z),corner(l,t,z),paint)
     face(-.5,.5,footY,1,lime,.3)
     face(-.51,.51,footY,.19,rock,.315)
     face(-.5,.5,.89,1,wood)
     const gable=sin(x*14+stage)>.18
     if(gable){
      tri(corner(-.5,1,.3),corner(.5,1,.3),corner(0,1.94,.3),lime,.27)
      face(-.045,.045,1,1.81,wood)
     }
     for(const s of [-1,1]){
      const a=corner(s*.5,footY,-.3),b=corner(s*.5,footY,.3)
      const c=corner(s*.5,1,.3),d=corner(s*.5,1,-.3)
      wall(a,b,c,d,lime)
      if(gable){
       wall(corner(s*.58,.9,.4),corner(s*.58,.9,-.4),corner(0,1.98,-.4),corner(0,1.98,.4),roof)
       wall(corner(s*.58,.9,.4),corner(0,1.98,.4),corner(0,1.83,.4),corner(s*.58,.77,.4),wood)
      }else{
       tri(c,d,corner(s*.5,1.74,0),lime,.29)
       wall(corner(-.58,.9,.39*s),corner(.58,.9,.39*s),corner(.58,1.75,0),corner(-.58,1.75,0),roof)
      }
      const q=.265*s
      if(stage===15&&s===1)lamps.push(corner(q,.61,.36))
      face(q-.069,q+.069,.42,.76,wood)
      face(s*.46-.034,s*.46+.034,.15,1,wood)
     }
     face(-.094,.094,.04,.74,wood)
     if(!gable)face(.21,.31,1.25,2,wood,.12)
     // A short, irregular stone retaining wall follows the uphill path.
     for(let j=0;j<4;j++){
      const left=-.58+j*.29,r=left+.292
      const h0=.09+.046*sin(x*3+j)
      face(left,r,footY,h0,rock.clone().multiplyScalar(.77+.15*cos(j*3+x)),.43)
     }
    }
    if(bridge){
     // Broken reflections on the near side of the stone cutwaters.
     const dark=water.clone().lerp(shade,.61).multiplyScalar(.69)
     const foam=water.clone().lerp(haze,.56)
     for(const i of [-1.5,-.5,.5,1.5]){
      for(let j=0;j<11;j++){
       const v=.48-.024*j,x=site+i*1.36+.043*sin(i*31+j*6.92)
       const w=.16+.08*cos(j*2.7+i)
       const h=waterline(v)+.028
       const a=point(x-w,v,h),b=point(x+w,v,h+.006),c=point(x-w*.4,v,h-.022)
       a.tint=b.tint=c.tint=(j===0||j===3?foam:dark).clone().lerp(water,j*.08)
       painted(a,b,c)
      }
     }
     const track=haze.clone().lerp(grass,.28)
     for(const side of [-1,1]){
      for(let j=0;j<(side<0?4:2);j++){
       const x=site+side*(4.23+.63*j+.09*sin(stage+j))
       cottage(x,.525+.033*cos(j*2.35),.42+.11*sin(j*3),.25+.06*cos(j))
      }
      let a,b
      for(let j=0;j<=32;j++){
       const q=j/32,v=.48-q*.34
       const x=site+side*(3.32+2.9*q+.43*sin(q*(side<0?7:9)))
       const w=.083+.102*q
       const c=point(x-w,v,hill(x-w,v)+.055)
       const d=point(x+w,v,hill(x+w,v)+.055)
       if(j&&hill(x,v)>waterline(v)){
        tri(a,c,d,track,.33);tri(a,d,b,track,.33)
       }
       a=c;b=d
      }
     }
    }else{
     const inland=level!==3
     for(const dir of [-1,1])for(let i=0;i<4;i++){
      if(level===2&&i===0||level===4&&(i===0||stage===12&&dir>0&&i<3))continue
      if(i===2&&dir===(stage%2?1:-1))continue
      const x=site+dir*((stage===8?1.29:level===3?.95:1.21)+.52*i+.082*sin(stage*dir+i))
      cottage(x,.406-.041*((i+dir+1)%3),.44+.085*cos(3*i+phase),.26+.055*sin(i+phase))
     }
     // Pair dark cypresses with the pale façades at the edge of town.
     for(const side of [-1,1])for(let n=0;n<3;n++){
      const x=site+side*(.81+.16*n+(side===(stage%2?1:-1)?1.05:0))
      const v=.322-.015*n
      const h=ground(x,v)
      if(h<waterline(v)+.08)continue
      const foot=point(x,v,h-.16),tip=point(x,v,h+.29+.19*cos(stage+side+n*2.7))
      const leaf=pine.clone().lerp(grass,.18)
      const ring=Array.from({length:6},(_,j)=>new T.Vector3(x+.124*cos(j*1.047),foot.y,foot.z+.128*sin(j*1.047)))
      for(let j=0;j<6;j++)tri(ring[(j+1)%6],ring[j],tip,leaf,.35)
     }
     if(west){
      // Three little orchards following the lanes below the chapel. Root
      // each tree against the actual triangle so the slope meets its trunk.
      const offset=(x,v,dy)=>point(x,v,ground(x,v)+dy)
      for(const [u,v,size] of [
       [-2.7,.34,.37],[-2.44,.32,.5],[-2.1,.29,.45],[-1.85,.29,.28],
       [-1.22,.25,.38],[-.96,.29,.31],[-.74,.34,.42],
       [.43,.39,.45],[.82,.38,.53],[1.16,.33,.29],[1.43,.27,.39],
       [2.26,.256,.32],[2.65,.24,.45],[2.87,.26,.48],
       [-.87,.132,.54],[-.46,.125,.64],[-.26,.153,.46],[.13,.14,.58]
      ]){
       const x=site+u,p=offset(x,v,0)
       const tree=(a,b,c=0)=>new T.Vector3(x+a*size,p.y+b*size,p.z+c*size)
       const leaf=pine.clone().lerp(grass,.18+.12*sin(x*18))
       const light=leaf.clone().lerp(gold,.05+.08*cos(x*9))
       const soil=grass.clone().lerp(pine,.72)
       const a=offset(x-size*.93,v,.038),d=offset(x+size*.46,v,.038)
       const m=offset(x,v-size*.017,.038),n=offset(x,v+size*.017,.038)
       tri(a,m,n,soil,.32);tri(m,d,n,soil,.32)
       tri(tree(-.062,-.14),tree(.065,-.14),tree(.018,.83),C(0x443626),.26)
       for(const [dx,dy,r] of [[-.19,.52,.33],[.14,.55,.31],[0,.8,.39]]){
        const ring=Array.from({length:6},(_,j)=>{
         const angle=j*Math.PI/3+x
         return tree(dx+r*cos(angle),dy+.12*r*sin(angle*4),.84*r*sin(angle))
        })
        const top=tree(dx+.08,dy+r),bottom=tree(dx,dy-.65*r)
        for(let j=0;j<6;j++){
         const a=ring[j],d=ring[(j+1)%6]
         tri(d,a,top,light,.28);tri(a,d,bottom,leaf,.28)
        }
       }
      }
     }
     if(inland){
      let a,b
      for(let j=0;j<=48;j++){
       const v=.12+j/144
       const x=site+1.9*sin((v-.45)*21)*(1.3-2*v)
       const c=point(x-.089,v,hill(x-.089,v)+.085)
       const d=point(x+.089,v,hill(x+.089,v)+.085)
       const chalk=west?C(0xd0b27a):haze.clone().lerp(grass,.42)
       if(j&&hill(x,v)>waterline(v)){
        if(west){a.tint=b.tint=c.tint=d.tint=chalk.clone().lerp(glow,.3);painted(a,c,d);painted(a,d,b)}
        else{tri(a,c,d,chalk,.34);tri(a,d,b,chalk,.34)}
       }
       a=c;b=d
      }
     }
    }
   }
   // Uneven groves gather along the high banks. Keep the near slope open.
   if(layer)for(let k=bridge&&layer===1?-4:0;k<24;k++){
    const cx=rand()*65-32.5,cv=.46+rand()*.46
    for(let l=0;l<11;l++){
     const x=k<0?site+(k%2?1:-1)*((k<-2?6.6:4.82)+rand()*1.08):cx+(rand()-.5)*3.9
     const v=k<0?(k<-2?.49:.29)+rand()*.09:cv+rand()*.08,h=hill(x,v)
     if(layer===2&&level===3)continue
     if(layer===1&&(h<waterline(v)+.15||k>=0&&abs(x-site)<(bridge?5.76:2.15))||layer===2&&v<.77)continue
     const p=point(x,v,h-.08),size=(.34+rand()*.69)*(layer===1?.61:.82)
     const fir=!west&&(k<0||level===2||level===4||k%3===0)
     const tint=pine.clone().lerp(grass,rand()*.32)
     const f=west?.16:level===2?.23:layer===1?.43:.36
     const offset=(x,y,z)=>p.clone().add(new T.Vector3(x*size,y*size*(west?.81:1),z*size))
     // Trunk, skirt and second whorl on firs. Oaks have a broader lit crown.
     const trunk=tint.clone().multiplyScalar(.53)
     tri(offset(-.055,0,0),offset(.055,0,0),offset(0,.84,0),trunk,f)
     if(!fir){
      // Three overlapping leaf masses give each oak a low, uneven spread.
      // Keep trunks and shaded lower branches visible on the sky side.
      const lightLeaf=level===1?C(0xadba53):level===3?C(0xc29d46):C(0xba6b36)
      const leaves=tint.clone().lerp(lightLeaf,.12+.17*(1+sin(x*14)))
      const crown=(cx,cy,r)=>{
       const base=offset(cx,cy-.55*r,0),tip=offset(cx+.07*r,cy+(west?.68:.88)*r,0)
       const ring=[]
       for(let j=0;j<6;j++){
        const a=x+j*Math.PI/3
        ring.push(offset(cx+.93*r*cos(a),cy+.13*r*sin(5*a),.66*r*sin(a)))
       }
       for(let j=0;j<6;j++){
        const a=ring[j],b=ring[(j+1)%6]
        tri(b,a,tip,leaves,f)
        tri(a,b,base,tint,f)
       }
      }
      crown(-.24,.63,.46)
      crown(.27,.65+.12*sin(x*5),.44)
      crown(.04,.91+.08*sin(x*9),.55)
      continue
     }
     const tip=offset(.06,1.56,0)
     const ring=(y,r)=>Array.from({length:7},(_,i)=>{
      const a=i*2*Math.PI/7+x
      return offset(cos(a)*r,y+.038*sin(4*a),sin(a)*r)
     })
     const skirt=ring(.32,.35),top=ring(.75,.28)
     for(let q=0;q<7;q++){
      const n=(q+1)%7
      tri(skirt[n],skirt[q],offset(0,1.22,0),tint,f)
      tri(top[n],top[q],tip,tint.clone().lerp(grass,level===2?.08:.23),f)
      if(level===2){
       // A cap of snow on the windward boughs, broken on the lee side.
       const flake=j=>tip.clone().lerp(top[j],.52+.19*cos(j*2.7+x)).add(new T.Vector3(0,.034*size,0))
       tri(flake(n),flake(q),tip,snowLight,.24)
      }
      tri(skirt[q],skirt[n],offset(0,.21,0),trunk,f)
     }
    }
   }
   if(layer===1){
    if(level===3){
     // Fishing smacks at anchor. Use the same sea plane as the cog.
     // Each sail has a shaded leech, a bright belly and a dark mast.
     const timber=C(0x513b36),cloth=C(0xfff0c4),rust=C(0xb54d2d)
     const boat=(x,v,size,dir)=>{
      if(hill(x,v)>waterline(v)-.18)return
      const p=(a,h)=>point(x+a*dir*size,v,waterline(v)+h*size)
      const face=(a,b,c,color)=>tri(p(...a),p(...b),p(...c),color,.21)
      face([-.78,.21],[-.46,-.04],[.58,-.04],timber)
      face([-.78,.21],[.58,-.04],[.87,.26],timber)
      face([.02,.16],[.09,.16],[.025,1.42],timber)
      face([.03,1.36],[-.59,.37],[-.22,.33],cloth)
      face([.03,1.36],[-.22,.33],[.016,.31],cloth.clone().lerp(shade,.27))
      face([.1,1.12],[.13,.34],[.65,.39],rust)
      face([-.9,.015],[.53,.014],[.12,.054],snowLight)
     }
     boat(-5.1,.42,.55,1)
     boat(-6.48,.65,.38,-1)
     if(stage!==9)boat(1.68,.56,.59,-1)
    }
    // Bake thin, broken wave crests into this batch. Change only the
    // glint colors, leaving the shoreline and reflected hills stationary.
    const start=rgb.length,crests=[]
    for(let i=0;i<460;i++){
     const x=rand()*54-27,v=.05+rand()*.91,w=.11+rand()**2*.76
     if(hill(x,v)>waterline(v))continue
     const y=waterline(v)+.018
     crests.push([x,rand()*6.28,1.1+rand()*1.7,rand()])
     tri(point(x,v,y),point(x+w,v,y+.007),point(x+.32*w,v,y+.052),water,.1)
    }
    const base=water.clone().lerp(shade,.18),shine=gold.clone().lerp(C(0xffffff),.31)
    ripples={start,crests,base,shine,strength:level===3?.85:.57}
   }
   if(layer===1)landmark=skyline(stage,site,(bridge?4.56:4.61)-26*.25,-26,tri,pos,flags)
   if(layer===1&&stage===15){
    for(const [x,h,z] of [[-.92,1.48,.26],[.92,1.48,.26],[.12,1.88,.01],[-1.38,1.02,.05],[1.38,1.02,.05]]){
     for(const a of [-1,1])lamps.push(new T.Vector3(site+x+a*.119,4.61-26*.25+h-.31,-26+z))
    }
   }
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
   geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
   const mesh=new T.Mesh(geo,surface)
   mesh.matrixAutoUpdate=false;mesh.frustumCulled=false;groups.push(mesh);scene.add(mesh)
  }
 }
 return ({b,focus,width,height,light,haze,rise=0,t=0,still=false})=>{
  if(previous!==b.stage){build(b.stage,b.level);previous=b.stage}
  const dawn=sunrise(b),u=sky.material.uniforms
  u.dawn.value=dawn??-1
  if(dawn!=null){
   u.blue.value.lerpColors(night[0],morning[0],dawn)
   u.haze.value.lerpColors(night[1],morning[1],dawn)
   u.sun.value.lerpColors(night[2],morning[2],dawn)
   surface.color.lerpColors(night[3],morning[3],dawn)
   // Apply the same hill transform to each actual window. The depth
   // buffer hides lights behind closer roofs and ridge lines.
   if(light&&dawn<.73){
    const s=height/15
    for(const p of lamps){
     const x=p.x+focus*.77
     if(abs(x-focus)>width*.5+1)continue
     const y=p.y*s+(1-s)*.25*p.z
     const size=(1-dawn/.73)*(still?1:.95+.05*sin(4*t+p.x))
     light(0xffbf55,x,y,p.z+.09,.16*size,.24*size*s)
     light(0xaf602a,x,y,p.z+.095,.75*size)
    }
   }
  }else{
   surface.color.set(0xffffff)
   if(b.stage===15){
    u.blue.value.copy(palette[0]);u.haze.value.copy(palette[1]);u.sun.value.copy(palette[6])
   }
  }
  if(landmark?.ship){
   sailTide(landmark,groups[1].geometry.attributes.position,still?0:b.time||0)
   if(light){
    const x=-1.85+focus*.77,z=-25.58,s=height/15
    const y=(4.61-26*.25+1.88)*s+(1-s)*.25*z+rise
    const flame=still?1:1+.065*sin(t*9)
    light(0xff9f29,x,y,z,1.52*flame)
    light(0xffec94,x,y,z+.01,.5*flame)
   }
  }else if(landmark?.works){
   workWheel(landmark,groups[1].geometry.attributes.position,still?0:b.time||0,height/15)
   if(landmark.works===12&&light){
    const s=height/15,z=-25.57,y=(4.61-26*.25)*s+.31+(1-s)*.25*z+rise
    // Smoke shares the existing haze batch. Thin at the mouth, then
    // widening downwind as each wisp dissipates into the ridge.
    if(haze)for(const [dx,top] of [[-1.08,1.85],[-.54,2.41]]){
     for(let i=0;i<13;i++){
      const a=((still?0:b.time||0)*.24+i/13+dx+2)%1
      const x=-1.85+focus*.77+dx-1.67*a*a+.093*sin(a*12+dx*4)*a
      const w=(.31+1.23*a)*(1-sat((a-.64)/.36))
      const h=(4.61-26*.25)*s+top+1.94*a+(1-s)*.25*(-26)+rise
      if(w>.02)haze(a<.4?0x443447:0x66505b,x,h,-26.05,w,w*.88)
     }
    }
    for(const dx of [-1.17,-.49,.14]){
     const x=-1.85+focus*.77+dx
     const f=still?1:.94+.08*sin(t*7+dx)+.05*cos(t*13+dx*4)
     light(0xff8024,x,y,z,.88*f)
     light(0xffcb65,x,y,z+.01,.29*f,.43*f)
    }
   }
  }else if(landmark)turnMill(landmark,groups[1].geometry.attributes.position,still?0:t)
  sky.material.uniforms.drift.value=still?0:t*.021
  sky.material.uniforms.aspect.value=width/height
  // Keep the gold disk clear of the main landmark at the home gate.
  const centre=([.72,.78,.13,.25,.28,.8,.28,.23,.32,.28,.72,.26,.2,.72,.26,.72][b.stage]??.72)-focus*.003
  sky.material.uniforms.centre.value=centre
  const control=fordSiege(b)&&holdsFord(b)
  if(!still||ripples.lastFocus!==focus||ripples.lastWidth!==width||flags.length&&held!==control){
   const {crests,start,base,shine,strength}=ripples
   const color=groups[1].geometry.attributes.color
   const sunX=focus*.23+(centre-.5)*width
   let i=start
   for(const [x,phase,frequency,gain] of crests){
    const wave=.5+.5*sin(phase+(still?0:t*frequency))
    const dx=(x-sunX)*.53
    const a=.06+wave*wave*strength*(.26+.74/(1+dx*dx))*(.45+.55*gain)
    const r=base.r+a*(shine.r-base.r),g=base.g+a*(shine.g-base.g),blue=base.b+a*(shine.b-base.b)
    for(let j=0;j<3;j++){
     color.array[i++]=r;color.array[i++]=g;color.array[i++]=blue
    }
   }
   color.clearUpdateRanges();color.addUpdateRange(start,i-start)
   if(flags.length&&held!==control){
    held=control
    const dye=C(held?0x3368bd:0xf5c15b)
    for(const [first,end] of flags){
     for(let j=first;j<end;j+=3)dye.toArray(color.array,j)
     color.addUpdateRange(first,end-first)
    }
   }
   color.needsUpdate=true
   ripples.lastFocus=focus;ripples.lastWidth=width
  }
  groups.forEach((g,i)=>{
   const s=height/15
   if((b.stage===1||b.stage>=4&&b.stage<=8||b.stage===14)&&!b.camp&&height>=12){
    // On a tall phone, move the village up the hill without stretching
    // roofs, doors or the bell tower. Preserve the 1:4 camera pitch.
    // The near field shares the road's speed at its foot and approaches
    // the village's speed at the crest, in a single affine transform.
    const vertical=i===1?1:i===2?b.level===3?s:(3.11*s-.97)/2.7:s
    const lift=i===1?(s-1)*3.95:i===2&&b.level!==3?.97-.41*vertical:0
    const taper=i===2?.71/14:0
    const offset=i===2?-4.2*taper:i===1?.77:.93
    g.matrix.set(1,0,-taper*focus,offset*focus,0,vertical,(1-vertical)*.25,rise+lift,0,0,1,0,0,0,0,1)
    g.matrixWorldNeedsUpdate=true
    return
   }
   // Preserve the camera pitch as the skyline opens up on portrait screens.
   g.matrix.set(1,0,0,focus*[.93,.77,.48][i],0,s,(1-s)*.25,rise,0,0,1,0,0,0,0,1)
   g.matrixWorldNeedsUpdate=true
  })
 }
}
