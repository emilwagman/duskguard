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

// Choose a stance against the other helmets as they appear through the
// side camera. Reserve the nearest rank for the fighter under control and
// their quarry. Do not feed cosmetic positions back into weapon reach.
const lanes=[0,-1.78,1.88]
const steps=[0,-.52,.52,-1.04,1.04,-1.56,1.56,-2.08,2.08,-2.6]
function ranks({units,selected,marked}){
  const front=units.filter(u=>u.type&&(!u.moving||u===selected||u===marked||u.boss))
  const priority=u=>u===selected?0:u===marked?1:u.boss?2:3
  front.sort((a,b)=>priority(a)-priority(b))
  for(let i=0;i<front.length;i++){
    const u=front[i],p=formation.get(u),chosen=u===selected||u===marked
    const radius=u.boss?.71:u.type===4?.61:.51
    const row=chosen?1.88:u.boss?0:u.z*1.12
    const reach=u.type===2?2.6:u.type===1?1.56:2.08
    let advance=u.type===2?2.08:u.range-.77
    for(const v of front){
      if(u.side===v.side)continue
      const gap=(v.x-u.x)*u.side
      if(gap>=0)advance=Math.min(advance,gap-.52)
    }
    let best=Infinity
    for(const offset of steps){
      if(Math.abs(offset)>reach||chosen&&Math.abs(offset)>1.04)continue
      // Keep weapons clear of the masonry and face the opposing line.
      if(offset>0&&offset>advance)continue
      const x=u.x+u.side*offset
      if(offset!==0&&Math.abs(x)>20.85)continue
      for(const z of lanes){
        if(chosen&&z<1)continue
        let cost=offset*offset*.17+Math.abs(z-row)*.048
        if(cost>=best)continue
        for(let j=0;j<i;j++){
          const v=front[j],q=formation.get(v)
          const dx=Math.abs(x-q.slotX),span=radius+q.radius
          if(dx>=span)continue
          const dz=(z-q.slotZ)*.25
          const overlap=Math.max(0,span-Math.sqrt(dx*dx+dz*dz))
          // Leave an open silhouette around a controlled fighter or boss.
          cost+=(overlap*overlap+(dx<span*.25?.05:0))*(priority(v)<3?12:5)
          if(cost>=best)break
        }
        if(cost<best){best=cost;p.slotX=x;p.slotZ=z}
      }
    }
    p.radius=radius
    p.ranked=true
  }
}
function arrange(b,t){
  const {units,line,order,time}=b
  for(let i=0;i<units.length;i++){
    const u=units[i]
    let p=formation.get(u)
    if(!p){
      p={x:u.x,z:u.z,dx:0,dz:0,time:t,phase:i*2.39,lastX:u.x,facing:u.side,gait:i*.617,pace:0,ready:0,brace:0}
      formation.set(u,p)
    }
    p.ranked=false
  }
  ranks(b)
  for(let i=0;i<units.length;i++){
    const u=units[i],p=formation.get(u)
    const dt=clamp(t-p.time,0,.1)
    const held=b.selected===u&&b.aim
    const facingX=held?held.x:u.aimX
    if((held||u.impactAt>time||u.charge!=null||time-(u.hit??-10)<.34)&&Number.isFinite(facingX)){
      p.facing=Math.sign(facingX-u.x)||u.side
      p.reach=Math.abs(facingX-p.x)
    }else if(u.moving&&Math.abs(u.x-p.lastX)>.0001)p.facing=Math.sign(u.x-p.lastX)
    // Keep facing the target through recovery, even if it fell on contact.
    else if(!u.moving&&time-(u.hit??-10)>.36)p.facing=u.side
    const hold=order===1&&line!=null&&u.side===1&&(u.type===1||u.type===3)&&!u.moving
    p.brace+=((hold?1:0)-p.brace)*(1-Math.exp(-dt*12))
    p.time=t;p.lastX=u.x
    let rx=0,rz=0,engaged=false
    for(let n=0;n<units.length;n++){
      if(n===i)continue
      const v=units[n]
      if(u.side!==v.side){
        if(Math.abs(u.x-v.x)<=u.range+.17)engaged=true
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
    p.ready+=((!u.moving&&(engaged||atGate)?1:0)-p.ready)*(1-Math.exp(-dt*18))
    const speed=p.placed?1-Math.exp(-dt*9):1
    const dx=p.ranked?p.slotX-u.x:clamp(rx,-1.45,1.45)
    const dz=p.ranked?p.slotZ-u.z*1.12:clamp(rz,-.8,.8)
    const shuffle=p.placed&&p.ranked?clamp(Math.abs(dx-p.dx)+Math.abs(dz-p.dz)*.27,0,.62):0
    p.pace+=((u.moving?1:shuffle)-p.pace)*(1-Math.exp(-dt*17))
    p.dx+=(dx-p.dx)*speed
    p.dz+=(dz-p.dz)*speed
    // Include rank separation in the stride to keep the support foot planted.
    // A charge is a long bound, not a walk played at six times speed.
    // Backward steps when shooting on retreat run the gait in reverse.
    const stride=u.charge!=null?2.36:u.type===4?1.26:1.55
    if(p.placed&&(u.moving||shuffle)){
      const d=(u.x+p.dx-p.x)*p.facing
      p.gait=(p.gait+d/stride+1)%1
      if(p.gait<0)p.gait++
    }
    p.stride=stride
    p.placed=true
    p.x=u.x+p.dx
    p.z=clamp(u.z*1.12+p.dz,-1.85,2.1)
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
    // The snow line ends at an exposed dark band of slate.
    ring(0x384554,.63,2.17,.155)
    roof(0x374658,.69,2.46,1.23)
    roof(0xe4eff7,.89,2.15,1.055)
    return h+1.24
  }
  if(level===3){
    ring(0x514539,.58,1.13,.28)
    ring(iron,.779,1.39,.18)
    const flare=.06*Math.sin(t*7+x)
    piece(7,0xff842b,x,h+1.07,0,.79,.96+flare,.78,.13)
    piece(7,0xffdb76,x+.08,h+1.16,.27,.39,.79-flare,.36,-.18)
    for(const dir of sides)piece(0,iron,x+.44*dir,h+.957,.27,.086,.51,.09,-dir*.22)
    return null
  }
  if(level===4){
    ring(iron,.226,2.146,.24)
    ring(0x97633a,.085,2.15,.059)
    for(let i=-2;i<=2;i++){
      const angle=i*Math.PI/6
      piece(1,brass,x+1.03*Math.sin(angle),h+.22,1.03*Math.cos(angle),.109)
    }
    return h+.38
  }
  if(level===5){
    // Gilt collars and a stepped canopy on the Marshal's watchtowers.
    ring(0x342e3a,.64,2.11,.16)
    ring(gilt,.74,2.158,.052)
    roof(0x413b4f,.76,2.33,.68)
    ring(brass,1.087,1.24,.083)
    roof(0x332f46,1.11,1.32,.68)
    piece(1,gilt,x,h+1.76,0,.175)
    return h+1.14
  }
  return h+.334
}
function gatehouse({b,draw,t,still},u){
  const {x,side:s}=u,{coat,ink,silk,meter}=team(s),hp=clamp(u.hp/u.max)
  const arms=insignia(b,s),level=s<0?b.level:0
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
  for(let j=0;j<10;j++){
    const a=(j-4.5)*.177
    const h=1.72+Math.sqrt(1-a*a)
    block(j%3===0?0x3e291c:0x2d201d,a,h*.5,.611,.173,h,.094)
    block(black,a,h*.5+.11,.685,.058,h-.22,.071)
    if(drop<.34)piece(2,iron,a,.2,.685,.095,.244,.09,Math.PI)
  }
  for(let j=0;j<6;j++)block(iron,0,.34+j*.345,.756,1.82,.076,.065)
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
        if(!broken&&level===1)continue
        piece(0,masonry[(j+2)%5],tx+dx*.799,top+.387,dz*.799,.398,.44,.391,0,angle)
        piece(0,masonry[2],tx+dx*.799,top+.638,dz*.799,.444,.087,.433,0,angle)
      }
      if(!broken){
        const pole=towerCap(piece,level,tx,top,wind)
        if(pole!==null)standard(tx,pole,-s)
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
    const beamY=4.57
    bar(draw,x,beamY,z+1.06,hp,meter,2.41,.138)
    for(const a of sides)piece(0,brass,a*1.268,beamY,1.076,.084,.263,.083)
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

function fighter({draw,b,t,selected},u,p){
  const {x,z,phase}=p,k=u.type,s=p.facing
  const arms=insignia(b,u.side)
  const {coat,silk}=arms||team(u.side),{ink}=team(u.side)
  const miner=k===0,blade=k===1,ranger=k===2,guard=k===3,heavy=k===4,armored=!miner&&!ranger
  const f=(u.boss?1.23:heavy?1.117:guard?1.058:miner?.962:1)*(1+.018*Math.sin(phase*4))
  const elapsed=b.time-(u.hit??-10),wounded=b.time-(u.flash??-10)
  const blocked=b.time-(u.blocked??-10)
  const parry=(1-smooth((blocked-.055)/.244))*(.82+.18*smooth(blocked/.055))
  const recoil=(1-smooth((wounded-.046)/.244))*(.44+.56*smooth(wounded/.046))
  const damage=recoil*(.55+.72*clamp(u.force??.55))*(1-.61*parry)
  // Raise and set the weapon, accelerate into the contact tick, then
  // follow through before returning to guard. A heavy head trails the hands.
  const winding=u.impactAt>b.time&&u.windAt<=b.time
  const charge=winding?clamp((b.time-u.windAt)/(u.impactAt-u.windAt)):0
  const aimed=b.selected===u&&b.aim
  const bound=u.charge!=null
  const driven=b.time-(u.directAt??-10)
  const thrown=guard&&driven>=0&&driven<.52
  const release=u.overhead?.84:heavy?.48:guard?.54:.42
  const drive=clamp((charge-release)/(1-release))
  const cut=drive*drive*(2-drive)
  const anticipation=smooth(charge/(u.overhead?.42:release))
  const finish=bound?1-smooth(Math.abs(u.charge-u.x)/1.44):0
  const wind=bound?1-finish:aimed?1:anticipation*(1-cut)
  const special=u.special>6.48
  const follow=heavy?.155:guard?.1:.095
  const recover=heavy?.69:guard?.45:.38
  const hit=bound?finish:aimed?0:winding?cut:1-smooth((elapsed-follow)/(recover-follow))
  const sweep=winding||bound||aimed?0:hit*smooth(elapsed/follow)
  const reverse=blade&&u.swing%3===2&&!special&&!aimed
  const stab=blade&&(u.swing%3===0&&!special||aimed||bound||driven<.4)
  // After a successful counter the Marshal buckles and uses his hammer
  // as a prop. blocked and hit coincide only on his repelled overhead.
  const stagger=u.marshal&&u.blocked!=null&&u.hit===u.blocked?
    smooth(blocked/.27)*(1-smooth((blocked-2.36)/.64)):0
  const bash=guard&&special&&!thrown?hit:0
  const sling=guard&&aimed?1:thrown?1-smooth(driven/.29):0
  const effort=armored?hit*(1-.45*p.brace):0
  const skin=phase%3<1?0xc7865b:0xe9aa78,hand=armored?iron:skin
  const plate=u.boss?brass:heavy?0x919ba7:steel,trim=u.boss?gilt:edge,cloth=coat
  const {pace,gait,brace}=p
  const step=Math.cos(tau*gait)*pace
  const breath=Math.sin(t*3.1+phase)
  const dig=miner&&!u.moving&&!u.load?(1+Math.sin(b.time*6.8+phase))*.5:0
  const distance=clamp((p.reach??u.range??0)/f-(guard?1.8:heavy?2.1:1.3),-.22,.35)
  const shift=armored?hit*(.133+.16*distance)-wind*.089-.085*parry-.13*stagger:0
  const hipX=shift-.045*damage
  const lunge=hit*(guard?.148:heavy?.193:ranger?.012:.133)*(special?1.22:1)
  const torso=.22*stagger+(bound?.109:0)+pace*(heavy?.134:.097)+dig*.34+lunge-wind*(guard?.055:ranger?.036:.131)-damage*.179-.046*parry+(miner?.079:0)
  const lean=hipX+torso
  const bob=-.339*stagger-.075*brace+.017*breath-.059*Math.cos(2*tau*gait)*pace-.183*dig-.094*hit-.071*damage-(heavy?.117:.046)*wind-.064*parry
  const shoulder=1.575+bob,hips=.978+bob*.63,headX=.051+lean-.066*damage,headY=1.917+bob-.042*damage-.068*stagger
  const heft=heavy?1.27:guard?1.115:1
  const chosen=u===selected
  function part(i,c,a,y,l,w,h=w,d=w,r=0,turn=0){
    draw(i,c,x+s*a*f,y*f,z+l*f,w*f,h*f,d*f,r*s,turn*s)
  }
  function link(i,c,a,y,ax,ay,l,w,d=w){
    part(i,c,(a+ax)/2,(y+ay)/2,l,w,Math.hypot(ax-a,ay-y)+.018,d,-Math.atan2(ax-a,ay-y))
  }
  if(chosen){
    for(let i=0;i<16;i++){
      const angle=i*tau/16
      part(5,i%2?0xffe798:brass,.775*Math.sin(angle),.066,.775*Math.cos(angle),.31,.048,.095,0,angle)
    }

  }
  // The supporting boot moves back by the distance travelled. The other rolls
  // onto the toe, swings forward, then sets the heel before taking weight.
  for(const a of sides){
    const cycle=(gait+(a>0?0:.5))%1
    const swing=clamp((cycle-.5)*2)
    const length=.25*p.stride/f
    const travel=cycle<.5?1-4*cycle:2*smooth(swing)-1
    // Plant the leading foot on contact and roll the rear boot onto its toe.
    const weight=(1-pace)*(a===1?.147*effort:.075*wind+.093*stagger)
    const ankle=length*travel*pace+(1-pace)*a*(.176+.104*p.ready+.06*brace)+a*weight
    const lift=(heavy?.158:.219)*Math.sin(Math.PI*swing)*pace+
      (1-pace)*(a===1?.062*Math.sin(effort*Math.PI):.042*effort)
    const ay=.105+lift
    const tilt=-.45*Math.sin(tau*swing)*pace-(a===-1?.255*effort:0)
    // Solve the bent knee in profile, retaining the outward-facing poleyn.
    const dy=hips-ay,span=Math.max(.01,Math.hypot(ankle-hipX,dy))
    const bend=Math.sqrt(Math.max(.001,.476*.476-span*span*.25))/span
    const knee=.5*(ankle+hipX)+dy*bend,ky=(hips+ay)*.5+(ankle-hipX)*bend
    const lane=a*.109
    link(6,armored?iron:hide,hipX,hips,knee,ky,lane,.183)
    link(6,armored?plate:hide,knee,ky,ankle,ay,lane,.148)
    part(1,armored?trim:hide,knee,ky,lane+.033,.177,.198,.188)
    part(0,armored?iron:black,ankle+.049,ay-.021,lane,.274,.14,.151,tilt)
    part(1,armored?plate:hide,ankle+.143,ay-.023+tilt*.138,lane,.147,.117,.146,tilt-.092)
    if(armored)link(6,trim,knee+.027,ky-.09,ankle+.026,ay+.064,.08+lane,.035)
  }
  // Split mantle panels. The lower folds lag behind the upper section when
  // charging, falling back or recoiling from a heavy blow.
  if(!miner){
    const hem=heavy?.383:ranger?.751:.576
    const billow=(bound?.356:.238)*pace+.137*hit+.101*sweep+.051*wind-.088*damage
    for(const a of sides){
      const offset=.055*Math.sin(t*3.8+phase+a)
      const mid=-.286-billow+offset+lean*.19
      const end=mid-.08-billow+offset
      const bottom=hem+.094*step+billow*.36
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
  const leather=miner?0x825432:cloth
  part(6,leather,hipX+.007,hips+.026,0,.412*heft,.345,.479*heft,0,.395)
  part(6,armored?iron:leather,hipX+.004,hips-.125,0,.445*heft,.134,.488*heft,0,.395)
  if(armored)for(let i=0;i<3;i++)part(6,i%2?iron:steel,hipX+.004,hips-.153+i*.05,0,.45*heft,.024,.493*heft,0,.395)
  part(6,armored?plate:leather,hipX+torso*.54,1.372+bob,0,.409*heft,.576,.478*heft,-torso*1.5,.394)
  part(1,armored?plate:leather,lean+.031,shoulder-.083,0,.475*heft,.491,.55*heft)
  if(!miner){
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
  if(armored){
    // Riveted bascinet with a narrow cutout and projecting hinged visor.
    part(6,iron,headX,headY-.034,0,.357,.33,.365,0,.393)
    part(1,plate,headX-.01,headY+.084,0,.426,.405,.43)
    part(6,trim,headX,headY+.066,0,.443,.045,.428,0,.393)
    part(0,black,headX+.114,headY+.019,.143,.229,.064,.08,.063)
    part(1,plate,headX+.132,headY-.079,.019,.268,.181,.346,.14)
    part(0,trim,headX+.163,headY-.025,.153,.143,.029,.035,.092)
    part(1,brass,headX-.029,headY+.017,.181,.069)
    for(let n=0;n<3;n++)part(0,iron,headX+.117+n*.041,headY-.075,.178,.018,.045,.017,.155)
    if(blade){
      // A low sallet with a flared neck guard.
      part(1,plate,headX-.128,headY+.043,0,.329,.279,.398,.43)
      part(6,trim,headX-.088,headY+.068,0,.559,.034,.46,.316,.39)
    }
    if(guard){
      // Broad brim distinguishes the levy spearman from a closed great helm.
      part(6,iron,headX-.012,headY+.072,0,.652,.063,.583,-.032,.39)
      part(6,trim,headX-.012,headY+.102,0,.648,.031,.587,-.032,.39)
    }
    if(guard||heavy){
      part(2,plate,headX-.017,headY+.233,0,.285,.239,.278,.141)
      part(6,brass,headX,headY+.128,0,.401,.038,.397)
    }
    if(heavy){
      // High gorget and the trailing horsehair crest of a household knight.
      part(6,plate,lean-.013,shoulder+.122,0,.494,.119,.505,0,.39)
      part(6,brass,lean-.014,shoulder+.178,0,.514,.035,.512,0,.39)
      if(!u.boss){
        const plumeY=headY+.335
        const lag=.061*Math.sin(t*4.4+phase)+.12*pace+.14*sweep-.09*damage
        link(1,silk,headX,plumeY-.034,headX-.246,plumeY+.098,.016,.176)
        link(1,coat,headX-.205,plumeY+.098,headX-.427,plumeY-.059+lag,.017,.148)
        link(1,ink,headX-.402,plumeY-.037+lag,headX-.51,plumeY-.235+lag,.017,.094)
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
    // Open faces, linen caps and a hood. The worker's leather pack fills on return.
    part(1,skin,headX,headY,0,.326,.398,.324,-lean*.43)
    part(1,skin,headX+.156,headY+.004,.047,.093,.092,.096)
    part(1,0x543225,headX+.046,headY-.106,.032,.246,.209,.266,.146)
    part(0,black,headX+.096,headY+.047,.133,.038,.031,.023)
    part(1,skin,headX-.063,headY-.003,.148,.073,.098,.061)
    part(1,miner?hide:ink,headX-.111,headY+.045,-.034,.257,.368,.336)
    part(1,miner?0xc6aa7c:cloth,headX-.04,headY+.158,0,.412,.233,.405)
    part(6,miner?hide:ink,headX-.019,headY+.119,0,.42,.055,.421)
    if(miner){
      part(0,oak,-.227+lean*.53,shoulder-.128,-.036,.315,.478,.4,.166)
      for(const j of sides)part(0,bronze,-.227+lean*.53,shoulder-.141+j*.153,-.036,.35,.049,.427,.166)
      if(u.load)for(const a of sides)part(1,a===1?brass:gilt,-.308+lean*.5+.059*a,shoulder+.169,.078*a,.187,.178,.187)
    }else{
      part(2,cloth,headX-.225,headY+.172,0,.279,.401,.32,1.399)
      part(6,hide,-.317,1.447,-.255,.204,.687,.204,.432)
      for(let i=0;i<3;i++)part(0,0xe8dbc0,-.478-i*.051,1.864+i*.031,-.23,.035,.301,.038,.344+i*.084)
    }
  }
  // Paired grips on long tools, high string hand for a longbow draw.
  const extend=guard?.16:heavy?.062:stab?.216:.115
  const reach=extend+.21*distance
  const overhead=heavy&&u.overhead?wind:0
  const gx=.427+lean+(guard?.069:0)+reach*hit-.192*wind-.076*step-.058*sweep-.21*overhead-.398*wind*sling-.308*bash
  const gy=1.169+bob+wind*(heavy?.746:guard?.043:reverse?-.117:stab?.103:.594)+.149*hit+.046*step+(reverse?.198:-.098)*sweep+.342*parry+.68*sling+.23*overhead+.358*stagger
  const angle=miner?(u.moving?.411:-.27+2.52*dig):
    blade?.429+1.068*hit+(reverse?-.737:stab?.04:.58)*sweep+(reverse?1.893:stab?.882:-1.19)*wind+.125*step-.414*parry:
    guard?.557+.536*p.ready-.162*wind+hit*(.977-.536*p.ready)+.04*step-.821*bash+sling*wind*(.965-.536*p.ready):
    (.518+1.028*hit+.655*sweep-1.42*wind+.092*step-.736*parry)*(1-stagger)+2.498*stagger
  const dx=Math.sin(angle),dy=Math.cos(angle)
  const drawstring=aimed?1:winding?smooth(charge/.89):1-smooth(elapsed/.045)
  const raised=aimed?1:winding?smooth(charge/.57):hit
  const bowX=.553+lean+.153*raised-.064*sweep,bowY=shoulder-.211+.229*raised
  const nock=bowX-.244-drawstring*.471
  function arm(a,hx,hy){
    const l=a*.269
    const ux=hx-lean,uy=hy-shoulder,span=Math.max(.001,Math.hypot(ux,uy))
    const bicep=Math.sqrt(Math.max(.001,.379*.379-span*span*.25))/span
    const pulling=ranger&&a===1?drawstring:0
    const ex=((hx+lean)*.5+uy*bicep)*(1-pulling)+(lean-.334)*pulling
    const ey=((hy+shoulder)*.5-ux*bicep)*(1-pulling)+(shoulder+.038)*pulling
    link(6,miner?0xcfb992:iron,lean,shoulder,ex,ey,l,.168)
    link(6,armored?plate:miner?skin:cloth,ex,ey,hx,hy,l,.139)
    part(1,hand,hx,hy,l,.165,.173,.166)
    if(armored){
      part(1,iron,ex,ey,l,.182,.199,.193)
      link(6,heavy?brass:trim,hx+.16*(ex-hx),hy+.16*(ey-hy),hx+.29*(ex-hx),hy+.29*(ey-hy),l,.172)
    }
    part(1,armored?plate:leather,lean-.048,shoulder,l,.321*heft,.279,.219)
    if(armored&&a===1){
      part(0,trim,lean-.044,shoulder-.038,l+.102,.29,.042,.034,.1)
      for(const q of sides)part(1,brass,lean-.044+q*.079,shoulder+.037,l+.096,.038)
    }
  }
  const shieldX=lean+.334+.282*bash-.091*damage+.171*brace+(.22-.115*brace)*parry-.091*sweep
  const shieldY=shoulder-.233+.118*damage+.353*brace+(.345-.28*brace)*parry
  if(guard){
    arm(-1,gx,gy)
    arm(1,shieldX,shieldY)
  }else{
    arm(1,ranger?nock:gx,ranger?bowY:gy)
    if(miner||heavy)arm(-1,gx+.202*dx,gy+.202*dy)
    else if(ranger)arm(-1,bowX,bowY)
    else arm(-1,shieldX,shieldY)
  }
  // Expose the true weapon path for the renderer. These coordinates
  // include facing, formation rank, profile scaling and body motion.
  p.tipX=p.tipY=p.tipZ=undefined
  p.thrust=guard||stab;p.rising=reverse
  if(ranger){
    for(const a of sides){
      link(0,oak,bowX,bowY,bowX-.046,bowY+a*.546,.266,.065)
      link(0,oak,bowX-.046,bowY+a*.546,bowX-.276,bowY+a*.981,.266,.048)
      link(0,0xeee0bf,bowX-.276,bowY+a*.981,nock,bowY,.283,.015)
    }
    if((aimed||winding)&&drawstring>.02){
      link(0,oak,nock,bowY,nock+.98,bowY,.326,.032)
      part(2,steel,nock+1.01,bowY,.329,.078,.179,.064,-Math.PI*.5)
    }
  }else if(guard){
    // Leave the throwing hand empty during flight. Recover the next shaft
    // under the shield rather than displaying two spears on the same hand.
    if(!thrown||driven>=.31){
      const ax=gx+1.313*dx,ay=gy+1.313*dy
      p.tipX=x+s*(bash?shieldX+.383:ax+.312*dx)*f
      p.tipY=(bash?shieldY:ay+.312*dy)*f
      p.tipZ=z+(bash?.51:-.19)*f
      link(0,oak,gx-.846*dx,gy-.846*dy,ax,ay,-.19,.079)
      part(3,silver,ax,ay,-.19,.143,.633,.124,-angle)
      part(6,steel,ax-.221*dx,ay-.221*dy,-.19,.116,.169,.118,-angle)
      part(6,brass,ax-.334*dx,ay-.334*dy,-.19,.099,.063,.101,-angle)
      part(2,iron,gx-.878*dx,gy-.878*dy,-.19,.105,.172,.105,Math.PI-angle)
    }
  }else{
    const length=miner?.812:heavy?1.161:.965,ax=gx+dx*length,ay=gy+dy*length
    if(!miner){
      p.tipX=x+s*(blade?ax+.181*dx:ax+.295*dy)*f
      p.tipY=(blade?ay+.181*dy:ay-.295*dx)*f
      p.tipZ=z+.28*f
    }
    link(0,hide,gx-.214*dx,gy-.214*dy,gx,gy,.278,.078)
    link(0,blade?edge:oak,gx,gy,ax,ay,.28,blade?.109:.079)
    if(miner){
      part(0,iron,ax,ay,.288,.542,.111,.102,-angle)
      for(const a of sides)part(3,steel,ax+a*dy*.276-dx*.069,ay-a*dx*.276-dy*.069,.29,.107,.296,.113,-angle-.64*a)
    }else if(blade){
      part(1,brass,gx-.214*dx,gy-.214*dy,.28,.126)
      part(3,silver,ax,ay,.28,.129,.333,.091,-angle)
      part(0,brass,gx+.128*dx,gy+.128*dy,.287,.396,.064,.125,-angle)
      link(0,silver,gx+.17*dx,gy+.17*dy,ax,ay,.342,.035)
    }else{
      part(0,iron,ax,ay,.278,.434,.218,.193,-angle)
      part(0,plate,ax+dy*.223,ay-dx*.223,.279,.114,.281,.244,-angle)
      part(0,trim,ax+dy*.287,ay-dx*.287,.279,.043,.278,.243,-angle)
      part(3,steel,ax-dy*.259,ay+dx*.259,.269,.408,.193,.196,-angle)
      part(0,brass,ax,ay,.283,.071,.267,.249,-angle)
      part(6,iron,ax+.122*dx,ay+.122*dy,.28,.126,.112,.115,-angle)
    }
  }
  if(blade){
    // Small iron-rimmed buckler seen edge-on behind the sword hand.
    const sx=shieldX+.059+.084*wind,sy=shieldY-.052+.119*brace
    part(1,trim,sx,sy,-.345,.635,.743,.177)
    part(1,cloth,sx,sy,-.304,.553,.665,.166)
    part(1,iron,sx,sy,-.205,.228,.222,.114)
    part(1,brass,sx,sy,-.159,.162,.169,.089)
  }
  if(guard){
    // The levy raises a long heater shield on impact.
    const sx=shieldX+.013+.066*wind,sy=shieldY-.162+.121*brace,sz=.387,scale=1.047
    for(let i=0;i<5;i++){
      const n=[1,.98,.85,.67,.4][i],w=.726*n*scale
      const yy=sy+(.391-i*.193)*scale
      part(0,brass,sx,yy,sz,w,.214*scale,.151)
      part(0,cloth,sx,yy,sz+.077,w-.077*scale,(i===0||i===4?.155:.212)*scale,.04)
    }
    if(arms)embroider(part,arms,sx,sy+.06,sz+.115,.43*scale)
    else{
    part(0,gilt,sx,sy,sz+.105,.107*scale,.927*scale,.022)
    part(0,gilt,sx,sy+.162*scale,sz+.117,.579*scale,.113*scale,.024)
    for(const a of sides)part(1,brass,sx+.256*a*scale,sy+.363*scale,sz+.111,.048)
    part(1,bronze,sx,sy+.162,sz+.144,.165,.164,.083)
    part(1,gilt,sx,sy+.162,sz+.176,.094,.093,.052)
    }
  }
  // The orthographic camera rises one unit per four units of depth.
  // Reserve helmet space even for healthy units that have no visible bar.
  p.crown=(u.boss?2.72:heavy?2.57:guard?2.32:2.24)*f-z*.25
}

function indicators({draw,selected,b},visible){
  const labels=[]
  for(const u of visible){
    const p=formation.get(u),ratio=clamp(u.hp/u.max)
    if(ratio<(p.life??ratio)){
      p.was=p.life
      p.lostAt=b.time
    }
    p.life=ratio
    if(u!==selected&&u!==b.marked&&!u.boss&&ratio>=1)continue
    // Keep unit order within each priority so moving ranks don't swap rows.
    p.priority=u===selected?0:u===b.marked?1:u.boss?2:ratio<.3?3:4
    labels.push(u)
  }
  labels.sort((a,b)=>formation.get(a).priority-formation.get(b).priority)
  const placed=[]
  for(const u of labels){
    const p=formation.get(u),x=p.x,chosen=u===selected||u===b.marked
    const w=chosen?1.31:u.boss?1.57:.84,h=chosen?.139:u.boss?.13:.105
    let floor=p.crown
    for(const v of visible){
      const other=formation.get(v)
      if(Math.abs(x-other.x)<w*.5+.35)floor=Math.max(floor,other.crown)
    }
    let y=floor+(chosen?.47:.176)
    // Bottom-up packing in projected space. In extreme piles keep the most
    // useful bars by the troops rather than stacking a column into the HUD.
    for(const q of placed){
      if(Math.abs(x-q.x)<(w+q.width)*.5+.15&&y>q.bottom-.125&&y<q.top+.125)y=q.top+.136
    }
    if(!chosen&&!u.boss&&y>floor+(p.priority===3?1.22:.86))continue
    p.width=w
    p.bottom=y-(chosen?.41:.107)
    p.top=y+(chosen?.166:.107)
    let i=placed.length
    while(i&&placed[i-1].bottom>p.bottom)i--
    placed.splice(i,0,p)
    // Place on one plane in front of raised weapons, outside captured poses.
    const z=4
    y+=z*.25
    if(chosen){
      draw(5,u===b.marked?0xff653b:0xffdb72,x,y,z-.05,w+.2,h+.155,.041)
      for(const side of sides){
        draw(5,black,x+side*.104,y-.266,z,.339,.133,.04,side*.579)
        draw(5,u===b.marked?0xff653b:0xffdf74,x+side*.104,y-.254,z+.05,.277,.076,.033,side*.579)
      }
    }
    const ratio=p.life
    const lost=((p.was??ratio)-ratio)*(1-smooth((b.time-(p.lostAt??-1)-.045)/.28))
    draw(5,black,x,y,z,w+.096,h+.078,.04)
    if(lost>.005)draw(5,0xffdea6,x+w*(ratio+lost*.5-.5),y,z+.045,w*lost,h,.032)
    if(ratio>0)draw(5,u.side===1?0x69beff:0xff6952,x-w*(1-ratio)/2,y,z+.045,w*ratio,h,.032)
  }
}
export function actors(context){
  const {b,focus,width,t}=context
  arrange(b,t)
  const visible=[]
  for(const u of b.bases)if(Math.abs(u.x-focus)<width*.5+4.5)gatehouse(context,u)
  for(const u of b.units){
    const p=actorPosition(u)
    if(Math.abs(p.x-focus)<width*.5+3.45){
      visible.push(u)
      context.beginFighter?.(u,p)
      fighter(context,u,p)
      context.endFighter?.()
    }
  }
  indicators(context,visible)
}
