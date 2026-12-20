import {skyline,turnMill} from './skyline.js'
import * as T from './three.js'
// Each crest is a height field in world space. Bake skylight and aerial
// perspective into its vertices so no distant geometry needs a shadow pass.
const regions=[
 // zenith, horizon, high crags, pasture, thicket, river, sunlight
 [0x5591bc,0xffebc3,0x687e94,0x98b256,0x133f37,0x64a6ac,0xffedb5],
 [0x526fa1,0xffe0c8,0x798eac,0xb6ccd9,0x23475b,0x699aba,0xfff1de],
 [0x397fae,0xffe3b2,0x748598,0xc1aa53,0x394e31,0x389da9,0xffe9aa],
 [0x434e68,0xffc48e,0x5c5770,0xa87950,0x483939,0x7d848b,0xffc782],
 [0x3f4a78,0xffb395,0x58537a,0x836254,0x38354b,0x887d96,0xffce98]
]
const sat=x=>Math.min(1,Math.max(0,x))
const {sin,cos,abs,max}=Math,C=n=>new T.Color(n)
export function valley(scene){
 let previous,groups=[],sky,mill,ripples
 const surface=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:false})
 function build(stage,level){
  for(const g of groups){scene.remove(g);g.geometry.dispose()}
  groups=[];mill=null
  const [blue,haze,rock,grass,pine,water,gold]=regions[level-1].map(C)
  const shade=C([0x56748c,0x6481a2,0x567088,0x605770,0x504e78][level-1])
  const snowLight=C(0xfaf8f1).lerp(gold,.11),snowBlue=C(0x9cb5d3).lerp(shade,.17)
  const dusk=level>=4
  const glow=shade.clone().lerp(haze,dusk?.52:.6)
  let seed=stage*1723
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  if(!sky){
   sky=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    depthWrite:false,depthTest:false,
    uniforms:{blue:{value:blue},haze:{value:haze},sun:{value:gold},drift:{value:0},aspect:{value:1},centre:{value:0}},
    vertexShader:'varying vec2 p; void main(){p=uv; gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`varying vec2 p; uniform vec3 blue,haze,sun; uniform float aspect,centre,drift;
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
     float d=length((p-vec2(centre,.82))*vec2(aspect,1.));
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
      col=mix(col,sun,.39*glow+.46*glow*glow*glow);
      col=mix(col,mix(sun,vec3(1.),.29),.94*(1.-smoothstep(.035,.038,d)));
     }
     gl_FragColor=vec4(col,1.);
     #include <colorspace_fragment>
    }`
   }))
   sky.renderOrder=-999;sky.frustumCulled=false;scene.add(sky)
  }
  sky.material.uniforms.blue.value=blue
  sky.material.uniforms.haze.value=haze;sky.material.uniforms.sun.value=gold
  for(let layer=0;layer<3;layer++){
   const pos=[],rgb=[],distance=[34,18,4.2][layer],span=[23,16,14][layer]
   const phase=stage*1.94+layer*7
   const site=-1.85,bridge=stage===2||stage===13
   function hill(x,v){
    const a=x*.22+phase+v*.78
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
      const spit=rise-.67+.12*sin(x*2+phase)
      return max(bluff,spit)
     }
     const saddle=bridge?2.85+1.75*Math.exp(-((abs(u)-3.36)**2)/1.2):4.68-.055*u*u+.2*sin(u)**2
     const w=sat((8-abs(u))*.32)
     return rise+(saddle-8.5*(v-.5)**2-rise)*w
    }
    return .45+v*2.55+sin(v*Math.PI)*(.58+.67*sin(a)+.17*cos(2*a))+.29*v*cos(a*2)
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
     const row=[],v=.025+j*.199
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
   const line=[],n=layer?112:158,m=layer===1?13:14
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
      q.tint=rock.clone().multiplyScalar(.54+.54*face).lerp(gold,.11*face)
       .lerp(ice,snow).lerp(glow,.22+.38*mist).lerp(haze,.07+.22*mist)
     }else if(layer===1){
      const gap=h-waterline(v)
      const sunlit=.5+.5*cos(.48*x+phase+v*4.2)
      q.tint=grass.clone().lerp(pine,.64-.38*sunlit).lerp(gold,.07*sunlit)
       .lerp(glow,.25+.12*v).lerp(haze,.11+.21*sat(1-abs(gap)*2.5))
      if(level===3){
       const chalk=shade.clone().lerp(haze,.48+.19*sin(3*x+v))
       q.tint.lerp(chalk,sat((4.3-h)*3.3)).lerp(snowLight,.25*sat(1-abs(gap)*3.8))
      }
     }else{
      const sunlit=.5+.5*sin(x*.32+phase+4*v+sin(x*.48))
      const field=.5+.5*sin(x*.85+3*sin(v*1.9+phase)+.46*cos(x*.97))
      const warmth=.5+.5*cos(.47*x+v*5)
      q.tint=grass.clone().lerp(pine,.05+.34*v*(1-sunlit)+.1*field)
       .lerp(shade,.12*(1-sunlit)).lerp(gold,.19*sunlit+.07*warmth)
       .lerp(haze,.36-.25*v)
     }
     row.push(q)
     if(!i||!j)continue
     const light=[.21,.19,.075][layer]
     painted(line[i-1],line[i],q,light)
     painted(line[i-1],q,row[i-1],light)
    }
    line.splice(0,line.length,...row)
   }
   // Uneven groves gather along the high banks. Keep the near slope open.
   if(layer)for(let k=0;k<24;k++){
    const cx=rand()*65-32.5,cv=.46+rand()*.46
    for(let l=0;l<11;l++){
     const x=cx+(rand()-.5)*3.9,v=cv+rand()*.08,h=hill(x,v)
     if(layer===1&&(h<waterline(v)+.15||abs(x-site)<2.15)||layer===2&&v<.73)continue
     const p=point(x,v,h-.08),size=(.34+rand()*.69)*(layer===1?.59:.88)
     const fir=level===2||level===4||k%3===0
     const tint=pine.clone().lerp(grass,rand()*.32)
     const f=layer===1?.32:.16
     const offset=(x,y,z)=>p.clone().add(new T.Vector3(x*size,y*size,z*size))
     // Trunk, skirt and second whorl on firs. Oaks have a broader lit crown.
     const trunk=tint.clone().multiplyScalar(.53)
     tri(offset(-.055,0,0),offset(.055,0,0),offset(0,.84,0),trunk,f)
     const tip=offset(.06,fir?1.56:1.13,0)
     const ring=(y,r)=>Array.from({length:7},(_,i)=>{
      const a=i*2*Math.PI/7+x
      return offset(cos(a)*r,y+.038*sin(4*a),sin(a)*r)
     })
     const skirt=ring(.32,fir?.35:.38),top=ring(fir?.75:.82,fir?.28:.48)
     for(let q=0;q<7;q++){
      const n=(q+1)%7
      if(fir)tri(skirt[n],skirt[q],offset(0,1.22,0),tint,f)
      else{
       tri(skirt[n],skirt[q],top[q],tint,f)
       tri(skirt[n],top[q],top[n],tint,f)
      }
      tri(top[n],top[q],tip,tint.clone().lerp(grass,.23),f)
      tri(skirt[q],skirt[n],offset(0,.21,0),trunk,f)
     }
    }
   }
   if(layer===1){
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
   if(layer===1)mill=skyline(stage,site,(bridge?4.56:4.61)-26*.25,-26,tri,pos)
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
   geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
   const mesh=new T.Mesh(geo,surface)
   mesh.matrixAutoUpdate=false;mesh.frustumCulled=false;groups.push(mesh);scene.add(mesh)
  }
 }
 return ({b,focus,width,height,t=0,still=false})=>{
  if(previous!==b.stage){build(b.stage,b.level);previous=b.stage}
  if(mill)turnMill(mill,groups[1].geometry.attributes.position,still?0:t)
  sky.material.uniforms.drift.value=still?0:t*.021
  sky.material.uniforms.aspect.value=width/height
  const centre=(b.level===2?.28:.72)-focus*.004
  sky.material.uniforms.centre.value=centre
  if(!still||ripples.lastFocus!==focus||ripples.lastWidth!==width){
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
   color.clearUpdateRanges();color.addUpdateRange(start,i-start);color.needsUpdate=true
   ripples.lastFocus=focus;ripples.lastWidth=width
  }
  groups.forEach((g,i)=>{
   const s=height/15
   // Preserve the camera pitch as the skyline opens up on portrait screens.
   g.matrix.set(1,0,0,focus*[.93,.77,.48][i],0,s,(1-s)*.25,0,0,0,1,0,0,0,0,1)
   g.matrixWorldNeedsUpdate=true
  })
 }
}
