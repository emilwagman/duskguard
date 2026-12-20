import {skyline,turnMill} from './skyline.js'
import * as T from './three.js'
// Each crest is a height field in world space. Bake skylight and aerial
// perspective into its vertices so no distant geometry needs a shadow pass.
const regions=[
 // zenith, horizon, high crags, pasture, thicket, river, sunlight
 [0x6199ba,0xffedcd,0x8497a7,0x91ad61,0x244e47,0x87b8bd,0xffedb5],
 [0x6588af,0xffe6d5,0x8298b4,0xc0d2dc,0x446878,0x81b0c9,0xfff1de],
 [0x4d95bc,0xffebcc,0x80969c,0xb7af64,0x50684b,0x66afbd,0xffe9aa],
 [0x586783,0xffcf9d,0x716b7a,0xac8057,0x635550,0xa9a597,0xffc782],
 [0x495880,0xffb396,0x67637e,0x94735f,0x46465a,0xb09798,0xffce98]
]
const sat=x=>Math.min(1,Math.max(0,x))
const {sin,cos,abs,max}=Math,C=n=>new T.Color(n)
export function valley(scene){
 let previous,groups=[],sky,mill
 const surface=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:false})
 function build(stage,level){
  for(const g of groups){scene.remove(g);g.geometry.dispose()}
  groups=[];mill=null
  const [blue,haze,rock,grass,pine,water,gold]=regions[level-1].map(C)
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
     col=mix(col,sun,.39*exp(-d*6.)+.61*(1.-smoothstep(.043,.046,d)));
     if(p.y>.59){
      vec2 uv=vec2((p.x-centre)*aspect*4.+drift,p.y*18.);
      float shape=skyNoise(uv)*.58+skyNoise(uv*2.15)*.29+skyNoise(uv*5.2)*.13;
      float cloud=smoothstep(.48,.72,shape)*smoothstep(.59,.8,p.y);
      col=mix(col,mix(haze,sun,.18),cloud*.45);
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
     return 3.78+sin(v*Math.PI)*((level===2?4.9:3.55)*peak+.54*sin(3*a)+.24*cos(7*a)+.95)
    }
    if(layer===1){
     const u=x-site,rise=3.2+v*.5+sin(v*Math.PI)*(.97+.82*sin(a)+.32*sin(2.2*a)+.15*cos(4*a))
     const saddle=bridge?3.5+1.1*Math.exp(-((abs(u)-3.36)**2)/1.4):4.68-.041*u*u
     const w=sat((8-abs(u))*.32)
     return rise+(saddle-3*(v-.5)**2-rise)*w
    }
    return .45+v*2.72+sin(v*Math.PI)*(.62+.52*sin(a)+.18*cos(2*a))+.21*v*cos(a*2)
   }
   function point(x,v,h=hill(x,v)){
    const d=distance+span*v
    return new T.Vector3(x,h-d*.25,-d)
   }
   const normal=new T.Vector3(),edge=new T.Vector3(),key=new T.Vector3(.73,.64,-.25).normalize()
   function tri(a,b,c,base,fog){
    normal.subVectors(b,a).cross(edge.subVectors(c,a)).normalize()
    const shade=normal.dot(key)
    const col=base.clone().multiplyScalar(.78+.46*shade).lerp(gold,.11*max(0,shade)).lerp(haze,fog)
    for(const p of [a,b,c]){pos.push(p.x,p.y,p.z);rgb.push(col.r,col.g,col.b)}
   }
   // Water slopes away from the near bank to the foot of the mountains.
   if(layer===1){
    const a=point(-42,.02,1.8),b=point(42,.02,1.8)
    const c=point(42,1.08,4.52),d=point(-42,1.08,4.52)
    tri(a,b,c,water,.18);tri(a,c,d,water,.18)
   }
   const line=[],n=112,m=16
   for(let j=0;j<=m;j++){
    const row=[]
    for(let i=0;i<=n;i++){
     const x=(i-n/2)*.7+rand()*.36,v=(j+(j&&j<m?rand()*.52:0))/m
     let h=hill(x,v)+(rand()-.5)*[.31,.1,.036][layer]
     const lake=layer===1&&h<3.86
     if(lake)h=3.86
     const p=point(x,v,h)
     row.push(p)
     if(!i||!j)continue
     const snow=!layer&&h>(level===2?5.7:6.95)+.36*sin(x*3)
     const base=snow?C(0xe4edf0):!layer?rock:lake?water:layer===1?grass.clone().lerp(pine,.44):grass
     // Break the long meadow into softly lit folds, with no texture maps.
     if(layer===2){
      const sunlit=.5+.5*sin(x*.32+phase+4*v+sin(x*.48))
      const pasture=grass.clone().lerp(pine,.09+.21*v*(1-sunlit)).lerp(gold,.11*sunlit)
      const mist=.17+.27*(1-v)
      tri(line[i-1],line[i],p,pasture,mist)
      tri(line[i-1],p,row[i-1],pasture,mist)
      continue
     }
     const fog=[.38,.22][layer]+.05*v
     tri(line[i-1],line[i],p,base,fog)
     tri(line[i-1],p,row[i-1],base,fog)
    }
    line.splice(0,line.length,...row)
   }
   // Uneven groves gather along the high banks. Keep the near slope open.
   if(layer)for(let k=0;k<24;k++){
    const cx=rand()*65-32.5,cv=.46+rand()*.46
    for(let l=0;l<11;l++){
     const x=cx+(rand()-.5)*3.9,v=cv+rand()*.08,h=hill(x,v)
     if(layer===1&&(h<4.2||abs(x-site)<2.15)||layer===2&&v<.73)continue
     const p=point(x,v,h-.12),size=(.34+rand()*.69)*(layer===1?.59:1)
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
    for(let i=0;i<220;i++){
     const x=rand()*65-32.5,y=3+rand()*.85,w=.1+rand()*.57
     tri(point(x,0,y),point(x+w,0,y+.016),point(x+.25*w,0,y+.031),water.clone().lerp(gold,.27),.15)
    }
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
  sky.material.uniforms.centre.value=.72-focus*.004
  groups.forEach((g,i)=>{
   const s=height/15
   // Preserve the camera pitch as the skyline opens up on portrait screens.
   g.matrix.set(1,0,0,focus*[.93,.77,.48][i],0,s,(1-s)*.25,0,0,0,1,0,0,0,0,1)
   g.matrixWorldNeedsUpdate=true
  })
 }
}
