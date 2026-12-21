import {troopName} from './battle.js'
import {hornReady,hornCount,chargePreview,inReach,aimedSkills} from './contact.js'

// Capture the skill button so lifting over an order never triggers it.
// A plain tap remains a native click for keyboard and assistive input.
export function aimControl(button,read,pick,fire,banner,panEdges=false){
 let drag=null,ignore=false
 function cancel(){
  if(!drag)return
  const {b,id}=drag
  drag=null
  delete b.aim
  delete button.dataset.aim
  if(button.hasPointerCapture(id))button.releasePointerCapture(id)
 }
 function update(){
  if(!drag)return
  const {b,u,e,start}=drag
  if(b!==read()||u!==b.selected||b.result||u.hp<=0||b.time<b.skillReady){cancel();return}
  if(!e)return
  if(performance.now()-start>4500){cancel();banner('Aim cancelled',.8);return}
  const {x,unit}=pick(e,{units:b.units.filter(v=>v.side===-1&&v.hp>0)})
  const gate=b.bases[1]
  // Keep the bracket through a moving soldier's stride. Deliberate
  // drags use the original hit area so the next rank remains selectable.
  const last=b.aim?.target
  const steady=last&&Math.hypot(e.clientX-drag.lockX,e.clientY-drag.lockY)<=7
  const held=steady&&inReach(u,last)&&pick(e,{units:[last]},22).unit
  const v=held||unit||(gate.hp>0&&pick(e,{units:[gate]}).unit)
  if(!held){drag.lockX=e.clientX;drag.lockY=e.clientY}
  const target=inReach(u,v)?v:null
  b.aim={x:v?.x??x,z:v?.z??0,target,clientX:panEdges?e.clientX:undefined}
  button.dataset.aim=target?'locked':'free'
  const name=troopName(target)
  const sweep=target&&u.type===4?chargePreview(b,u,target):null
  if(sweep)b.aim.sweep=sweep
  const label=sweep?'Charge · '+sweep.length+(sweep.length===1?' target':' targets')+(hornReady(b)&&hornCount(sweep)>=3?' · War Horn':sweep.some(v=>v.type===-1)?' · Gate':''):target?.pavise?(u.type===2?'Tower shield · Arrows blocked':aimedSkills[u.type]+' · Break shield'):target?.signal&&u.type===2?'Cut banner · Fewer arrows for 9s':target?aimedSkills[u.type]+' · '+name+' · '+Math.ceil(target.hp)+' HP':v?'Out of reach':'Drag onto an enemy'
  if(!(b.warning>0||b.units.some(v=>v.overhead)))banner(label,.2)
 }
 button.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return
  cancel();ignore=false
  const b=read()
  if(!b?.selected||b.result||button.disabled)return
  drag={b,u:b.selected,id:e.pointerId,x:e.clientX,y:e.clientY}
  button.setPointerCapture(e.pointerId)
 }
 button.onpointermove=e=>{
  if(!drag||drag.id!==e.pointerId)return
  if(!drag.e&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<12)return
  drag.start??=performance.now()
  drag.e=e;ignore=true
  update()
 }
 button.onpointerup=e=>{
  if(!drag||drag.id!==e.pointerId)return
  if(!drag.e){cancel();return}
  drag.e=e;update()
  if(!drag)return
  const {b}=drag,target=b.aim?.target
  cancel()
  if(target)fire(target===b.bases[1]?-1:b.units.indexOf(target))
  else banner('Aim cancelled',.75)
 }
 button.addEventListener('click',e=>{
  if(ignore&&e.detail>0){e.stopImmediatePropagation();e.preventDefault()}
 },true)
 button.onlostpointercapture=button.onpointercancel=cancel
 return {cancel,update}
}

// A tap still uses the normal Hold button. Only an upward drag released
// above the controls commits a new line. Returning to the button cancels.
export function lineControl(button,read,position,commit,stopPan,volley=false){
 const field=volley?'previewVolley':'previewLine'
 let drag=null,ignore=false
 function cancel(){
  if(!drag)return
  const {b,id}=drag
  drag=null
  delete b[field]
  if(button.hasPointerCapture(id))button.releasePointerCapture(id)
 }
 button.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return
  cancel();ignore=false
  const b=read()
  if(!b||b.result)return
  drag={b,id:e.pointerId,y:e.clientY,top:button.getBoundingClientRect().top}
  button.setPointerCapture(e.pointerId)
 }
 function update(e){
  if(!drag||drag.id!==e.pointerId)return
  const {b,y,top}=drag
  if(b!==read()||b.result){cancel();return}
  if(!ignore&&y-e.clientY<14)return
  if(!ignore)stopPan()
  ignore=true
  const {focus,width}=position()
  const x=focus+width*(e.clientX/innerWidth-.5)
  const valid=e.clientY>=0&&e.clientY<top-6&&e.clientX>=0&&e.clientX<=innerWidth
  const line=valid?(volley?x:b.rallyPoint(x)):null
  b[field]=line!=null&&Math.abs(line-focus)<=width*.5?line:null
 }
 button.onpointermove=update
 button.onpointerup=e=>{
  if(!drag||drag.id!==e.pointerId)return
  update(e)
  if(!drag)return
  const x=drag.b[field]
  cancel()
  if(x!=null)commit(x)
 }
 button.addEventListener('click',e=>{
  if(ignore&&e.detail>0){e.stopImmediatePropagation();e.preventDefault()}
 },true)
 button.onlostpointercapture=button.onpointercancel=cancel
 return {cancel}
}

// Keep every individual available, but show one of each kind first.
// A long press can span deaths, so only commit live object references.
export function nearbyRanks(b,nearby){
 const ranks=[[],[]],seen=new Set()
 for(const {u} of nearby.slice().sort((a,c)=>a.d-c.d)){
  if(!u.type||u.hp<=0||!b.units.includes(u))continue
  const side=u.side===1?0:1,key=side+'-'+troopName(u)
  const aim=side&&!b.result&&b.time>=b.skillReady&&inReach(b.selected,u)&&
   !(u.pavise&&b.selected.type===2)?aimedSkills[b.selected.type]:null
  const sweep=aim&&b.selected.type===4?chargePreview(b,b.selected,u):null
  ranks[side].push({u,aim,count:sweep?.length,repeat:seen.has(key)})
  seen.add(key)
 }
 for(const rank of ranks)rank.sort((a,c)=>Number(a.repeat)-Number(c.repeat))
 return ranks
}
