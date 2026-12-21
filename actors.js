import {ridgeGuard,thrustTarget} from './contact.js'
import {nell} from './convoy.js'
import {forgeTarget,logPosition} from './terrainRules.js'
import {liveries,embroider} from './heraldry.js'
const sides=[-1,1]
const black=0x171617, iron=0x353942, steel=0x76808a, edge=0xb6bdbe, silver=0xd6d9d4
const hide=0x4c3021,oak=0x835131,bronze=0x91602f,brass=0xc58b3e,gilt=0xf5c86c
const teams=[
  {ink:0x451823,coat:0x841d32,silk:0xb93643,meter:0xc95248},
  {ink:0x162343,coat:0x1b4085,silk:0x2858a1,meter:0x4a84c9}
]
const team=side=>teams[side===1?1:0]
// The red garrison wears the device the player can earn in its province.
// Keep the cloth red even when the player equips the captured colors.
const garrisons=liveries.slice(0,6).map(({metal,lines},i)=>({
  metal,lines,coat:[0x841d32,0x972d21,0x882438,0xa52b22,0x842029,0x941533][i],
  silk:[0xb93643,0xcf4834,0xc14356,0xe3492c,0xbd3020,0xd02245][i]
}))
const insignia=(b,side)=>side<0?garrisons[b.level]:(b.arms?liveries[b.arms]:null)
const clamp=(x,low=0,high=1)=>Math.max(low,Math.min(x,high))
const smooth=x=>{x=clamp(x);return x*x*(3-2*x)}
const tau=Math.PI*2
const formation=new WeakMap()
const fractures=new WeakMap()
export const actorPosition=u=>formation.get(u)||u

export function fighterDistance(u,p,camera,e,innerWidth,innerHeight,scale){
 const at=actorPosition(u)
 p.set(at.x,(!u.type?2.16:u.type===4?1.3:1.05)+(at.lift||0),at.z).project(camera)
 let d=Math.hypot((p.x+1)*innerWidth/2-e.clientX,(1-p.y)*innerHeight/2-e.clientY)
 // A front-rank face can coincide with a rear-rank chest. Prefer a
 // direct tap on the visible face, retaining the generous body target.
 if(u.type>0&&!u.ram&&Number.isFinite(at.headX)){
  p.set(at.headX,at.headY,at.z).project(camera)
  const face=Math.hypot((p.x+1)*innerWidth/2-e.clientX,(1-p.y)*innerHeight/2-e.clientY)
  d=Math.min(d,face<.45*scale?face-.36*scale:face)
 }
 return d
}

// Choose a stance against the other helmets as they appear through the
// side camera. Reserve the nearest rank for the fighter under control and
// their quarry. Do not feed cosmetic positions back into weapon reach.
const lanes=[0,-1.78,1.88]
const meleeSteps=[0,-.44,.44,-.88,.88,-1.32,1.32,-1.76,1.76,-2.2,-2.6]
const meleeLanes=[0,-2.2,2.2]
const steps=[0,-.52,.52,-1.04,1.04,-1.56,1.56,-2.08,2.08,-2.6]
// On the attack, fill two wider files back from the leading bow.
// Keep the front edge close to the simulation so the bows stay behind melee.
const firingSteps=[0,-.65,.65,-1.3,1.3,-1.95,1.95,-2.6,-3.25,-3.9,-4.55]
// A fighter under direct control can engage without an explicit mark.
// Match the simulation's nearest living foe, including gate precedence.
// This is a visual reservation only. It never issues a pursuit order.
function closeRival(b){
  const u=b.selected
  if(!u||u.type===2||u.goal!=null||b.result||b.aim||u.charge!=null)return
  const gate=b.bases?.[1]
  let best=gate?.hp>0?Math.abs(gate.x-u.x):Infinity,rival
  for(const v of b.units){
    if(v.side===u.side||v.hp<=0)continue
    const d=Math.abs(v.x-u.x)
    if(d<best-(b.stage===1&&u.type===1?1e-8:0)){best=d;rival=v}
  }
  if(best<=u.range&&rival?.type&&!rival.ram)return rival
}
function ranks(b){
  const {units,selected,order}=b
  // Give the exposed fighter the near file before the follow-up lands.
  const marked=thrustTarget(b)||b.marked||closeRival(b)
  const front=units.filter(u=>u.type&&!u.ram)
  // Reserve the near file for the incoming hammer and the spear covering it.
  const knight=front.find(u=>u.rushing||u.vanguard&&u.staggerUntil>b.time+1.15)
  const road=order===1&&b.line==null&&!knight&&units.some(v=>!v.type&&v.side===1)
    ?smooth((front.reduce((x,v)=>v.side<0?Math.min(x,v.x):x,0)+12)/2):0
  let spear=knight&&order===1&&ridgeGuard({units},knight)
  // Place the pair on the near side before selection and through recovery.
  // Changing control must not pull the thrower across the road mid-throw.
  if(knight?.vanguard&&order!==0){
    for(const v of front){
      if(v.side!==1||v.type!==3||v.hp<=0||Math.abs(v.x-knight.x)>10)continue
      if(!spear||v===selected||spear!==selected&&Math.abs(v.x-knight.x)<Math.abs(spear.x-knight.x))spear=v
    }
  }
  const fullPit=b.stage===1&&units.filter(v=>!v.type&&v.side===1).length===4
  // Stage the first sword exchange on the near side of the road.
  // Choose the closest pair, preserving roster order on tied distances
  // just as target selection does. The second raider stays behind.
  let blue,red
  if(b.stage===1&&!b.watch&&!b.daily&&!b.oath&&!b.kills&&!b.losses&&!selected&&order!==0&&!fullPit){
    let gap=6.4
    for(const a of front)if(a.side===1&&a.type===1&&a.hp>0)
      for(const v of front)if(v.side<0&&v.type===1&&v.hp>0){
        const d=Math.abs(a.x-v.x)
        if(d<gap-1e-8){blue=a;red=v;gap=d}
      }
  }
  // Leave the far edge of the road clear for the returning miners.
  const escort=b.stage===1&&(order===0||front.some(v=>v.side<0&&v.x<-13))&&units.some(v=>!v.type&&v.side===1)
  const file=escort&&order===0?units.filter(v=>v.side===1&&v.type===1&&v.x<-15):[]
  const duel=u=>u===knight||u===spear||u===blue||u===red
  const priority=u=>u===selected?0:u===marked?1:u.boss||duel(u)?2:u.moving?5:u.type===2?4:3
  // File the foremost stationary bows first so late arrivals fill the rear.
  front.sort((a,b)=>priority(a)-priority(b)||(priority(a)===4?b.x*b.side-a.x*a.side:0))
  for(let i=0;i<front.length;i++){
    const u=front[i],p=formation.get(u),chosen=u===selected||u===marked||duel(u)
    const moving=u.moving&&!chosen&&!u.boss
    const paired=u===marked&&selected&&selected.type!==2&&Math.abs(selected.x-u.x)<=selected.range+.1
    const lead=paired&&formation.get(selected)
    const radius=u.marshal?.98:u.boss?.71:u.type===4?.61:.51
    const raider=fullPit&&u.side<0&&u.x<-12&&u.x>-19.5
    const wing=blue&&!chosen&&u.type===1&&Math.abs(u.x-(u.side===1?blue:red).x)<4
    const row=wing?-1.78:chosen||u.marshal||raider?1.88:u.boss?0:u.z*1.12
    const packed=front.length>=10&&u.type!==2&&Math.abs(u.x)<16&&!chosen&&!moving
    const crowded=packed&&front.length>=20
    const reach=u.type===2?2.6:packed?(u.type===1?2.08:2.6):u.type===1?1.56:2.08
    let advance=moving?1.56:u.type===2?2.08:u.range-.77
    let threatened=false
    for(const v of front){
      if(u.side===v.side)continue
      const gap=(v.x-u.x)*u.side
      if(u.type===2&&u.side===1&&u.x>0&&v.type!==2&&Math.abs(gap)<v.range+2.6)threatened=true
      if(gap>=0)advance=Math.min(advance,gap-.52)
    }
    // Give massed bowmen two staggered files. The near row crouches so
    // both strings and both faces can be seen through the side camera.
    let bows=0
    if(u.type===2&&!moving&&!chosen){
      for(const v of front){
        if(v.type===2&&v.side===u.side&&!v.moving&&Math.abs(v.x-u.x)<3&&++bows===4)break
      }
    }
    const volley=bows>=4
    // At home the ore cart sits directly behind the bow line. Dress
    // stationary ranks toward the open road, leaving room for pickaxes.
    const homeBow=road&&volley&&u.side===1&&u.x<-13&&u.x>-17
    let best=Infinity
    const firing=volley&&!threatened&&u.side===1&&u.x>0&&order!==0
    for(const offset of firing?firingSteps:crowded?meleeSteps:steps){
      if(threatened&&Math.abs(offset)>1.56)continue
      if((!firing&&Math.abs(offset)>reach)||(chosen&&Math.abs(offset)>1.04))continue
      // Keep weapons clear of the masonry and face the opposing line.
      if(offset>0&&offset>advance)continue
      const x=u.x+u.side*offset
      if(offset!==0&&Math.abs(x)>20.85)continue
      for(const z of packed?meleeLanes:lanes){
        if(volley&&z===0)continue
        if((chosen||u.marshal||raider&&!wing)&&z<1)continue
        let cost=offset*offset*.17+Math.abs(z-row)*.048
        if(escort&&u.side===1&&u.x<-14&&u.x>-20){
          if(z<1)cost+=1.2
          cost+=Math.max(0,-18.95-x)*2
        }
        if(firing){
          cost-=offset*offset*.087
          if(p.placed)cost+=.12*Math.abs(offset-p.dx)
        }
        if(homeBow){
          cost+=road*(Math.max(0,-15.25-x)*1.45-offset*.34)
          if(p.placed)cost+=.14*Math.abs(offset-p.dx)
        }
        if(packed){
          cost-=offset*offset*.11
          if(p.placed)cost+=.08*Math.abs(z-u.z*1.12-p.dz)+.08*Math.abs(offset*u.side-p.dx)
        }
        if(volley){
          cost-=offset*offset*.07
          if(spear&&u.side===1&&x>spear.x-1)cost+=4
          if(p.placed)cost+=.15*Math.abs(z-u.z*1.12-p.dz)
        }
        // Preserve the marching file as neighbors pass through the line.
        if(p.placed&&moving&&!wing)cost+=.15*Math.abs(offset*u.side-p.dx)+.06*Math.abs(z-u.z*1.12-p.dz)
        if(cost>=best)continue
        for(let j=0;j<i;j++){
          const v=front[j],q=formation.get(v)
          const dx=Math.abs(x-q.slotX),span=radius+q.radius
          if((v===selected||v===marked)&&dx<1.28&&z>1&&!chosen)cost+=9
          if(firing&&v.type===2&&v.side===1&&Math.abs(z-q.slotZ)<1&&dx<1.28)
            cost+=Math.max(0,1.3-dx)*2.5
          if(dx>=span)continue
          if(volley&&v.side===u.side&&v.type!==2&&z>=q.slotZ&&dx<1)cost+=3
          const dz=(z-q.slotZ)*.25
          if(packed&&!crowded&&dx<.52&&dx*dx+dz*dz<.73*.73)cost+=1.5
          if(crowded&&dx*dx+dz*dz<.78*.78)cost+=1.5+3*(.78-Math.hypot(dx,dz))
          const overlap=Math.max(0,span-Math.sqrt(dx*dx+dz*dz))
          // Leave an open silhouette around a controlled fighter or boss.
          cost+=(overlap*overlap+(dx<span*.25?.05:0)+(dx<.59&&Math.abs(dz)<.38?.32:0))*(priority(v)<3?12:5)
          if(cost>=best)break
        }
        if(cost<best){best=cost;p.slotX=x;p.slotZ=z}
      }
    }
    // Clear the seam for the first swing. Ease into the marching files
    // when the first two fighters step away from their starting spots.
    if(b.stage>=2&&u.side===1&&!b.camp&&!b.pageant&&!chosen&&!selected&&b.time<2){
      const offset=u.type===2?.71:u.type===1?.26:0
      const start=u.type===2?-15:-13
      const blend=1-smooth(Math.max(b.time/2,Math.abs(u.x-start)))
      p.slotX+=(start+offset-p.slotX)*blend
    }
    // Give direct control the nearest file, inside the edge of the road.
    if(u===selected||u===marked||knight?.vanguard&&duel(u))p.slotZ=2.42
    // Keep a newly led bowman under the finger while he fires in place.
    if(!threatened&&u===selected&&u.type===2&&u.side===1&&u.x>0&&!u.moving&&p.placed)
      p.slotX=u.x+p.dx
    if(lead){
      const dir=Math.sign(u.x-selected.x)||selected.side
      const space=selected.type===1?1.57:1.88
      const desired=lead.slotX+dir*clamp((u.x-lead.slotX)*dir,space,selected.range+.35)
      p.slotX=clamp(desired,Math.max(-20.85,u.x-1.04),Math.min(20.85,u.x+1.04))
    }
    // Give the first file room to clear the red worker before the march.
    if(b.stage===1&&b.bases?.[1]?.mineX&&u.side<0&&b.time<.6&&!chosen){
      p.slotX+=(u.x<17?-.98:.46)*(1-smooth(b.time/.6))
    }
    p.duelist=u===blue||u===red
    if(p.duelist)p.slotZ=1.88
    // Keep the reserve behind the duelist in profile. The back file
    // steps through its swing instead of hiding behind the first head.
    p.reserve=p.reserve&&b.time-u.hit<.36
    if(wing&&front.length<=5){
      const leader=formation.get(u.side===1?blue:red)
      const gap=(leader.slotX-u.x)*u.side
      if(gap>=-.15&&gap<1.86){
        p.slotX=leader.slotX-u.side*Math.max(1.23,gap)
        p.reserve=true
      }
    }
    // Two guards share the same fallback destination. Keep the older
    // guard one pace ahead, without crossing an enemy or breaking a duel.
    if(file.length===2&&file.includes(u)&&!chosen&&!selected){
      const lead=file[0],rear=file[1]
      const space=clamp(1.32-(lead.x-rear.x),0,1.32)
      const reach=front.reduce((room,v)=>v.side<0?Math.min(room,v.x-lead.x-1.28):room,space)
      const step=Math.max(0,reach)
      p.slotX=u.x+(u===lead?step:step-space)*smooth((-lead.x-16)/2.8)
      p.slotZ=2.24
    }
    if(u.warden){
      const step=u.descendAt==null?0:smooth((b.time-u.descendAt)/.39)
      p.lift=1.48*(1-step)
      if(step<1){
        p.slotX=u.x
        p.slotZ=-1.24+3.45*step
      }
    }
    p.low=volley&&p.slotZ>0
    p.radius=radius
    p.ranked=true
  }
}
// Workers converge on the same seam. Give each pick a clear swing and
// let loaded miners pass behind the digging row on their way to the gate.
const pitSteps=[0,-.4,.4,-.8,.8,1.2,-1.2]
const pitFiles=[1.95,.38,-1.68]
const escapeFiles=[-2.18,-.3,2.2]
function workFiles(b,side=1){
  const crew=b.units.filter(u=>u.type===0&&u.side===side&&u.x*side<-11.8&&!u.nell)
  // Keep the first worker on the camera side of the wheelbarrow.
  // At the gate he must be in front of the arch, not inside the tower.
  if(crew.length===1&&!b.camp&&!b.pageant){
    const u=crew[0],p=formation.get(u)
    const atRock=side===1?clamp(-u.z*.32,0,.52)*smooth(b.time/2):0
    p.slotX=u.x-side*(.68-atRock)*smooth((side*u.x+19.7)/3)
    p.slotZ=1.04
    p.ranked=true
    return
  }
  if(crew.length<2)return
  // Two workers shuttle past one another between the gate and the seam.
  // Reserve the near track for the first miner. The second steps up to
  // the rock once clear of the crossing, then returns by the back track.
  if(side===1&&crew.length===2&&!b.camp&&!b.pageant&&b.order!==0&&
     !b.units.some(v=>v.type&&v.hp>0&&v.x<b.mineX-.75)){
    const [first,second]=crew
    const gap=Math.abs(second.x-first.x)
    const crossing=1-smooth((gap-.8)/1.85)
    for(const u of crew){
      const p=formation.get(u)
      const pit=smooth((u.x-b.mineX+3.45)/3)
      p.slotX=u.x-(.56+.32*u.z)*pit
      p.track=true
      p.slotZ=u===first?1.04+1.12*crossing:1.04-2.95*crossing*Math.max(smooth((u.x+20.1)/1.12),1-smooth((first.x+20)/.9))
      p.ranked=true
    }
    return
  }
  if(side===1&&b.stage===1&&b.sheltering?.()){
    // The rear file runs into the arch. Preserve arrival order and
    // cap the offset so the visible worker stays near his hit box.
    let limit=-Infinity
    crew.sort((a,b)=>a.x-b.x)
    for(const u of crew){
      const p=formation.get(u)
      p.slotX=Math.min(u.x+1.42,Math.max(u.x-.15,limit))
      p.slotZ=-2.16+1.16*smooth((-p.slotX-18.1)/1.15)
      limit=p.slotX+1.32
      p.ranked=true
    }
    return
  }
  const raid=b.stage===1&&crew.length===4&&b.units.some(v=>v.side<0&&v.hp>0&&v.x<-12)
  const lead=side===1?b.seam?.()||crew.find(u=>u.rich):b.marked||crew.find(u=>!u.moving&&!u.load)
  crew.sort((a,v)=>Number(v===lead)-Number(a===lead)||Number(!!a.moving)-Number(!!v.moving))
  const nearby=b.units.filter(u=>u.type&&side*u.x<-12&&formation.get(u).ranked)
  const files=side===1&&b.stage===1&&nearby.some(v=>v.side<0)?escapeFiles:pitFiles
  for(const u of crew){
    const p=formation.get(u)
    const pit=smooth((side*u.x+19.7)/3)
    const shelter=side===1&&b.order===0&&u.x<-17
    if(b.inside?.(u)){
      p.slotX=u.x;p.slotZ=0;p.ranked=true
      continue
    }
    const fleeing=raid&&!shelter&&u.x>-18.6
    const row=shelter?1.95:u.load&&u!==lead?-1.68:1.95
    let best=Infinity
    for(const offset of pitSteps){
      const dx=side*(offset-.58*pit)
      if(Math.abs(dx)>1.45)continue
      for(const z of fleeing?escapeFiles:files){
        const x=u.x+dx
        if(shelter&&z<0)continue
        let cost=.31*offset*offset+.17*dx*dx+(u===lead?.52:.085)*Math.abs(z-row)
        if(fleeing){
          cost+=Math.max(0,x+17.15)*1.1
          if(z>0)cost+=.8
        }
        if(p.placed)cost+=.34*Math.abs(dx-p.dx)+.18*Math.abs(z-p.z)
        if(cost>=best)continue
        for(const v of nearby){
          const q=formation.get(v)
          const gap=Math.abs(q.slotX-x)
          if(fleeing&&v.side<0&&gap<1.38)cost+=Math.max(0,1.38-gap)*5
          if(v===lead&&gap<.81)cost+=1.2
          // Check the next step. Head-on workers need to choose
          // their passing lane before their silhouettes touch.
          if(b.stage===1&&side===1&&gap<3){
            const direction=u.moving?(u.load||shelter?-1:1):0
            const approach=direction-(v.moving?q.facing:0)
            if((q.slotX-x)*approach>0){
              const pass=Math.max(0,gap-(v.type?.7:0.55)*Math.abs(approach))
              const clear=Math.hypot(pass,.25*(z-q.slotZ))
              cost+=(v.type?12:20)*Math.max(0,1.04-clear)**2
            }
          }
          if(gap>1.5)continue
          const height=.25*(z-q.slotZ)+(v.type?.12:0)-(q.low?.32:0)
          const overlap=Math.max(0,1.06-Math.hypot(gap,height))
          cost+=overlap*overlap*6
          if(gap<.78&&Math.abs(height)<.69)cost+=2
          if(v.type&&z>=q.slotZ&&gap<1.17)cost+=1.55*(1.17-gap)
          if(cost>=best)break
        }
        if(cost<best){best=cost;p.slotX=x;p.slotZ=z}
      }
    }
    p.ranked=true
    nearby.push(u)
  }
}
function arrange(b,t){
  const {units,line,order,time}=b
  for(let i=0;i<units.length;i++){
    const u=units[i]
    let p=formation.get(u)
    if(!p){
      p={x:u.x,z:u.z,dx:0,dz:0,time:t,phase:i*2.39,lastX:u.x,facing:u.side,gait:i*.617,pace:0,ready:0,brace:0,rest:0,advanceAt:-10}
      formation.set(u,p)
    }
    // Acknowledge a new advance once, never on loading an existing order.
    if(p.order!==order){
      p.advanceAt=p.order!=null&&order===2?time+.154*(1+Math.sin(p.phase*2)):-10
      p.order=order
    }
    p.ranked=false
    if(!u.type){p.oreY=null;p.track=false}
  }
  ranks(b)
  workFiles(b)
  if(b.bases?.[1]?.mineX)workFiles(b,-1)
  for(let i=0;i<units.length;i++){
    const u=units[i],p=formation.get(u)
    const dt=clamp(t-p.time,0,.1)
    if(u.type===2){
      const target=p.low?1:0
      p.crouch??=target
      p.crouch+=(target-p.crouch)*(1-Math.exp(-dt*10))
    }
    const held=b.selected===u&&b.aim
    const facingX=held?held.x:u.aimX
    if((held||u.impactAt>time||u.charge!=null||time-(u.hit??-10)<.34)&&Number.isFinite(facingX)){
      p.facing=Math.sign(facingX-u.x)||u.side
      p.reach=Math.abs(facingX-p.x)
    }else if(u.moving&&Math.abs(u.x-p.lastX)>.0001)p.facing=Math.sign(u.x-p.lastX)
    // Keep facing the target through recovery, even if it fell on contact.
    else if(!u.moving&&time-(u.hit??-10)>.36)p.facing=u.saluteAt!=null&&time-u.saluteAt>.18?-1:u.side
    // A worker stays turned toward the keep until the load is banked.
    // Time the pivot in simulation seconds, even at 2× and during replay.
    if(!u.type&&!u.nell&&!b.camp&&!b.pageant&&u.side*u.x<-11.8){
      // The first shift resets the simulation clock at muster.
      if(time<p.liftAt)delete p.liftAt
      if(time<p.pivotAt)p.pivotAt=-1
      if(p.loaded===false&&u.load){
        p.liftAt=time
        // Anchor the fracture in the world while the carrier pivots.
        p.chipX=p.x+u.side*1.17
        p.chipZ=p.z+.26
      }
      if(p.loaded&&!u.load&&u.side*u.x<-19.85)p.bankedAt=time
      p.loaded=!!u.load
      const left=u.side<0?!u.load&&(u.sheltered?p.facing<0:u.x<20.1):!!(u.load||u.moving&&p.facing<0&&u.x<(b.mineX??-16)-.8)
      if(p.left!==left){
        p.pivotAt=p.left==null?-1:time
        p.turnFrom=p.turn??Number(left)
        p.left=left
      }
      const angle=smooth((time-p.pivotAt)/.39)
      p.turn=p.turnFrom+(Number(left)-p.turnFrom)*angle
      p.facing=left?-1:1
    }
    const hold=order===1&&(line!=null||u.type===3&&(b.stage===4||b.stage===5||b.stage===8||b.stage===14)&&b.units.some(v=>v.rushing&&v.impactAt&&Math.abs(v.x-u.x)<=4.4))&&u.side===1&&(u.type===1||u.type===3)&&!u.moving
    p.brace+=((hold?1:0)-p.brace)*(1-Math.exp(-dt*12))
    const travel=u.x-p.lastX
    p.time=t;p.lastX=u.x
    let rx=0,rz=0,engaged=false,nearest=19.5-u.side*u.x
    for(let n=0;n<units.length;n++){
      if(n===i)continue
      const v=units[n]
      if(u.side!==v.side){
        const distance=Math.abs(u.x-v.x)
        nearest=Math.min(nearest,distance)
        if(distance<=u.range+.17)engaged=true
        continue
      }
      if(p.ranked||Math.abs(u.x-v.x)>2.7)continue
      const a=actorPosition(v)
      const dx=u.x+p.dx-a.x,dz=u.z+p.dz-a.z
      const proximity=(dx*dx+dz*dz*.33)
      const gap=(u.type===4||v.type===4)?1.6:1.04
      if(proximity>gap*gap)continue
      const strength=gap-Math.sqrt(proximity)
      rx+=Math.sign(dx||(i-n))*strength*.86
      rz+=Math.sign(dz||(i-n))*strength*.67
    }
    const atGate=u.side*u.x>=19.5-u.range-.17
    p.quiet=smooth((nearest-Math.max(3.5,u.range+.5))/1.5)
    const safe=p.quiet>0&&!engaged&&!atGate&&!u.impactAt&&!u.moving&&order===1&&line==null
    p.rest+=((safe?1:0)-p.rest)*(1-Math.exp(-dt*(safe?3:12)))
    p.ready+=((!u.moving&&(engaged||atGate)?1:0)-p.ready)*(1-Math.exp(-dt*18))
    const speed=p.placed?1-Math.exp(-dt*9):1
    // Keep miners on the camera side of the wheelbarrow and iron rail.
    const pit=!p.ranked&&u.type===0&&u.side===1&&u.x<-11.8?smooth((u.x+19.7)/3):0
    let dx=p.ranked?p.slotX-u.x:clamp(rx,-1.45,1.45)-.68*pit
    let dz=p.ranked?p.slotZ-u.z*1.12:clamp(rz,-.8,.8)
    // Red defenders leave the arch in single file. At home the worker lanes take priority.
    // Aim and hit testing use the same rendered position as the mesh.
    if(u.exitGateAt!=null&&time>=u.exitGateAt&&time-u.exitGateAt<.4){
      const blend=1-smooth((time-u.exitGateAt)/.4)
      dx+=(-u.side*.91-dx)*blend
      dz+=(-1.22-u.z*1.12-dz)*blend
    }
    const shuffle=p.placed&&p.ranked?clamp(Math.abs(dx-p.dx)+Math.abs(dz-p.dz)*.27,0,.62):0
    p.pace+=((u.moving?1:shuffle)-p.pace)*(1-Math.exp(-dt*17))
    // Bound the extra sideways motion when a gap opens up after a casualty.
    // The underlying walking, charge or knockback remains untouched.
    const slide=p.placed?dt*4.8:Infinity
    let adjust=clamp((dx-p.dx)*speed,-slide,slide)
    // A formation change may shorten a step but never reverse the march.
    if(u.moving&&travel*adjust<0&&Math.abs(adjust)>Math.abs(travel)*.85)adjust=-travel*.85
    p.dx+=adjust
    const across=clamp((dz-p.dz)*speed,-slide*2.7,slide*2.7)
    p.dz+=across
    if(!u.type&&dt>0){
      const angle=p.track?Math.atan2(across,dt*3.4):0
      p.bend=((p.bend||0)-angle)*Math.exp(-dt*13)+angle
    }
    // Include rank separation in the stride to keep the support foot planted.
    // A charge is a long bound, not a walk played at six times speed.
    // Backward steps when shooting on retreat run the gait in reverse.
    const stride=u.charge!=null?2.36:u.passUntil>time?2.04:u.type===4?1.26:1.55
    if(p.placed&&(u.moving||shuffle)){
      const d=(u.x+p.dx-p.x)*p.facing
      const advance=p.track?Math.hypot(d,across*.52):d
      p.gait=(p.gait+advance/stride+1)%1
      if(p.gait<0)p.gait++
    }
    p.stride=stride
    p.placed=true
    p.x=u.x+p.dx
    if(u.ram){p.x=u.x;p.z=u.z;continue}
    p.z=clamp(u.z*1.12*(1-.66*pit)+pit*1.12+p.dz,p.ranked?-2.2:-1.85,p.ranked?2.42:2.1)
    // Bend the path into the arch, allowing the actual masonry to
    // occlude the worker before we stop drawing him. Reverse on exit.
    p.door=0
    if(b.inside&&(u.side===1||u.sheltered)&&!u.type&&!u.load&&!u.nell&&u.x*u.side<-19.85){
      const cross=clamp((-19.85-u.x*u.side)/1.77)
      p.door=smooth(cross)
      p.x+=(-21*u.side-p.x)*smooth(cross*1.35)
      p.z+=(-1.68-p.z)*p.door
    }
    if(p.lift){p.x=p.slotX;p.z=p.slotZ;p.dx=p.x-u.x;p.dz=p.z-u.z*1.12}
  }
}

function bar(draw,x,y,z,ratio,tint,w,h){
  const n=clamp(ratio)
  draw(5,black,x,y,z,w+.09,h+.08,.042)
  if(n>0)draw(5,tint,x-w*(1-n)/2,y,z+.035,w*n,h,.035)
}

// Twin flanking towers guard an arched opening. Loose masonry is keyed to the
// damage threshold so each falling block has the same trajectory every frame.
const stones=[0x817767,0x948b78,0xb0a38c,0x9c9484,0x746e64,0x8e816b]
const coursesByMarch=[
  stones,
  [0x917456,0x958563,0xbca988,0x9f896f,0x826b51,0xaa8e68],
  [0x78838d,0x899093,0xb5c4c6,0xa5abb3,0x5e6772,0x82919c],
  [0xb09572,0xbaa37e,0xe6cf9e,0xcbb693,0xa38361,0xaf9070],
  [0x555353,0x69625b,0x908679,0x7d7771,0x43403d,0x65594f],
  [0x857677,0x918583,0xb8a282,0xa39689,0x68595a,0x96857a]
]
// Distinct rooflines sit on intact towers only. Return the base of the
// standard, or null where a working signal fire occupies the parapet.
function towerCap(piece,level,x,h,t){
  const ring=(c,dy,width,height)=>piece(6,c,x,h+dy,0,width,height,width,0,.393)
  const roof=(c,dy,width,height)=>piece(2,c,x,h+dy+height*.5,0,width,height,width,0,.224)
  if(level===1){
    // Projecting oak gallery and a low shingle roof over the archers.
    ring(hide,.22,2.13,.14)
    ring(0x302320,.43,1.87,.31)
    for(let i=-1;i<=1;i++)piece(0,oak,x+i*.675,h+.43,i?.65:.89,.18,.39,.17,0,i*.78)
    ring(oak,.62,2.21,.12)
    roof(0x7a3a22,.65,2.43,.57)
    return h+.75
  }
  if(level===2){
    // Snow lies over slate. Break the drift at the sunward edge of the
    // eaves and leave a band of exposed shingles beneath the white cap.
    ring(0x263344,.609,2.13,.14)
    ring(0x485b71,.718,2.29,.104)
    roof(0x2d405b,.763,2.61,1.34)
    roof(0xe4eff7,.989,2.248,1.149)
    for(const dir of sides){
      piece(1,0xc0d8e6,x+dir*.53,h+.982,.818,.51,.159,.337,.085*dir)
      piece(2,0xb5ccda,x+dir*.838,h+.55,.718,.113,.43,.128,Math.PI)
    }
    ring(0x263344,2.057,.196,.189)
    return h+1.62
  }
  if(level===3){
    // The sea watch keeps its parapet uncovered. Greened bronze and
    // chalk ledges frame an iron brazier above the battlements.
    ring(0x255e62,.164,2.137,.142)
    ring(0xe5cc98,.259,2.143,.061)
    ring(0x514539,.58,1.13,.28)
    ring(iron,.779,1.39,.18)
    const flare=.09*Math.sin(t*7+x),lean=.14*Math.sin(t*4.3+x)
    piece(7,0xe85220,x,h+1.071,0,.794,.717+flare,.78,.13)
    piece(7,0xff912e,x+.125,h+1.335,.11,.39,.81-flare,.46,-.24+lean)
    piece(7,0xffad39,x-.202,h+1.231,.12,.343,.605+flare,.39,.2+lean)
    piece(7,0xffe98a,x-.013,h+1.131,.314,.375,.63-flare,.354,-.128+lean)
    for(const dir of sides)piece(0,iron,x+.44*dir,h+.957,.27,.086,.51,.09,-dir*.22)
    return null
  }
  if(level===4){
    // A projecting gallery of charred oak. Three warm slit windows sit
    // below a broad iron hood with a copper lip.
    ring(iron,.219,2.146,.21)
    ring(0x97633a,.085,2.15,.059)
    ring(0x362a27,.523,1.961,.453)
    for(let i=-1;i<=1;i++){
      const angle=i*Math.PI/4
      const dx=Math.sin(angle),dz=Math.cos(angle)
      piece(0,0x211c22,x+.914*dx,h+.521,.914*dz,.408,.295,.042,0,angle)
      piece(5,0xff9a41,x+.942*dx,h+.524,.942*dz,.236,.174,.028,0,angle)
      piece(0,iron,x+.969*dx,h+.532,.969*dz,.047,.224,.043,0,angle)
      piece(1,brass,x+1.03*dx,h+.216,1.03*dz,.109)
    }
    ring(0x9d522d,.763,2.293,.103)
    roof(0x33303c,.802,2.533,.611)
    ring(0x584237,1.207,1.134,.17)
    ring(iron,1.357,1.243,.146)
    return h+.981
  }
  if(level===5){
    // Gilt collars and a stepped canopy on the Marshal's watchtowers.
    ring(0x342e3a,.64,2.11,.16)
    ring(gilt,.74,2.158,.052)
    roof(0x384064,.76,2.33,.68)
    ring(brass,1.115,1.371,.107)
    roof(0x272c51,1.161,1.308,.923)
    piece(1,gilt,x,h+2.076,0,.186)
    return h+1.606
  }
  return h+.334
}
export function gateLift(b,u){
  if(!(b.stage===1||(b.stage===2||b.stage===3)&&b.duel&&!b.daily)||u.hp<=0||b.result)return 0
  const age=b.time-(u.openedAt??-10)
  const open=age>=0?1-smooth((age-.42)/.43):0
  const wait=u.side===1?b.queue?.[0]?.t:u.sortie?u.exitAt-b.time:u.empty?null:Math.min(b.wave,b.warning?Infinity:u.patrolLeft??Infinity)
  return Math.max(open,wait!=null&&wait>=0?smooth(1-wait/.4):0)
}
function depositProgress(u){
  const remaining=Math.max(u.cd||0,Math.abs(20+u.side*u.x)/2.8)
  return clamp(1-remaining/.47)
}
function receiving(b,gate){
  if(gate.hp<=0||b.result)return 0
  let amount=0
  for(const u of b.units){
    if(u.side!==gate.side||u.type!==0||u.hp<=0||u.side*u.x>-18.5)continue
    const age=b.time-formation.get(u)?.bankedAt
    if(age>=0&&age<.34)amount=Math.max(amount,1-smooth(age/.34))
    if(u.load)amount=Math.max(amount,smooth(depositProgress(u)/.76))
  }
  return amount
}
function gatehouse({b,draw,t,still},u){
  const {x,side:s}=u,{coat,ink,silk,meter}=team(s),hp=clamp(u.hp/u.max)
  // Both sides build with local materials. Retain the original blue
  // castle and the red shingle gallery in the first three battles.
  const arms=insignia(b,s),level=s<0||b.level>=2?b.level:0
  const masonry=coursesByMarch[level]||stones
  const wind=still?0:t
  const z=-2.65
  if(hp>0)fractures.delete(u)
  else if(!fractures.has(u))fractures.set(u,t)
  const drop=hp?0:clamp((t-fractures.get(u))*1.12)
  const fall=drop*drop
  const shake=still?0:clamp(1-10*(b.time-(u.flash??-1)))*Math.sin(t*90)*.065
  function piece(i,c,a,y,l,w,h=w,d=w,r=0,turn=0){
    draw(i,c,x+a+shake,y,z+l,w,h,d,r,turn)
  }
  function block(c,a,y,l,w,h,d,r=0){
    const start=Math.min(y, .11+Math.min(.63,h)*.43)
    const phase=Math.sin(67*a+11*y+3*l)
    const travel=clamp(drop*(1.15+.18*phase))
    const yy=y-(y-start)*travel*travel
    // Shatter tall rails into staves as they fall clear of the arch.
    if(h>1.3&&travel>.18){
      for(const sign of sides)piece(0,c,a+travel*phase*.92+sign*travel*.62,yy+sign*h*.25*(1-travel),l+travel*.28,w,h*.5,d,r+travel*sign*1.48)
    }else piece(0,c,a+travel*phase*.76,yy,l+travel*.28,w,h,d,r+travel*phase*1.23)
  }
  if(u.post){
    // A timber firing step beside the arch. The guard drops to the
    // road for close combat and remains reachable throughout.
    for(const dir of sides){
      block(hide,-3.13+dir*.68,.66,1.35,.17,1.38,.54)
      block(oak,-3.13+dir*.38,1.01,1.64,.132,.91,.14,dir*.80)
    }
    block(oak,-3.13,1.36,1.42,1.87,.21,1.04)
    block(bronze,-3.13,1.43,1.97,1.89,.066,.059)
    for(const dir of sides)piece(1,iron,-3.13+dir*.68,1.34,1.97,.095)
  }
  function standard(a,y,dir){
    piece(6,hide,a,y+.51,-.14,.056,1.44,.056)
    piece(1,brass,a,y+1.25,-.14,.119)
    for(let i=0;i<8;i++){
      const wave=Math.sin(wind*3-i*.85+a)
      const xx=a+dir*(.077+i*.146)
      const yy=y+.87+i*.012*wave-i*.014,zz=-.14+.09*wave
      const c=i%4===0?(arms?.coat??coat):(arms?.silk??silk)
      if(i<5){
        piece(0,c,xx,yy,zz,.175,.589,.109)
        piece(0,arms?.metal??gilt,xx,yy+.044,zz+.066,.173,i===1?.58:.087,.037)
      }else for(const j of sides)piece(0,c,xx,yy+j*(.139+.043*(i-5)),zz,.176,.28-.069*(i-5),.11,-j*.105)
    }
  }
  piece(6,0x443832,0,.022,0,5.87,.06,2.77,0,.39)
  // Recessed gate and iron lattice.
  if(hp>0)block(0x5e584d,0,1.75,-.26,3.98,3.5,1.43)
  else for(let j=0;j<7;j++)for(let i=-2;i<=2;i++)
    block(masonry[(i+2+3*j)%6],i*.79,.25+j*.5,-.26,.79,.5,1.43)
  for(let j=0;j<10;j++)block(masonry[j%6],0,.171+j*.34,.417,2.68,.321,.23)
  if(hp>0)block(0x201c1a,0,.98,.564,1.82,1.98,.12)
  // Slide the bars up into the arch, clipping each bar at the curve.
  const delivery=still?0:receiving(b,u)
  let inside=0,passage=0
  if(hp>0&&b.inside)for(const v of b.units){
    if(v.side!==s||s<0&&!v.sheltered)continue
    if(b.inside(v)){inside++;continue}
    if(v.type||v.load||v.hp<=0)continue
    passage=Math.max(passage,smooth((-19.36-v.x*s)/.75)*smooth((v.x*s+21.62)/.54))
  }
  const raised=Math.max(gateLift(b,u),delivery*.63,passage),lift=raised*2.35
  for(let j=0;j<10;j++){
    const a=(j-4.5)*.177
    const h=1.72+Math.sqrt(1-a*a)
    if(raised)piece(0,0x15151c,a,h*.5,.61,.18,h,.09)
    if(h>lift)block(j%3===0?0x3e291c:0x2d201d,a,(h+lift)*.5,.631,.173,h-lift,.09)
    if(h>lift+.22)block(black,a,(h+lift)*.5+.11,.7,.058,h-lift-.22,.071)
    if(drop<.34&&lift+.32<h)piece(2,iron,a,lift+.2,.7,.095,.244,.09,Math.PI)
  }
  if(delivery>.01){
    // Lamp light inside the receiving hatch, behind the iron teeth.
    piece(0,0x684028,0,.26*delivery,.67,1.66,.52*delivery,.025)
    piece(0,0xe89c43,0,.12*delivery,.69,1.62,.105*delivery,.021)
  }
  for(let j=0;j<6;j++){
    const y=lift+.34+j*.345
    if(y<2.69)block(iron,0,y,.756,Math.min(1.82,2*Math.sqrt(1-Math.max(0,y-1.72)**2)),.076,.065)
  }
  for(let j=0;j<13;j++){
    const angle=Math.PI*(j+.5)/13
    block(j===6?0xd4c19b:masonry[(j+1)%4],Math.cos(angle)*1.003,1.734+Math.sin(angle)*1.003,.76,.237,j===6?.47:.3,.27,angle-Math.PI/2)
  }
  for(const a of sides){
    for(let j=0;j<6;j++)block(masonry[(j+1)%4],a*1.012,.144+.29*j,.74,.306,.281,.26)
    block(masonry[2],a*1.01,1.72,.788,.41,.126,.34)
  }
  block(0x49443e,0,3.3,.52,3.12,.117,.59)
  block(masonry[2],0,3.414,.52,3.14,.104,.66)
  for(let j=-2;j<3;j++)if(hp>.34||j!==0)block(masonry[j+2],j*.57,3.67,.51,.32,.412,.48)
  if(level===2&&hp>.34){
    // Banked snow behind the merlons, clear of the arch and meters.
    block(0xbdd7dd,0,3.519,.375,2.54,.114,.457)
    for(let j=-2;j<=2;j++)block(0xecf4f3,j*.57,3.9,.51,.359,.081,.517)
  }
  // Four watchmen peer through the four gaps. They duck behind
  // the parapet in sequence as the horn calls them down to the gate.
  if(s<0&&hp&&b.stage===1&&b.difficulty&&!b.daily&&!b.watch&&!b.oath&&!u.spent&&!u.empty){
    for(let j=0;j<4;j++){
      const duck=b.warning?smooth((2.8+j*.35-b.warning)/.42):0
      if(duck>=1)continue
      const dx=(j-1.5)*.57,dy=3.88+.024*Math.sin(wind*3+j*2)-duck*.89
      piece(6,coat,dx,dy-.338,-.06,.53,.42,.49)
      piece(1,0xffbc82,dx,dy,-.06,.424,.45,.44)
      piece(0,0x331f1c,dx-.081,dy+.012,.15,.06,.073,.04)
      piece(6,silver,dx,dy+.18,-.06,.49,.263,.51,0,.39)
      piece(6,coat,dx,dy+.113,-.06,.504,.077,.518,0,.39)
      piece(6,iron,dx,dy+.067,-.06,.564,.049,.551,0,.39)
    }
  }
  // One lit slit per worker behind the portcullis.
  if(inside)for(let j=0;j<4;j++){
    const dx=(j-1.5)*.49
    piece(0,0x382a23,dx,3.04,.87,.288,.314,.11)
    if(j<inside)piece(0,0xffcf6a,dx,3.04,.945,.15,.227,.045)
  }
  // Fluted octagonal courses, slit windows and machicolations.
  for(const a of sides){
    const tx=1.88*a
    const broken=hp<(a===s?.56:.23)
    const courses=broken?9:12
    const tilt=fall*a*.51
    for(let j=0;j<courses;j++){
      const h=.357,bottom=j*h
      const xx=tx+fall*.078*a*j,yy=(bottom+.18)*(1-fall*.82)
      const d=j<2?1.95:1.757
      piece(6,masonry[(j*3+(a===1?1:0))%5],xx,yy,0,d,h+.001,d,tilt,.393)
      if(!drop){
        piece(0,0x645c51,tx+(j%2?.18:-.14),yy,.821,.018,h,.034)
        if(j%3===0)piece(0,0xc0ad8e,tx+.09,yy-.125,.832,.42,.026,.015)
      }
    }
    const ledge=course=>course*.357
    const top=ledge(courses)
    piece(6,masonry[2],tx,.623,0,2.01,.172,2.01,0,.393)
    if(!drop){
      for(const y of [1.32,2.79,3.69]){
        if(y>top-.17)continue
        piece(0,0x1b1b1a,tx,y,.85,.105,.48,.081)
        piece(0,black,tx,y+.076,.851,.31,.069,.077)
        piece(0,masonry[2],tx,y-.25,.868,.26,.079,.153)
      }
      piece(6,masonry[4],tx,top,0,1.93,.19,1.93,0,.393)
      piece(6,masonry[2],tx,top+.128,0,2.065,.117,2.065,0,.393)
      for(let j=0;j<8;j++){
        const angle=j*tau/8
        if(broken&&j%3===0)continue
        const dx=Math.sin(angle),dz=Math.cos(angle)
        piece(0,masonry[1],tx+dx*.811,top-.119,dz*.811,.238,.446,.238,0,angle)
        if(!broken&&(level===1||level===4))continue
        piece(0,masonry[(j+2)%5],tx+dx*.799,top+.387,dz*.799,.398,.44,.391,0,angle)
        piece(0,masonry[2],tx+dx*.799,top+.638,dz*.799,.444,.087,.433,0,angle)
      }
      if(!broken){
        const pole=towerCap(piece,level,tx,top,wind)
        if(pole!==null)standard(tx,pole,-s)
        // The coastal beacon needs the centre of the roof. Fly the
        // blue standard from the western rim, clear of the fire.
        else if(s===1)standard(tx-.858,top+.636,-s)
        // The tall hanging surcoat matches the shields in the front rank.
        piece(0,hide,tx,3.22,.932,.98,.085,.092)
        piece(0,ink,tx,2.42,.911,.82,1.47,.103)
        piece(0,arms?.coat??coat,tx,2.44,.984,.725,1.434,.057)
        if(arms)embroider(piece,arms,tx,2.48,1.035,.49)
        else{
        piece(0,gilt,tx,2.562,1.023,.124,1.17,.029)
        piece(0,gilt,tx,2.764,1.023,.61,.119,.03)
        }
        for(const m of sides)piece(0,brass,tx+m*.336,2.445,1.029,.041,1.432,.031)
      }
    }
    if(broken){
      for(let j=0;j<8;j++)piece(1,masonry[j%6],tx+a*.59*Math.cos(2.4*j),.18+j*.033,.9+Math.sin(j)*.34,.65,.38,.49,j)
    }
  }
  if(hp){
    // The red signal hangs clear of the arch until its rope is shot.
    const age=b.time-u.dropped
    if(u.signal||(!still&&age>=0&&age<.69)){
      const f=u.signal?0:age/.69,y=3.45-3.24*f*f
      const depth=1.36+f*.42
      piece(0,hide,0,y+.54,depth,1.42,.09,.11)
      for(const a of sides)piece(1,brass,a*.75,y+.54,depth,.14)
      for(let j=0;j<7;j++){
        const w=.99-.09*Math.max(0,j-4)
        const z=depth+.04*Math.sin(wind*4-j*.85)+f*j*.12
        piece(0,0x78191c,0,y+.43-j*.155,z,w+.08,.173,.06)
        piece(0,0xdf3024,0,y+.43-j*.155,z+.046,w,.17,.04)
      }
      piece(5,0xffdb79,0,y,depth+.2,.51,.51,.06,Math.PI/4)
      piece(5,0x681b14,0,y,depth+.25,.26,.26,.06,Math.PI/4)
    }
    if(u.quietUntil>b.time&&hp>.5)bar(draw,x,4.16,z+1.35,(u.quietUntil-b.time)/9,gilt,2.4,.106)
    if(u.reloadUntil>b.time&&!u.empty)bar(draw,x,4.14,z+1.35,(u.reloadUntil-b.time)/9,gilt,2.4,.106)
    if(u.silentUntil>b.time)bar(draw,x,4.14,z+1.35,(u.silentUntil-b.time)/6,gilt,2.4,.106)
    const beamY=s<0&&b.stage===1&&b.warning?5.06:4.57
    if(b.marked===u)for(const a of sides){
      piece(5,0x331811,a*.19,beamY+.54,1.14,.58,.21,.08,a*.58)
      piece(5,0xff7846,a*.19,beamY+.54,1.22,.49,.119,.06,a*.58)
    }
    if(hp<1||b.stage!==1||u.reloadUntil>b.time||b.warning){
      bar(draw,x,beamY,z+1.06,hp,meter,2.41,.138)
      for(const a of sides)piece(0,brass,a*1.268,beamY,1.076,.084,.263,.083)
    }
    for(let j=0;j<18*(1-hp);j++){
      const ax=Math.sin(j*19)*2.21
      piece(1,masonry[j%6],ax,.12,1+Math.cos(j)*.34,.249,.227,.335,j)
    }
  }else{
    for(let j=0;j<36;j++){
      const a=j*2.39
      piece(1,masonry[j%6],Math.sin(a)*(1.77+fall),.31+(1-fall)*(2+j%3)+drop*.19,.48+Math.cos(a),.633,.561,.48,a+fall*2)
    }
  }
}

// The axle turns with distance. Chains suspend the oak beam so the iron
// cap swings independently of the carriage during the final downswing.
function batteringRam({draw,b,still},u,p){
 const {x,z}=p
 const box=(c,a,h,l,w,d,q,r=0)=>draw(0,c,x+a,h,z+l,w,d,q,r)
 const wood=0x87512c,oak=0xb17a48,dark=0x402c23,iron=0x34343b
 const phase=still?0:(18-x)/.43
 const exposed=u.forgeRam&&forgeTarget(b)===u&&b.terrain.logs&&b.terrain.ready<=b.time
 const wind=u.impactAt?clamp((b.time-u.windAt)/1.15):0
 const back=wind<.78?smooth(wind/.78):1-1.6*smooth((wind-.78)/.22)
 const shift=still?0:.53*back-.318*(1-smooth((b.time-(u.hit??-1))/.4))
 for(const s of sides){
  const axle=s*.87
  box(dark,axle,.47,0,.19,.18,1.71)
  for(const side of sides){
   const lane=side*.79
   for(let j=0;j<12;j++){
    const a=phase+j*tau/12
    box(j%2?oak:wood,axle+.39*Math.cos(a),.46+.39*Math.sin(a),lane,.12,.246,.15,a)
    box(iron,axle+.455*Math.cos(a),.46+.455*Math.sin(a),lane,.045,.244,.16,a)
    if(j<4)box(wood,axle,.46,lane,.8,.059,.093,a*1.5)
   }
   box(iron,axle,.46,lane,.23,.23,.24,phase)
   box(brass,axle,.46,lane+side*.13,.11,.11,.04,phase)
   if(exposed&&side>0)for(let j=0;j<4;j++){
    const a=phase+j*Math.PI/2
    draw(5,0xffd469,x+axle+.33*Math.cos(a),.46+.33*Math.sin(a),z+1,.094,.28,.05,a)
   }
  }
  box(dark,0,.79,s*.56,2.93,.21,.23)
  for(const a of sides){
   box(wood,a*1.09,1.42,s*.55,.16,1.4,.15)
   box(oak,a*.75,1.79,s*.55,.12,.86,.13,-a*.88)
   box(iron,a*1.09,.92,s*.55,.2,.17,.19)
   box(brass,a*1.09,.92,s*.66,.073,.073,.04)
  }
  box(iron,s*.76+shift*.5,1.78,0,.057,Math.hypot(.72,shift),.064,Math.atan2(shift,.72))
 }
 const lift=shift*shift*.55
 box(wood,shift-.26,1.36+lift,0,3.54,.41,.42)
 for(const a of [-1.76,-.8,.8,1.34])box(iron,shift+a,1.36+lift,0,.14,.49,.5)
 box(steel,shift-2,1.36+lift,0,.46,.58,.55)
 box(iron,shift-2.23,1.36+lift,0,.1,.66,.61)
 for(const s of sides){
  box(dark,0,2.09,s*.56,3.18,.21,.22)
  for(let j=0;j<9;j++){
   const h=2.2+j*.059
   box(j%2?0x71322b:0x90352a,0,h,s*(.84-j*.098),3.29,.108,.146)
  }
  for(const a of [-1.2,0,1.2])box(iron,a,2.34,s*.91,.119,.41,.075)
 }
 box(oak,0,2.77,0,3.44,.14,.16)
 // Two soldiers lean into the rear bar. The near man's arm works the beam
 // when the wheels stop. Both are part of the ram's single hit target.
 box(dark,1.52,1.34,0,.14,.15,1.83)
 for(const lane of [-.54,.56]){
  if(u.released&&lane>0)continue
  const stride=still||!u.moving?0:Math.sin(phase*1.6+lane*3)
  const hip=2.16+shift*.32
  const shoulder=hip-.24+shift*.3
  const bounce=.05*Math.abs(stride)
  const rod=(c,a,h,m,y,l,w)=>box(c,(a+m)/2,(h+y)/2,l,w,Math.hypot(a-m,h-y)+.045,w,-Math.atan2(m-a,y-h))
  for(const leg of sides){
   const foot=hip+.32*leg*stride+.09*leg
   const knee=hip-.14+.16*leg*stride
   const lift=.12*Math.max(0,stride*leg)
   rod(dark,hip,.85+bounce,knee,.54,lane+leg*.11,.17)
   rod(iron,knee,.54,foot,.17+lift,lane+leg*.11,.14)
   box(black,foot-.035,.095+lift,lane+leg*.11,.27,.15,.17)
  }
  rod(0x9e2e24,hip,.85+bounce,shoulder,1.42+bounce,lane,.41)
  box(dark,hip-.037,.92+bounce,lane,.46,.095,.46)
  box(0xe4ac76,shoulder-.06,1.63+bounce,lane,.3,.31,.32)
  box(iron,shoulder-.04,1.81+bounce,lane,.42,.18,.429)
  box(steel,shoulder-.04,1.73+bounce,lane,.48,.071,.48)
  const hand=u.moving?1.52:1.43+shift
  rod(0xc03c26,shoulder,1.39+bounce,hand,1.37,lane+.19,.17)
  box(0xe4ac76,hand,1.37,lane+.19,.155,.19,.156)
 }
 p.crown=2.98-z*.25
}

function fighter({draw,joint,b,t,selected,still,after=0,shot,light,portrait},u,p){
  const {x,z,phase}=p,k=u.type
  const working=k===0&&p.turn!=null&&!portrait&&!b.camp&&!b.pageant
  const yaw=working?-Math.PI*p.turn-(p.bend||0)*(1-2*p.turn)-u.side*(p.door||0)*1.45:0
  const ca=Math.cos(yaw),sa=Math.sin(yaw),s=working?1:p.facing
  const arms=insignia(b,u.side)
  const {coat,silk}=arms||team(u.side),{ink}=team(u.side)
  const axe=u.woodsman,miner=k===0,blade=k===1&&!axe,ranger=k===2,guard=k===3,heavy=k===4
  // Dress the levy by campaign chapter. Keep combat motion independent of kit.
  const stage=b.stage??15,melee=axe||blade||guard||heavy
  const buckler=blade&&stage>=4&&!u.lookout,armored=guard||heavy||(blade&&stage>=7)
  const veteran=blade&&stage>=10
  // Use the deployed company's forge ranks, including in checkpoints and replays.
  const kit=u.side>0?b.perks:null
  const mine=miner?kit?.[0]||0:0
  const armor=miner?0:kit?.[1]||0
  const weapon=miner?0:kit?.[2]||0
  const oldIron=blade&&u.side===1&&stage<3&&!weapon
  const cuttingEdge=oldIron?0xa89880:weapon?0xf9f3dd:silver
  const style=Math.round(phase/2.39)%4
  const hair=axe?0x9b3b14:[0x3c2119,0x94421e,0x281e1a,0x784121][style]
  const f=(u.marshal?1.35:u.boss?1.23:axe?1.145:heavy?1.117:guard?1.058:miner?.962:1)*(1+.018*Math.sin(phase*4))
  // The simulation stops at the result. Finish the stroke on a separate
  // clock, then let the cheer spread across the line in uneven beats.
  const end=b.result?(still?1:after):0
  const settle=smooth(end/.33)
  const beat=end-.15-.18*(.5+.5*Math.sin(phase*1.7))
  const won=b.result===u.side
  const awarded=b.celebrateAt!=null&&u===b.selected?b.time-b.celebrateAt:0
  const cheer=won?smooth(beat/.3):awarded&&!still?smooth((awarded-.18)/.32)*(1-smooth((awarded-1.42)/.49)):0
  const slump=won?0:smooth(beat/.52)
  const pump=cheer*(.81+.19*Math.cos((beat-.3)*10+phase*.18))
  const elapsed=b.time+end-(u.hit??-10),wounded=b.time+end-(u.flash??-10)
  const blocked=b.time+end-(u.blocked??-10)
  const parry=(1-smooth((blocked-.055)/.244))*(.82+.18*smooth(blocked/.055))
  // The blade arrives before the shoulder gives. The pelvis follows
  // later and the knee takes the load as the head comes back up.
  // Drive each beat from the recorded hit, including replay seeks.
  const struck=wounded>=0&&wounded<.44&&!still&&!portrait
  const directed=u.contactAt===u.flash&&u.contactSide
  const incoming=directed||u.side
  const force=directed?clamp(u.force??.55):.55
  const impactWeight=struck?(.49+.78*force)*(heavy?.64:guard?.76:1)*(1-.74*parry):0
  const recoil=struck?(.08+.92*smooth(wounded/.067))*(1-smooth((wounded-.073)/.235)):0
  const damage=recoil*impactWeight
  // Workers turn in depth. Project the direction onto their current
  // profile so a returning miner recoils away from the shooter too.
  const localHit=s*ca*incoming,shove=damage*localHit
  const absorb=struck?smooth((wounded-.043)/.112)*(1-smooth((wounded-.165)/.24))*impactWeight:0
  const wince=struck?smooth(wounded/.047)*(1-smooth((wounded-.122)/.11))*impactWeight:0
  const catching=struck&&!heavy&&!guard&&!miner&&u.blocked!==u.flash
  const catchStep=catching?smooth((wounded-.012)/.106)*(1-smooth((wounded-.208)/.18)):0
  const catchSize=catchStep?(.25+.75*force)*(1-p.pace):0
  // Raise and set the weapon, accelerate into the contact tick, then
  // follow through before returning to guard. A heavy head trails the hands.
  const winding=u.impactAt>b.time&&u.windAt<=b.time
  const charge=winding?clamp((b.time-u.windAt)/(u.impactAt-u.windAt)):0
  const aimed=b.selected===u&&(b.aim||(shot?.bow===u&&shot))
  const bound=u.charge!=null
  const driven=b.time+end-(u.directAt??-10)
  const thrown=guard&&driven>=0&&driven<.52
  const release=u.overhead?.84:axe?.67:heavy?.48:guard?.54:.42
  const drive=clamp((charge-release)/(1-release))
  const cut=drive*drive*(2-drive)
  const anticipation=smooth(charge/(u.overhead?.42:release))
  const finish=bound?1-smooth(Math.abs(u.charge-u.x)/1.44):0
  // A led swordsman signals Cleave range by drawing back his blade.
  // Relax as the target moves away, and hand off to the real strike.
  let poised=0
  if(blade&&b.stage===1&&u===selected&&!aimed&&!bound&&!u.moving&&!b.result&&
     b.time>=b.skillReady&&elapsed>.34&&!still){
    const enemy=b.marked||b.units.find(v=>v.side<0&&v.hp>0&&Math.abs(v.x-u.x)<4.4)
    if(enemy)poised=.76*smooth((4.4-Math.abs(enemy.x-u.x))/1.45)
  }
  const readyCut=poised*(1-cut)
  const wind=(1-settle)*(bound?1-finish:aimed?1:Math.max(anticipation,poised)*(1-cut))
  const special=u.special>6.48
  const follow=heavy?.155:guard?.1:.095
  const recover=heavy?.69:guard?.45:.38
  // A timed guard arrests the cut. Rock the shoulder back as the caught
  // weapon rebounds, with a shorter recovery for the lighter sword.
  const caught=u.deflectedAt!=null&&u.deflectedAt===u.hit&&!winding&&!aimed
  const stop=caught?1-smooth((elapsed-.025)/.115):0
  const rebound=caught&&!still?smooth((elapsed-.022)/.132)*(1-smooth((elapsed-.19)/(heavy?.42:.27))):0
  const hit=(caught?.63*stop:1)*(1-settle)*(bound?finish:aimed?0:winding?cut:1-smooth((elapsed-follow)/(recover-follow)))
  const sweep=caught||winding||bound||aimed?0:hit*smooth(elapsed/follow)
  // Catch the sword high, then extend the wrist into the counter.
  const counter=blade&&driven<.32&&(u.directAt===u.thrustAt||u.counterUntil!=null&&u.directAt===u.blocked)
  // A manual thrust lands on the input tick. Keep the high catch for a parry.
  const manual=counter&&u.directAt===u.thrustAt
  const thrust=counter?(manual?1:smooth((driven-.028)/.096))*(1-smooth((driven-.15)/.17)):0
  if(manual&&p.thrustAt!==u.thrustAt){
    const target=b.units.find(v=>v.piercedAt===u.thrustAt&&v.side!==u.side)
    p.thrustGap=target?Math.abs(actorPosition(target).x-x):p.reach
    p.thrustAt=u.thrustAt
  }
  const extension=manual?clamp(((p.thrustGap??1.3)-1.76)/.55,-.77,1)*thrust:0
  const reverse=blade&&!poised&&u.swing%3===2&&!special&&!aimed&&!counter
  const stab=blade&&!poised&&(u.swing%3===0&&!special||aimed||bound||driven<.4)
  // After a successful counter the Marshal buckles and uses his hammer
  // as a prop. blocked and hit coincide only on his repelled overhead.
  const stagger=u.staggerUntil>0?smooth((b.time-u.staggerUntil+2.35)/.2)*(1-smooth((b.time-u.staggerUntil+.42)/.42)):u.marshal&&u.blocked!=null&&u.hit===u.blocked?
    smooth(blocked/.27)*(1-smooth((blocked-2.36)/.64)):0
  const bash=guard&&special&&!thrown?hit:0
  const sling=guard&&aimed?1:thrown?1-smooth(driven/.29):0
  const effort=melee?hit*(1-.45*p.brace):0
  const skin=phase%3<1?0xd39161:0xffbc83,hand=armored?iron:skin
  const plated=u.abbeyKnight&&!u.staggerUntil
  const plate=plated?gilt:u.boss?brass:heavy?0x919ba7:steel,trim=u.boss||armor>=2?gilt:edge,cloth=blade||ranger?silk:coat
  const {gait}=p,pace=p.pace*(1-settle),brace=p.brace*(1-settle)
  const step=Math.cos(tau*gait)*pace
  const breath=Math.sin(t*3.1+phase)
  // Shift weight and check the edge between orders. Keep the gesture out
  // of the windup, contact, and recovery so it cannot mimic an attack.
  const free=!b.pageant&&!still&&!portrait&&!b.camp&&!b.result&&u.side===1&&!u.lookout&&!u.caller&&
    !winding&&!bound&&!aimed&&!awarded&&elapsed>.58&&wounded>.45&&blocked>.38&&driven>.58
  const rest=free&&(blade||ranger)?p.quiet*p.rest*(1-pace)*(1-p.ready):0
  // The field clock still runs before the first order. Stagger the
  // inspections by file, including the first levy waiting by the mine.
  const check=(t+phase*1.41)%(7.8+.77*Math.sin(phase*1.37))
  const attending=u!==selected&&!b.warning&&!b.fitting&&!b.rehearsing
  const inspect=blade&&attending?rest*smooth((check-2)/.59)*(1-smooth((check-3.15)/.55)):0
  // Run two fingers up the string, feel its tension, then return to
  // the nocking point. Keep the bow low so this cannot read as a shot.
  const watch=(t+phase*1.87)%(8.9+1.06*Math.sin(phase*.69))
  const checking=ranger&&attending&&!u.warden?rest*(1-(p.crouch||0)):0
  const stringCheck=checking*smooth((watch-.96)/.57)*(1-smooth((watch-2.06)/.66))
  const pinch=stringCheck*smooth((watch-1.49)/.23)*(1-smooth((watch-1.81)/.26))
  const glance=checking*smooth((watch-.72)/.28)*(1-smooth((watch-2.18)/.5))
  const survey=working&&miner&&free&&attending&&!u.load&&!u.moving&&b.time<.22?
    p.quiet*p.rest*(1-smooth(b.time/.22))*smooth((check-3.2)/.54)*(1-smooth((check-4.88)/.56)):0
  const ease=(rest-inspect)*(.86+.14*Math.sin(b.time*1.8+phase))
  const advanceAge=b.time-p.advanceAt
  const rally=free&&blade?p.quiet*smooth(advanceAge/.19)*(1-smooth((advanceAge-.29)/.34))*(1-p.ready):0
  // Once safe, the miner turns to the archer and tips his cap.
  // In camp the miner tips his cap, then the swordsman raises his blade
  // to the standard. Map portraits and field poses keep their own clocks.
  const camp=b.camp&&!portrait&&!still?t%12:-1
  const reply=blade?smooth((camp-2.24)/.52)*(1-smooth((camp-3.68)/.65)):0
  const thanks=miner&&camp>=0?camp-1:still||u.saluteAt==null?-1:b.time-u.saluteAt
  const salute=smooth((thanks-.23)/.33)*(1-smooth((thanks-1.22)/.4))
  const nodDown=reply*.35+smooth((thanks-.53)/.28)*(1-smooth((thanks-.89)/.32))
  const pitX=u.side<0?b.bases?.[1]?.mineX??16:b.mineX??-16
  const mining=miner&&!u.moving&&!u.load&&Math.abs(u.x-pitX)<.8
  // The pick reaches the vein just as the load changes. Keep its
  // follow-through on the first steps away from the seam.
  const swing=u.digAt!=null&&!u.load?(b.time-u.digAt)/.4:-1
  const haul=u.load?b.time-(p.liftAt??-10):Infinity
  const cd=Math.max(0,u.cd||0)
  const recovery=smooth(haul/.24)
  // A fresh recruit arrives with no cooldown. Start his first swing
  // on the final stride instead of dropping the pick from rest in one tick.
  const approach=working&&u.moving&&!u.load&&p.facing===u.side&&u.side*(pitX+u.z*.32-u.x)>0
  const eta=approach?Math.abs(pitX+u.z*.32-u.x)/2.8:0
  const blow=swing>=0?swing:(mining||approach)&&b.time>0?1-Math.max(cd,eta)/.46:0
  const raisedPick=smooth(blow/.36)*(1-smooth((blow-.36)/.47))*(1-settle)
  const dig=(1-settle)*(u.load?1-recovery:smooth((blow-.36)/.6))
  const distance=clamp((p.reach??u.range??0)/f-(guard?1.8:heavy?2.1:1.3),-.22,.35)
  const shift=melee?hit*(.133+.16*distance)-wind*.089-.085*parry-.13*stagger:0
  const cleave=blade&&u.cutAt!=null&&u.hit===u.cutAt&&!winding&&!aimed&&b.stage===1
  const passStep=p.reserve&&blade?clamp(((p.reach??1.3)-1.51)/.68)*hit:0
  const strideOut=passStep|| (cleave?clamp(((p.reach??1.7)-1.65)/1.3)*hit:Math.max(0,extension))
  // Short weapons catch close to the body. A spearman also slides the
  // shaft back through his grip, keeping the point on the guard.
  const rock=stop*(heavy?0:guard?.31:axe?.26:.29)+rebound*.12
  const hipX=shift-rock*.51-.101*absorb*localHit+(cleave?.36:.18)*strideOut
  const lunge=hit*(guard?.148:heavy?.193:ranger?.012:.133)*(special?1.22:1)
  // An arrow whistles over the practice guard and he ducks too late.
  const pass=still||u.duckAt==null?-2:b.time-u.duckAt
  const duck=smooth((pass+.095)/.144)*(1-smooth((pass-.13)/.34))
  const crouch=ranger?p.crouch||0:duck
  // Distinct resting silhouettes that give way to the same contact poses.
  const atEase=(1-pace)*(1-clamp(Math.max(wind,hit,stagger,slump,cheer,dig,salute,p.ready)))
  const levy=blade&&!armored
  const banking=working&&u.load&&!still&&u.side*u.x<-18.5
  const unload=banking?depositProgress(u):0
  const tipPack=Math.sin(Math.PI*unload)
  const catchLoad=working&&u.load&&!still?Math.sin(Math.PI*clamp((haul-.38)/.23)):0
  const weightShift=working&&u.load&&!still?smooth(haul/.42)*(1-smooth(unload)):0
  const posture=.09*weightShift+.22*tipPack+.083*catchLoad+.084*stringCheck+.07*survey+atEase*(miner?.066:levy?.048:ranger?-.057:0)
  const torso=posture-rock*.49-.191*rebound-.112*stop+.079*inspect-.064*ease-.11*rally+.26*slump-.084*pump+.21*duck+nodDown*.18+(u.passUntil>b.time&&u.moving?.15:0)+.22*stagger+(bound?.109:0)+pace*(heavy?.134:.097)+dig*.34+lunge-wind*(guard?.055:ranger?.036:.131)+.156*strideOut-shove*.221-.046*parry+(miner?.079:0)
  const lean=hipX+torso
  const bob=-.095*catchLoad-.065*tipPack-.036*weightShift+(miner?-.107:ranger?.047:levy?-.038:0)*atEase+.075*pump-.21*slump-.32*crouch-.13*nodDown-.339*stagger-.075*brace+.017*breath-.059*Math.cos(2*tau*gait)*pace-.183*dig-.094*hit-.119*absorb-(heavy?.117:.046)*wind-.064*parry
  const shoulder=1.575+bob,hips=.978+bob*.63-.12*crouch,headX=-(ranger?.125*wind:0)+.107*slump+.051+lean-.084*shove,headY=1.982-.116*slump+bob-.042*damage-.068*stagger
  const heft=miner?1.26:ranger?.93:axe?1.24:heavy?1.27:guard?1.115:1
  const chosen=!b.result&&u===selected
  const log=!still&&u.side===1?logPosition(b):null
  const hop=blade&&won&&u.hp>u.max*.25?clamp((beat-.14)/.46):0
  const jump=(p.lift||0)+1.24*hop*(1-hop)+(log==null?0:.82*Math.max(0,1-((x-log)/1.88)**2))
  // The head moves independently when drawing, crouching or recoiling.
  p.headX=x+ca*s*headX*f
  p.headY=headY*f+jump
  // Let the entire figure pass into shadow before the wall clips the boots.
  const shade=p.door?Math.round(smooth((p.door-.46)/.54)*8):0
  function part(i,c,a,y,l,w,h=w,d=w,r=0,turn=0){
    if(shade){
      const blend=(v,n)=>((v&255)*(8-shade)+n*shade)>>3
      c=(blend(c>>16,21)<<16)|(blend(c>>8,21)<<8)|blend(c,28)
    }
    draw(i,c,x+(ca*s*a+sa*l)*f,y*f+(i===5?0:jump),z+(ca*l-sa*s*a)*f,w*f,h*f,d*f,r*s,turn*s+yaw)
  }
  function link(i,c,a,y,ax,ay,l,w,d=w){
    part(i,c,(a+ax)/2,(y+ay)/2,l,w,Math.hypot(ax-a,ay-y)+.018,d,-Math.atan2(ax-a,ay-y))
  }
  if(chosen){
    for(let i=0;i<16;i++){
      const angle=i*tau/16
      part(5,blade&&b.passReady>b.time&&i/16<(b.passReady-b.time)/6?0x58402c:i%2?0xffe798:brass,.775*Math.sin(angle),.066,.775*Math.cos(angle),.31,.048,.095,0,angle)
    }

  }
  // Mark the rigid parts in the pose retained by the field renderer.
  // Local joint coordinates include the current profile and facing.
  joint?.('pelvis',ca*s*hipX*f,hips*f+jump,f,p.facing)
  joint?.('neck',p.headX-x,p.headY)
  // The supporting boot moves back by the distance travelled. The other rolls
  // onto the toe, swings forward, then sets the heel before taking weight.
  for(const a of sides){
    const cycle=(gait+(a>0?0:.5))%1
    const swing=clamp((cycle-.5)*2)
    const length=.25*p.stride/f
    const travel=cycle<.5?1-4*cycle:2*smooth(swing)-1
    // Plant the leading foot on contact and roll the rear boot onto its toe.
    const weight=(1-pace)*(a===1?.147*effort:(ranger?0:.075*wind)+.093*stagger)
    // Scale the distance, not the step phase. Even a light cut has
    // to leave the catching boot flat from heel strike to toe off.
    const catchFoot=a===-s*incoming?catchSize:0
    const ankle=a*.184*catchFoot*catchStep+(a===1?.26*strideOut:0)+a*.22*crouch+length*travel*pace+(1-pace)*a*(.176+(1-p.ready)*(miner?.085:ranger?.107:levy?.124:0)+.104*p.ready+.06*brace)+a*weight
    const lift=.074*catchFoot*Math.sin(Math.PI*catchStep)+(heavy?.158:.219)*Math.sin(Math.PI*swing)*pace+
      (1-pace)*(a===1?.062*Math.sin(effort*Math.PI):.042*effort)
    const ay=.105+lift
    const tilt=-.45*Math.sin(tau*swing)*pace-(a===-1?.255*effort:0)
    // Solve the bent knee in profile, retaining the outward-facing poleyn.
    const dy=hips-ay,span=Math.max(.01,Math.hypot(ankle-hipX,dy))
    const bend=Math.sqrt(Math.max(.001,.476*.476-span*span*.25))/span
    const knee=.5*(ankle+hipX)+dy*bend,ky=(hips+ay)*.5+(ankle-hipX)*bend
    const lane=a*.109
    joint?.(a<0?'rear':'front',(ca*s*knee+sa*lane)*f,ky*f+jump)
    link(6,armored?iron:hide,hipX,hips,knee,ky,lane,.183)
    joint?.(a<0?'shin0':'shin1',(ca*s*ankle+sa*lane)*f,ay*f+jump)
    link(6,armored?plate:hide,knee,ky,ankle,ay,lane,.148)
    part(1,armored?trim:hide,knee,ky,lane+.033,.177,.198,.188)
    joint?.(a<0?'boot0':'boot1',tilt*s)
    part(0,black,ankle+.066,ay-.061,lane,.357,.076,.209,tilt)
    part(1,armored?iron:hide,ankle+.082,ay+.009,lane,.382,.185,.217,tilt-.105)
    part(1,armored?plate:0x78462a,ankle+.177,ay-.003+tilt*.138,lane,.189,.137,.226,tilt-.092)
    joint?.(a<0?'trim0':'trim1')
    if(!armored)link(6,0x744126,ankle,ay,ankle+.38*(knee-ankle),ay+.38*(ky-ay),lane,.182)
    if(armored)link(6,trim,knee+.027,ky-.09,ankle+.026,ay+.064,.08+lane,.035)
  }
  joint?.('body')
  // Split mantle panels. The lower folds lag behind the upper section when
  // charging, falling back or recoiling from a heavy blow.
  if(guard||heavy||ranger||veteran){
    const hem=heavy?.383:ranger?.751:.576
    const billow=(bound?.356:.238)*pace+.137*hit+.101*sweep+.051*wind-.088*damage
    for(const a of sides){
      const offset=.055*Math.sin(t*3.8+phase+a)
      const mid=-.286-billow+offset+lean*.19
      const end=mid-.08-billow+offset
      const bottom=hem-.32*crouch+.094*step+billow*.36
      const depth=a*.139-.073
      link(0,a>0?cloth:ink,lean-.168,shoulder,mid,1.14+bob,depth,.132,.307)
      link(0,a>0?silk:cloth,mid,1.14+bob,end,bottom,depth,.138,.321)
      part(0,heavy?gilt:brass,end,bottom,depth,.153,.053,.324)
      if(heavy){
        link(6,brass,lean-.181,shoulder,mid,1.14+bob,depth+.154,.033)
        link(6,gilt,mid,1.14+bob,end,bottom,depth+.163,.033)
      }
    }
  }
  const leather=miner?u.side<0?0xb73729:0x825432:cloth
  part(6,leather,hipX+.007,hips+.026,0,.412*heft,.345,.479*heft,0,.395)
  part(6,armored?iron:leather,hipX+.004,hips-.125,0,.445*heft,.134,.488*heft,0,.395)
  if(!armored&&!miner)part(6,coat,hipX+.004,hips-.145,0,.498,.121,.546,0,.395)
  part(6,armored?plate:leather,hipX+torso*.54,1.372+bob,0,.409*heft,.576,.478*heft,-torso*1.5,.394)
  part(1,armored?plate:leather,lean+.031,shoulder-.083,0,.475*heft,.491,.55*heft)
  if(armored){
    part(0,cloth,hipX+torso*.63,shoulder-.232,.25*heft,.291,.487,.062,-torso)
    if(u.side<0&&arms){
      // A single bright chevron reads better than a tiny coat of arms.
      for(const dir of sides)part(0,arms.metal,hipX+torso*.63+.06*dir,shoulder-.22,.292*heft,.17,.073,.021,-dir*.71-torso)
    }else{
      part(0,gilt,hipX+torso*.63,shoulder-.232,.292*heft,.053,.425,.021,-torso)
      part(0,gilt,hipX+torso*.63,shoulder-.169,.293*heft,.23,.053,.019)
    }
  }
  if(heavy||guard){
    // Split tabard, with a central fold and a brass-bound lower seam.
    for(const flank of sides){
      const centre=hipX+.121*flank
      const hemX=centre+flank*(.051+.048*pace)+.064*step
      link(0,flank===1?silk:coat,centre,hips+.099,hemX,hips-.269,.274,.235,.059)
      part(6,brass,hemX,hips-.269,.285,.044,.221,.067,Math.PI*.5)
    }
  }
  part(6,hide,hipX,hips+.134,0,.503*heft,.104,.556*heft,0,.393)
  part(0,brass,hipX+.114,hips+.134,.24*heft,.109,.089,.056)
  part(6,armored?iron:skin,lean,shoulder+.143,0,.202,.24,.218)
  part(6,cloth,lean,shoulder+.125,0,.425*heft,.102,.452*heft,0,.39)
  if(armor>=2){
    part(6,armor===3?gilt:steel,lean,shoulder+.161,0,.512*heft,.103,.524*heft,0,.39)
    if(armor===3)part(6,brass,hipX+.004,hips-.15,0,.516*heft,.084,.524*heft,0,.39)
  }
  if(heavy||guard){
    // A broad shadowed eye slit survives even at phone size.
    part(6,iron,headX,headY-.034,0,.465,.445,.475,0,.393)
    part(1,plate,headX-.01,headY+.095,0,.575,.546,.562)
    part(0,0x161923,headX+.137,headY+.005,.194,.368,.116,.153,.063)
    part(1,plate,headX+.156,headY-.126,.019,.352,.242,.459,.14)
    part(6,trim,headX,headY+.102,0,.584,.068,.578,0,.393)
    part(1,brass,headX-.079,headY+.004,.241,.096)
    if(guard){
      // A dyed band above the kettle brim remains visible over a raised shield.
      part(6,silk,headX-.017,headY+.193,0,.605,.132,.608,0,.39)
      part(6,iron,headX-.021,headY+.072,0,.82,.098,.741,-.032,.39)
      part(6,trim,headX-.021,headY+.115,0,.811,.054,.737,-.032,.39)
    }
    if(heavy){
      // Raised visor ridge, brass edge and a forward-projecting bevor.
      part(1,plate,headX+.211,headY-.108,.086,.395,.208,.387,.26)
      part(0,brass,headX+.179,headY+.079,.225,.429,.053,.074,.08)
      for(let vent=0;vent<3;vent++)part(0,iron,headX+.125+.064*vent,headY-.112+.012*vent,.279,.032,.087,.024,.16)
      // High gorget and the trailing horsehair crest of a household knight.
      part(6,plate,lean-.013,shoulder+.122,0,.494,.119,.505,0,.39)
      part(6,brass,lean-.014,shoulder+.178,0,.514,.035,.512,0,.39)
      if(!u.boss){
        const plumeY=headY+.362
        const lag=.061*Math.sin(t*4.4+phase)+.12*pace+.14*sweep-.09*damage
        part(6,brass,headX-.027,plumeY-.053,0,.155,.156,.155)
        link(1,silk,headX+.038,plumeY-.042,headX-.311,plumeY+.173,.016,.224)
        link(1,silk,headX-.21,plumeY+.15,headX-.55,plumeY+.062+lag,.017,.222)
        link(1,coat,headX-.473,plumeY+.094+lag,headX-.744,plumeY-.184+lag,.017,.164)
        link(1,ink,headX-.682,plumeY-.119+lag,headX-.749,plumeY-.297+lag,.017,.099)
      }
    }
    if(u.boss){
      part(6,bronze,headX-.049,headY+.352,0,.087,.19,.082)
      for(let j=0;j<3;j++){
        const py=headY+.438+j*.067,dx=headX-.049
        const lag=.057*Math.sin(t*5+phase+j*.58)
        link(1,j===2?gilt:coat,dx,py-.079,dx-.239,py+.109,-j*.032,.16)
        link(1,j===2?gilt:silk,dx-.226,py+.088,dx-.51,py+.045+lag,-j*.032,.154)
        link(1,j===2?gilt:coat,dx-.456,py+.061+lag,dx-.604,py-.18+lag,-j*.032,.127)
      }
    }
  }else{
    // Exaggerated profiles. The jaw, nose and brow face the opposing line.
    // Pivot head, cap and expression together around the neck. The
    // eyes lead the hand down, then follow it up the bowstring.
    const pitch=-.16*inspect-.33*glance+.22*stringCheck-.29*survey+.195*wince*localHit-.108*absorb
    const cosine=Math.cos(pitch),sine=Math.sin(pitch)
    const nod=-.071*inspect-.048*glance-.053*survey+.042*rally+.024*step+.016*breath+.055*wind-.032*hit
    const cx=headX,cy=headY+nod
    const beard=axe||miner||!ranger&&(style===1||style===3)
    // Keep eyes legible at landscape height. Scale the head about
    // the collar without moving the hands, the quiver or the backpack.
    function face(i,c,a,y,l,w,h=w,d=w,r=0,turn=0){
      const size=armored?1.18:miner?1.21:1.27
      if(pitch){
        const x=a-cx,v=y-cy+.23
        a=cx+x*cosine-v*sine
        y=cy-.23+x*sine+v*cosine
        r+=pitch
      }
      part(i,c,cx+(a-cx)*size,cy+(y-cy+.23)*size-.23,l*size,w*size,h*size,d*size,r,turn)
      // A turning miner has two cheeks. Keep both eyes visible head-on.
      if(working&&l>.1&&ca<.78)
        part(i,c,cx+(a-cx)*size,cy+(y-cy+.23)*size-.23,-l*size,w*size,h*size,d*size,r,-turn)
    }
    face(1,skin,cx,cy,0,.496,.546,.489)
    face(1,miner?0xe19060:skin,cx+.228,cy-.024,.09,miner?.198:.154,miner?.157:.128,.145)
    face(1,beard?hair:skin,cx+.05,cy-.159,.018,.391,beard?.306:.215,.414,.16)
    // Equipment previews hold their pose indefinitely, including at t=0.
    const blink=!still&&!b.fitting&&(wince>.36||((t+1.2+phase*1.7)%4.13<.106&&wind<.12))
    // A light crescent stays behind the pupil as the brow tilts on the draw.
    const gaze=wind*.018-.021*slump-.029*glance+.016*stringCheck-.024*survey-.012*inspect
    face(1,0xfff0cc,cx+.136,cy+.003+gaze,.227,.153,blink?.018:.135,.057)
    face(1,0x21181a,cx+.167,cy+.005+gaze,.257,blink?.141:.093,blink?.029:.116,.048,-.066)
    face(1,0xdc8457,cx+.041,cy-.061,.236,.093,.055,.035)
    if(miner){
      // A sweep of whiskers lifts when the worker tips his cap.
      face(1,hair,cx+.167,cy-.117,.19,.218,.088,.096,.29+.35*salute)
      face(1,hair,cx+.263,cy-.102,.103,.119,.079,.102,-.46)
    }else if(!beard){
      face(0,0x52291f,cx+.194,cy-.106-.014*wince,.156,.109+.035*wince,cheer>.2?.064:.031+.071*wince,.12,.12+cheer*.22-.34*wince-(ranger?.47*atEase:0))
    }
    const arch=atEase*(miner?.46:ranger?.39:0)
    face(0,0x381e19,cx+.139,cy+.093+gaze+.045*cheer+.051*arch-.03*wince,.254,.178,.057,.058,arch-.26-wind*.25+.28*cheer-.38*wince)
    face(1,miner?hide:ranger?ink:hair,cx-.139,cy+.046,-.024,.329,.474,.497)
    face(1,skin,cx-.086,cy-.027,.234,.119,.149,.092)
    if(miner){
      const tip=salute*.31
      if(salute>0)face(1,hair,cx-.032,cy+.17,0,.47,.216,.44)
      face(1,u.side<0?0xe34d33:0xe3c691,cx-.055-.08*tip,cy+.211+.32*tip,0,.579,.288,.527,.113+tip)
      face(6,coat,cx-.023,cy+.16+.32*tip,0,.59,.109,.568,tip)
      face(6,0xb78850,cx+.035-.08*tip,cy+.113+.32*tip,0,.769,.06,.684,tip,.39)
      part(0,oak,-.227+lean*.53,shoulder-.128,-.036,.315,.478,.4,.166)
      for(const j of sides)part(0,bronze,-.227+lean*.53,shoulder-.141+j*.153,-.036,.35,.049,.427,.166)
      if(mine){
        const pack=-.227+lean*.53
        part(0,mine===3?brass:steel,pack-.121,shoulder-.083,.025,.173,.591,.521,.166)
        part(0,coat,pack-.117,shoulder-.075,.047,.193,.279,.528,.166)
        if(mine>=2)part(1,gilt,pack-.101,shoulder-.059,.309,.116)
        if(mine===3){
          const lamp=pack-.215
          part(6,bronze,lamp,shoulder+.324,0,.28,.348,.28)
          part(6,0xffda83,lamp,shoulder+.321,0,.304,.215,.304)
          for(const d of sides)part(0,hide,lamp+.111*d,shoulder+.321,.099,.037,.264,.039)
          part(6,iron,lamp,shoulder+.493,0,.344,.076,.333)
          part(1,brass,lamp,shoulder+.555,0,.119,.133,.066)
        }
      }
      if(u.load){
        const packed=-.31+lean*.53
        const drop=unload
        const goldX=packed+(21.42+u.side*x-packed)*drop
        const goldY=shoulder+.185+1.65*4*drop*(1-drop)-.93*drop
        // Fragments travel in world space so the turning pack catches
        // them without dragging the takeoff point along with the miner.
        const flight=working&&!still&&p.chipX!=null?clamp(haul/.46):1
        const size=(u.rich?.371:.277)*(.46+.54*smooth(flight))*(1-drop*.44)
        function nugget(color,a,y,l,w,h=w){
          const destX=x+(ca*s*a+sa*l)*f,destZ=z+(ca*l-sa*s*a)*f-(z+1.44)*drop*drop
          const t=flight
          // Keep the initial horizontal velocity independent of the yaw.
          const arcX=t===1?destX:p.chipX-u.side*2.08*t
          draw(1,color,arcX+(destX-arcX)*smooth((t-.52)/.48),
            .49*(1-t)+(y*f+jump)*t+1.77*4*t*(1-t),
            t===1?destZ:p.chipZ+(destZ-p.chipZ)*t,w*f,h*f,w*f,0,yaw)
        }
        for(const a of sides)nugget(a===1?0xffab13:0xffd24b,goldX+a*.111,goldY,.078*a,size,size*.84)
        nugget(0xffcb38,goldX-.091,goldY+.42*size,0,size,size*.89)
        nugget(0xfff5ac,goldX-.095,goldY+.62*size,ca*.39*size,size*.45)
      }
    }else if(ranger){
      // Folded wool cap and a pale goose feather. The feather bends
      // backwards as the bow comes up and springs back on release.
      face(1,cloth,cx-.127,cy+.213,0,.68,.362,.58,.19)
      face(6,coat,cx-.058,cy+.139,0,.652,.099,.612,.048,.39)
      const flex=still?0:.042*Math.sin(5.6*t+phase)-.091*pace-.082*wind+.062*hit
      const gilded=u.side===1&&(b.feather||b.bases?.[0]?.feather)
      if(gilded){
        face(1,0xd48116,cx-.353,cy+.357+flex*.5,.182,.194,.68,.104,1.18-flex)
        face(1,0xffc333,cx-.336,cy+.422+flex*.5,.211,.183,.614,.095,.8-flex)
        face(0,0xfff3a5,cx-.327,cy+.401+flex*.5,.26,.033,.51,.03,.8-flex)
      }else face(1,0xffedbe,cx-.322,cy+.376+flex*.5,.202,.133,.505,.086,.91-flex)
      face(1,brass,cx-.164,cy+.207,.294,.117)
      part(6,hide,lean-.359,shoulder-.083,-.255,.217,.742,.234,.492)
      for(let i=0;i<3;i++)part(0,0xffe6ad,lean-.531-i*.085,shoulder+.351+i*.027,-.23,.061,.345,.056,.344+i*.119)
    }else if(armored||u.gateGuard){
      // Iron skullcaps leave the footmen's faces visible among the spears.
      face(1,plate,cx-.046,cy+.153,0,.591,.454,.586)
      face(6,silk,cx-.037,cy+.216,0,.626,.124,.612,0,.39)
      face(6,stage>=13?gilt:trim,cx-.019,cy+.137,0,.628,.055,.614,0,.39)
      face(1,plate,cx-.177,cy-.024,.184,.236,.319,.19,.28)
    }else{
      face(1,hair,cx-.041,cy+.198,0,.558,.293,.534)
      face(1,hair,cx+.108,cy+.233,0,.339,style===2?.324:.201,.445,.34)
      if(levy){
        // Wind catches the forelock on a run.
        face(1,hair,cx+.125,cy+.295+.027*pace,.105,.264,.111,.196,.62+.22*pace)
        face(1,hair,cx-.043,cy+.114,.193,.142,.197,.137,.46)
      }
      if(blade&&!buckler&&!(u.caller&&!b.daily)){
        // A loose neckerchief lets the first levy wear company colours
        // before they can afford chain or a shield.
        const tail=still?0:.05*Math.sin(t*5+phase)+.15*pace+.096*hit
        part(6,coat,lean-.016,shoulder+.128,0,.518,.147,.497,.07)
        link(0,silk,lean-.163,shoulder+.158,lean-.424,shoulder+.087+tail,.071,.138,.119)
        link(0,coat,lean-.403,shoulder+.088+tail,lean-.641,shoulder+.007+tail*1.35,.065,.107,.117)
      }
      if(axe){
        face(1,hair,cx+.106,cy-.267,0,.4,.373,.459,.27)
        face(6,silk,cx-.035,cy+.154,0,.64,.116,.61)
        link(0,silk,cx-.27,cy+.153,cx-.567,cy+.08+.065*step,.06,.12)
      }
      if(buckler){
        face(6,cloth,cx-.031,cy+.143,0,.602,.103,.58,-.058,.39)
        link(0,coat,cx-.244,cy+.146,cx-.497,cy+.078+.045*step,.06,.091)
      }
    }
  }
  // Paired grips on long tools, high string hand for a longbow draw.
  // Will carries the horn at his hip and lifts it to answer the rescue.
  const horn=(u.caller||u.lookout)&&!b.daily
  const age=horn&&u.callAt!=null&&!still?b.time-u.callAt:-1
  const call=smooth(age/.24)*(1-smooth((age-1.23)/.33))
  const lift=call*(1-wind)*(1-hit)+.5*duck
  const extend=guard?.16:heavy?.062:stab?.216:.115
  const reach=extend+.21*distance+(cleave?.23*strideOut:.25*passStep)
  const overhead=heavy&&(u.overhead||u.rushing)?wind:0
  let gx=-.74*readyCut+.263*raisedPick-(heavy?.09:.255)*stop-.114*rebound+.187*rally+.183*inspect-.118*ease+(blade?.098:.024)*pump+.18*lift+.427+.054*thrust+.31*Math.min(0,extension)+lean+(guard?.069:0)+reach*hit-.192*wind-.076*step-.058*sweep-.21*overhead-.398*wind*sling-.308*bash
  let gy=.22*readyCut+.726*raisedPick+.415*rebound+.646*rally+.32*inspect-.175*ease+.493*reply+(heavy||axe||miner?.73:.90)*pump-.153*slump-.25*lift+1.169+.008*thrust+bob+wind*(heavy?.746:guard?.043:reverse?-.117:stab?.103:.594)+.149*hit+.046*step+(reverse?.198:-.098)*sweep+.342*parry+.68*sling+.23*overhead+.358*stagger
  let grip=miner?.56+.12*atEase-.44*raisedPick+1.42*dig:
    counter?.69+.87*thrust:blade?1.57*lift+.429+1.068*hit+(reverse?-.737:stab?.04:.58)*sweep+(reverse?1.893:stab?.882:-1.19)*wind+.125*step-.414*parry:
    guard?.557+.18*p.ready+brace*.43*(1-hit)*(1-sling)-.162*wind+hit*(.977-.18*p.ready)+.04*step-.821*bash+sling*wind*(.965-.18*p.ready):
    (.518+1.028*hit+.655*sweep-1.42*wind+.092*step-.736*parry)*(1-stagger)+2.498*stagger

  // The simulation resolves the .17 s sword windup on its sixth tick.
  // Lead with the elbow, keeping the wrist cocked until contact instead
  // of burying the point one frame before the hit. Long steel needs a
  // shorter reach in close quarters. Keep both sword lengths rigid.
  if(blade&&!still&&!poised&&!aimed&&!bound&&!caught&&!counter&&!cleave&&!special&&
      u.swing&&(winding||elapsed<recover&&u.directAt!==u.hit)){
    const gap=(p.reach??1.35)/f
    const extended=stab?.91:.81
    const fold=clamp((oldIron?.925:1.146)+extended-gap-.21,0,stab?.49:.38)
    if(winding){
      const progress=clamp((b.time-u.windAt)/.2)
      const lift=smooth(progress/.39)
      const strike=Math.pow(clamp((progress-.39)/.61),reverse||stab?2.45:1.78)
      const x0=reverse?-.25:stab?-.27:.10
      const y0=reverse?1.02:stab?1.25:1.77
      const held=reverse?2.16:stab?1.24:-.43
      gx+=(x0+(extended-fold-x0)*strike-gx)*lift
      gy+=(y0+(1.24-y0)*strike-gy)*lift
      grip+=(held+(1.497-held)*strike-grip)*lift
    }else{
      // Bring the hilt home before lifting the point back to guard.
      // Otherwise the recovering blade appears to land a second blow.
      const drawBack=smooth((elapsed-.03)/.129)*(1-smooth((elapsed-.182)/.19))
      gx-=fold*hit+(reverse?.16:.285)*drawBack
    }
  }
  const angle=grip-(guard?.36:blade?.28:.49)*rebound+.71*ease-.19*inspect-.226*rally-.45*reply+((guard?1.68:2.31)-grip)*slump+((guard?.1:.24)-grip)*pump
  const dx=Math.sin(angle),dy=Math.cos(angle)
  const drawstring=(1-settle)*(aimed?smooth(aimed.pull??1):winding?smooth(charge/.89):1-smooth(elapsed/.045))
  const raised=(1-settle)*(aimed?smooth((aimed.pull??1)*1.6):winding?smooth(charge/.57):hit)
  const bowX=.053*stringCheck-.155*ease+.744+lean+.045*raised-.064*sweep,bowY=shoulder-.19*ease+.57*pump-.19*slump+.119*crouch-.211+.229*raised
  const nock=bowX-.276-drawstring*.45-.062*pinch
  const fingers=bowY+.294*stringCheck
  function arm(a,hx,hy){
    const l=a*.269
    const ux=hx-lean,uy=hy-shoulder,span=Math.max(.001,Math.hypot(ux,uy))
    const bicep=Math.sqrt(Math.max(.001,.379*.379-span*span*.25))/span
    const pulling=ranger&&a===1?drawstring:0
    const ex=((hx+lean)*.5+uy*bicep)*(1-pulling)+(lean-.334)*pulling
    const ey=((hy+shoulder)*.5-ux*bicep)*(1-pulling)+(shoulder+.038)*pulling
    joint?.(a<0?'arm0':'arm1',(ca*s*lean+sa*l)*f,shoulder*f+jump,(ca*s*hx+sa*l)*f,hy*f+jump)
    link(6,armored?iron:leather,lean,shoulder,ex,ey,l,.223)
    if(miner||blade&&!armored){
      link(6,0xf5ddb1,ex,ey,ex+.32*(lean-ex),ey+.32*(shoulder-ey),l,.246)
    }
    link(6,armored?plate:ranger?hide:skin,ex,ey,hx,hy,l,.171)
    part(1,hand,hx,hy,l,.203,.214,.203)
    if(armored){
      part(1,iron,ex,ey,l,.182,.199,.193)
      link(6,heavy?brass:trim,hx+.16*(ex-hx),hy+.16*(ey-hy),hx+.29*(ex-hx),hy+.29*(ey-hy),l,.172)
    }
    part(1,armored?plate:leather,lean-.048,shoulder,l,.321*heft,.279,.219)
    if(armor&&a===1){
      // A steel shoulder cap gains a rolled rim, then a brass rivet.
      part(1,armor>=3?iron:steel,lean-.045,shoulder+.041,l+.048,.428*heft,.294,.311)
      part(6,armor>=2?gilt:silver,lean-.045,shoulder+.008,l+.046,.447*heft,.069,.334,.12)
      if(armor>=3)part(1,brass,lean-.041,shoulder+.094,l+.188,.119)
    }else if(armored&&a===1){
      part(0,trim,lean-.044,shoulder-.038,l+.102,.29,.042,.034,.1)
    }
  }
  joint?.('arms')
  const shieldX=lean+.334+.282*bash-.091*damage+.171*brace+(.22-.115*brace)*parry-.091*sweep
  const shieldY=shoulder+.29*pump-.16*slump-.233+.118*damage+.353*brace+(.345-.28*brace)*parry
  if(guard){
    arm(-1,gx,gy)
    arm(1,shieldX,shieldY)
  }else{
    if(salute>0)arm(1,gx+(headX+.205-gx)*salute,gy+(headY+.252-gy)*salute)
    else arm(1,ranger?nock:gx,ranger?fingers:gy)
    if(miner||heavy||axe)arm(-1,gx+.202*dx,gy+.202*dy)
    else if(ranger)arm(-1,bowX,bowY)
    else if(horn){
      // A strip of saffron wool picks out the horn bearer in the levy.
      part(6,0xfabc45,lean,shoulder+.128,0,.532,.123,.548,-.08)
      link(0,0xe29b2f,lean-.15,shoulder+.137,lean-.43,shoulder+.066,.173,.123)
      link(0,0xfabc45,lean-.43,shoulder+.066,lean-.67,shoulder-.19+.09*step+.035*breath,.173,.119)
      const hx=lean-.237+lift*.456,hy=hips+.17+(headY-.071-hips-.17)*lift
      const angle=-2.25+2.42*lift+.07*step
      let x=hx,y=hy
      for(let j=0;j<7;j++){
        const a=angle+(j-2)*.112
        const nx=x+.135*Math.cos(a),ny=y+.135*Math.sin(a)
        link(6,j===0||j===6?gilt:j===5?bronze:0xe4b36a,x,y,nx,ny,.345,.092+j*j*.009)
        x=nx;y=ny
      }
      arm(-1,shieldX+(hx+.16-shieldX)*lift,shieldY+(hy-shieldY)*lift)
    }
    else if(buckler)arm(-1,shieldX,shieldY)
    else arm(-1,shieldX+.19*step-.29*hit,shieldY+.12*wind-.08*step)
  }
  // Expose the true weapon path for the renderer. These coordinates
  // include facing, formation rank, profile scaling and body motion.
  joint?.('gear',(ca*s*(ranger?bowX:gx)+sa*.27)*f,(ranger?bowY:gy)*f+jump,ranger?0:-angle*s,u.type)
  p.tipX=p.tipY=p.tipZ=undefined
  p.thrust=guard||stab;p.rising=reverse
  p.primed=readyCut>.54
  p.cleave=cleave&&elapsed<.08
  if(ranger){
    p.bowHeight=bowY*f+jump
    // Keep each limb segment at a fixed length as the tips bend, then
    // let the wood spring a little past neutral after release.
    const pulse=still||aimed||winding||elapsed<0||elapsed>.21?0:
      .17*Math.sin(elapsed*89)*Math.exp(-elapsed*13)
    const flex=drawstring+pulse,inner=.046+.069*flex,outer=.23+.146*flex
    const mid=Math.sqrt(.548**2-inner**2),end=mid+Math.sqrt(.492**2-outer**2)
    const tip=bowX-inner-outer
    for(const a of sides){
      const ey=bowY+a*end,my=bowY+a*mid
      link(0,weapon?0xb27939:oak,bowX,bowY,bowX-inner,my,.266,.091)
      link(0,oak,bowX-inner,my,tip,ey,.266,.072)
      if(weapon)link(0,weapon>=2?gilt:edge,bowX-inner,my,tip,ey,.269,.093)
      if(weapon===3)part(1,gilt,tip,ey,.266,.12)
      link(0,0xeee0bf,tip,ey,nock,fingers,a>0?.102:.283,.019)
    }
    if((aimed||winding)&&drawstring>.02){
      link(0,oak,nock,bowY,nock+.98,bowY,.326,.032)
      part(2,steel,nock+1.01,bowY,.329,.078,.179,.064,-Math.PI*.5)
    }
  }else if(guard){
    // Use the raised hand as the launch height for the preview and flight.
    p.throwHeight=gy*f+jump
    // Leave the throwing hand empty during flight. Recover the next shaft
    // under the shield rather than displaying two spears on the same hand.
    if(!thrown||driven>=.31){
      const slide=.376*stop+.159*p.ready*(1-hit)*(1-sling)*(1-stop)*(1-brace)
      const length=1.313-slide,ax=gx+length*dx,ay=gy+length*dy
      p.tipX=x+s*(bash?shieldX+.383:ax+.312*dx)*f
      p.tipY=(bash?shieldY:ay+.312*dy)*f
      p.tipZ=z+(bash?.51:-.19)*f
      link(0,oak,gx-(.846+slide)*dx,gy-(.846+slide)*dy,ax,ay,-.19,.079)
      part(3,cuttingEdge,ax,ay,-.19,weapon?.217:.143,.633,.124,-angle)
      if(weapon>=2)part(6,gilt,ax-.203*dx,ay-.203*dy,-.19,.163,.288,.166,-angle)
      if(weapon===3)part(0,brass,ax-.147*dx,ay-.147*dy,-.19,.463,.096,.117,-angle)
      part(6,steel,ax-.221*dx,ay-.221*dy,-.19,.116,.169,.118,-angle)
      part(6,brass,ax-.334*dx,ay-.334*dy,-.19,.099,.063,.101,-angle)
      part(2,iron,gx-(.878+slide)*dx,gy-(.878+slide)*dy,-.19,.105,.172,.105,Math.PI-angle)
    }
  }else{
    const length=miner?.812:axe?1.275:heavy?1.161:oldIron?.744:.965,ax=gx+dx*length,ay=gy+dy*length
    if(!miner){
      p.tipX=x+s*(blade?ax+.181*dx:ax+.295*dy)*f
      p.tipY=(blade?ay+.181*dy:ay-.295*dx)*f
      p.tipZ=z+.28*f
    }
    link(0,hide,gx-.214*dx,gy-.214*dy,gx,gy,.278,.078)
    link(0,blade?(oldIron?0x887568:weapon?cuttingEdge:edge):oak,gx,gy,ax,ay,.28,blade?(weapon?.176:.145):.098)
    if(miner){
      if(!still&&haul<.29&&u.digAt==null){
        const age=haul
        for(let j=0;j<4;j++){
          const life=age/.29
          draw(1,j%2?0xffd877:oak,p.chipX+age*(j-1.6)*1.5,.28+age*(3.3+j*.37-14*age),p.chipZ+age*(j-1.5),.107*(1-life))
        }
      }
      part(0,mine?edge:iron,ax,ay,.288,mine?.611:.542,mine?.145:.111,.102,-angle)
      if(mine)part(0,mine>1?gilt:steel,ax,ay,.299,.156,.232,.149,-angle)
      for(const a of sides)part(3,steel,ax+a*dy*.276-dx*.069,ay-a*dx*.276-dy*.069,.29,.107,.296,.113,-angle-.64*a)
    }else if(axe){
      // A bearded axe widens from the socket to the sharpened lip.
      part(0,iron,ax,ay,.28,.32,.28,.19,-angle)
      for(let j=0;j<5;j++){
        const across=.14+j*.088,along=.042-j*.032
        part(0,j===4?0xfffbdf:j===3?silver:steel,ax+across*dy+along*dx,ay-across*dx+along*dy,.28,.108,.29+.103*j,.16-j*.021,-angle)
      }
      part(1,brass,ax,ay,.384,.119)
      part(6,iron,ax-.18*dx,ay-.18*dy,.28,.135,.179,.133,-angle)
      p.tipX=x+s*(ax+.51*dy)*f;p.tipY=(ay-.51*dx)*f
    }else if(blade){
      if(reply>.9&&light){
        const q=clamp((camp-2.75)/.6)
        const along=length*(.23+.82*q)
        const size=Math.sin(Math.PI*q)
        if(size>.01)light(0xffe6a3,x+s*(gx+dx*along)*f,(gy+dy*along)*f,z+.41*f,.54*size)
      }
      part(1,oldIron?oak:brass,gx-.214*dx,gy-.214*dy,.28,.126)
      part(3,cuttingEdge,ax,ay,.28,weapon?.181:.157,.333,.107,-angle)
      part(0,weapon>=2?gilt:armored?brass:iron,gx+.128*dx,gy+.128*dy,.287,weapon>=2?.585:.424,.086,.144,-angle)
      if(weapon===3)part(1,gilt,gx-.214*dx,gy-.214*dy,.28,.203)
      if(thrust>.2)link(0,0xffdb79,gx+.12*dx,gy+.12*dy,ax,ay,.37,.09*thrust)
      else if(blade&&!oldIron&&u.side===1)link(0,0xfff8de,gx+.17*dx,gy+.17*dy,ax,ay,.358,.041)
      else if(armored)link(0,silver,gx+.17*dx,gy+.17*dy,ax,ay,.342,.035)
    }else{
      part(0,weapon?edge:iron,ax,ay,.278,.434,.218,.193,-angle)
      part(0,weapon?cuttingEdge:plate,ax+dy*.223,ay-dx*.223,.279,.114,.281,.244,-angle)
      part(0,weapon?cuttingEdge:trim,ax+dy*.287,ay-dx*.287,.279,.043,.278,.243,-angle)
      part(3,weapon?silver:steel,ax-dy*.259,ay+dx*.259,.269,.408,.193,.196,-angle)
      if(weapon>=2)part(6,gilt,ax-.242*dx,ay-.242*dy,.28,.14,.319,.14,-angle)
      if(weapon===3)part(3,cuttingEdge,ax+.221*dx,ay+.221*dy,.28,.183,.342,.192,-angle)
      part(0,brass,ax,ay,.283,.071,.267,.249,-angle)
      part(6,iron,ax+.122*dx,ay+.122*dy,.28,.126,.112,.115,-angle)
    }
  }
  if(buckler){
    joint?.('shield')
    // Small iron-rimmed buckler seen edge-on behind the sword hand.
    const sx=shieldX+.059+.084*wind,sy=shieldY-.052+.119*brace
    part(1,trim,sx,sy,-.345,.635,.743,.177)
    part(1,cloth,sx,sy,-.304,.553,.665,.166)
    part(1,iron,sx,sy,-.205,.228,.222,.114)
    part(1,brass,sx,sy,-.159,.162,.169,.089)
  }
  if(guard){
    joint?.('shield')
    // The levy raises a long heater shield on impact.
    const sx=shieldX+.013+.066*wind,sy=shieldY-.162+.121*brace,sz=.387,scale=1.047
    // A tall, iron-bound shield covers the ordinary heater until broken.
    const broken=b.time-(u.shatteredAt??-10)
    if(u.pavise||!still&&broken<.6){
      const drop=clamp(broken/.59),sep=u.pavise?0:drop
      for(const a of sides){
        const angle=-a*sep*1.52
        const px=sx+.12+a*(.23+sep*.59),py=sy-.06+sep*.19-sep*sep*1.18
        const plank=(color,xx,yy,depth,w,h,d)=>part(0,color,
          px+Math.cos(angle)*xx-Math.sin(angle)*yy,py+Math.cos(angle)*yy+Math.sin(angle)*xx,sz+depth,w,h,d,angle)
        plank(iron,0,0,.18,.47,1.79,.16)
        plank(a>0?0x992d34:0x752030,0,0,.27,.39,1.6,.044)
        plank(gilt,-a*.18,0,.306,.07,1.55,.032)
        for(const y of [-.61,.61]){
          plank(brass,0,y,.31,.466,.106,.045)
          plank(gilt,a*.144,y,.345,.061,.061,.04)
        }
        plank(gilt,0,.12,.32,.46,.115,.033)
      }
    }
    if(!u.pavise)for(let i=0;i<5;i++){
      const n=[1,.98,.85,.67,.4][i],w=.726*n*scale
      const yy=sy+(.391-i*.193)*scale
      part(0,brass,sx,yy,sz,w,.214*scale,.151)
      part(0,cloth,sx,yy,sz+.077,w-.077*scale,(i===0||i===4?.155:.212)*scale,.04)
    }
    // One lodged arrow per shield. The shaft flexes on impact and
    // travels with the shield through marching, bracing and bashing.
    const age=b.time-(u.shieldArrow??-10)
    if(age>=0&&age<3.6){
      const r=.34+(still?0:.19*Math.sin(age*69)*Math.exp(-age*9))
      const length=.91*(1-smooth((age-3.23)/.37))
      const ax=sx+(u.pavise?.54:.155),ay=sy+.164,dx=length*Math.cos(r),dy=length*Math.sin(r)
      link(0,0x4b2b18,ax,ay,ax+dx,ay+dy,sz+.24,.062)
      link(0,0xffe6aa,ax+.77*dx,ay+.77*dy,ax+dx,ay+dy,sz+.245,.109)
    }
    if(!u.pavise&&arms)embroider(part,arms,sx,sy+.06,sz+.115,.43*scale)
    else if(!u.pavise){
    part(0,gilt,sx,sy,sz+.105,.107*scale,.927*scale,.022)
    part(0,gilt,sx,sy+.162*scale,sz+.117,.579*scale,.113*scale,.024)
    for(const a of sides)part(1,brass,sx+.256*a*scale,sy+.363*scale,sz+.111,.048)
    part(1,bronze,sx,sy+.162,sz+.144,.165,.164,.083)
    part(1,gilt,sx,sy+.162,sz+.176,.094,.093,.052)
    }
  }
  // The orthographic camera rises one unit per four units of depth.
  // Reserve helmet space even for healthy units that have no visible bar.
  p.crown=jump-.32*crouch+(u.rushing&&u.impactAt?3.29:u.boss?2.82:heavy?2.79:ranger?2.73:guard?2.46:2.57)*f-z*.25
}

function indicators({draw,selected,b},visible){
  const labels=[],opening=thrustTarget(b)
  const volley=!selected&&!b.warning&&b.gateReady?.()
  for(const u of visible){
    const p=formation.get(u),ratio=clamp(u.hp/u.max)
    if(ratio<(p.life??ratio)){
      p.was=p.life
      p.lostAt=b.time
    }
    p.life=ratio
    p.pointed=u===opening||volley&&b.gateTarget(u)
    const key=p.pointed||u===selected||u===b.marked||u===b.aim?.target||u.boss||u.ram
    if(p.door>.48||!key&&ratio>=1)continue
    // Use compact meters in dense ranks. Keep critical health and fresh
    // damage legible and restore the usual bar when a fighter breaks away.
    let neighbors=0
    if(!key)for(const v of visible){
      if(v!==u&&v.type&&Math.abs(formation.get(v).x-p.x)<3.5)neighbors++
      if(neighbors>=5)break
    }
    p.compact=neighbors>=5
    if(p.compact&&ratio>=.3&&b.time-Math.max(u.flash??-10,p.lostAt??-10)>.78)continue
    // Keep unit order within each priority so moving ranks don't swap rows.
    p.priority=u===selected?0:u===b.marked||p.pointed?1:u.boss?2:ratio<.3?3:4
    labels.push(u)
  }
  labels.sort((a,b)=>formation.get(a).priority-formation.get(b).priority)
  const placed=[]
  for(const u of labels){
    const p=formation.get(u),x=p.x+(p.duelist?.14*u.side:0),chosen=u===selected||u===b.marked
    const w=chosen?1.31:u.ram?2:u.boss?1.57:p.compact?.60:p.duelist?.72:.84
    const h=chosen?.139:u.boss?.13:p.compact?.087:.105
    let floor=p.crown
    for(const v of visible){
      const other=formation.get(v)
      if(Math.abs(x-other.x)<w*.5+.35)floor=Math.max(floor,other.crown)
    }
    // A compact meter over another helmet is hard to assign. Let an
    // urgent wound or a chosen opponent keep the space above that file.
    if(p.compact&&p.priority===4&&placed.some(q=>Math.abs(x-q.x)<1.02))continue
    let y=floor+(chosen?.47:.176)
    // Bottom-up packing in projected space. In extreme piles keep the most
    // useful bars by the troops rather than stacking a column into the HUD.
    for(const q of placed){
      if(Math.abs(x-q.x)<(w+q.width)*.5+.15&&y>q.bottom-.125&&y<q.top+.125)y=q.top+.136
    }
    if(!chosen&&!u.boss&&!p.pointed&&y>floor+(p.priority===3?1.22:.86))continue
    p.width=w
    p.bottom=y-(chosen?.41:.107)
    p.top=y+(p.pointed?.51:chosen?.166:.107)
    let i=placed.length
    while(i&&placed[i-1].bottom>p.bottom)i--
    placed.splice(i,0,p)
    // Place on one plane in front of raised weapons, outside captured poses.
    const z=4
    y+=z*.25
    if(p.pointed&&!chosen){
      for(const side of sides){
        draw(5,black,x+side*.114,y+.32,z+.05,.38,.195,.04,side*.579)
        draw(5,0xffcf59,x+side*.114,y+.32,z+.09,.313,.107,.04,side*.579)
      }
    }
    if(chosen){
      draw(5,u===b.marked?0xff653b:0xffdb72,x,y,z-.05,w+.2,h+.155,.041)
      for(const side of sides){
        draw(5,black,x+side*.104,y-.266,z,.339,.133,.04,side*.579)
        draw(5,u===b.marked?0xff653b:0xffdf74,x+side*.104,y-.254,z+.05,.277,.076,.033,side*.579)
      }
    }
    // A living fighter with a fraction of a hit point still needs a
    // visible strip of team colour at the smallest landscape size.
    const ratio=p.life>0?Math.max(.06/w,p.life):0
    const lost=Math.max(0,(p.was??ratio)-ratio)*(1-smooth((b.time-(p.lostAt??-1)-.045)/.28))
    draw(5,black,x,y,z,w+(p.compact?.064:.096),h+(p.compact?.053:.078),.04)
    if(lost>.005)draw(5,0xffdea6,x+w*(ratio+lost*.5-.5),y,z+.045,w*lost,h,.032)
    if(ratio>0)draw(5,u.side===1?0x69beff:0xff6952,x-w*(1-ratio)/2,y,z+.045,w*ratio,h,.032)
  }
}
export function richMiner(b){
  if(!b.veins||b.result||b.units.some(u=>u.rich))return
  return b.units.find(u=>u.side===1&&u.type===0&&u.hp>0&&u.load)
}
// The recruit earns the player's colours on the practice field. The
// painted cross, chevron or crown follows the selected campaign livery.
function honours({b,draw,still}){
 const age=b.time-b.celebrateAt
 const arms=liveries[b.arms]||liveries[0]
 const lift=still?1:smooth((age-.12)/.58)
 if(!lift)return
 const x=b.selected.type===4?-1.4:.82,z=-2.64
 const top=3.65*lift
 draw(6,oak,x,top/2,z,.088,top,.088)
 draw(3,arms.metal,x,top+.11,z,.21,.37,.21)
 const spread=still?1:smooth((age-.4)/.55)
 if(!spread)return
 const phase=still?0:age*3.4
 for(let j=0;j<30;j++){
  const p=j/29,wave=Math.sin(phase-p*7)
  const xx=x-.055-p*1.98*spread,yy=top-.82-.11*p+.097*p*wave
  const zz=z+p*.12*Math.cos(phase-p*7)
  const h=1.27-.57*Math.max(0,(p-.7)/.3)
  draw(0,wave<0?arms.coat:arms.silk,xx,yy,zz,.078*spread,h,.052)
  for(const s of sides)draw(0,arms.metal,xx,yy+s*h*.454,zz+.039,.078*spread,.047,.03)
 }
 if(spread>.8)embroider(draw,arms,x-.79,top-.87,z+.134,.63*smooth((spread-.8)*5))
}

export function actors(context){
  const {b,focus,width,t}=context
  arrange(b,t)
  const visible=[]
  if(b.celebrateAt!=null)honours(context)
  for(const u of b.bases)if(Math.abs(u.x-focus)<width*.5+4.5)gatehouse(context,u)
  for(const u of b.units){
    const p=actorPosition(u)
    if(b.inside?.(u))continue
    if(Math.abs(p.x-focus)<width*.5+3.45){
      visible.push(u)
      context.beginFighter?.(u,p,b)
      if(u.nell)nell(context,u,p)
      else if(u.ram)batteringRam(context,u,p)
      else fighter(context,u,p)
      context.endFighter?.()
    }
  }
  // Reserve the space above helmets for volley targets until impact.
  // The workers themselves remain tappable throughout the exchange.
  const volley=b.stage===1&&(b.gateReady?.()||b.shots?.some(a=>a.gateVolley))
  const showOre=!volley&&!b.rehearsing&&!(b.coachSword&&b.time>0&&b.time<14)
  const seam=showOre&&b.seam?.(),carrier=showOre&&richMiner(b)
  for(const marked of [seam,carrier]){
    if(!marked||!visible.includes(marked))continue
    if(marked===carrier&&seam&&Math.abs(actorPosition(seam).x-actorPosition(marked).x)<1.9)continue
    const p=actorPosition(marked)
    // Lift the diamonds above the back row and use the same point for taps.
    p.oreY=2.98+(p.ranked?.25*(p.z+1.68):0)+(context.still?0:.075*Math.sin(t*5))
    const y=p.oreY
    const count=marked.load?1:2
    const offset=.39+(context.still?0:.046*Math.cos(t*7))
    for(let i=0;i<count;i++){
      const x=p.x+(2*i-count+1)*offset
      context.draw(5,0x382012,x,y,p.z,.57,.57,.11,Math.PI/4)
      context.draw(5,0xffc127,x,y+.018,p.z+.085,.44,.44,.092,Math.PI/4)
      context.draw(5,0xfff8b8,x-.06,y+.117,p.z+.15,.17,.17,.045,Math.PI/4)
    }
  }
  if(!context.portrait&&!b.result&&b.honourAt==null)indicators(context,visible)
  if(b.practiceTarget&&!b.aim){
    const p=actorPosition(b.practiceTarget)
    const y=p.crown+1.55+(context.still?0:.092*Math.sin(t*5))
    for(const s of sides){
      context.draw(5,0x502416,p.x+s*.15,y,4.52,.51,.22,.04,s*.6)
      context.draw(5,0xffdb71,p.x+s*.15,y+.047,4.58,.44,.121,.043,s*.6)
    }
  }
}
