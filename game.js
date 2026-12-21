import {journey,march} from './convoy.js'
import {allies,available,enlist} from './allies.js'
import {aimControl,lineControl,nearbyRanks} from './aim.js'
import {hornGuide,hornTarget,hornReady,firstClash,hammerReady,hammerWindow,shieldShot,bridgeFollow,bridgeShot,axeShot,lookoutShot,capeCharge,secondTarget,thrustLeft,thrustTarget,ridgeGuard,ridgeShot,guardCue,liveRate,commitAim,aimedSkills} from './contact.js'
import {fortMeters,fortPercent,scoutStrip,scoutTarget} from './scout.js'
import {collection,emblem} from './heraldry.js'
import {dispatch as fieldLetter} from './letters.js'
import {hint as terrainHint,forgeTarget,logPosition,flameTime,logTargets} from './terrainRules.js'
import {recorder,rehearse} from './review.js'
import {checkpoints} from './checkpoints.js'
import {daily} from './daily.js'
import {finishFocus,scoutReturn,followPoint,panCamera,returnDirection,fightCue,fightCenter,tracksFight,keepDanger,mineOutnumbered} from './pan.js'
import {installTouchGuard} from './touch.js'
import {beaconLit,dockX,dockEnd,winterEscort,escortPrompt,axeSortie,mineOrder,minePrompt,oaths,captains,feat,fieldObjective,marchCue,crossingOpen} from './orders.js'
import {setupFullscreen} from './fullscreen.js'
import {drill,practiceAfter,steelDrill,rescue,earnedDrills} from './drill.js'
import {dress,bust,musterReport,saltLine,guardReturn,openingOrder,westfordCue,musterCue,patrolPrompt} from './hud.js'
import {battle,firstShift,volleyCenter,minerLoad,mineReport,roster,stages,troopName,fireReady,fireTarget,burnWindow} from './battle.js'
import {fitting,forgePoints,equipRank,raidPortrait,fieldPortrait,portraitPose,campsite} from './camp.js'
import {finishScene,renderDispatch,renderCamp,viewportRevision,cameraShake,canvas,prepare,render,pick,position,track as follow,scout,burst} from './view.js'
import {atlas,milestones} from './atlas.js'
import {unlock,sound,music,mute,mix} from './audio.js'
const $=s=>document.querySelector(s),panel=$('#panel'),map=$('#atlas')
let save={cleared:0,perks:[0,0,0],best:{},difficulty:1,muted:false}
try{
 const stored=JSON.parse(localStorage.getItem('duskguard-v2'))
 if(stored&&Number.isInteger(stored.cleared)&&stored.cleared>=0&&stored.cleared<=15&&Array.isArray(stored.perks)&&stored.perks.length===3&&stored.perks.every(v=>Number.isInteger(v)&&v>=0&&v<=3)&&[0,1,2].includes(stored.difficulty)&&stored.best)Object.assign(save,stored)
}catch{}
const armsIndex=()=>Number.isInteger(save.arms)&&collection(save.best)[save.arms]?.available?save.arms:0
const persist=()=>{try{localStorage.setItem('duskguard-v2',JSON.stringify(save))}catch{}}
const splash=$("#splash")
let b,playing=false,rate=1,previous=performance.now(),next=0,timer=0,sceneTime=0,ending=0,visible=false
const pan=panCamera(position,scout,matchMedia('(prefers-reduced-motion: reduce)').matches)
const resumeFight=scoutReturn()
function track(){pan.cancel();follow()}
let current=Math.min(stages.length,save.cleared+1)
const clock=s=>{const whole=Math.floor(s+1e-8);return Math.floor(whole/60)+':'+String(whole%60).padStart(2,'0')}
const calm=matchMedia('(prefers-reduced-motion: reduce)').matches
let accumulator=0,impactPause=0
const points=()=>forgePoints(save)
const slots=checkpoints(save.cleared)
let shift=null,shiftClock=0,lastWrite=0
function saveBattle(){
 if(shift||!visible||!b||!playing||b.result)return
 slots.write(b,recording)
 lastWrite=b.time
}
function forgetBattle(){
 slots.clear(b)
 lastWrite=0
}
window.addEventListener('pagehide',saveBattle)
const difficulty=['Story','Standard','Veteran']
const sliders=[['music','Music',0,100],['effects','Effects',0,100],['pan','Flick speed',50,160]]
if(!save.settings||typeof save.settings!=='object'||Array.isArray(save.settings))save.settings={}
for(const [id,,min,max] of sliders){
 const value=save.settings?.[id]
 save.settings[id]=Number.isFinite(value)?Math.min(max,Math.max(min,value)):100
}
function applySettings(){
 const s=save.settings
 mix(s.music/100,s.effects/100)
 pan.tune(s.pan/100)
 cameraShake(s.shake!==false)
 mute(save.muted)
}
applySettings()
document.addEventListener('pointerdown',unlock,{once:true})
document.addEventListener('keydown',unlock,{once:true})
let icons=['M4 20 16 8M6 4Q17 2 21 17M10 5 19 14','M3 21 8 16M5 12 12 19M8 14 17 4 22 2 20 7 11 17Z','M3 4Q22 1 20 21ZM3 21 21 3M16 3H21V8','M12 2 21 6V12Q20 18 12 22Q4 18 3 12V6ZM12 6V18M8 11H16','M3 3H18V11H3ZM7 11V22H12V11M18 5H21V9H18']
icons.push('M4 22 17 4M11 3L18 8L22 11Q18 19 11 18L13 12L8 9Z')
function icon(i){return '<svg viewBox="0 0 24 24"><path d="'+icons[i]+'"/></svg>'}
const portrait=i=>'<span class="portrait-medal commander-'+i+'" aria-hidden="true"></span>'
function briefing(){
 const intro=$('#banner')
 const orders=musterCue(b)?.label||(b.stage===1&&b.seam()?'Train swordsmen and take the red gate.':b.oath?oaths[b.level-1][1]:openingOrder(b))
 intro.textContent=orders
 timer=Infinity
}
function banner(msg,seconds=3){
 caption($('#banner'),msg);timer=seconds
}
let recording,review
const deck=$('#review'),slider=$('#seek')
function buttons(html,actions){
 panel.innerHTML=html
 for(let [id,fn] of Object.entries(actions)){
 let el=panel.querySelector('#'+id);if(el)el.onclick=()=>{sound('select');fn()}
 }
 if(!panel.open)panel.showModal();panel.scrollTop=0
}
function rewards(select,stars,seals){
 const actions={back:()=>panel.close()}
 const skills={2:'Shoot past the front line',3:'Stop Knights with a javelin',4:'Charge through a crowd'}
 const arrowFan='<svg viewBox="0 0 52 52" aria-hidden="true">'+[-24,0,24].map(angle=>'<g transform="rotate('+angle+' 26 40)"><path d="M26 41V10" stroke="#f8d493" stroke-width="2.7"/><path d="M26 2L20 16L26 13L32 16Z" fill="#fff1cd"/><path d="M25 37L21 33V43L25 48ZM27 37L31 33V43L27 48Z" fill="#88b8ef"/></g>').join('')+'</svg>'
 const prizes=milestones(stages)
 const nextStage=prizes.find(m=>m.n>save.cleared)?.n
 const rows=prizes.map(({n,type,forge,volley,watch,steel,fire,horn})=>{
  const held=n<=save.cleared
  const ally=forge?allies[n/3-1]:null
  const art=horn?bust(4,9):steel?bust(1,3):type?bust(type,n+1):ally?portrait(n/3-1):fire||volley?arrowFan:emblem(armsIndex())
  const name=horn?'War Horn':steel?'Stonebridge steel':type?roster[type][0]+' · ◆ '+roster[type][1]:fire?'Fire arrows':volley?'Volley':ally?ally.name+' · '+ally.skill:'First light'
  const extras=[horn?'Charge through three soldiers to restore Volley once per battle':steel?'Swordsmen strike back on a close parry':type?skills[type]:fire?'Drag Volley onto a ram or gate once per battle':volley?'Call down arrows every 18s':ally?ally.tip.replace(/\.$/,''):'The convoy comes home',watch?'Night Watch':null,forge?'Forge +1':null].filter(Boolean)
  if(steel)extras.push(save.feather?'Gold feather earned':'Gold feather · Long shot the red Archer, then use Second shot on the guard')
  if(type&&ally)extras.push(ally.name+' joins your council')
  actions['prize'+n]=()=>{panel.close();select(n)}
  return '<button id="prize'+n+'" data-earned="'+held+'"><span class="prize-art">'+art+'</span><span><small>'+(held?'✓ ':n===nextStage?'Next · ':'')+n+' · '+stages[n-1][0]+'</small><strong>'+name+'</strong>'+extras.join(' · ')+'</span><b>›</b></button>'
 }).join('')
 buttons('<section class="prizes"><header><div><small>★ '+stars+' / 45 · '+seals+' / 15 oath seals</small><h1>Campaign rewards</h1></div><button id="back">Back</button></header><p>Win to earn these rewards. Tap a battle to find it on the map.</p><div class="prize-list">'+rows+'</div></section>',actions)
 const list=$('.prize-list'),next=list.querySelector('[data-earned="false"]')
 if(next)list.scrollTop=next.offsetTop
}
let dispatchView,raidView
function enterCampaign(n,oath=false){
 const checkpoint=slots.get('campaign',n,oath)
 if(checkpoint&&visible&&playing&&!b.result&&b.stage===n&&b.oath===oath&&!b.watch&&!b.daily){
  map.close();document.body.classList.add("fighting");music(b.level)
  return
 }
 start(n,checkpoint,false,oath)
}
function campaign(){
 music(0);panel.close();splash.close();document.body.classList.remove("fighting")
 let resume=visible&&b&&!b.result
 let root=atlas({story:save.difficulty===0,shield:emblem(armsIndex()),onTitle:title,best:save.best,available:points(),stages,cleared:save.cleared,current,onPlay:enterCampaign,savedTime:slots.time,onForge:()=>forge(),onRewards:rewards,onBack:resume?()=>{map.close();document.body.classList.add("fighting");if(playing)music(b.level)}:null})
 map.replaceChildren(root)
 dispatchView={target:root.querySelector(".vista"),last:0}
 if(!map.open)map.showModal()
 root.focus({preventScroll:true})
}
map.oncancel=e=>{e.preventDefault();if(visible&&b&&!b.result){map.close();document.body.classList.add("fighting");if(playing)music(b.level)}}
panel.oncancel=e=>{e.preventDefault();if(panel.querySelector(".workshop")){panel.querySelector("#cancel,#back,#done").click();return}if(panel.querySelector(".battle-report")){results();return}if(panel.querySelector(".controls-menu"))music(0);if(map.open||splash.open)panel.close();else if(!visible)title();else if(b?.result){if(b.daily||b.watch)title();else campaign()}else resume()}
let fittingView
const gearNames=['Mining','Armor','Weapons']
const gearUnits=['gold per load','health','damage']
const pointLabel=n=>n+' forge point'+(n===1?'':'s')
function pointHint(){
 if(points())return pointLabel(points())+' available'
 const next=Math.floor(save.cleared/3)*3+2
 return stages[next]?'Win '+stages[next][0]+' for a forge point.':'All forge points spent.'
}
function gearPage(title,content,items){
 buttons('<section class="workshop"><h2 tabindex="-1">'+title+'</h2>'+content+'</section>',items)
 panel.querySelector('h2').focus({preventScroll:true})
}
function fitGear(track,back,type=track===2?2:1){
 const {pair,full,limit,type:role}=fitting(save.cleared,armsIndex(),save.perks,track,type)
 const [left,right]=pair
 for(const item of pair)item.scene.feather=!!save.feather
 const figures=pair.map(({name,value},i)=>{
  const label=full?(i?'Equipped':'Original'):(i?'Upgrade':'Equipped')
  return '<figure><canvas aria-hidden="true"></canvas><figcaption>'+label+'<strong>'+name+'</strong>'+(track===1?Math.ceil(value):value)+' '+gearUnits[track]+'</figcaption></figure>'
 }).join('')
 const sample=role&&limit>2?'<button id="role" aria-label="Preview next troop after '+roster[role][0]+'">'+roster[role][0]+' ›</button>':role?'Swordsman':'First miner'
 const detail=['Each miner brings back 1.5 more gold per trip.','Everyone gains 4% of their base health.','All fighters gain 4% of their base damage.'][track]
 const action=!full&&points()>0?'<button class="primary" id="equip">Upgrade for 1 forge point</button>':''
 const hint=full?'All three ranks equipped.':action?detail:detail+' '+pointHint()
 gearPage(gearNames[track],'<div class="gear-pair">'+figures+'</div><div class="gear-choice"><div class="sample">'+sample+'</div><p>'+hint+'</p>'+action+'<button id="back">Back</button></div>',{
  back,role:()=>fitGear(track,back,role+1<limit?role+1:1),
  equip:()=>{
   if(full||!equipRank(save,track,left.rank))return
   persist();sound('upgrade');vibrate(20);back(right.name)
  }
 })
 fittingView={targets:[...panel.querySelectorAll('.gear-pair canvas')],pair}
}
function closeForge(){
 if(splash.open)return optionsMenu()
 panel.close()
 if(map.open)campaign()
}
function forge(done=closeForge,equipped=''){
 const handoff=done!==closeForge
 const again=name=>forge(done,name)
 const actions={done,more:()=>companyMenu(()=>forge(done))}
 const pair=[]
 const cards=save.perks.map((rank,i)=>{
  const type=i
  const preview=fitting(save.cleared,armsIndex(),save.perks,i,type)
  const item=preview.pair[preview.full?1:0]
  item.scene.card=true
  item.scene.feather=!!save.feather
  pair.push(item)
  actions['perk'+i]=()=>fitGear(i,again)
  const boost='+'+((rank||1)*(i?4:1.5))+(i?'%':'')+' '+gearUnits[i]
  return '<button class="gear-track" id="perk'+i+'"><canvas aria-hidden="true"></canvas><span>'+gearNames[i]+'<small>'+(rank?boost:'Next '+boost)+'</small></span><span class="rank">'+rank+'/3 ›</span></button>'
 }).join('')
 const note=equipped?equipped+' equipped.<br>'+pointHint():pointHint()
 gearPage('Forge','<p role="status">'+note+'</p>'+cards+(handoff?'':'<button id="more">'+(splash.open?'Company':'Company &amp; options')+'</button>')+'<button id="done"'+(equipped?' class="primary"':'')+'>'+(handoff?(equipped?'Continue':'Decide later'):'Done')+'</button>',actions)
 fittingView={targets:[...panel.querySelectorAll('.gear-track canvas')],pair}
}
function companyMenu(back){
 const here=()=>companyMenu(back)
 const spent=save.perks.reduce((a,v)=>a+v,0)
 const rows=[
  ['advisers','War council',()=>council(here,save.adviser,false)],
  ['colors','Banners',()=>wardrobe(here)],
  save.cleared&&['letters','Letters',()=>letters(save.cleared,here)],
  spent&&['refund','Reassign points',()=>gearPage('Return upgrades?','<p>Remove all equipment upgrades and recover '+pointLabel(spent)+' to spend again. Campaign progress stays intact.</p><button id="cancel">Cancel</button><button id="confirm">Return points</button>',{
   cancel:here,confirm:()=>{save.perks=[0,0,0];persist();back()}
  })],
  !splash.open&&['settings-company','Options',()=>optionsMenu(here)],
  ['back','Back',back]
 ].filter(Boolean)
 gearPage('Company',rows.map(([id,text])=>'<button id="'+id+'">'+text+'</button>').join(''),Object.fromEntries(rows.map(([id,,fn])=>[id,fn])))
}
function optionsMenu(back=()=>panel.close()){
 const here=()=>optionsMenu(back)
 const link=window.duskguardOffline?'':'<a id="download" href="offline.html" download="Duskguard.html">Download offline edition</a>'
 gearPage('Options','<button id="mode">Difficulty · '+difficulty[save.difficulty]+'</button><button id="audio">Controls &amp; sound</button>'+(splash.open?'<button id="equipment">Forge</button>':'<button id="guide">Field guide</button>')+'<button id="done">Done</button>'+link,{
  done:back,audio:()=>controlsMenu(here),equipment:()=>forge(),guide:()=>guide(here),
  mode:()=>{
   const actions={back:here}
   const levels=difficulty.map((name,i)=>{
    actions['mode'+i]=()=>{save.difficulty=i;persist();here()}
    return '<button id="mode'+i+'" aria-pressed="'+(save.difficulty===i)+'">'+name+'<small>'+['Enemies are 20% weaker','Standard health and damage','Enemies are 9.5% stronger'][i]+'</small></button>'
   }).join('')
   gearPage('Difficulty','<p>Applies to new battles.</p>'+levels+'<button id="back">Back</button>',actions)
  }
 })
}
function council(back,initial,advance=true){
 const active=available(save.adviser,save.cleared)?save.adviser:-1
 function appoint(id){
  if(id!==-1&&!available(id,save.cleared))return
  save.adviser=id;persist()
  if(id!==-1)sound('upgrade')
  back()
 }
 function offer(id,first=false){
  const member=allies[id]
  const detail='<p>'+member.tip+'</p><p>'+member.uses+' uses per campaign battle.</p>'
  const actions={appoint:()=>appoint(id),back:first?back:list}
  const choice=active===id?'':'<button id="appoint" class="primary">Appoint '+member.name+'</button>'
  const cancel=first?(active<0?'March alone':'Keep '+allies[active].name):'Back'
  gearPage(first?member.name+' offers help':member.name+' · '+member.skill,
   (first?'':'<p>'+member.story+'</p>')+detail+choice+'<button id="back">'+cancel+'</button>',actions)
 }
 function list(){
  const actions={back,alone:()=>appoint(-1)}
  const rows=allies.map((a,i)=>{
   if(!available(i,save.cleared))return ''
   actions['adviser'+i]=()=>offer(i)
   return '<button id="adviser'+i+'" aria-pressed="'+(active===i)+'">'+a.name+(active===i?' · Serving':'')+'<small>'+a.skill+'</small></button>'
  }).join('')
  const hint=rows?'Choose one adviser for later provinces. Advisers sit out oaths, daily battles and Night Watch.':'Win Windmill Hill to meet your first adviser.'
  gearPage('War council','<p>'+hint+'</p>'+rows+(active===-1?'':'<button id="alone">March alone</button>')+'<button id="back">Back</button>',actions)
 }
 if(advance&&available(initial,save.cleared))offer(initial,true)
 else list()
}
function wardrobe(back){
 const current=armsIndex(),actions={done:back}
 const cards=collection(save.best).map(({name,detail,available},i)=>{
  actions['arms'+i]=()=>{if(!available)return;save.arms=i;persist();sound('upgrade');wardrobe(back)}
  return '<button id="arms'+i+'" aria-pressed="'+(i===current)+'" '+(available?'':'disabled')+'>'+emblem(i)+'<strong>'+name+'</strong><span>'+(i===current?'Equipped':detail)+'</span></button>'
 })
 buttons('<section class="armory"><h1>Banners</h1><p>Earn all nine stars in a province to wear its colors. Banners change uniforms, shields and flags.</p><div>'+cards.join('')+'</div><button id="done" class="primary">Done</button></section>',actions)
}
function letters(stage,back){
 const letter=fieldLetter(stage)
 if(stage===1&&letter&&save.lamp)letter.text='Nell came back with the grain cart and a bowman at her side. She hung her pit lamp on our standard so he could find us after dark.'
 if(!letter||stage>save.cleared)return
 const head='<small>Field letter '+stage+' / '+save.cleared+' · '+stages[stage-1][0]+'</small>'
 const body='<div class="council">'+portrait(letter.portrait)+'<h1>'+letter.author+'</h1></div><blockquote>“'+letter.text+'”</blockquote>'
 const nav='<div class="row"><button id="older" '+(stage===1?'disabled':'')+'>Earlier</button><button id="back" class="primary">Back</button><button id="later" '+(stage===save.cleared?'disabled':'')+'>Later</button></div>'
 const film=stage===15&&(!visible||b?.result)&&!calm?'<button id="film">Watch First light</button>':''
 buttons('<section class="letters">'+head+body+film+nav+'</section>',{back,film:epilogue,older:()=>letters(stage-1,back),later:()=>letters(stage+1,back)})
}
function confirmReset(){
 const cancel=()=>controlsMenu(()=>optionsMenu())
 buttons('<small>Campaign · '+save.cleared+' / 15</small><h1>Reset progress?</h1><p>Erase all victories, upgrades, banners, records and unfinished battles in this browser? You’ll start at Westford on Standard. Sound and controls stay the same.</p><p>This cannot be undone.</p><div class="row"><button id="cancelReset" class="primary">Cancel</button><button id="erase">Erase progress</button></div>',{
  cancelReset:cancel,
  erase:()=>{
   const fresh={cleared:0,perks:[0,0,0],best:{},difficulty:1,muted:save.muted,settings:save.settings}
   try{slots.reset(fresh)}catch{
    buttons('<h1>Reset incomplete</h1><p>Could not update browser storage. Check site permissions and try again.</p><button id="back">Back</button>',{back:cancel})
    return
   }
   save=fresh;current=1;b=null;recording=null;review=null;lastWrite=0
   title()
  }
 })
 $('#cancelReset').focus()
}
function controlsMenu(back){
 const s=save.settings
 const rows=sliders.map(([id,label,min,max])=>'<label>'+label+'<input id="'+id+'-mix" type="range" min="'+min+'" max="'+max+'" step="5" value="'+s[id]+'"><output id="'+id+'-value">'+s[id]+'%</output></label>').join('')
 const toggle=(id,name,on)=>'<button id="'+id+'" aria-pressed="'+on+'">'+name+' '+(on?'on':'off')+'</button>'
 const haptics=typeof navigator.vibrate==='function'
 const options=toggle('returnSwitch','Auto-return',s.returnFight??!calm)+toggle('soundSwitch','Sound',!save.muted)+toggle('shakeSwitch','Shake',!calm&&s.shake!==false)+(haptics?toggle('tapSwitch','Haptics',!!s.taps):'')
 function update(){applySettings();persist();controlsMenu(back)}
 buttons('<section class="controls-menu"><h1>Controls</h1>'+rows+'<div class="row">'+options+'</div><div class="row"><button id="defaults">Reset controls</button>'+(splash.open?'<button id="resetProgress">Reset progress</button>':'')+'<button id="done" class="primary">Done</button></div></section>',{
  resetProgress:confirmReset,
  returnSwitch:()=>{s.returnFight=!(s.returnFight??!calm);update()},
  soundSwitch:()=>{save.muted=!save.muted;update();if(!save.muted){unlock();sound('select')}},
  shakeSwitch:()=>{s.shake=s.shake===false;update()},
  tapSwitch:()=>{s.taps=!s.taps;update();vibrate(14)},
  defaults:()=>{Object.assign(s,{music:100,effects:100,pan:100,returnFight:!calm,shake:true,taps:false});save.muted=false;update()},
  done:()=>{music(0);back()}
 })
 $('#shakeSwitch').disabled=calm
 for(const [id] of sliders){
  const input=$('#'+id+'-mix')
  input.oninput=()=>{
   s[id]=+input.value
   $('#'+id+'-value').textContent=input.value+'%'
   applySettings()
   if(id==='music')music(b?.level||1)
  }
  input.onchange=()=>{persist();if(id==='effects')sound('train')}
 }
}
function vibrate(ms){if(save.settings.taps&&navigator.vibrate)navigator.vibrate(ms)}
function guide(back,section=0){
 const tabs=['Orders','Troops','Sieges']
 const nav=tabs.map((label,i)=>'<button id="guide'+i+'" aria-pressed="'+(section===i)+'">'+label+'</button>').join('')
 const pages=[
  [
   ['Start a company','Miners move up the road when the first seam runs out. After the second, they go home. Tap gold to compare returns or refund waiting troops. Keep swords in front of bows.'],
   ['Raiding a mine','In the first three battles, both gates pay for recruits. Tap a fighter, then a red miner to intercept a load. Scout the red gate to see training times. At Westford the red miner takes shelter during a siege and returns if you withdraw. At the bridge and mill, an Archer guards the workers on Standard and Veteran. Extra patrols cost 195 gold. Both gates earn gold over time.'],
   ['Command the line','Tap Hold to stop. Drag Hold back onto the road to regroup at the flag. Fall back to the gate. During a raid this pauses mining and calls workers home. Hold or Attack sends them back to work. Flick to scout. Auto-return brings you back to combat after a quiet pause. Toggle it in Controls. Tap crossed swords on the map to see a fight, or the edge arrow to follow again. Blue and red bars show keep health after the first hit.'],
   ['Cape Guard','A line of three or more Archers without melee support can draw a charge. Queue any melee fighter before the countdown ends. If the Knight rides out, brace a Spearman on Hold.'],
   ['Tidehaven and Ash Ridge','On Standard and Veteran, four Archers without melee cover can draw a tower shield. Get a melee fighter into the first training slot within nine seconds. If the shield arrives, send two Swordsmen or throw a javelin.'],
   ['Tower shield patrol','From Black Forge through Abbey Road on Standard and Veteran, three or more Archers outnumbering your Spearmen can draw a tower shield. A Swordsman or Knight in the field or first in training deters it. Tap the marked Spearman, then Javelin to break it. A rolling log works too.'],
   ['Abbey Road','On Standard and Veteran, keep two soldiers across the flag for four seconds to stop the Abbey Knight. Otherwise brace a Spearman on Hold or hit him with a javelin before impact. Stopping his charge breaks his gold armour and restores Volley.'],
   ['Face Aldren','On Standard and Veteran in the final campaign battle, an exposed hammer hit calls guards. The first brings a tower shield. Break it with a sword or javelin. Hold to block. Tap Hold in the final 0.9 seconds with melee troops in front to stop tower fire for 6 seconds.'],
   ['Gold feather','At Stonebridge, take the opening Long shot at the red Archer. Tap the guard for a free second arrow within two seconds. Land both hits to earn gold feathers for your Archers.'],
   ['Time a parry','When attacking, tap Hold as the shield turns gold. Block 88% of melee damage for 0.9s and stagger attackers. Recharges in 6s.'],
   ['War Horn','After Cape Guard, spend Volley and lead a Knight. Tap Rally or drag a charge through three soldiers to restore Volley once per campaign battle. Gates and rams do not count.'],
   ['Aim a volley','Tap Volley for the largest group or drag it onto the road. Arrows land half a second later. At Tidehaven, tap Hit beacon to spend Volley on the fire before the raiders land.'],
   ['Fire arrows','After Ash Ridge, drag Volley onto a ram to burn it for 270 extra damage or onto the enemy gate for 120 damage and six seconds without regular tower shots or scheduled reinforcements. Horn volleys still land. At Black Forge only rams can burn, and none come on Story. Tap Volley to save your fire shot.'],
   ['Fire from your gate','At Westford, each gate can fire one volley. Gold arrows show who is in range. Tap Fire volley to hit everyone marked. Your tower then takes 9 seconds to reload. If the red guards break through, Fall back and let them bunch up before firing.'],
   ['Survive a volley','At the horn, Hold until impact to block 88% of arrow damage, then Attack. At Westford this keeps four helmeted guards behind the gate and silences the tower for 9 seconds. From Windmill Hill, exposed hits can trigger a counterattack. At the mill, a second hit in a row can bring an extra sword. Hold to stop the raid or drag Long shot onto the Woodsman.']
  ],[],
  [
   ['At the gate','Both keeps fire. At stages 2–7 towers can target four close troops. At Stonebridge, drag Long shot onto the red gate banner to stop extra arrows for 9 seconds. They also stop at half gate health.'],
   ['Stop a patrol','At Stonebridge and Windmill Hill, scouts can send an extra Swordsman and Archer if you only have one kind of fighter. Start training the highlighted recruit before the countdown ends. Tap gold to move them up the queue.'],
   ['Enemy scouts','On North Pass and Salt Road, three or more unsupported swords can draw two Woodsmen. Unsupported bows can bring an extra shield. Start training the highlighted recruit or a Spearman before the countdown ends to turn them back. Only the first training slot counts.'],
   ['Salt Road','On Standard and Veteran, tower shields arrive if you miss the flag. They stop arrows and blunt spears. Train one Swordsman for each shield. The sword count includes recruits in training. A sword hit breaks one. Tap a marked Spearman, then a tower shield in reach. Throw again after seven seconds.'],
   ['Break the patrol','At a gold flag, hold two fighters across for four seconds during the countdown to cut off reinforcements.'],
   ['Ash Ridge','Train an Archer before expanding. Tap the gold bell or Fall back to shelter miners. Tap the blue bell or Hold for one covering volley in the first 22 seconds on Standard or Veteran.'],
   ['Iron Hill','Tap Burn ram to spend Fire arrows or lead a Knight to intercept. After a second hit a Woodsman leaves the ram to raid the mine. Use Long shot to stop him.'],
   ['Black Forge','On Standard and Veteran, tap Break ram to shatter a ram’s axle. For a longer roll, save Volley. Tap Burn ram near the mine, then Fire log while it burns. You can also drag Volley onto the ram. Releasing a burning log restores Volley. The first is ready at 30 seconds. The second takes 30 seconds to load. Release your soldier to see the button.'],
   ['Stop the ram','On Iron Hill in Standard and Veteran, tap a Knight and then the ram. It rolls past soldiers and hits the gate for 190. Capture the flag to stop a second ram.'],
   ['Guide the trebuchet','From stage 2, siege crews arrive at 2:00. Push two across the middle 1s before each shot to hit the gate for 16%.'],
   ['Artillery duel','From stage 2, untimed Standard and Veteran assaults enter a duel at 3:00. Keep two across or lose 25% gate health. Kingsford comes under fire at 1:00. No duels in oaths or raids.']
  ]
 ]
 let html='<section class="fieldbook"><div class="book-head">'+(splash.open&&save.cleared?'<button id="drills">Practice</button>':'<small>Field guide</small>')+'<button id="back">Back</button></div><div class="book-tabs">'+nav+'</div>'
 if(section===1){
  html+='<p>Press and hold a crowd to choose a fighter. While leading, hold an enemy to aim a skill. Charge shows how many targets are in reach. Tap a blue fighter, then open ground to move or a red soldier to pursue. Tap the wall above defenders to focus the gate. Tap a skill for a quick strike or drag it onto a foe to lunge, shoot, throw a javelin or charge. Release on empty ground to cancel. All fighters share a seven-second skill cooldown. Release returns your fighter to formation.</p>'
  const tips=['Tap ◆◆ at the mine to swing for +18 gold or ◆ on the walk back for +12. Paid at the gate. Three bonuses per battle. Up to four Miners.','Tap open ground beyond a nearby enemy to sprint past. Staggers one foot soldier. The gold ring refills in 6s. Cleave hits up to three foes. After Cleave or Lunge, tap the gold Thrust button to hit one wounded foe again.','Punishes swords. Drag Long shot to bring down a Woodsman or reach a bowman behind the line. An aimed kill gives that Archer two seconds to fire a Second shot at a nearby foe.','Shields against arrows and stops Knights. Bash pushes enemies back. Keep spears below 60% of fighters to avoid sword rushes on Standard and Veteran.','Crush breaks gates and hits up to four targets. Watch for spears.']
  roster.forEach(([name,cost],i)=>html+='<div class="wide">'+icon(i)+'<span><strong>'+name+' · ◆ '+cost+'</strong>'+tips[i]+'</span></div>')
 }else html+='<div class="book-grid">'+pages[section].map(([heading,text])=>'<article><strong>'+heading+'</strong><p>'+text+'</p></article>').join('')+'</div>'
 buttons(html+'</section>',{back,drills:practiceMenu,guide0:()=>guide(back),guide1:()=>guide(back,1),guide2:()=>guide(back,2)})
}
const training=$('#training')
training.onclick=()=>{
 if(shift||!visible||!b||b.result||review||procession)return
 volleyDrag.cancel();lineDrag.cancel();aiming.cancel();pan.cancel();saveBattle();music(0)
 showTraining()
}
function showTraining(scroll=0){
 const actions={resume}
 function revise(kind,i){
  if(!b.revise(kind,i))return
  recording.command(kind,i)
  saveBattle();hud()
  showTraining(kind==='next'?0:$('#lineup').scrollTop)
 }
 const {loads,next,payback}=mineReport(b)
 const income=!b.oreLeft?'Both seams exhausted':b.sheltering()?'Mining paused':loads.length?'Gold per load · '+loads.join(' / '):'Mine empty'
 const stock=!b.oreLeft?'Gate income continues':(b.mineX===-16?'Home':'Road')+' seam · '+b.seamLeft+(b.seamLeft===1?' load left':' loads left')
 const quote=!next?'':b.oreLeft<payback?'Too little ore to repay a new hire':'Next miner earns '+next+' per trip'
 const mine='<div class="mine-report"><div><strong>'+stock+'</strong><br>'+income+'<br>'+quote+'</div>'+
  (next?'<button id="hire-miner" '+(b.can(0)?'':'disabled')+'>Miner ◆ '+roster[0][1]+'</button>':'')+'</div>'
 actions['hire-miner']=()=>{
  if(!b.train(0))return
  recording.command('train',0)
  playing=true;saveBattle();hud();showTraining()
 }
 let ticks=0
 const list=b.queue.map((q,i)=>{
  ticks+=Math.ceil(q.t*30-1e-8)
  const [name,cost]=roster[q.i]
  if(i>1)actions['prioritize'+i]=()=>revise('next',i)
  if(i)actions['refund'+i]=()=>revise('refund',i)
  const when=(ticks/30).toFixed(1)+'s'
  return '<li>'+bust(q.i,b.stage)+'<div><strong>'+name+'</strong><span>'+(i?'Ready in ':'Training · ')+when+(q.i===0?' · +'+minerLoad(loads.length+b.queue.slice(0,i+1).filter(v=>!v.i).length,b.perks[0])+'/load':'')+'</span></div>'+
   (i>1?'<button id="prioritize'+i+'" aria-label="Train '+name+' next">Next</button>':'')+
   (i?'<button id="refund'+i+'" aria-label="Cancel '+name+' and refund '+cost+' gold">+◆ '+cost+'</button>':'')+'</li>'
 }).join('')
 buttons('<section class="training-list"><header><h2 tabindex="-1">Training</h2><span>◆ '+Math.floor(b.gold)+'</span><button id="resume">Resume</button></header>'+
 '<p>'+musterReport(b)+(b.queue.length>1?'<br>Tap a gold amount to refund a waiting recruit.':'')+'</p>'+
 mine+'<ol id="lineup">'+list+'</ol></section>',actions)
 panel.querySelector('h2').focus({preventScroll:true})
 $('#lineup').scrollTop=scroll
}

const pauseIcons={
 resume:'M7 4v16l12-8z',
 restart:'M4 10a8 8 0 1 1 1 7M4 4v6h6',
 options:'M3 7h3m5 0h10M3 17h10m5 0h3M6 7a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M13 17a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0',
 leave:'M10 4H4v16h6M9 12h12m-5-5 5 5-5 5',
 back:'M20 12H4m7-7-7 7 7 7',
 guide:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
 screen:'M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5'
}
function pauseList(heading,rows){
 const items=rows.map(([id,label,fn,symbol])=>'<button id="'+id+'"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+pauseIcons[symbol||id]+'"/></svg>'+label+'</button>').join('')
 buttons('<section class="pause-list"><h2 tabindex="-1">'+heading+'</h2>'+items+'</section>',Object.fromEntries(rows.map(([id,label,fn])=>[id,fn])))
 panel.querySelector('h2').focus({preventScroll:true})
}
function battleOptions(){
 pauseList('Options',[
  ...(shift?[['skip','Skip introduction',()=>{save.mined=true;persist();start(1)},'resume']]:[]),
  ['audio','Controls & sound',()=>controlsMenu(battleOptions),'options'],
  ['guide','Field guide',()=>guide(battleOptions)],
  ['screen',document.fullscreenElement||document.webkitFullscreenElement?'Exit full screen':'Full screen',()=>fullScreen().then(battleOptions)],
  ['home','Main menu',title,'leave'],
  ['back','Back',pause]
 ])
}
function pause(){
 volleyDrag.cancel();lineDrag.cancel();aiming.cancel()
 pan.cancel()
 saveBattle()
 music(0)
 const home=b.watch||b.daily
 pauseList('Paused',[
  ['resume','Resume',resume],
  ['restart','Restart',()=>pauseList('Restart battle?',[
   ['back','Cancel',pause],
   ...(!home&&!b.oath&&b.stage===1&&!shift?[['mine','Start at the mine',()=>start(1,null,false,false,null,true),'restart']]:[]),
   ['restart','Restart battle',()=>start(b.stage,null,b.watch,b.oath,b.daily)]
  ])],
  ['options','Options',battleOptions],
  ['leave',home?'Main menu':'Campaign map',home?title:campaign]
 ])
}
function reviewPlayback(running){
 const key=$('#play-log')
 key.classList.toggle('running',running)
 key.textContent=running?'':'▶'
 key.setAttribute('aria-label',running?'Pause replay':'Play replay')
}
function openReview(back,highlight,raid=null){
 const r=recording.reader()
 const at=highlight?Math.max(r.first,highlight.tick-120):r.first
 review={...r,back,raid,at:raid?.tick??at,highlight,rate:1,auto:true,lastTick:-1}
 $('#practice-log').hidden=true
 $('#try-orders').hidden=!!(b.daily||b.watch||b.oath)
 $('#moment').hidden=!r.moments.length
 slider.min=r.first;slider.max=r.last;slider.value=review.at
 reviewPlayback(true)
 $('#log-rate').textContent='1×'
 $('#hud').hidden=true
 panel.close();deck.hidden=false
 prepare(b.level);pan.cancel()
 if(raid)tryOrders()
}
function closeReview(){
 const {back}=review
 tactics.hidden=true;$('#log-previous').textContent=''
 review=null;deck.hidden=true;$('#hud').hidden=false
 prepare(b.level)
 render(b,sceneTime,.1)
 back()
}
$('#exit-log').onclick=closeReview
$('#moment').onclick=()=>{
 const r=review
 if(!r?.moments.length)return
 const m=r.moments.find(m=>m.tick>(r.highlight?.tick??r.at)+1)||r.moments[0]
 r.highlight=m;r.at=Math.max(r.first,m.tick-38);r.lastTick=-1;r.auto=true
 reviewPlayback(true)
 sound('select')
}
slider.oninput=()=>{
 review.highlight=null
 review.at=+slider.value;review.auto=false;reviewPlayback(false)
 review.lastTick=-1
}
$('#play-log').onclick=()=>{
 if(review.at>=review.last){review.at=review.first;review.lastTick=-1}
 review.auto=!review.auto
 reviewPlayback(review.auto)
}
$('#log-rate').onclick=()=>{
 review.rate=review.rate===1?2:review.rate===2?.5:1
 $('#log-rate').textContent=review.rate+'×'
}
const tactics=$('#rehearsal'),practiceOrders=[...tactics.children].slice(0,3)
function tryOrders(){
 const r=review
 if(!r.drill)r.previous=null
 else if(r.drill.done)r.previous=trialSummary(r.drill)
 const drill=r.raid?r.raid.practice():rehearse(r.seek(Math.floor(r.at)))
 if(!drill)return
 drill.state.arms=b.arms;drill.state.rehearsing=true
 r.lastRally=null;r.drill=drill;r.camera=null;r.fraction=0;r.auto=false
 reviewPlayback(false)
 $('#try-orders').hidden=true
 tactics.hidden=false
 prepare(b.level)
 sound('select')
}
const drillFire=$('#practice-fire')
drillFire.onclick=()=>{
 const d=review?.drill
 if(d?.burnRam())sound(d.state.barrage?.fire?'pulse':'select')
}
const shieldButton=$('#practice-shield')
function practiceThrow(){
 const d=review?.drill
 if(d?.throwAtShield())sound(d.started?'bow':'select')
}
shieldButton.onclick=practiceThrow
deck.onclick=e=>{
 if(e.target!==deck)return
 const trial=review?.drill
 if(trial&&!trial.done&&trial.state.stage===10){
  const {bell}=pick(e,trial.state)
  if(bell!=null)practiceOrders[bell].click()
  return
 }
 if(!review?.raid?.shield)return
 const d=review.drill,guide=shieldShot(d.state)
 if(!guide)return
 const target=d.state.selected?guide.target:guide.bow
 if(pick(e,{units:[target],practiceTarget:d.state.selected?null:target},8).unit===target)practiceThrow()
}
const retryRaid=$('#raid-retry')
retryRaid.onclick=()=>{
 if(!review?.raid||!review.drill?.done)return
 review.back=()=>start(b.stage)
 closeReview()
}
$('#try-orders').onclick=$('#redo-orders').onclick=tryOrders
$('#end-orders').onclick=()=>{
 $('#practice-log').hidden=true
 review.raid=null;review.drill=null;review.lastTick=-1
 tactics.hidden=true;$('#log-previous').textContent='';$('#try-orders').hidden=false
 prepare(b.level);sound('select')
}
practiceOrders.forEach((v,i)=>v.onclick=()=>{
 if(review.raid?.ram)return
 if(review.raid?.horn&&!review.drill.started)sound('gateHorn')
 if(review.raid?.hammer&&!review.drill.started)sound('hammerLift')
 review.drill.order(i)
 sound(['retreat','hold','attack'][i])
})
$('#practice-log').onclick=()=>{
 if(review?.drill?.rollLog())sound('breach')
}
function trialSummary(d){
 return d.miners+' miner'+(d.miners===1?'':'s')+' · '+d.lost+' total lost · Gate '+fortPercent(d.state.bases[0])+'%'
}
function drawPractice(r,dt){
 const d=r.drill,s=d.state
 if(d.started&&!d.done&&!document.hidden){
  r.fraction+=dt*30*(s.stage===10?liveRate(s,1):1)
  while(r.fraction>=1&&!d.done){
   const before=s.time
   d.advance();r.fraction--
   if(hammerWindow(s,before))sound('braceNow')
   for(const [name,x,z,side,victim] of s.events){
    if(name==='ignite'){sound('breach');burst('heavy',x,z)}
    if(name==='embers'){sound('upgrade');vibrate(16)}
    if(name==='axle'){sound('breach');vibrate(24)}
    if(name==='shatter'){sound('shatter');vibrate(22)}
    if(['hit','parry','heavy','block','fall','shaft','bow'].includes(name)){
     sound(name,0,victim);burst(name,x,z,side,victim)
    }
   }
  }
  if(d.done)sound('bell')
 }
 const front=Math.max(-17,...s.units.filter(u=>u.type&&u.side===1).map(u=>u.x))
 const foe=Math.min(18,...s.units.filter(u=>u.side<0).map(u=>u.x))
 const shields=r.raid?.shield
 const guide=shields&&shieldShot(s)
 if(guide)r.shieldX=(guide.bow.x+guide.target.x)/2
 const axle=r.raid?.ram
 const horn=r.raid?.horn
 const burning=axle&&d.lit?(logPosition(s)??10):null
 const target=burning!=null?Math.min(burning+1,10):horn?s.targetX:axle?Math.max(-17,(forgeTarget(s)?.x??s.terrain.axleX??-10)-1.5):shields?r.shieldX:r.raid?.hammer?(s.units.find(u=>u.marshal)?.x??front)-1:r.raid?-16:(front+Math.min(front+7,foe))*.5
 scout(r.camera==null?target:r.camera+(target-r.camera)*(1-Math.exp(-dt*5)))
 r.camera=position().focus
 const status=d.done?(s.result<0?'Keep lost':s.result>0?'Victory':'Practice complete'):d.started?'Practice · '+d.left+'s':'Practice · Choose an order'
 caption($('#log-info'),status)
 const practiceLog=$('#practice-log')
 const wait=d.fireWait
 drillFire.hidden=wait==null
 if(wait!=null){
  drillFire.disabled=wait>0&&d.started
  caption(drillFire,wait?d.started?'Fire in '+wait+'s':'Wait '+wait+'s':'Burn ram')
 }
 practiceLog.hidden=d.done||shields||axle&&(d.rolled||d.outcome||s.barrage?.fire)||s.stage!==12||!s.terrain?.logs
 if(!practiceLog.hidden)logButton(practiceLog,s)
 const counts=trialSummary(d)
 caption($('#log-previous'),d.done&&r.previous?'Prior run · '+r.previous:'')
 const rally=mineOrder(s)
 if(rally!==r.lastRally){
  if(rally===0||rally===1){sound('bell');vibrate(16)}
  r.lastRally=rally
 }
 const duel=r.raid?.hammer
 const marshal=duel&&s.units.find(u=>u.overhead)
 const remaining=marshal?marshal.impactAt-s.time:0
 const parry=duel&&!d.outcome&&remaining<=.87&&hammerReady(s,marshal)
 shieldButton.hidden=!shields||d.started||d.done
 if(shields){
  caption(shieldButton,s.selected?'Javelin':'Spearman')
  caption($('#log-info'),d.outcome||'Practice · '+s.name)
  caption($('#log-previous'),'')
 }else if(axle){
  caption($('#log-info'),d.outcome||(d.done?status:d.lit?'Fire log':'Black Forge'))
  caption($('#log-previous'),'')
 }else if(duel){
  caption($('#log-info'),d.outcome||(d.done?'Practice complete':d.started?'Hammer · '+Math.max(.1,remaining).toFixed(1)+'s':'Practice · Aldren'))
  caption($('#log-previous'),'')
 }else if(horn){
  caption($('#log-info'),d.outcome||(!d.started?'Practice · '+s.name:'Arrows · '+Math.ceil(s.warning)+'s'))
  caption($('#log-previous'),'')
 }else if(r.raid){
  const n=d.workersLost,delta=r.raid.lost-n
  const headline=d.done?(n===0?'All miners survived':delta>0?delta+' more saved':n+' lost'):d.started?'Save the miners · '+d.left+'s':'Practice · Save the miners'
  caption($('#log-info'),headline)
  caption($('#log-previous'),d.done?'Miners lost · Battle '+r.raid.lost+' · Practice '+n:'')
 }
 const timing=horn&&s.stage===1?
  d.outcome==='Volley hit'?'Guards released · Reset to try again':d.outcome==='Blocked'?'Your line held the gate guards back':d.outcome?'Arrows avoided':!d.started?'Tap Attack to replay the horn':s.order===1?'Stay on Hold until impact':'Tap Hold before the arrows land':
  horn&&(d.outcome==='Volley hit'?'Hit · Hold through impact next time':d.outcome?'Raid stopped · Attack after impact':!d.started?'Tap Attack to begin, then Hold at the horn':s.order===1?'Stay on Hold until impact':'Tap Hold to stop the raid')
 let forgeTip
 if(axle){
  const hot=flameTime(s)
  forgeTip=d.outcome==='Gate hit'?'Reset and try again':
   d.lit&&s.terrain.scorched?'Escort hit · '+s.terrain.scorched:
   d.lit&&!d.outcome?'Rolling through the ranks':
   d.outcome?s.time<92&&s.terrain.logs?'Save a log for the next ram':'Ram stopped':
   d.rolled?'Rolling log':s.barrage?.fire?'Wait for the flames':
   hot?'Tap Fire log · '+Math.ceil(hot)+'s':
   wait===0?'Burn ram, then tap Fire log':wait?'Break now or wait for fire':'Roll a log under the wheels'
 }
 const recap=timing||forgeTip|| (shields?(d.outcome?s.units.some(u=>u.pavise)?'Throw again after 7s or send swords':'Now arrows can get through':d.started?'Javelin away':s.selected?'Tap the shield or Javelin':'Tap the marked Spearman'):duel?(d.outcome?({Hit:'Reset and Hold before impact',Blocked:'Shields held · No guards called',Parried:s.bases[1].hp>0?'Tower silenced · Aldren staggered':'Aldren staggered',Avoided:'Hammer avoided'})[d.outcome]:!d.started?'Tap Attack to start, then Hold':s.order===1?'Stay on Hold':parry?'Hold now to parry':'Hold to block the hammer'):r.raid&&d.done?(s.terrain.cover!=null?'Covering fire called':'Tap Hold when the bell turns blue'):null)
 caption($('#log-line'),recap??(!d.done&&rally!=null?minePrompt(rally):!d.done&&s.time-s.terrain?.cover<1.6?'Covering fire · Miners returning':!d.started?'12 seconds · No new recruits or rewards':!d.done&&s.warning?'Incoming arrows · Hold':counts))
 retryRaid.hidden=!r.raid||!d.done
 for(const [i,v] of practiceOrders.entries()){
  v.hidden=!!axle||!!shields||!retryRaid.hidden||!!horn&&s.stage===1&&i===0
  v.disabled=d.done||!!d.outcome
  v.classList.toggle('chosen',d.started&&s.order===i)
  v.classList.toggle('ready',horn?!d.outcome&&i===(d.started?1:2):duel?(!d.started?i===2:i===1&&parry):rally!=null?i===rally:i===1&&!!guardCue(s))
 }
 render(s,s.time,dt,0,guide||null)
}
function drawReview(dt){
 const r=review
 if(r.drill){drawPractice(r,dt);return}
 if(r.auto)r.at=Math.min(r.last,r.at+dt*r.rate*30)
 if(r.at>=r.last&&r.auto){r.auto=false;reviewPlayback(false)}
 const tick=Math.floor(r.at)
 const resized=r.viewport!==viewportRevision
 r.viewport=viewportRevision
 if(!resized&&tick===r.lastTick&&tick!==r.last)return
 if(tick===r.last){
  if(r.lastTick!==tick)r.tail=0
  else if(!resized&&r.tail>=1.15)return
  else r.tail+=dt
 }else r.tail=0
 const state=r.seek(tick)
 $('#try-orders').disabled=!!state.result
 state.arms=b.arms
 if(r.lastTick<0)prepare(state.level)
 r.lastTick=tick;slider.value=tick
 const troops=state.units.filter(u=>u.type&&u.side===1)
 const front=Math.max(-17,...troops.map(u=>u.x))
 const foe=Math.min(18,...state.units.filter(u=>u.side<0).map(u=>u.x))
 if(r.highlight&&tick>r.highlight.tick+49)r.highlight=null
 const event=r.highlight||r.moments.find(m=>tick>=m.tick&&tick<=m.tick+40)
 scout(state.result?finishFocus(state):r.highlight?.x??state.selected?.x??(front+Math.min(front+7,foe))*.5)
 $('#log-info').textContent=clock(state.time)+' / '+clock(b.time)+'  ·  '+['Fall back','Hold','Attack'][state.order]+'  ·  ◆ '+Math.floor(state.gold)
 $('#log-line').textContent=event?(tick<event.tick?'Coming up · ':'')+event.label:troops.length+(troops.length===1?' fighter  ·  ':' fighters  ·  ')+state.losses+' lost  ·  '+state.kills+' defeated'
 render(state,state.time+r.tail,dt*r.rate,r.tail)
}
function resume(){panel.close();if(playing||shift)music(b.level)}
function start(n,restore=null,watch=restore?.watch||false,oath=restore?.oath||false,day=restore?.daily,fromMine=false){
 openingBow=null;lastWrite=0
 $('#hud .deposit')?.remove()
 pan.cancel()
 accumulator=impactPause=0
 const challenge=day?daily(new Date(day)):null
 current=watch||challenge?Math.min(save.cleared+1,15):n;panel.close();map.close();splash.close();document.body.classList.add("fighting");$("#hud").hidden=false;$("#hud").inert=false
 b=battle(n,fromMine?[0,0,0]:challenge?.perks||restore?.perks||[...save.perks],challenge?1:restore?.difficulty??save.difficulty,watch,oath,challenge?.seed)
 if(challenge){challenge.setup(b);b.daily=challenge.id}
 b.coachSword=n===1&&(fromMine||!save.cleared)&&!watch&&!oath&&!challenge
 if(restore)b.restore(restore)
 else {enlist(b,save.adviser,save.cleared);slots.clear(b)}
 if(b.coachSword&&restore?.guidedSword&&b.selected?.type===1)b.guidedSword=b.selected
 b.arms=armsIndex()
 b.feather=!!save.feather
 recording=recorder(b,restore?.history)
 dress(b.stage)
 cardSize=-1
 alarmAt=mineAlertAt=-Infinity;lastMineOrder=null;keepAlert.hidden=true;prepare(b.level);rate=1;$('#speed').textContent='1×';playing=false;visible=true;ending=0
 recruits.forEach((el,i)=>el.hidden=i>=b.limit||b.banned(i))
 // Keep the background flush with the last unlocked troop card.
 $('#hud nav').style.maxWidth=b.stage===1?'360px':recruits.filter(el=>!el.hidden).length*130+'px'
 $('#spell').hidden=n<6||b.banned(2)
 if(openingShot()){scout(followPoint(b,position().width));track()}
 briefing();sound('start');hud();next=0
 shift=!restore&&b.coachSword&&(fromMine||!save.mined)?firstShift(b):null
 $('#shift').hidden=!shift
 if(shift){
  shiftClock=0
  b.rehearsing=true
  banner('',0);scout(-18);shiftHud()
 }
 if(restore){playing=true;banner('Battle restored',2);render(b,sceneTime,.1);pause()}
}
// Reuse the battlefield mesh, equipment and light for each recruit.
let cardSize=-1
function drawCards(){
 if(cardSize===viewportRevision)return
 cardSize=viewportRevision
 for(let i=0;i<recruits.length;i++){
  const el=recruits[i]
  if(el.hidden)continue
  let image=el.querySelector('canvas')
  if(!image){
   image=document.createElement('canvas')
   image.className='recruit-art'
   image.setAttribute('aria-hidden','true')
   el.prepend(image)
  }
  drawRecruit(image,b,i)
 }
}
function drawRecruit(image,state,i){
  const {scene}=fitting(state.stage-1,state.arms,state.perks,i?1:0,i).pair[0]
  scene.card=true;scene.feather=state.feather
  renderDispatch(image,scene)
}
function shiftHud(){
 const phase=shift.phase
 const mining=phase==='pick',worker=phase==='miner',guard=phase==='guard'
 caption($('#gold'),'◆ '+b.gold)
 caption($('#shift p'),mining?'Tap the miner to dig for gold.':worker?'Hire a second miner to bring in more gold.':guard?'You can now afford your first guard.':phase==='crew'?(b.queue.length?'Your second miner is getting ready.':'Both miners work automatically.'):'He brings the gold back to the gate.')
 const key=$('#shift-action')
 key.hidden=!(mining||worker||guard)
 caption(key,mining?'Swing pick':worker?'Hire miner   ◆ 60':'Train swordsman   ◆ 75')
}
function shiftAction(){
 if(!shift||!shift.act())return
 if(shift.phase==='done'){
  shift=null;$('#shift').hidden=true
  delete b.rehearsing
  save.mined=true;persist()
  recording=recorder(b)
  playing=true;accumulator=0;track()
  sound('select')
  b.teachHire=true
  banner('Your swordsman will guard the mine.',2.6)
  hud();saveBattle()
  return
 }
 if(shift.phase==='carry')music(1)
 sound('select');shiftHud()
}
$('#shift-action').onclick=shiftAction
// Combine near-simultaneous deliveries before painting the same HUD slot.
function deposit(value){
 if(calm)return
 const prev=$('#hud .deposit'),now=performance.now()
 const label=document.createElement('span')
 label.className='deposit'
 label.amount=value+(prev&&now-prev.start<460?prev.amount:0)
 label.start=now
 label.textContent='+'+label.amount
 prev?.remove()
 $('#hud').append(label)
 setTimeout(()=>label.remove(),900)
}
function shiftFrame(dt){
 shiftClock+=dt
 while(shiftClock>=1/30){
  shiftClock-=1/30
  const events=shift.step()
  if(!events)continue
  for(const [name,x,z,value] of events){
   if(name==='ore'){sound('pick');burst('ore',x,z);vibrate(10)}
   if(name==='train')sound('select')
   if(name==='gold'){
    sound('pouch')
    deposit(value)
   }
  }
  shiftHud()
 }
 sceneTime+=dt
 render(b,sceneTime,dt)
}
function openingShot(){
 return !playing&&b.stage===2&&!b.time&&!b.oath&&!b.watch&&!b.daily
}
function begin(){
 if(!playing){playing=true;music(b.level);banner(b.terrain?terrainHint(b.stage):b.stage===1?'Tap a miner under ◆ for extra gold.':b.stage===2&&!b.oath&&!b.daily?'Keep swords in front of your Archers.':b.stage===4&&b.duel&&!b.daily?(b.queue.some(q=>q.i===3)?'Your spearman braces on Hold.':'Save 165 gold for a spearman.'):b.stage===3?'At the horn, Hold until the arrows land.':'Tap a fighter to lead. Hold a crowd to choose.',2.8)}
}
function finish(){
 volleyDrag.cancel();lineDrag.cancel();aiming.cancel()
 forgetBattle()
 music(0);track();ending=1.35;$('#hud').inert=true;banner('',0)
 const win=b.result===1
 if(b.bases.some(u=>u.hp<=0))sound('breach')
 vibrate(win?[14,55,18]:36);sound(win?'victory':'defeat');finishScene(b,finishFocus(b))
 if(b.daily){
  if(win){
   save.raids??={}
   const prev=save.raids[b.daily]
   b.score=Math.max(1,5000-Math.floor(b.time*10)-40*b.losses+Math.ceil(b.bases[0].hp))
   b.record=b.score>(prev||0)
   save.raids[b.daily]=Math.max(prev||0,b.score)
   persist()
  }
  return
 }
 if(b.watch){
  save.records??=[0,0,0]
  b.record=b.time>save.records[b.difficulty]
  save.records[b.difficulty]=Math.max(b.time,save.records[b.difficulty]);persist();return
 }
 const stars=1+Number(b.bases[0].hp>=800)+Number(feat(b.stage,!winterEscort(b))[1](b))
 b.stars=stars;b.fresh=win&&b.stage>save.cleared
 if(win){
 save.cleared=Math.max(save.cleared,b.stage)
 const earned=collection(save.best)
 let prev=save.best[b.stage]
 save.best[b.stage]={oath:!!(prev?.oath||b.oath),stars:Math.max(prev?.stars||0,stars),time:Math.min(prev?.time||Infinity,b.time)}
 b.awards=collection(save.best).filter((v,i)=>v.available&&!earned[i].available).map(v=>v.name)
 current=Math.min(15,save.cleared+1);persist()
 }
}
let procession=null
const cinema=$('#first-light')
function epilogue(){
 if(calm){chronicle();return}
 panel.close();map.close();splash.close()
 $('#hud').hidden=true
 document.body.classList.add('fighting')
 cinema.hidden=false
 procession=journey(armsIndex())
 procession.perks=save.perks
 prepare(5);music(5);sound('bell')
 $('#skip-film').focus()
}
function endFilm(){
 if(!procession)return
 procession=null;cinema.hidden=true;music(0)
 chronicle()
}
$('#skip-film').onclick=endFilm
function filmFrame(dt){
 if(document.hidden)return
 const t=Math.min(16,procession.time+dt)
 const x=march(procession,t)
 scout(x-3.92)
 const line=t<5?'Nell carried the first light out of the mine.':t<10?'The watch lit the road behind her.':'At dawn, the first lamps answered from the city.'
 caption($('#film-line'),line)
 render(procession,t,dt)
 if(t>=16)endFilm()
}
function chronicle(){
 const entries=Object.values(save.best)
 const total=entries.reduce((a,v)=>a+v.stars,0)
 const duration=clock(entries.reduce((a,v)=>a+v.time,0))
 buttons('<small>War of the Marches</small><h1>First light</h1><p>Nell left her pit lamp in the bakery window. When Rowan came looking for her, she was asleep on a flour sack. The first loaves were already cooling.</p><div class="stats"><span><b>15 / 15</b>Battles</span><span><b>'+total+' / 45</b>Stars</span><span><b>'+duration+'</b>Best times</span></div><div class="row"><button id="home">Title</button><button id="return" class="primary">Campaign map</button></div>',{home:title,return:campaign})
}
let lesson,study=null
function practiceMenu(){
 const actions={back:()=>guide(()=>panel.close())}
 const rows=earnedDrills(save.cleared).map((entry,i)=>{
  const {stage,type,rescue}=entry
  const name=rescue?'Save Nell':type===1?'Riposte':aimedSkills[type]
  const label=rescue?(save.lamp?'Lamp earned ✓':'Earn a camp lamp'):roster[type][0]
  actions['study'+i]=()=>{
   study=entry
   splash.close()
   document.body.classList.add('fighting')
   openLesson(rescue===true)
  }
  return '<button id="study'+i+'">'+bust(type,stage+1)+'<span>'+name+'<small>'+label+'</small></span></button>'
 }).join('')
 buttons('<section class="study"><div class="row"><h1>Practice</h1><button id="back">Back</button></div><div>'+rows+'</div></section>',actions)
}
const yard=$('#yard'),practice=$('#practice'),hint=$('#lesson-tip')
const extraArrow=$('#lesson-second'),againBow=$('#lesson-again')
function fireBonus(){
 if(!lesson?.second?.())return
 extraArrow.disabled=true
 sound('bow');vibrate(10)
}
extraArrow.onclick=fireBonus
againBow.onclick=()=>openLesson()
function openLesson(second=false){
 const type=study?.type??practiceAfter(b)
 if(!type)return
 practiceAim.cancel()
 extraArrow.hidden=againBow.hidden=true
 practice.hidden=false
 yard.removeAttribute('data-earned')
 lesson=type===1?steelDrill(armsIndex()):second===true&&type===2?rescue(armsIndex()):drill(type,armsIndex())
 lesson.state.feather=!!save.feather
 lesson.state.perks=study?save.perks:b.perks
 $('#lesson-back').textContent=study?'Practice ›':'Results ›'
 const [name,cost]=roster[type]
 panel.close()
 $('#hud').hidden=true
 yard.hidden=false
 $('#new-troop').innerHTML='<canvas aria-hidden="true"></canvas>'+'<div><small>'+(lesson.rescue?'Nell · Westford mine':study?'Practice':'New recruit')+'</small><h1>'+name+' <span>◆ '+cost+'</span></h1></div>'
 if(lesson.steel)$('#new-troop').innerHTML='<canvas aria-hidden="true"></canvas>'+'<div><small>'+(study?'Practice · Riposte':'Stonebridge won · New blade')+'</small><h1>Stonebridge steel</h1></div>'
 hint.textContent=lesson.message
 practice.textContent=lesson.skill
 practice.disabled=false
 $('#lesson-help').textContent=lesson.steel?'Tap Hold just before his sword lands.':lesson.rescue?'Tap the Woodsman or use Long shot.':type===2?'':type===4?'Drag Charge to preview the hit count.':'In battle, drag Bash onto the Knight.'
 prepare(lesson.state.level);scout(0)
 drawRecruit($('#new-troop canvas'),lesson.state,type)
 sound('upgrade')
 $('#lesson-tip').setAttribute('tabindex','-1')
 $('#lesson-tip').focus({preventScroll:true})
}
function closeLesson(){
 practiceAim.cancel()
 lesson=null;yard.hidden=true
 if(study){study=null;title();practiceMenu();return}
 $('#hud').hidden=false
 prepare(b.level);scout(18)
 render(b,sceneTime,0)
 results()
}
$('#lesson-back').onclick=closeLesson
function trySkill(index){
 if(!lesson||!lesson.fire(index))return
 if(lesson.steel){
  practice.textContent=lesson.skill
  practice.disabled=lesson.fired
  sound(lesson.fired?'hold':'select')
  return
 }
 practice.disabled=true
 sound(lesson.state.selected.type===4?'swing':'bow')
 vibrate(12)
}
const practiceAim=aimControl(practice,()=>lesson?.done||lesson?.steel?null:lesson?.state,pick,trySkill,text=>{hint.textContent=text})
function drawBow(index){
 if(!lesson.draw(index))return
 practice.disabled=true
 sound('drawBow')
 vibrate(7)
}
yard.onclick=e=>{
 const guard=lesson?.followUp?.()
 if(guard&&e.target===yard){
  const {unit}=pick(e,{units:[guard],practiceTarget:guard},10)
  if(unit)fireBonus()
  return
 }
 if(!lesson||lesson.done||lesson.fired||lesson.state.aim||![2,3,4].includes(lesson.state.selected?.type)||e.target!==yard)return
 const state=lesson.state
 const {unit}=pick(e,{units:state.units.filter(v=>v.side===-1),practiceTarget:state.practiceTarget})
 if(unit)(lesson.rescue||state.selected.type!==2?trySkill:drawBow)(state.units.indexOf(unit))
}
practice.onclick=()=>{
 if(lesson.done)openLesson(!!lesson.rescue||lesson.success&&lesson.state.selected.type===2)
 else if(!lesson.rescue&&lesson.state.selected?.type===2)drawBow()
 else trySkill()
}
function lessonFrame(dt){
 if(document.hidden)return
 practiceAim.update()
 const wasDone=lesson.done,state=lesson.state,raised=state.celebrateAt!=null
 const bonus=lesson.followUp?.()
 const pace=bonus?.55:lesson.steel&&!lesson.done?.46:lesson.rescue&&!lesson.done?(state.aim?.target ? .25 : calm ? .32 : .55):1
 lesson.step(Math.min(dt,.04)*(!lesson.steel&&lesson.fired&&!lesson.done&&!calm ? .45 : pace))
 for(const [name,x,z,side,victim] of state.events){
  if(name==='bow'){sound('bow');vibrate(10);continue}
  if(name==='ridge'){sound('parry');continue}
  if(name==='second'){sound('upgrade');vibrate(14);continue}
  if(name==='direct'||name==='riposte')continue
  burst(name,x,z,side,victim)
  sound(name,0,victim)
 }
 if(!wasDone&&lesson.done){
  practiceAim.cancel()
  const next=lesson.success&&!lesson.rescue&&state.selected.type===2
  vibrate(20);practice.disabled=false
  practice.textContent=next?'Save Nell':lesson.success?'Play again':'Try again'
  $('#lesson-help').textContent=lesson.steel?'From Windmill Hill onward · One counter per sword per parry.':next?'Save Rowan’s sister to light her lamp in camp.':lesson.rescue?lesson.success?'One Long shot stops a Woodsman.':'Shoot before the axe falls.':state.selected.type===4?'In battle, drag Crush to charge.':state.selected.type===3?'Drag Bash to throw. Tap it to fight up close.':''
  if(lesson.rescue&&lesson.success&&!save.lamp){save.lamp=true;persist()}
  if(lesson.success&&state.honourAt==null)sound('upgrade')
 }
 if(!raised&&state.celebrateAt!=null){
   yard.dataset.earned='yes'
   $('#new-troop small').textContent=study?'Practice complete':'Joined your company'
   sound('colours')
 }
 const action=lesson.bowAction?.()
 if(action){
  const ready=action.phase==='ready',timed=ready||action.phase==='flight'
  const transfer=extraArrow.hidden===timed&&document.activeElement!==$('#lesson-back')
  practice.hidden=timed
  extraArrow.hidden=!timed
  extraArrow.disabled=!ready
  againBow.hidden=timed
  caption(againBow,action.phase==='hit'?'Again':'Retry')
  extraArrow.style.setProperty('--remaining',action.left||0)
  caption($('#lesson-help'),timed?'':'Rescue Nell to earn a camp lamp.')
  if(transfer)(ready?extraArrow:practice).focus({preventScroll:true})
 }
 if(!state.aim)caption(hint,lesson.message)
 render(state,state.time,dt,0,null,dt*pace)
}

// Keep the next action separate from the optional battle record.
function resultPage(title,body,items,report=false){
 const rows=items.filter(Boolean)
 const actions=Object.fromEntries(rows.map(([id,label,fn])=>[id,fn]))
 const keys=rows.map(([id,label],i)=>'<button id="'+id+'"'+(!report&&!i?' class="primary"':'')+'>'+label+'</button>').join('')
 buttons('<section class="battle-result'+(report?' battle-report':'')+'"><h2 tabindex="-1">'+title+'</h2>'+body+keys+'</section>',actions)
 panel.querySelector('h2').focus({preventScroll:true})
}
function resultStars(n){
 const star='<path d="M12 2 15 8.6 22 9.5 16.8 14.5 18.2 21.6 12 18.2 5.8 21.6 7.2 14.5 2 9.5 9 8.6Z"/>'
 return '<div class="won-stars" role="img" aria-label="'+n+' of 3 stars">'+[0,1,2].map(i=>'<svg aria-hidden="true" viewBox="0 0 24 24" class="'+(i<n?'earned':'')+'">'+star+'</svg>').join('')+'</div>'
}
function results(){
 const win=b.result===1,final=win&&b.stage===15
 const retry=()=>start(b.stage,null,b.watch,b.oath,b.daily)
 const leave=()=>{visible=false;campaign()}
 function show(title,summary,stats,notes,main,extra=[]){
  const report=()=>{
   const table='<dl>'+stats.map(([label,n])=>'<div><dt>'+label+'</dt><dd>'+n+'</dd></div>').join('')+'</dl>'
   const setback=recording.setback()
   resultPage(b.name,table+notes.map(line=>'<p>'+line+'</p>').join(''),[
    ['back','Back to results',results],
    ['review-key',setback?'Review at '+clock(setback.time):'Watch replay',()=>openReview(report,setback)],
    ...extra
   ],true)
  }
  resultPage(title,summary,[...main,['report','Battle report',report]])
 }
 const time=['Time',clock(b.time)]
 if(b.daily||b.watch){
  const best=b.watch?clock(save.records[b.difficulty]):save.raids?.[b.daily]||0
  const head=b.watch?b.record?'New record':'Watch ended':!win?'Skirmish lost':b.record?'New personal best':'Victory'
  const summary=b.watch?'Wave '+b.round+' in '+clock(b.time):'Score '+(b.score||0)
  const stats=b.watch?[time,['Wave',b.round],['Defeated',b.kills],['Breaches',b.breaches]]:[time,['Lost',b.losses],['Score',b.score||0]]
  show(head,'<p>'+summary+'</p>',[...stats,['Best',best]],b.watch?['Night Watch · '+difficulty[b.difficulty]]:[b.daily,win?'Finish faster and protect your gate for a higher score.':b.brief],[
   ['again',b.watch?'Stand again':'Try again',retry],['leave','Main menu',title]
  ])
  return
 }
 let heading=final?'The capital is yours':win?b.defend&&b.bases[1].hp>0?'Line held':'Victory':b.stage===9&&b.time>=155?'The tide rose':'Keep lost'
 let tips=b.stage===11&&b.duel&&!b.daily?'Save Volley for Burn ram. After two hits, use Long shot on the Woodsman at the mine.':b.stage===14&&b.duel&&!b.daily&&b.sent&&!b.captured?'Cross with two before the patrol arrives. A Spearman on Hold can break the Abbey Knight’s charge and restore Volley.':b.stage===4&&b.duel?'Train a Spearman early. Hold near the Knight or drag Bash onto him to throw a javelin.':b.stage===10?'Hold at the mine. Train an Archer first, then add miners while the line holds.':b.stage===15&&b.bases[1].dawnAt!=null?'Hold before Aldren’s hammer lands. Time it in the final 0.9 seconds with a melee fighter to stagger him.':b.stage===15?'Protect your first miners with a Swordsman. Build a spear line before sending in the Knights.':b.stage===12?'Keep the army at the mine. Train Spearmen and Archers and save Volley for the double waves.':b.stage===9?'Knights break the port gate. Train Spearmen between Knights and push before the first minute ends.':b.stage===1?'Train three swordsmen before you attack.':b.stage>=8?'Try a Spearman and Archers behind it. Keep a Knight ready for the enemy gate.':'Hold your ground while training a second Miner. Attack with a mixed line.'
 const setback=recording.setback()
 if(setback)tips=clock(setback.time)+' · '+setback.advice
 const signal=recording.dockRetry()
 if(signal)tips='Port gate at '+Math.ceil(100*b.bases[1].hp/b.bases[1].max)+'%. Rewind once to the last 75 seconds. Tap Hit beacon when Volley is ready to stop the landing.'
 const raid=recording.hornLesson()||recording.raidLesson()||recording.hammerLesson()||recording.shieldLesson()||recording.ramLesson()
 const drillAction=raid&&['raid-lesson','Practice '+(raid.horn?'Hold':raid.ram?'ram':raid.hammer?'hammer':raid.shield?'javelin':'raid'),()=>openReview(results,null,raid)]
 const missedGate=b.stage===1&&raid?.horn
 const mapAction=['leave','Campaign map',leave]
 const reward=practiceAfter(b)
 const earned={
  1:'You can now train archers.',2:'Your swordsmen can now riposte.',
  3:'You can now train spearmen.',5:'You can now fire a volley.',
  7:'You can now train knights.',8:'War Horn unlocked.',10:'Fire arrows unlocked.'
 }
 const notes=[]
 if(b.oath){
  if(win)heading='Oath kept'
  else if(b.level===5&&b.losses>18)heading='Oath broken'
  notes.push(oaths[b.level-1][0],oaths[b.level-1][1])
 }else if(win){
  const [goal,met]=feat(b.stage,!winterEscort(b))
  notes.push((b.bases[0].hp>=800?'★':'☆')+' Keep 80% gate health',(met(b)?'★':'☆')+' '+goal)
  if(final)notes.push('Campaign best time '+clock(Object.values(save.best).reduce((a,v)=>a+v.time,0)))
  if(b.fresh&&b.stage===3)notes.push('Night Watch unlocked.')
  if(b.fresh&&b.stage%3===0&&!final)notes.push(allies[b.level-1].name+' joined your council. You earned a forge point.')
  if(b.fresh&&b.stage===8)notes.push('After Volley, charge through three soldiers to restore it once per battle.')
  if(b.fresh&&b.stage===10)notes.push('Drag Volley onto a ram or gate once per battle.')
  if(b.captured)notes.push('You cut off the patrol at the flag.')
 }else notes.push(tips)
 if(b.awards?.length)notes.push('Banners earned · '+b.awards.join(', '))
 let summary=''
 if(b.oath)summary=win?'Seal earned':oaths[b.level-1][1]
 else if(!win)summary=signal?'Rewind to the beacon and stop the landing.':setback?.advice||tips
 else if(final)summary='The five provinces are united.'
 else if(b.fresh)summary=earned[b.stage]||(b.stage%3===0?'You earned a forge point.':'')
 const rewind=()=>{
  start(9,signal)
  if(b.selected){b.lead('select',-1);recording.command('select',-1)}
  scout(dockX);resume();hud()

 }
 function advance(){
  const march=()=>enterCampaign(b.stage+1)
  if(!b.fresh||b.stage%3)return march()
  const meet=()=>council(march,b.level-1)
  if(points())forge(meet)
  else meet()
 }
 const forward=final?['epilogue','Epilogue',epilogue]:['advance',b.fresh&&b.stage%3===0&&points()?'Choose an upgrade':'Next battle',advance]
 show(heading,(win&&!b.oath?resultStars(b.stars):'')+(summary?'<p>'+summary+'</p>':''),
  [['Difficulty',difficulty[b.difficulty]],time,['Defeated',b.kills],['Lost',b.losses],['Gate health',Math.max(0,Math.ceil(b.bases[0].hp/10))+'%']],notes,[
   win?forward:signal?['dock-retry','Retry from beacon',rewind]:['again','Try again',retry],
   missedGate?drillAction:mapAction
  ],[
   missedGate?mapAction:drillAction,
   reward&&['drill','Practice '+(reward===1?'Riposte':roster[reward][0]),openLesson],
   win&&['letter','Read letter',()=>letters(b.stage,results)],
   (win||signal)&&['again','Restart battle',retry]
  ])
}
const skills=['','Cleave','Long shot','Bash','Crush']
const recruits=roster.map(([name,cost],i)=>{
 let el=document.createElement('button');el.innerHTML=icon(i)+name+'<b>◆ '+cost+'</b><sup></sup><em></em>'
 el.onclick=()=>{if(b.train(i)){recording.command('train',i);begin();sound('select')
 if(i===1&&b.coachSword&&b.time<9&&!b.warning){b.teachHire=false;banner('Hold keeps your line by the mine.',2)}
 if(i===1&&b.stage===7&&!b.warning&&!b.selected){
  const line=saltLine(b)
  if(line)banner(line.prompt,1.35)
 }if(!i&&b.stage===1&&!b.oath&&!b.daily&&b.time<30&&!b.warning&&!b.selected){
  const load=minerLoad(b.miners(),b.perks[0])
  banner('Miner '+b.miners()+' · +'+load+' per load · '+Math.ceil(roster[0][1]/load)+' trips to repay',2.4)
 }else if(b.stage===1&&b.queue.length>=3&&!b.queueTip){b.queueTip=true;banner('Tap your gold to manage training',2.4)}hud()}}
 $('#hud nav').append(el);return el})
let orders=[...$('#orders').children].slice(0,3)
const lineDrag=lineControl(orders[1],()=>b,position,x=>{
 if(!b.regroupAt(x))return
 releaseSword()
 begin();recording.command('regroup',x)
 sound('hold');vibrate(10)
 pan.cancel();scout(x)
 if(!b.warning)banner('Regroup at the blue pennant',1.45)
 hud()
},()=>pan.cancel())
orders.forEach((v,i)=>v.onclick=()=>{begin();releaseSword();b.command(i);recording.command('order',i);track();sound(['retreat','hold','attack'][i]);if(i===0){
 if(b.selected)banner('Tap Release to bring your soldier back too',2.4)
 else if(b.units.some(u=>u.side===1&&u.type&&u.x>-10))banner('Tap Hold to stop the retreat and form a line',2)
}
if(i===1)banner(b.time<b.guardUntil?'Braced for impact':'Drag Hold onto the road to regroup',1.75);if(i===2)banner(crossingOpen(b)?'Keep two past the flag for 4s':b.watch?'Breach the gate for gold and repairs':'Storm the red gate',2);hud()})
// A first Volley can land a whole screen away. Give the player a
// glimpse of the impact and yield immediately to manual scouting.
let passReturn=null
function fireVolley(x){
 if(!b.cast(x,Number.isFinite(x))){
  if(!b.result&&!b.warning&&b.mana>=18&&x==null)
   banner(fireReady(b)&&!b.defend?'No troops · Drag Volley to the gate':'No troops in sight · Volley saved',1.5)
  return
 }
 if(x==null&&b.stage===6&&!b.selected&&b.time<28&&(save.settings.returnFight??!calm)){
  const {focus,width,follow}=position()
  const squad=b.units.filter(u=>u.passBow&&Math.abs(u.x-b.barrage.x)<4)
  if(follow&&squad.length&&squad.some(u=>Math.abs(focus-u.x)>width*.43)){
   passReturn={battle:b,at:b.time+1.55}
   pan.cancel();scout(squad.reduce((sum,u)=>sum+u.x,0)/squad.length-1.2)
  }
 }
 recording.command(b.barrage.fire?'fire':'cast',b.barrage.x)
 sound('pulse');hud()
}
const volleyDrag=lineControl($('#spell'),()=>b,position,fireVolley,()=>pan.cancel(),true)
$('#spell').onclick=()=>fireVolley()
$('#speed').onclick=e=>{rate=rate===1?2:rate===2?.5:1;e.target.textContent=rate===.5?'½×':rate+'×';sound('select')}
$('#pause').onclick=()=>{if(!b.result)pause()}
function shieldBreak(){
 sound('shatter');vibrate(22)
 if(!b.warning)banner('Tower shield broken',1.25)
}
let openingBow=null
function aimStrike(index){
 const opening=openingShot()||index>=0&&(ridgeShot(b)||bridgeShot(b)||axeShot(b)||lookoutShot(b)||shieldShot(b,false,b.units[index]))?.target===b.units[index]
 if(!commitAim(b,index))return
 if(b.guidedSword){b.coachSword=false;b.guidedSword=null}
 begin()
 recording.command('aim',index)
 vibrate(12);sound(b.selected.type===2||b.selected.type===3?'bow':'swing')
 banner(aimedSkills[b.selected.type],.55)
 if(opening&&b.selected.type===2)openingBow=b.selected
 else if(opening)lead('select',-1)
 hud()
}
const aiming=aimControl($('#strike'),()=>b,pick,aimStrike,banner,true)
$('#strike').onclick=()=>{
 const group=hornTarget(b)
 if(group){aimStrike(b.units.indexOf(group));return}
 const guide=ridgeShot(b)||bridgeShot(b)||axeShot(b)||lookoutShot(b)||shieldShot(b)
 if(guide&&b.selected){aimStrike(b.units.indexOf(guide.target));return}
 if(openingShot()&&b.selected?.type===2){
  const target=b.marked||b.units.find(u=>u.outrider)
  if(target){aimStrike(b.units.indexOf(target));return}
 }
 const index=b.events.length,follow=thrustTarget(b),second=secondTarget(b)
 if(!b.strike()){banner(b.marked?'Target out of reach · Keep pursuing':b.selected?.type===2?'Drag Long shot for more range':'Move closer to a target',1.5);return}
 if(!calm&&b.selected.type!==2)impactPause=.044
 vibrate(12)
 if(second&&!b.warning)banner('Second shot',.7)
 if(follow&&!b.warning)banner(follow.hp<=0?'Thrust · Finishing blow':'Thrust · Second hit',.9)
 if(b.guidedSword&&!follow&&!b.warning){
  const count=b.events.slice(index).filter(e=>e[0]==='heavy').length
  banner(count>1?'Cleave · '+count+' hit':'Cleave · Hit',.45)
 }
 recording.command('strike')
 for(const [name,x,z,side,victim] of b.events.slice(index)){if(name==="shatter"){shieldBreak();continue}sound(name,0,victim);burst(name,x,z,side,victim)}
 hud()
}
function releaseSword(){
 if(!b.guidedSword)return
 if(b.selected===b.guidedSword){
  b.lead('select',-1);recording.command('select',-1);track()
 }
 b.coachSword=false;b.guidedSword=null
}
function lead(action,arg){
 const intro=action==='select'&&arg>=0&&!b.selected&&firstClash(b)
 if(b.guidedSword){b.coachSword=false;b.guidedSword=null}
 if(intro&&intro.sword===b.units[arg])b.guidedSword=intro.sword
 openingBow=null
 b.lead(action,arg);recording.command(action,arg);track();sound('select')
}
$('#release').onclick=()=>{lead('select',-1);if(openingShot())briefing();hud()}
canvas.addEventListener('webglcontextlost',e=>{
 e.preventDefault();saveBattle()
 if(visible&&playing&&!b.result&&!map.open&&!panel.open)pause()
 $('#error').textContent='Graphics paused. Waiting for the device to recover…'
})
canvas.addEventListener('webglcontextrestored',()=>{$('#error').textContent=''})
// Resolve taps where the finger landed. During a press the formation can
// change, so keep unit references and look up live indices only on commit.
let landing
function chooseSoldier(nearby){
 if(!visible||b.result||panel.open||review||lesson||procession||b.aim)return
 const ranks=nearbyRanks(b,nearby).filter(row=>row.length)
 if(!ranks.length)return
 const actions={resume}
 const cards=ranks.map(row=>{
  const ally=row[0].u.side===1
  const body=row.map(({u,aim,count})=>{
   const i=b.units.indexOf(u),name=troopName(u)
   const guided=aim&&(ridgeShot(b)||bridgeShot(b)||axeShot(b)||lookoutShot(b)||shieldShot(b,false,u))?.target===u
   const second=(openingBow||bridgeFollow(b))&&u===secondTarget(b)
   const duel=b.guidedSword&&firstClash(b)
   const sword=duel&&(duel.follow===u||!b.skillReady&&duel.close.includes(u))
   const verb=ally?u===b.selected?'Leading':'Lead':second?'Second shot':sword?duel.follow===u?'Thrust':'Cleave':guided?aim:b.selected?'Pursue':'View'
   const skill=aim&&!guided&&!second
   const action=count?aim+' ×'+count:aim
   const hp=Math.ceil(u.hp)
   actions['choose'+i]=()=>{resume();if(u!==b.selected)commitTap({unit:u})}
   if(skill)actions['aim'+i]=()=>{resume();aimStrike(b.units.indexOf(u))}
   return '<div class="soldier"><button id="choose'+i+'">'+
    (ally?bust(u.type,b.stage):skill?'':icon(u.woodsman?5:u.type))+'<span><strong>'+name+'</strong>'+
    verb+' · '+hp+' HP</span></button>'+
    (skill?'<button class="quick-aim" id="aim'+i+'" aria-label="'+action+' · '+name+' · '+hp+' HP">'+action+'</button>':'')+'</div>'
  }).join('')
  return '<div class="'+(ally?'blue':'red')+'" role="group" aria-label="'+(ally?'Your soldiers':'Enemy soldiers')+'">'+body+'</div>'
 }).join('')
 volleyDrag.cancel();lineDrag.cancel();aiming.cancel();music(0);vibrate(10)
 buttons('<section class="training-list"><header><div><small>Paused · '+clock(b.time)+'</small><h1>Nearby troops</h1></div><button id="resume">Cancel</button></header><div id="nearby">'+cards+'</div></section>',actions)
}
canvas.oncontextmenu=e=>e.preventDefault()
canvas.onpointerdown=e=>{
 if(!e.isPrimary){pan.cancel();return}
 if(!b||b.result||review||lesson||procession||e.button!==0||b.aim)return
 if(shift){
  if(shift.phase==='pick'){
   const at=pick(e,b,18)
   if(at.unit===b.units[0]||Math.abs(at.x+15)<1.5&&Math.abs(e.clientY/canvas.clientHeight-.6)<.12)shiftAction()
  }
  return
 }
 if(!playing&&timer===Infinity)timer=.12
 const nearby=[]
 landing=pick(e,b,0,nearby)
 pan.down(e,canvas.clientWidth,nearby.length>=2||b.selected&&nearby.some(({u})=>u.side<0)?()=>chooseSoldier(nearby):null)
 canvas.setPointerCapture(e.pointerId)
}
canvas.onpointermove=pan.move
canvas.onpointercancel=pan.cancel
canvas.onpointerup=e=>{
 if(shift||!pan.up(e)||b.result)return
 commitTap(landing)
}
function commitTap({unit,x,bell}){
 if(unit===b.bases[0]&&b.gateReady()){beacon.click();return}
 if(bell!=null){
  if(mineOrder(b)===bell)orders[bell].click()
  return
 }
 if(unit===b.bases[1]){
  if(b.selected&&unit.hp>0){lead('mark',-2);banner(unit.signal&&b.selected.type===2?'Fire Long shot to cut the banner':'Attacking the gate',1.6);hud()}
  return
 }
 if(unit&&(unit.hp<=0||b.inside(unit)||!b.units.includes(unit)))return
 if(unit?.type===0&&unit.side===1){
  const i=b.units.indexOf(unit)
  if(b.hewing(i)){
   recording.command('hew',i)
   begin()
   if(!b.warning)banner('Rich seam · +18 on delivery',1.8)
  }else if(b.prospect(i)){
   recording.command('prospect',i)
   sound('pouch');vibrate(10)
   if(!b.warning)banner('Rich load · +12 on delivery',1.1)
  }
 }else if(unit?.side===-1){
  const duel=b.guidedSword&&firstClash(b)
  if(duel&&(duel.follow===unit||!b.skillReady&&duel.close.includes(unit))){$('#strike').click();return}
  if((openingBow||bridgeFollow(b))&&unit===secondTarget(b)){$('#strike').click();return}
  if(b.selected&&(unit===ridgeShot(b)?.target||unit===bridgeShot(b)?.target||unit===axeShot(b)?.target||unit===lookoutShot(b)?.target||unit===shieldShot(b,false,unit)?.target)){aimStrike(b.units.indexOf(unit));return}
  const name=troopName(unit)
  if(b.selected){
   lead('mark',b.units.indexOf(unit));banner('Pursuing '+name,1.3)
  }else{
   const hint=unit.warden?'Guards the red miners':!unit.type?'Stop deliveries to delay recruits':unit.pavise?'Break with a sword or javelin':unit.ram?'Use Knights to smash the ram':unit.woodsman?'Aim Long shot to fell him':['','Counter with bows','Close with swords','Counter with swords','Counter with spears'][unit.type]
   banner(name+' · '+Math.ceil(unit.hp)+' HP · '+hint,2)
  }
 }else if(unit){
  lead('select',b.units.indexOf(unit))
  if(unit.type===2&&openingShot()){
   banner('Tap the red archer.',Infinity)
   hud();return
  }
  begin()
  if(unit.type===3&&!shieldShot(b)&&b.units.some(v=>v.pavise))banner('Drag Bash onto a tower shield to break it',2.8)
  else if(unit.type===3&&ridgeShot(b))banner('Tap the knight to throw.',.2)
  else if(unit.type===3&&b.units.some(v=>v.rushing))banner('Drag Bash to the Knight to throw a javelin',2.4)
  else if(unit.type===2&&b.bases[1].signal&&unit.x>=8)banner('Drag Long shot to the red banner · Fewer arrows for 9s',2.8)
  else if(unit.type===2)banner(position().width<26?'Drag Long shot to aim · Hold at the edge to pan':'Drag Long shot past the front line · Tap for a quick shot',2.8)
  else if(unit.type===4)banner(hornReady(b)?'Charge through three to restore Volley':'Drag Crush to charge · Aim for the back row',2.8)
  else if(unit.type===1)banner(b.stage===1?'Cleave up close · Tap again when it turns gold':'Tap past a nearby foe to flank · Drag Cleave to lunge',2.4)
  else banner('Tap to '+skills[unit.type]+' · Drag for '+aimedSkills[unit.type],2.4)
 }else if(b.selected){begin();lead('move',x)}
 hud()
}
canvas.onlostpointercapture=pan.lose
const plaque=$('#title')
for(const surface of [canvas,plaque])surface.addEventListener("pointerdown",()=>{passReturn=null},true)
let clashX=null
let scoutingMap=false
plaque.onlostpointercapture=()=>{scoutingMap=false}
function scrub(e,tap=false){
 if(!playing&&timer===Infinity)timer=.12
 const strip=$('#map').getBoundingClientRect()
 const t=Math.max(0,Math.min(1,(e.clientX-strip.left)/strip.width))
 scout(scoutTarget(t,position().width,strip.width,tap?clashX:null))
 next=0
}
plaque.onpointerdown=e=>{
 if(!e.isPrimary||b.result)return
 pan.cancel()
 plaque.setPointerCapture(e.pointerId)
 scoutingMap=true
 scrub(e,true)
}
plaque.onpointermove=e=>{if(plaque.hasPointerCapture(e.pointerId))scrub(e)}
document.onvisibilitychange=()=>{if(document.hidden&&visible&&!splash.open&&(playing||shift)&&!panel.open&&!map.open&&!b.result)pause()}
window.addEventListener('keydown',e=>{
 if(review){
  if(e.key==='Escape'){e.preventDefault();closeReview()}
  else if(review.drill&&!e.repeat&&['a','s','d'].includes(e.key))practiceOrders['asd'.indexOf(e.key)].click()
  return
 }
 if(lesson){if(e.key==='Escape'){e.preventDefault();closeLesson()};return}
 if(procession){if(e.key==='Escape'){e.preventDefault();endFilm()};return}
 if(splash.open||panel.open||map.open||!b||b.result||e.repeat)return
 if(e.key==='Escape'){e.preventDefault();pause()}
 if(shift)return
 if(e.key>='1'&&e.key<='5')recruits[+e.key-1].click()
 if(['a','s','d'].includes(e.key))orders['asd'.indexOf(e.key)].click()
 if(e.code==='Space'&&b.selected&&e.target===document.body){e.preventDefault();$('#strike').click()}
 if(e.key==='p'&&b.stage>=6)$('#spell').click()
})
const updateStrip=scoutStrip($('#map'))
const updateForts=fortMeters($('#forts'))
function caption(node,value){
 if(node.textContent!==String(value))node.textContent=value
}
const returnLine=$('#return-line')
const keepAlert=$('#keep-alert')
let alarmAt=-Infinity,mineAlertAt=-Infinity,lastMineOrder=null
keepAlert.onclick=()=>{
 pan.cancel()
 scout(b.bases[0].x+5)
 keepAlert.hidden=true
 next=0
}
let fightX=null
returnLine.onclick=()=>{
 const width=position().width
 if(fightX!=null)fightX=fightCenter(b,width,fightX)
 if(tracksFight(b,width,fightX)){
  if(fightX!=null)scout(fightX)
  track()
 }
 else{pan.cancel();scout(fightX)}
 returnLine.hidden=true
}
function logButton(el,s){
 const wait=Math.ceil(s.terrain.ready-s.time)
 const targets=logTargets(s),ram=forgeTarget(s),hot=flameTime(s)>0
 el.classList.toggle('axle',!!(hot||ram)&&wait<=0)
 el.disabled=wait>0||!targets
 caption(el,wait>0?'Log · '+wait+'s':hot?'Fire log':ram?'Break ram':targets?'Roll log ×'+s.terrain.logs:'Log · Wait')
 el.title=hot?'Roll a burning log and restore Volley':ram?'Roll a log to break the axle':targets?'Roll through the front rank':'Wait for raiders to reach the mine'
}
const beacon=$('#beacon')
beacon.onclick=()=>{
 if(playing&&b.stage===1&&b.gateVolley()){
  recording.command('gate')
  mineAlertAt=b.time
  const {focus,width,follow}=position()
  if(follow&&(save.settings.returnFight??!calm)){
   const targets=b.units.filter(b.gateTarget)
   if(targets.some(u=>Math.abs(u.x-focus)>.42*width)){
    passReturn={battle:b,at:b.time+1.55}
    pan.cancel();scout(targets.reduce((x,u)=>x+u.x,0)/targets.length-1)
   }
  }
  sound('pulse');vibrate(12)
  banner('Volley spent · Tower reloads in 9s',1.8)
  hud()
  return
 }
 if(playing&&(b.stage===11||b.stage===12)){
  const ram=burnWindow(b)
  if(!ram||b.mana<18)return
  const {focus,width}=position()
  if(Math.abs(focus-ram.x)>width*.34){pan.cancel();scout(ram.x-1.6)}
  fireVolley(ram.x)
  return
 }
 if(!playing||!beaconLit(b)||b.selected||b.mana<18||b.time+.5+1e-8>=dockEnd)return
 pan.cancel()
 if(Math.abs(position().focus-dockX)>position().width*.35)scout(dockX)
 fireVolley(dockX)
}
const timber=$('#timber')
timber.onclick=()=>{
 if(!playing||!b.rollLog())return
 recording.command('log')
 sound('breach');vibrate(21)
 if(!b.warning)banner('Rolling log',1)
 pan.cancel()
 const ram=forgeTarget(b)
 if(ram)scout(Math.max(-17,ram.x-2.6))
 else if(Math.abs(position().focus+14)>position().width*.35)scout(-14)
 hud()
}
function reloadLabel(b){
 const tower=b.bases[1]
 return tower.reloadUntil>b.time&&!tower.empty?'Red tower reloads in '+Math.ceil(tower.reloadUntil-b.time)+'s':''
}
function hud(){
 $('#hud').classList.toggle('first-bow',!!(openingShot()&&bridgeShot(b)||openingBow&&b.stage===2&&b.selected===openingBow))
 const defend=playing&&!b.selected&&!b.warning&&b.gateReady()
 const burn=playing&&b.mana>=18&&burnWindow(b)
 if(!defend)beacon.removeAttribute('aria-label')
 beacon.classList.toggle('burn',!!burn)
 beacon.hidden=!defend&&!burn&&(!playing||!!b.selected||!beaconLit(b))
 if(defend){
  beacon.disabled=false
  const targets=b.units.filter(b.gateTarget).length
  caption(beacon,'Fire volley · '+targets+(targets===1?' target':' targets'))
  beacon.setAttribute('aria-label','Fire gate volley at '+targets+(targets===1?' marked enemy':' marked enemies')+'. Once per battle.')
 }else if(burn){
  beacon.disabled=false
  caption(beacon,'Burn ram')
 }else if(!beacon.hidden){
  beacon.disabled=b.mana<18||b.time+.5+1e-8>=dockEnd
  caption(beacon,b.barrage?'Firing…':b.time+.5+18-b.mana+1e-8>=dockEnd?'Too late':b.mana<18?'Volley '+Math.ceil(18-b.mana)+'s':'Hit beacon')
 }
 const logs=b.stage===12&&b.terrain?.logs
 timber.hidden=!logs||!playing||!!b.selected||!!b.result
 if(!timber.hidden){
  logButton(timber,b)
 }
 const view=position()
 const workers=b.sheltering()?b.units.filter(u=>u.type===0&&u.side===1&&u.hp>0&&!u.nell):[]
 const shelter=workers.length>0,inside=workers.filter(b.inside).length
 const refuge=shelter?'Miners inside · '+inside+'/'+workers.length:''
 if(shelter!==training.classList.contains('shelter')){
  training.classList.toggle('shelter',shelter)
  if(shelter&&playing&&!b.warning&&!b.result){
   const moving=inside<workers.length
   banner(defend?'Gate volley hits all marked enemies':moving?'Miners retreating · Hold to resume work':'Mining paused · Hold to resume',1.65)
   mineAlertAt=b.time
  }
 }
 const rally=mineOrder(b)
 if(rally!==lastMineOrder){
  if(rally===0||rally===1){sound('bell');vibrate(16);mineAlertAt=b.time}
  lastMineOrder=rally
 }
 // The road patrol is visible long before it can hit a miner. Warn
 // only when it has reached the defensive line, not at the bridge.
 const bridgeApproach=b.stage===2&&b.time<15&&!b.units.some(v=>v.side<0&&v.hp>0&&v.x<=-11&&v.type===1)
 if(!bridgeApproach&&!(b.stage===10&&b.time<13&&b.terrain&&b.difficulty&&!b.oath&&!b.daily)&&!shelter&&playing&&!b.result&&!b.warning&&b.time-mineAlertAt>10&&mineOutnumbered(b)&&!b.units.some(u=>u.rushing&&u.impactAt)){
  banner(defend?'Gate volley hits all marked enemies':!timber.hidden&&!timber.disabled?'Mine under threat · Roll a log':'Mine under threat · Fall back to save miners',2.2)
  mineAlertAt=b.time
 }
 clashX=updateStrip(b,view)
 fightX=fightCue(b,view,clashX)
 const direction=fightX==null?returnDirection(b,view):Math.sign(fightX-view.focus)
 const danger=keepDanger(b,view)
 if(danger){
  if(keepAlert.hidden&&b.time-alarmAt>=12){sound('bell');alarmAt=b.time}
  const health=fortPercent(b.bases[0])+'%'
  caption($('#keep-alert span'),health)
  keepAlert.setAttribute('aria-label','Keep in danger, '+health+' health. View home')
 }
 keepAlert.hidden=!danger
 returnLine.hidden=!direction||(danger&&direction<0)
 if(direction){
  returnLine.classList.toggle('east',direction>0)
  returnLine.setAttribute('aria-label',fightX!=null?'View distant fight':b.selected?'Return to selected soldier':'Follow the action')
  caption(returnLine,fightX!=null?'⚔︎›':'➜')
 }
 const upcoming=b.queue[0]
 training.setAttribute('aria-label',Math.floor(b.gold)+' gold, '+b.count()+' of '+b.cap+' places used. '+musterReport(b)+(shelter?'. Mining paused. '+refuge:'')+'. Manage training')
 training.classList.toggle('busy',!!upcoming)
 caption($('#gold'),'◆ '+Math.floor(b.gold));caption($('#count'),b.count()+'/'+b.cap)
 const commander=b.stage===15&&b.units.find(u=>u.marshal)
 const counter=saltLine(b)
 const supply=!b.warning&&view.focus+view.width*.5>16&&b.redRecruit()
 const party=supply&&(roster[supply.type][0]+(supply.axe?' + axe':''))
 const pay=supply&&(supply.training?'Red '+party.toLowerCase()+' in '+Math.ceil(supply.training)+'s':
  supply.waiting?'Red gate needs ◆ '+(supply.price-supply.gold):
  'Red ◆ '+supply.gold+' · '+party+' '+supply.price)
 const recovery=playing&&guardReturn(b)
 if(recovery)banner(recovery.label,.16)
 const objective=fieldObjective(b)||(counter&&{label:counter.label,urgent:counter.need>0})||
  (!b.warning&&reloadLabel(b)?{label:reloadLabel(b)}:pay?{label:pay}:shelter&&!b.warning&&!b.result&&!b.selected?{label:refuge}:null)
 const level=$('#level')
 const task=$('#task')
 task.hidden=!objective
 task.classList.toggle('urgent',!!objective?.urgent)
 caption(task,objective?.label||'')
 level.hidden=!(commander||b.watch||b.clock)
 caption(level,commander?'Aldren · '+Math.ceil(100*commander.hp/commander.max)+'%':b.watch?(b.round?'Wave '+b.round:'First wave')+' · '+Math.ceil(b.wave)+'s':b.clock?(b.waiting?'Wagon ':b.defend?'Hold ':'Tide ')+clock(Math.max(0,Math.ceil(b.clock-b.time-1e-8))):'')
 const wall=b.units.some(u=>u.pavise)
 const musterKnight=b.stage===8&&b.duel&&!b.daily&&b.time<16&&b.can(4)&&
  !b.queue.some(q=>q.i===4)&&!b.units.some(u=>u.side===1&&u.type===4)
 const spearNeeded=(b.stage===4&&b.duel&&!b.daily||b.stage===8||b.stage===14)&&(b.units.some(u=>u.rushing)&&!b.queue.some(q=>q.i===3)&&!b.units.some(u=>u.type===3&&u.side===1))
 const opening=playing&&westfordCue(b)
 const muster=musterCue(b)
 const support=opening==='hire'?1:!playing&&b.stage===4&&b.duel&&!b.daily?3:playing&&!b.result&&(b.shieldWarning()||b.capeRisk()?1:spearNeeded?3:musterKnight?4:counter?(counter.highlight?1:0):wall&&(b.stage!==7||b.daily)?1:b.patrolCounter())
 recruits.forEach((v,i)=>{
 v.classList.toggle("support",(muster?.hire===i||support>0&&support===i)&&(!(b.stage===2||b.stage===3)||!b.warning&&!b.selected&&!b.aim))
 v.disabled=!b.can(i)
 const q=b.queue.filter(a=>a.i===i),a=b.queue[0]
 caption(v.querySelector('sup'),q.length||'')
 v.querySelector('em').style.width=(a&&a.i===i?100*(1-a.t/a.total):0)+'%'
 if(!i)caption(v.querySelector('b'),!b.oreLeft?'Mined out':b.miners()===b.minerCap?(shelter?'Paused':'Full'):'◆ 60')
 })
 orders.forEach((v,i)=>v.classList.toggle('on',b.order===i))
 const hold=orders[1],cooldown=Math.max(0,b.guardReady-b.time)
 hold.classList.toggle('recovering',cooldown>0)
 hold.style.setProperty('--guard',Math.round(100*(1-cooldown/6))+'%')
 hold.classList.toggle('braced',b.order===1&&b.time<b.guardUntil)
 const volley=playing&&b.warning>0&&b.order!==1
 orders[0].classList.toggle('incoming',rally===0||recovery?.order===0)
 // During the Salt Road push a melee parry is optional. A horn still interrupts it.
 const pushing=b.stage===7&&b.duel&&!b.daily&&crossingOpen(b)&&!b.selected
 const imminent=!recovery&&(rally===1||volley||rally==null&&playing&&!pushing&&!ridgeShot(b)&&guardCue(b))
 const reload=b.bases[1].reloadUntil-b.time
 orders[2].classList.toggle('incoming',!imminent&&(recovery?.order===2||opening==='advance'||muster?.advance||reload>0&&b.order===1||playing&&marchCue(b)))
 hold.classList.toggle('incoming',!!imminent)
 hold.setAttribute('aria-label',rally===1?'Hold to fire covering arrows':volley?'Hold to block arrows':imminent?'Hold now to parry':'Hold')
 hold.title=rally===1?'Hold to fire covering arrows':volley?'Hold to block arrows':imminent?'Hold now to parry':cooldown?'Parry ready in '+Math.ceil(cooldown)+'s':'Switch to Hold just before a blow to parry'
 $('#spell').disabled=b.mana<18;caption($('#spell'),b.mana<18?'Volley '+Math.ceil(18-b.mana):fireReady(b)?'Volley 🔥':'Volley!')
 $('#manual').hidden=!b.selected
 const lessonCut=b.selected&&b.guidedSword===b.selected&&!b.skillReady&&firstClash(b)
 const readyCut=lessonCut&&lessonCut.close.length>0&&lessonCut.close.length===lessonCut.approaching
 $('#manual').classList.toggle('counter-ready',!!(readyCut||b.selected&&ridgeShot(b)))
 if(b.selected){
 let u=b.selected
 caption($('#manual span'),(u.caller?'Will':roster[u.type][0])+' '+Math.ceil(u.hp))
 const wait=b.skillReady-b.time
 const thrust=thrustTarget(b),second=secondTarget(b)
 $('#strike').classList.toggle('thrust',!!(thrust||second))
 if(second)$('#strike').style.setProperty('--remaining',(u.secondUntil-b.time)/2)
 if(thrust)$('#strike').style.setProperty('--remaining',thrustLeft(b))
 $('#strike').disabled=wait>0&&!thrust&&!second
 caption($('#strike'),second?'Second shot':thrust||thrustTarget(b,true)?'Thrust':wait>0?Math.ceil(wait)+'s':shieldShot(b)||ridgeShot(b)?'Javelin':hornTarget(b)?'Rally':b.aim?aimedSkills[u.type]:skills[u.type])
 }
 // Tactical instructions take precedence over persistent reminders.
 const quiet=!b.selected&&!$('#banner').textContent
 const reminder=b.stage===7&&wall&&!b.daily?'':wall&&!b.selected&&!shieldShot(b)?((b.stage===7||b.stage>=12&&b.stage<=14)&&b.skillReady>b.time?'Javelin in '+Math.ceil(b.skillReady-b.time)+'s · Send swords':b.stage>=12&&b.stage<=14?'Shield · Sword or javelin':b.stage===9||b.stage===10?'Shield · Two swords or a javelin':'Break shields · Swords or javelins'):
  b.oath?(b.level===5?b.losses+' / 18 lost':oaths[b.level-1][2]):''
 caption($('#callout'),quiet?(muster?.label||reminder):'')
 $('#count').classList.toggle('full',b.count()===b.cap)
 updateForts(b.bases)
}
function frame(now){
 const dt=Math.min(.1,(now-previous)/1000);previous=now
 requestAnimationFrame(frame)
 if(fittingView){
  const v=fittingView
  if(!panel.open||!v.targets[0].isConnected)fittingView=null
  else{
   if(v.size!==viewportRevision&&!document.hidden){
    v.targets.forEach((canvas,i)=>renderDispatch(canvas,v.pair[i].scene))
    v.size=viewportRevision;campSize=-1
   }
   return
  }
 }
 if(lesson){lessonFrame(dt);return}
 if(procession){filmFrame(dt);return}
 if(review){drawReview(dt);return}
 if(splash.open&&!panel.open&&!document.hidden){
  if(viewportRevision!==campSize||(!calm&&now-campLast>=39)){
   campSize=viewportRevision;campTime+=Math.min(.1,(now-campLast)/1000);campLast=now
   renderCamp(camp,calm?0:campTime)
  }
  return
 }
 if(!panel.open||!raidView?.target.isConnected)raidView=null
 if((raidView||map.open&&dispatchView&&dispatchView.target.clientWidth&&!panel.open)&&!document.hidden){
  const view=raidView||dispatchView,n=Number(view.target.dataset.stage)
  if(view.b?.stage!==n||view.size!==viewportRevision||(!calm&&now-view.last>=80)){
   if(view.b?.stage!==n)view.b=fieldPortrait(n,armsIndex(),save.perks,save.difficulty===0)
   view.size=viewportRevision;view.last=now
   portraitPose(view.b,calm?1.57:now/1000)
   renderDispatch(view.target,view.b)
  }
  return
 }
 if(splash.open||map.open||panel.open||!visible)return
 if(shift){shiftFrame(dt);return}
 drawCards()
 if(!b.result)aiming.update()
 let motionTime=dt
 if(playing&&!b.result){
 const pauseTime=Math.min(impactPause,dt)
 motionTime-=pauseTime
 impactPause-=pauseTime
 accumulator+=dt-pauseTime
 while(!b.result&&!impactPause){
 const tick=1/(30*liveRate(b,rate))
 if(accumulator<tick)break
 accumulator-=tick
 let time=b.time
 b.step(1/30);recording.step()
 if(hammerWindow(b,time))sound('braceNow')
 if(time<165&&b.time>=165&&(!b.duel||b.daily))banner('Treasury · Gold income increased')
 for(let [name,x,z,value,victim,hits] of b.events){
 if(name==='ore'){sound('pick');vibrate(17);burst('ore',x,z);continue}
 if(name==='redGold'||name==='redRetreat')continue
 if(name==='raided'){
  if(!b.warning&&!b.result&&!b.aim)banner(victim?'Red miners left · '+victim:value?'Red shipment lost · Mine stopped':'Red mine stopped',1.6)
  continue
 }
 if(name==='outcrop'||name==='spent'||name==='lastWave'){
  if(!b.warning&&!b.aim&&!b.result)banner(name==='outcrop'?'Home seam empty · Miners moving up the road':name==='spent'?'Mines empty · Gate income continues':'Last enemy patrol',2.6)
  continue
 }
 if(name==='gold')deposit(value)
 if(victim?.type===0&&victim.side===1&&!b.result&&!b.warning){
  if(name==='fall'){
   const crew=b.units.filter(u=>u.type===0&&u.side===1).length
   banner(crew?'Miner lost · '+crew+' left':b.miners()?'Mine empty · Replacement training':'Mine empty · Train a Miner',2)
   mineAlertAt=b.time
  }else if(!b.sheltering()&&b.time-mineAlertAt>10){
   banner(b.gateReady()&&!b.selected?'Gate volley hits all marked enemies':'Miners hit · Fall back to call them home',1.8)
   mineAlertAt=b.time
  }
 }
 if(name==='signal'){banner('Drag Long shot to the red banner · Fewer arrows for 9s',3.3);continue}
 if(name==='silenced'){
  sound('upgrade');vibrate(24)
  if(!b.warning)banner('Banner down · One tower bow for 9s',2.4)
  continue
 }
 if(name==='firstBow'){
  if(b.order===0)continue
  banner(b.order===2||b.selected?'Win Westford to recruit Archers':'Archer firing · Tap Attack to close the gap',2.8)
  continue
 }
 if(name==='ally')continue
 if(name==='feather'){
  if(save.feather)continue
  save.feather=b.feather=true;persist()
  sound('upgrade');vibrate([16,32,16])
  banner('Two hits! Gold feather earned.',2.4)
  continue
 }
 if(name==='second'){
  if(!b.warning&&!b.events.some(e=>e[0]==='feather'))banner(victim.hp<=0?'Second shot · Enemy down':'Second shot · Hit',1.1)
  vibrate(14);continue
 }
 if(name==='direct'){
  if(value===3&&(victim?.staggerUntil>b.time||victim?.shatteredAt===b.time))continue
  if(value===4&&hits>1&&!b.warning)banner('Charge · '+hits+' hit',1.3)
  else if(victim?.outrider&&victim.hp<=0){sound('upgrade');banner(b.units.some(u=>u.caller&&u.hp>0&&u.callAt==null)?'Enemy archer down':'Archer down · Your line can advance',2.2)}
  else if(!b.warning&&!b.units.some(u=>u.overhead))banner(aimedSkills[value]+(victim?.woodsman&&victim.hp<=0?' · Woodsman down':' · Hit'),1.1)
  if(!calm)impactPause=.05
  vibrate(19);continue
 }
 if(name==='flanked'){
  if(!b.warning)banner('Flanked · Guard staggered',1)
  sound('block');vibrate(14);burst('block',x,z,value,victim);continue
 }
 if(name==='lookout'){sound('watch');banner('Lookout · Stop his horn before the wagon',2);continue}
 if(name==='ambush'){sound('fieldHorn');banner(value?'Ambush · Axes strike multiple troops':'The lookout called an ambush',2.4);continue}
 if(name==='fall'&&victim?.lookout&&!victim.callAt){sound('upgrade');banner('Horn silenced · Ambush stopped',2.3)}
 if(name==='warHorn'){sound('fieldHorn');vibrate([25,40,25]);if(!b.warning)banner('War Horn · Volley ready',2.2);continue}
 if(name==='call'){sound('fieldHorn');banner('Your swordsman called an archer.',3.3);continue}
 if(name==='bridge'){banner('Bridge patrol · Put swords in front of bows',3);continue}
 if(name==='fall'&&victim?.caller&&victim.callAt==null&&!b.warning&&!b.daily){
  banner('Swordsman lost · No extra archer',1.25)
 }
 if(name==='capeScout'||name==='shieldScout'){sound('watch');continue}
 if(name==='ridgeStart'){
  sound('watch')
  if(b.stage===4)banner(b.units.some(u=>u.type===3&&u.side===1)||b.queue.some(q=>q.i===3)?'A knight is charging.':'Train a spearman to stop the knight.',2.6)
  continue
 }
 if(name==='ridgeRaise'){sound('chargeHorn');continue}
 if(name==='ridge'){
  const stopped=value!=='hit'
  banner(b.stage===14&&stopped?'Armour broken · Volley restored':value==='brace'?(b.stage===5?'Charge stopped · Guard the wagon':'Spears held · Attack now'):stopped?'Javelin stopped the charge':'Knight broke through',1.8)
  sound(stopped?'upgrade':'breach');vibrate(stopped?19:30)
  if(!calm)impactPause=.067
  continue
 }
 if(name==='windup'){sound('hammerLift');continue}
 if(name==='escort'){banner(hits?'Tower shield · Use a sword or javelin':'Hammer hit · Guards join the fight',2.4);sound('watch');continue}
 if(name==='fall'&&victim?.marshal&&!b.result){banner('Aldren fell · Break the gate',2.2);sound('bell')}
 if(name==='repel'){banner(b.bases[1].silentUntil>b.time&&b.bases[1].hp>0?'Parried · Tower bows silent for 6s':'Parried · Aldren is staggered · Attack',2);sound('upgrade');continue}
 if(name==='hammer'){
  banner(value?'Shields absorbed the hammer':'Aldren broke the line',1.4)
  if(!calm)impactPause=.066
  vibrate(30);sound('breach');continue
 }
 if(name==='forgeRam'){sound('watch');banner(b.terrain.logs?fireReady(b)?'Ram coming · Save Volley and a log':'Ram coming · Save a log for its wheels':'Ram coming · Send a Knight',3);continue}
 if(name==='embers'){sound('upgrade');burst('heavy',x,z);if(!b.warning)banner('Fire log · Volley restored',1.6);continue}
 if(name==='scorched'){if(!b.warning&&value)banner('Fire log · '+value+' hit',1.4);continue}
 if(name==='axle'){vibrate([24,32,14]);if(!calm)impactPause=.065;banner(b.terrain.embers===b.terrain.rolled?'Fire log · Axle broken':'Axle broken · Ram stopped',2);continue}
 if(name==='crewWarning'){banner('Next hit frees a Woodsman · Guard the mine',2.8);continue}
 if(name==='sapper'){sound('watch');banner('Woodsman at the mine · Fall back',2);continue}
 if(name==='ram'){sound('watch');banner(fireReady(b)?'Save Volley · Tap Burn ram when ready':'Tap a Knight, then the ram to intercept',3.3);continue}
 if(name==='ramHit'){sound('breach');burst('heavy',x+2,0);vibrate(28);banner('Ram struck your gate · −'+value+' HP',1.8);continue}
 if(name==='fall'&&victim?.ram){sound('breach');burst('heavy',x,z);if(!b.warning&&victim.logHit==null)banner('Ram destroyed',1.6);continue}
 if(name==='wall'){banner(b.stage===7?'Tower shields block arrows':b.stage>=12?'Tower shield · Use a sword or javelin':b.stage===9||b.stage===10?'Tower shield · Send two Swordsmen':'Tower shields · Train Swordsmen',3.3);sound('watch');continue}
 if(name==='deflected'){if(!b.warning)banner('Arrows blocked · Use swords or javelins',2);sound('block');continue}
 if(name==='shatter'){shieldBreak();continue}
 if(name==='coast'){sound('watch');banner('Four swords coming · Save ◆ 345 for a Knight',3.6);continue}
 if(name==='woodsman'){sound('watch');if(!b.warning&&!b.units.some(u=>u.type===2&&u.side===1&&u.hp>0))banner('Woodsman coming · Train an Archer',2.4);continue}
 if(name==='chop'){if(value>=2&&!b.warning)banner('Axe hit '+(value+1)+' · Train Archers',1.65);continue}
 if(name==='scouts'){sound('watch');continue}
 if(name==='withdraw'){if(!b.warning)banner('Scouts withdrew · Patrol stopped',1.6);continue}
 if(name==='patrol'){
  if(!b.warning)banner(value===2?'Two Woodsmen · Aim Long shot':'Extra shield · Send Swordsmen',2.2)
  sound('rally');continue
 }
 if(name==='flank'){banner(value+' swords charging · Cover spears with bows',1.8);sound('rally');continue}
 if(name==='duel'){banner('Stop their trebuchet. Keep two past the flag.',4);sound('watch');continue}
 if(name==='countershot'){burst('heavy',x,z);sound('breach',-.62);banner('Enemy stone hit your gate',3);continue}
 if(name==='harbour'){sound('watch');continue}
 if(name==='passWarning'){sound('watch');continue}
 if(name==='passBows'){sound('fieldHorn');if(b.mana<18)banner('Archers coming · Keep spears in front',2.4);continue}
 if(name==='harbourOut'){sound('upgrade');burst('heavy',x,-3);if(!b.warning)banner('Beacon out · Landing stopped',2.4);continue}
 if(name==='landing'){sound('watch');if(!b.warning)banner('Raiders ashore',2.2);continue}
 if(name==='timber'){if(!b.warning)banner(value?'Log hit '+value+' raider'+(value===1?'':'s'):'Log missed',1.45);continue}
 if(name==='cover'){sound('rally');vibrate(21);continue}
 if(name==='terrain'){banner(value,2.4);sound(b.stage===6?'select':b.stage===14?'bell':'forge');continue}
 if(name==='ignite'){sound('breach');burst('heavy',x,z);if(!b.warning)banner(value==='ram'?'Ram burning · 3s':'Gate burning · Waves delayed 6s',2);continue}
 if(name==='volley'){
  if(!b.warning)banner(value?'Volley · '+value+' hit':'Volley missed',1.25)
  sound(value?'hit':'bow')
  continue
 }
 if(name==='riposte'){if(!b.warning)banner('Riposte · Sword strikes back',1.25);continue}
 if(name==='parry'){if(!b.warning&&!b.events.some(e=>e[0]==='riposte'))banner('Parried · Attacker staggered',1.25);if(!calm)impactPause=.059;vibrate(21)}
 if(name==='stalled'){sound('watch');vibrate(20);continue}
 if(name==='escorted'){sound('bell');banner('Pass clear · The wagon is moving',2.4);continue}
 if(name==='detour'){sound('rally');banner('Wagon moving again · Hold the gate',3);continue}
 if(name==='wagon'){banner(winterEscort(b)?'Last wagon · Keep two fighters on the road':'Last wagon on the pass · Spearmen and bows approaching',4);sound('rally');continue}
 if(name==='crossing'){banner(b.stage===14&&b.duel&&!b.daily?'Stop the Abbey Knight · Cross with two for 4s':b.stage===7&&b.duel&&!b.daily?marchCue(b)?'Tap Attack to race for the flag':'Keep two past the flag for 4s to stop shields':b.stage===11&&b.duel&&!b.daily?'Stop the next ram · Cross with two for 4s':'Send two soldiers past the flag for 4 seconds to cut off the patrol',4);sound('watch');continue}
 if(name==='cutoff'){banner(b.stage===7&&b.duel&&!b.daily?'Flag secured · Shields stopped':b.stage===11&&b.duel&&!b.daily?'Road secured · Second ram cut off':'Road secured · Patrol cut off',3);sound('upgrade');continue}
 if(name==='ford'){sound('watch');banner('Stop their trebuchet. Send two fighters past the flag.',4);continue}
 if(name==='denied'){sound('upgrade');banner('Ford held · Enemy shot stopped',1.8);continue}
 if(name==='engine'){sound('rally');banner('Your trebuchet fires at their gate with two fighters past the flag.',5);continue}
 if(name==='launch'){sound('bow',-1);continue}
 if(name==='stone'){burst('heavy',x,z);sound('heavy',.7);banner(value?'Direct hit · Gate struck':'Stone landed on the road',1.8);continue}
 if(name==='watch')banner(value%4===0?'A captain leads wave '+value:'Wave '+value,1.8)
 if(name==='breach'){banner('Gate breached · +125 gold · Keep repaired');sound('upgrade');burst('heavy',21,0)}
 if(name==='rally'&&b.stage===15)sound('bell')
 if(name==='rally')banner(b.stage===15?'The Marshal has joined the defense':'Enemy reinforcements at the keep')
 if(name==='lastPatrol'){if(!b.warning)banner('Last patrol · The red tower is out of arrows',2.8);continue}
 if(name==='horn'){sound('gateHorn');continue}
 if(name==='salvo'){if(victim)sound('watch');banner(marchCue(b)?'Tap Attack to resume the crossing':value,2.1);continue}
 if(name==='reserve'&&b.stage<=3&&value==='21'){sound('watch');banner('Extra patrol · Swordsman and Archer',3);continue}
 if(name==='reserve'&&b.events.some(e=>e[0]==='ram'||e[0]==='ridgeStart'&&b.stage===14))continue
 if(name==='reserve'){sound('watch');banner(captains[b.level-1][0]+' sends '+[...value].map(i=>roster[i][0]).join(' + '));continue}
 sound(name==='incoming'?'shaft':name,(x-position().focus)/position().width*2,victim)
 burst(name,x,z,value,victim)
 }
 }
 if(b.ally){
  const aid=b.events.find(e=>e[0]==='ally')
  if(aid){
   if(!b.events.some(e=>e[0]==='repel'))banner(aid[3],2)
   sound('upgrade')
  }
 }
 // The opening tip hands the bow back after the bonus window. Keep
 // direct control if the player issued a movement or targeting order.
 if(!b.result&&openingBow&&b.selected===openingBow&&b.time>=openingBow.directAt+.52&&
    !secondTarget(b)&&!b.aim){
  openingBow=null;b.lead('select',-1);recording.command('select',-1);track()
 }
 if(b.result)finish();else if(b.time-lastWrite>=3)saveBattle()
 }
 if(b.teachHire&&!b.hireTip&&westfordCue(b)==='hire'&&b.time<8){
  b.hireTip=true
  banner('Train a second swordsman.',2.5)
 }
 const gateBusy=b.gateReady()||b.bases[0].reloadUntil>b.time+7
 const clash=playing&&(b.selected||!gateBusy&&westfordCue(b)!=='hire')&&firstClash(b)
 if(b.guidedSword&&!b.aim){
  const u=b.guidedSword
  if(!clash||b.selected!==u||b.skillReady&&(u.cutAt==null||!thrustLeft(b)))releaseSword()
 }
 if(clash&&b.coachSword&&!b.warning){
  if(!b.selected)banner('Tap the marked Swordsman to lead him',.16)
  else if(clash.follow)banner('Tap Thrust for a second hit',.16)
  else if(!b.skillReady)banner(clash.close.length>1?'Tap Cleave · Both in reach':clash.close.length?(clash.approaching>1?'Wait a moment to hit both':'Tap Cleave · One in reach'):'Wait for the raiders to come closer',.16)
 }
 const shot=ridgeShot(b)||bridgeShot(b)||axeShot(b)||lookoutShot(b)||shieldShot(b)||hornGuide(b)||(clash&&!b.selected&&b.coachSword?{bow:clash.sword}:null)
 if(playing&&b.stage===6&&b.duel&&!b.daily&&!b.warning&&b.time>=14&&b.time<26&&!b.selected&&!b.barrage){
  if(b.time<20&&b.mana+20-b.time>=17.99)banner('Save Volley · Archers in '+Math.ceil(20-b.time)+'s',.18)
  else if(b.time>=20&&b.mana>=18){
   const target=volleyCenter(b.units)
   if(b.units.some(u=>u.passBow&&u.hp>0))banner(b.units.some(u=>u.passBow&&Math.abs(u.x-target)<4)?'Tap Volley to hit the Archers':'Drag Volley onto the Archers',.18)
  }
 }
 if(playing&&b.stage===7&&!b.captured&&b.time>=b.muster-4&&b.time<b.muster+4&&!b.warning&&!b.selected&&!shot){
  const line=saltLine(b)
  if(line)banner((b.sent?'Shields block arrows · ':'Shields coming · ')+line.prompt,.18)
 }
 if(playing&&shot?.ridge){
  const braced=b.order===1&&shot.target.impactAt&&ridgeGuard(b,shot.target)
  banner(b.selected?'Tap the knight to throw.':braced?'Your spearman is braced.':'Tap your spearman.',.16)
 }
 else if(playing&&shot?.horn)banner('Tap the marked Knight to rally',.15)
 else if(playing&&shot?.axe)banner(b.selected?'Tap the Woodsman or Long shot':'Tap the marked Archer to stop the axe',.15)
 else if(playing&&shot?.shield&&!b.warning)banner(b.selected?'Tap the tower shield or Javelin':'Tap the marked Spearman to break a shield',.15)
 else if(playing&&shot?.lookout&&!b.warning){
  if(shot.target.ambusher)banner(b.selected?'Long shot · Fell the Woodsman':'Ambush · Tap an Archer to stop the axe',.15)
  else{
   const action=b.selected?'Tap Long shot to silence the horn':shot.target.axes?'Tap Archer · Stop the axe raid':'Tap your Archer · Stop the horn'
   banner(action+' · '+Math.ceil(60-b.time)+'s',.15)
  }
 }
 else if(playing&&shot&&!shot.shield&&!shot.lookout&&!clash)banner(b.selected?'Tap the red archer.':'Tap your blue archer.',.15)
 if(playing&&!b.warning&&secondTarget(b)&&!b.units.some(u=>u.overhead))
  banner(b.selected?.axeBonus>b.time?'Axe down · Tap Second shot':b.stage===5&&openingBow?(b.bases[1].ambush?'Ambush · Tap Second shot':'Horn silenced · Tap Second shot'):bridgeFollow(b)?'Tap the guard for a free shot.':openingBow&&b.time<6?'Tap the guard or Second shot':'Tap Second shot · Free arrow',.16)
 if(b.stage===2&&b.time>=2.6&&b.time<6&&!b.selected&&!b.result&&!b.daily&&!b.oath&&!b.watch&&
    b.units.some(u=>u.caller&&u.hp>0)&&!b.units.some(u=>u.outrider)){
  if(!b.units.some(u=>u.bridgeGuard&&u.hp>0))banner('Another archer in '+Math.ceil(6-b.time)+'s',.15)
  else banner('Protect your swordsman for '+Math.ceil(6-b.time)+'s',.15)
 }
 if(playing&&hornTarget(b)&&!b.warning&&!b.units.some(u=>u.overhead))banner('Tap Rally · Hit three to restore Volley',.16)
 if(playing&&capeCharge(b))banner(b.selected?'Drag Crush onto the back row':'Tap your Knight · Four in reach',.2)
 const warning=playing&&patrolPrompt(b)
 if(warning)banner(warning,.2)
 if(!b.result&&b.wave<=4.5&&b.flankSize()){
  banner('Sword rush · Train bows · '+Math.ceil(b.wave)+'s',.2)
 }
 if(playing&&!b.result&&b.shieldWarning()){
  const waiting=b.queue.findIndex(q=>b.stage>=12?q.i===1||q.i===4:q.i&&q.i!==2)
  banner((waiting>1?'Tap gold · Move '+roster[b.queue[waiting].i][0]+' up':waiting===1?roster[b.queue[waiting].i][0]+' next · Scouts watching':'Stop tower shield · Train a Swordsman')+' · '+Math.ceil(b.shieldWarning())+'s',.2)
 }
 if(playing&&b.stage===5&&!b.warning&&!b.aim&&!shot&&!b.selected&&b.time>=52&&b.time<60&&
    b.units.some(u=>u.lookout&&!u.callAt&&u.hp>0)&&!b.shots.some(s=>s.to?.lookout&&s.aimed))
  banner('Attack to stop the horn · '+Math.ceil(60-b.time)+'s',.15)
 if((b.stage===5||b.stage===8||b.stage===14)&&playing&&!b.aim){
  if(!b.result&&b.capeRisk())banner('Stop charge · Train a Swordsman · '+Math.ceil(b.wave)+'s',.2)
  const knight=b.units.find(u=>u.rushing)
  if(knight&&!knight.impactAt&&!b.result&&!b.selected){
   const ready=b.units.some(u=>u.side===1&&u.type===3)
   const tip=ready?(b.order===1?'Stay on Hold':'Tap Hold to brace'):b.queue.some(q=>q.i===3)?'Spearman training':b.gold<roster[3][1]?'Save ◆ '+roster[3][1]+' for a Spearman':'Train a Spearman now'
   banner((b.stage===14?'Abbey Knight · ':'Knight coming · ')+tip,.2)
  }
  const cue=escortPrompt(b)
  if(cue)banner(cue,.2)
 }
 if(b.stage===10&&playing&&!b.aim&&!b.result){
  const cue=mineOrder(b)
  if(cue!=null)banner(minePrompt(cue)+(b.time>=18?' · '+Math.ceil(22-b.time)+'s':''),.2)
  else if(b.time-b.terrain?.cover<1.6)banner(b.order===0?'Covering fire':'Covering fire · Miners returning',.2)
 }
 if(playing&&b.stage===12&&!b.warning&&!b.aim){
  const ram=forgeTarget(b),hot=flameTime(b)
  if((ram||hot)&&b.terrain.logs&&b.time>=b.terrain.ready)
   banner(b.selected?'Release to roll a log':hot?'Tap Fire log · '+Math.ceil(hot)+'s to restore Volley':b.barrage?.fire?'Wait for the flames':burnWindow(b)?b.mana<18?'Save the log · Fire in '+Math.ceil(18-b.mana)+'s':'Tap Burn ram, then Fire log':'Tap Break ram · Costs one log',.18)
 }
 if(playing&&!b.warning&&b.previewVolley!=null&&fireReady(b)){
  const target=fireTarget(b,b.previewVolley)
  banner(target?(target.ram?'Release to burn ram':'Release to burn gate'):b.defend?'Aim at a ram for fire':'Aim at a ram or gate for fire',.16)
 }
 if(playing&&beaconLit(b)&&!b.warning)banner((b.time+.5+18-b.mana+1e-8>=dockEnd&&!b.barrage?'Raiders land in ':b.selected?'Release to aim Volley · ':'Volley the beacon · ')+Math.ceil(dockEnd-b.time)+'s',.2)
 const broken=b.stage===14&&b.units.some(u=>u.abbeyKnight&&u.staggerUntil>b.time+.65)
 if(b.warning>0&&!b.result)banner((b.order===1?broken?'Armour broken · Stay on Hold':'Braced · Stay on Hold':b.stage===1?'Tap Hold to stop arrows and guards':b.stage===3&&axeSortie(b)&&b.bases[1].scouted?'Fast volley · Hold to stop the raid':axeSortie(b)?'Hold to stop arrows and the Woodsman':b.stage>=4&&b.duel&&!b.daily?'Hold to stop arrows + swords':'Incoming arrows · Tap Hold')+' · '+Math.ceil(b.warning)+'s',.2)
 const rush=(b.stage===4||b.stage===5||b.stage===8||b.stage===14)&&b.units.find(u=>u.rushing&&u.impactAt)
 const intercept=rush&&(shot?.ridge||b.shots.some(s=>s.javelin&&s.to===rush))
 if(rush&&!b.result&&!b.aim&&!intercept){
  const guard=ridgeGuard(b,rush)
  const prompt=guard?(b.order===1?'Spear braced':'Tap Hold to brace'):'No spear in front'
  if(b.stage===4)banner(guard&&b.order===1?'Your spearman is braced.':guard?prompt:'No spear close enough to brace.',.12)
  else banner('Knight · '+prompt+' · '+Math.max(.1,rush.impactAt-b.time).toFixed(1)+'s',.12)
 }
 const marshal=b.stage===15&&b.units.find(u=>u.overhead)
 if(marshal&&!b.result){
  const remaining=marshal.impactAt-b.time
  const prompt=b.order===1?'Shields raised':remaining>.87?'Prepare to Hold':hammerReady(b,marshal)?'Hold now to parry':'Hold to block'
  banner('Aldren · '+prompt+' · '+Math.max(.1,remaining).toFixed(1)+'s',.12)
 }
 $('#hud').classList.toggle('danger',!!(b.warning>0||marshal||rush&&!intercept&&(!rush.vanguard||ridgeGuard(b,rush)))&&b.order!==1&&!b.result)
 if(ending>0){ending-=dt;if(ending<=0){if(b.fresh&&practiceAfter(b)){openLesson();return}results()}}
 if(timer>0&&(timer-=dt)<=0)$('#banner').textContent=''
 pan.frame(dt)
 if(passReturn&&(b!==passReturn.battle||b.result||b.time>=passReturn.at)){
  if(b===passReturn.battle&&!b.result&&!scoutingMap&&!pan.busy()&&!b.selected)track()
  passReturn=null
 }
 if(resumeFight(b,position(),dt,!playing||!(save.settings.returnFight??!calm)||scoutingMap||pan.busy()))track()
 const pace=liveRate(b,rate)
 const speed=$('#speed')
 const speedLabel=b.aim?'Aim':pace===.25?'¼×':pace===.5?'½×':pace+'×'
 if(speed.textContent!==speedLabel)speed.textContent=speedLabel
 const elapsed=b.result?dt:motionTime*pace
 sceneTime+=elapsed
 render(b,sceneTime,dt,b.result?1.35-ending:0,shot,elapsed)
 if(now>=next){hud();next=now+95}
}
let camp,campSize=-1,campTime=0,campLast=0
panel.addEventListener('close',()=>{
 if(splash.open){camp=campsite(save.cleared,armsIndex(),save.perks,save.lamp===true,save.feather===true);campSize=-1}
})
function title(){
 shift=null
 camp=campsite(save.cleared,armsIndex(),save.perks,save.lamp===true,save.feather===true)
 prepare(1);campSize=-1
 music(0);visible=false;playing=false;map.close();panel.close();$('#hud').hidden=true
 document.body.classList.remove('fighting')
 const checkpoint=slots.get('campaign')
 $('#daily').textContent=slots.get('daily')?.daily===daily().id?'Resume daily':save.raids?.[daily().id]?'Daily ✓':'Daily battle'
 $('#watch').hidden=save.cleared<3
 $('#watch').textContent=slots.get('watch')?'Resume watch':'Night Watch'
 $('#routes').hidden=!checkpoint
 $('#journey').textContent=checkpoint?'Resume '+(checkpoint.oath?'oath ':'stage ')+checkpoint.stage:save.cleared===15?'Campaign':save.cleared?'Continue':'Begin campaign'
 if(!splash.open)splash.showModal()
}
splash.oncancel=e=>e.preventDefault()
$('#routes').onclick=()=>{current=slots.get('campaign')?.stage||current;campaign()}
$('#journey').onclick=()=>{sound('upgrade');const checkpoint=slots.get('campaign');if(checkpoint)start(checkpoint.stage,checkpoint);else if(!save.cleared&&!save.mined)start(1);else campaign()}
$('#how').onclick=()=>guide(()=>panel.close())
$('#settings').onclick=()=>optionsMenu()
$('#daily').onclick=()=>{
 const d=daily(),best=save.raids?.[d.id],stored=slots.get('daily')
 if(stored?.daily===d.id)return start(stored.stage,stored)
 buttons('<div class="raid-art"><canvas aria-hidden="true" data-stage="'+d.stage+'"></canvas><div><small>Daily · '+d.id+'</small><h1>'+d.title+'</h1></div></div><p>'+d.brief+'</p><small>'+(best?'Best score · '+best:'Standard · Fixed starting army')+'</small><p>Same field for everyone until midnight UTC.</p><div class="row"><button id="back">Back</button><button id="fight" class="primary">March out</button></div>',{back:()=>panel.close(),fight:()=>start(d.stage,null,false,false,d.id)})
 raidView={target:panel.querySelector(".raid-art canvas"),b:raidPortrait(d,armsIndex()),last:0}
}
$('#watch').onclick=()=>slots.get('watch')?start(15,slots.get('watch')):buttons('<small>'+difficulty[save.difficulty]+' · Best '+clock(save.records?.[save.difficulty]||0)+'</small><h1>Night Watch</h1><p>Survive as many waves as you can. All troops are available. Each fourth wave brings a captain. Breach the red gate to restore 200 keep health and earn 125 gold.</p><div class="row"><button id="back">Back</button><button id="fight" class="primary">Stand guard</button></div>',{back:()=>panel.close(),fight:()=>start(15,null,true)})
for(let i=0;i<42;i++){
 const spark=document.createElement('span')
 spark.style.cssText='left:'+Math.random()*91+'%;top:'+(50+Math.random()*50)+'%;animation-delay:-'+Math.random()*10+'s'
 $('#embers').append(spark)
}
installTouchGuard()
document.addEventListener('wheel',e=>{
 if(visible&&!map.open&&!panel.open&&!splash.open&&(e.ctrlKey||e.metaKey))e.preventDefault()
},{passive:false})
dress()
const fullScreen=setupFullscreen()
$('#error').textContent=''
title()
requestAnimationFrame(frame)

if(location.protocol==='https:'&&'serviceWorker' in navigator&&!window.duskguardOffline){
 // Refresh a stale app only while the title is still untouched. Never
 // reload an active battle, an options dialog, or the offline file.
 const initial=navigator.serviceWorker.controller
 if(initial)navigator.serviceWorker.addEventListener('controllerchange',()=>{
  if(splash.open&&!panel.open&&!map.open&&!visible&&!document.hidden)location.reload()
 },{once:true})
 navigator.serviceWorker.register('./worker.js',{updateViaCache:'none'}).catch(()=>{})
}
