import * as T from './three.js'
// Short strips between consecutive tip positions. The inner edge stays
// on the blade. No synthetic sweep is drawn when the sword is stationary.
const capacity=44*8*6
const fresh=()=>({samples:[],last:-1})
export function trace(state,p,time,show,emit){
 const points=state.samples
 if(!show||!Number.isFinite(p.tipX)||time<state.last||time-state.last>.12){
  points.length=0
  if(!show||!Number.isFinite(p.tipX))return
 }
 // The renderer clears the mesh on every paint. Re-emit a held
 // stroke on intervening frames without appending duplicate points.
 const prev=points.at(-1)
 const x=p.tipX,y=p.tipY,z=p.tipZ+.045
 const cut=p.cleave&&prev?.primed&&prev.dir===p.facing&&Math.abs(z-prev.z)<.55
 if(!prev||prev.t!==time||cut){
  state.last=time
  const span=p.thrust?.087:.31
  function point(x,y,z,t,primed){
   const dx=x-p.x,dy=y-1.42,length=Math.max(.1,Math.hypot(dx,dy))
   points.push({x,y,z,t,dir:p.facing,a:x-dx*span/length,b:y-dy*span/length,primed})
  }
  if(cut){
   // The input commits between ticks. Interpolate the arc between the
   // raised blade and contact about the shoulder, in world coordinates.
   points.length=0
   const from=Math.atan2(prev.y-1.42,(prev.x-p.x)*p.facing)
   const to=Math.atan2(y-1.42,(x-p.x)*p.facing)
   const r0=Math.hypot(prev.y-1.42,prev.x-p.x),r1=Math.hypot(y-1.42,x-p.x)
   for(let j=0;j<7;j++){
    const t=j/7,a=from+(to-from)*t,r=r0+(r1-r0)*t
    point(p.x+p.facing*r*Math.cos(a),1.42+r*Math.sin(a),prev.z+(z-prev.z)*t,time-.083*(1-t))
   }
  }else if(prev&&(prev.dir!==p.facing||Math.hypot(x-prev.x,y-prev.y)>1.85))points.length=0
  if(p.primed)points.length=0
  point(x,y,z,time,p.primed)
 }
 while(points.length>9||time-points[0].t>.103)points.shift()
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i]
  if(Math.abs(a.x-b.x)+Math.abs(a.y-b.y)<.022)continue
  emit(a,b,1-(time-a.t)/.105,1-(time-b.t)/.105)
 }
}
export function blades(scene){
 const geometry=new T.BufferGeometry()
 const positions=new T.BufferAttribute(new Float32Array(capacity*3),3).setUsage(T.DynamicDrawUsage)
 const colors=new T.BufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage)
 geometry.setAttribute('position',positions);geometry.setAttribute('color',colors)
 const mat=new T.MeshBasicMaterial({side:T.DoubleSide,transparent:true,vertexColors:true,depthWrite:false,fog:false})
 mat.forceSinglePass=true
 const mesh=new T.Mesh(geometry,mat)
 mesh.frustumCulled=false;mesh.renderOrder=2;mesh.visible=false
 scene.add(mesh)
 let records=new WeakMap(),n=0,warm=false
 function vertex(v,outer,fade){
  positions.setXYZ(n,outer?v.x:v.a,outer?v.y:v.b,v.z)
  colors.setXYZW(n++,warm?1:.79,warm?.72:.88,warm?.31:1,fade*(outer?.52:.035))
 }
 function segment(a,b,fa,fb){
  if(n+6>capacity)return
  vertex(a,true,fa);vertex(b,true,fb);vertex(b,false,fb)
  vertex(a,true,fa);vertex(b,false,fb);vertex(a,false,fa)
 }
 return {
  reset(){records=new WeakMap();mesh.visible=false},
  begin(){n=0},
  sample(b,u,p){
   if(!u.type||u.type===2)return
   if(!records.has(u))records.set(u,fresh())
   const lead=u.impactAt-b.time,age=b.time-u.hit
   warm=u.special>6.48||u.boss
   trace(records.get(u),p,b.time,p.primed||lead>0&&lead<.145||age>=0&&age<.16,segment)
  },
  end(){
   mesh.visible=n>0
   if(!n)return
   geometry.setDrawRange(0,n)
   for(const a of [positions,colors]){
    a.clearUpdateRanges();a.addUpdateRange(0,n*a.itemSize);a.needsUpdate=true
   }
  }
 }
}
