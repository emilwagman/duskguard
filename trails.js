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
 const prev=points.at(-1)
 if(prev&&prev.t===time)return
 if(prev&&(prev.dir!==p.facing||Math.hypot(p.tipX-prev.x,p.tipY-prev.y)>1.85))points.length=0
 state.last=time
 const span=p.thrust?.087:.31
 const x=p.tipX,y=p.tipY,z=p.tipZ+.045
 const dx=x-p.x,dy=y-1.42,length=Math.max(.1,Math.hypot(dx,dy))
 points.push({x,y,z,t:time,dir:p.facing,a:x-dx*span/length,b:y-dy*span/length})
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
   trace(records.get(u),p,b.time,lead>0&&lead<.145||age>=0&&age<.16,segment)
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
