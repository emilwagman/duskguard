// Every player gets the same field until midnight UTC. The company, purse
// and opponents belong to the skirmish, independent of the campaign save.
function reinforce(b,side,type,x,z) {
  const template=b.units.find(u=>u.side===side&&u.type===type)
  b.units.push({...template,x,z,boss:false})
}
const raids=[
  [7,'The Salt Convoy','Escort two miners back from the causeway. Spend their gold to break the red gate.',[1,1,1],b=>{
    const miner=b.units.find(u=>!u.type)
    Object.assign(miner,{x:-5,load:true})
    reinforce(b,1,0,-7,1)
    b.gold=145
    reinforce(b,-1,1,3,-1)
  }],
  [12,'The Broken Anvil','Only half the gate still stands. Hold the forge for 145 seconds or break through first.',[2,1,1],b=>{
    b.bases[0].hp=500
    b.gold=335
    b.wave=3
  }],
  [4,'The Longbow Road','Three archers guard the road. Send shielded spearmen ahead of your bows and take the gate.',[0,1,1],b=>{
    reinforce(b,-1,2,14,-1)
    reinforce(b,-1,2,16,1)
    b.gold=290
  }],
  [14,'After the Breach','Both gates are cracked. Protect your weakened keep while your company finishes the siege.',[2,2,1],b=>{
    b.bases[0].hp=430
    b.bases[1].hp*=.68
    b.gold=250
  }],
  [9,'The Last Ferry','The tide turns in 155 seconds. A full pay chest buys time to send a Knight against the port.',[2,1,1],b=>{
    b.gold=450
    b.wave=3
    b.bases[1].hp*=.86
  }],
  [6,'Ambush in the Pass','A patrol has crossed the ridge. Your first Volley is ready. Save the miners and take the pass.',[1,1,1],b=>{
    b.mana=18
    reinforce(b,-1,1,-1,.7)
    reinforce(b,-1,1,2,-1)
    b.gold=280
  }],
  [11,'The Empty Treasury','Two extra miners report for duty with empty carts. Hold back the Knights and storm the gate.',[1,2,1],b=>{
    reinforce(b,1,0,-17,.5)
    reinforce(b,1,0,-18,1)
    b.gold=65
  }],
  [5,'The Winter Rearguard','The last wagons need 95 seconds. Stop the raiders at the mine or capture their keep.',[0,1,0],b=>{
    reinforce(b,-1,1,1,-1)
    reinforce(b,-1,1,6,.5)
    reinforce(b,-1,2,11,1)
    b.bases[0].hp=540
    b.gold=230
  }],
  [13,'The Far Bank','Your vanguard holds the ford. Send fresh troops to their line, then advance on the gate.',[2,1,2],b=>{
    b.line=-4
    for(const u of b.units)if(u.side===1&&u.type)u.x+=8
    reinforce(b,1,1,-5,1.3)
    b.gold=160
    b.salvo=9
  }],
  [8,'The Black Pennant','A champion carries the black pennant. Kill him and destroy his gate to claim the headland.',[1,1,2],b=>{
    const captain=b.units.find(u=>u.side===-1&&u.type===1)
    captain.hp=captain.max*=3.2
    captain.damage*=1.35
    captain.boss=true
    b.gold=300
  }],
  [10,'The Colliery','Raiders have reached the mine road. Drive them out and take their gate before they regroup.',[2,2,1],b=>{
    b.units.find(u=>u.side===-1&&u.x<10).x=-8
    b.gold=315
    b.mana=10
  }],
  [15,'The Pretender','Two royal bowmen join your ranks. Defeat Marshal Aldren and bring down the royal gate.',[2,1,2],b=>{
    reinforce(b,1,2,-17,.8)
    reinforce(b,1,2,-18,-.9)
    b.gold=140
    b.wave=2
  }]
]
// A second meeting on the same road changes both forces. Opening pressure
// is paid for in recruits or coin, so a response is always affordable.
const deployments=[
  ['',0,()=>{}],
  ['An enemy patrol leads the march.',75,b=>{
    reinforce(b,-1,1,1,1.3)
  }],
  ['Both armies bring reinforcements.',0,b=>{
    reinforce(b,1,2,-16,-1.2)
    if(b.units.some(u=>u.side===-1&&u.type===2))reinforce(b,-1,2,9,1.5)
    else reinforce(b,-1,1,4,1.5)
    b.wave=1
  }],
  ['Your levy faces two veteran guards.',60,b=>{
    reinforce(b,1,1,-13,1.6)
    for(const x of [11,14]){
      reinforce(b,-1,1,x,x===11?-1:1)
      const u=b.units.at(-1)
      u.hp=u.max=Math.round(u.max*1.35)
    }
  }]
]
export function daily(date=new Date()){
  const id=date.toISOString().slice(0,10)
  const day=Math.floor((date.getTime()-Date.UTC(2026,11,20))/86400000)
  const index=(day%raids.length+raids.length)%raids.length
  const [stage,title,orders,perks,prepare]=raids[index]
  const [detail,bounty,deploy]=deployments[((Math.floor(day/raids.length)%4)+4)%4]
  const brief=detail?orders+' '+detail:orders
  const seed=((day+100000000)*48271+13613)%2147483646+1
  return {id,title,brief,stage,seed,perks:[...perks],setup(b){
    b.daily=id
    if(stage===12)b.terrain=null
    if(stage===10)b.units=b.units.filter(u=>!u.raider)
    if(stage===7)b.muster=56
    b.crossing=false
    b.name=title
    b.brief=brief
    deploy(b)
    prepare(b)
    b.gold+=bounty
  }}
}
