// The score runs on the audio clock. Instruments share wavetables, a noise
// buffer and two short room reflections. No network or decoded samples.
let ctx, main, score, effects, field, noise, timer, nextBeat, waves, step = 0
let combat, bed, musicLevel=1, effectsLevel=1
let muted = false, biome = 0, heat = 0, lastHeat = 0, charge = 0
let density = 0, lastContact = 0
const recent = new Map()
// Two brief openings for contact detail and a third for the decisive
// blow. A heavy hit or a parry can still land after a volley of arrows.
let clusterAt=-1, clusterSize=0
const distant = new Set()
const hz = n => 440 * 2 ** ((n - 69) / 12)
const hidden = () => typeof document !== 'undefined' && document.hidden
const gain = (target, value) => {
  const node = ctx.createGain()
  node.gain.value = value
  node.connect(target)
  return node
}
const stereo = (target, pan) => {
  if (!pan || !ctx.createStereoPanner) return target
  const p = ctx.createStereoPanner()
  p.pan.value = pan
  p.connect(target)
  return p
}
function table(partials) {
  return ctx.createPeriodicWave(new Float32Array(partials.length + 1), Float32Array.of(0, ...partials))
}
function wake() {
  if (ctx && !muted && !hidden() && ctx.state !== 'running' && ctx.state !== 'closed') {
    ctx.resume().catch(() => {})
  }
}
export function unlock() {
  try {
    if (!ctx) {
      const Audio = globalThis.AudioContext || globalThis.webkitAudioContext
      if (!Audio) return
      ctx = new Audio()
      const guard = ctx.createDynamicsCompressor()
      guard.threshold.value = -15
      guard.knee.value = 12
      guard.ratio.value = 5
      guard.release.value = .2
      guard.connect(ctx.destination)
      main = gain(guard, muted || hidden() ? 0 : .76)
      bed = gain(main, 1)
      field = gain(bed, 1)
      score = gain(field, 0)
      effects = gain(main, .87 * effectsLevel)
      combat = gain(field, effectsLevel)
      // Dark, asymmetrical reflections leave the centre clear for impacts.
      for (const [seconds,pan] of [[.087,-.62],[.141,.62]]) {
        const echo = ctx.createDelay(1)
        echo.delayTime.value = seconds
        const damp = ctx.createBiquadFilter()
        damp.frequency.value = 1830
        field.connect(echo)
        effects.connect(gain(echo,.54))
        echo.connect(damp)
        damp.connect(gain(stereo(main, pan), .18))
        damp.connect(gain(echo, .28))
      }
      waves = {
        gut: table([1,.39,.19,.09,.04,-.05,-.08,-.03,.024]),
        viol: table([.85,.61,.41,.19,.12,.17,.10,.045,.02,.055,.018,.02]),
        horn: table([.82,1,.65,.31,.16,.12,.058,.02]),
        pipe: table([1,.09,.14,.026,.032,.011]),
        wire: table([1,.21,.33,.06,.17,.04,.05,.01,.03])
      }
      noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 2), ctx.sampleRate)
      const samples = noise.getChannelData(0)
      for (let i=0; i<samples.length; ++i) samples[i] = Math.random()*2 - 1
      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', refresh)
        // iOS can interrupt a running context after a phone call or app switch.
        document.addEventListener('pointerdown', wake, {passive:true})
      }
      ctx.onstatechange = refresh
      refresh()
    }
    wake()
  } catch {
    clearInterval(timer)
    timer = undefined
    if (ctx) {
      ctx.onstatechange = null
      try { ctx.close().catch(() => {}) } catch {}
    }
    ctx = null
  }
}
function refresh() {
  if (!ctx || !main || !score) return
  const audible = !muted && !hidden()
  const run = audible && biome && ctx.state === 'running'
  main.gain.setTargetAtTime(audible ? .76 : 0, ctx.currentTime, .014)
  score.gain.setTargetAtTime(run ? .54 * musicLevel : 0, ctx.currentTime, .065)
  if (!run) {
    clearInterval(timer)
    timer = undefined
  } else if (timer === undefined) {
    nextBeat = ctx.currentTime + .035
    timer = setInterval(schedule, 66)
    schedule()
  }
}
export function mix(musicGain,effectGain) {
  musicLevel=musicGain
  effectsLevel=effectGain
  if(ctx&&effects&&combat){
    effects.gain.setTargetAtTime(.87*effectsLevel,ctx.currentTime,.015)
    combat.gain.setTargetAtTime(effectsLevel,ctx.currentTime,.015)
    if(!effectsLevel){
      clearAt=0
      for(const node of [bed,field]){
        node.gain.cancelScheduledValues(ctx.currentTime)
        node.gain.setTargetAtTime(1,ctx.currentTime,.02)
      }
    }
    refresh()
  }
}
export function mute(value) {
  muted = Boolean(value)
  refresh()
}
export function music(region) {
  const next = Number.isInteger(region) && region>=1 && region<=5 ? region : 0
  if (biome===next) return
  biome=next
  step=heat=charge=0
  refresh()
}
function voice(source, tail, bus, at, length, volume, attack, sustain=0) {
  const env = gain(bus, 0)
  env.gain.setValueAtTime(0, at)
  env.gain.linearRampToValueAtTime(volume, at+attack)
  if (sustain>attack) env.gain.linearRampToValueAtTime(volume*.74, at+sustain)
  env.gain.exponentialRampToValueAtTime(.00001, at+length)
  tail.connect(env)
  source.start(at)
  source.stop(at+length+.005)
}
function tone(bus, at, pitch, length, volume, type='sine', end=pitch, attack=.005, sustain=0) {
  const osc = ctx.createOscillator()
  if (waves[type]) osc.setPeriodicWave(waves[type])
  else osc.type=type
  osc.frequency.setValueAtTime(pitch, at)
  if (end!==pitch) osc.frequency.exponentialRampToValueAtTime(end, at+length*.54)
  voice(osc, osc, bus, at, length, volume, attack, sustain)
}
function brush(bus, at, pitch, length, volume, attack=.003, end=pitch, q=.85) {
  const source = ctx.createBufferSource()
  source.buffer=noise
  source.loop=true
  source.playbackRate.value=.87+Math.random()*.25
  const band=ctx.createBiquadFilter()
  band.type='bandpass'
  band.frequency.setValueAtTime(pitch,at)
  if (pitch!==end) band.frequency.exponentialRampToValueAtTime(end,at+length*.72)
  band.Q.value=q
  source.connect(band)
  voice(source,band,bus,at,length,volume,attack,length>1?length*.53:0)
}
function lute(bus, at, note, volume, length=1.28) {
  const f=hz(note)
  tone(bus,at,f*1.007,length,volume,'gut',f)
  tone(bus,at+.008,f*.997,length*.82,volume*.52,'pipe',f*1.002)
  brush(bus,at,2400,.052,volume*.43)
}
function wind(bus, at, note, length, volume, type='horn') {
  const f=hz(note), start=Math.min(length*.21,.116)
  tone(bus,at,f*.988,length,volume,type,f*1.003,start,length*.61)
  tone(bus,at+.01,f*1.006,length*.92,volume*.48,'pipe',f*.997,start,length*.55)
  brush(bus,at,type==='horn'?560:2600,length*.7,volume*.19,start)
}
function drum(bus, at, power, high=false) {
  const pitch=high?202:128
  tone(bus,at,pitch,.49,power,'sine',pitch*.42)
  tone(bus,at,pitch*1.6,.19,power*.46,'gut',pitch*.84)
  brush(bus,at,high?1250:660,.168,power*.65)
}
// Tonic, eighth-note pulse, meter, eight-bar cadence, lead, and two
// antiphonal phrases. Each phrase spans two bars, with rests for the reply.
const themes = [
  [38,176,8,[0,0,-2,5,0,3,-2,0],'pipe',
    [[0,7,3],[3,9,1],[4,10,3],[8,7,2],[11,5,1],[12,2,4]],
    [[0,3,2],[2,5,1],[4,7,4],[9,2,2],[12,0,4]]],
  [40,151,6,[0,5,3,-2,0,5,-2,0],'viol',
    [[0,7,4],[4,5,2],[6,0,5]],
    [[0,3,3],[3,2,2],[6,-2,2],[8,0,4]]],
  [36,201,6,[0,0,5,-2,0,3,5,0],'pipe',
    [[0,0,2],[2,2,1],[3,3,2],[5,5,1],[6,7,3],[9,5,2]],
    [[0,7,2],[2,10,1],[3,9,2],[6,5,2],[8,2,1],[9,0,3]]],
  [37,192,8,[0,1,0,-2,0,5,1,0],'horn',
    [[0,0,3],[4,7,2],[7,8,1],[8,7,4],[12,1,3]],
    [[0,5,2],[3,3,1],[4,1,3],[8,0,6]]],
  [38,213,8,[0,7,-2,3,5,0,-2,0],'horn',
    [[0,0,3],[3,7,1],[4,7,3],[8,10,3],[11,9,1],[12,7,4]],
    [[0,5,3],[3,3,1],[4,2,3],[8,-2,3],[12,0,4]]]
]
function pressure(now, delta=0) {
  heat=Math.min(1,heat*Math.exp(-Math.max(0,now-lastHeat)/3.2)+delta)
  lastHeat=now
  return Math.max(heat,now<charge?.58:0)
}
function schedule() {
  if (!biome || !ctx || ctx.state!=='running') return
  const [tonic,bpm,meter,roots,lead,call,reply]=themes[biome-1]
  const beat=60/bpm
  if (nextBeat<ctx.currentTime) nextBeat=ctx.currentTime+.02
  while (nextBeat<ctx.currentTime+.2) {
    const at=nextBeat, bar=Math.floor(step/meter), n=step%meter
    const base=tonic+roots[bar%8], root=hz(base), heat=pressure(at)
    const span=beat*meter, half=meter/2
    if (!n) {
      const bed=stereo(score,-.21)
      tone(bed,at,root,span*1.25,.126,'viol',root*1.003,.24,span*.78)
      tone(bed,at,root*1.502,span*1.18,.076,'gut',root*1.498,.32,span*.71)
      // Weather and distant surf occupy the gaps between phrases.
      const air=[410,780,560,270,352][biome-1]
      brush(stereo(score,bar%2?.46:-.46),at,air,span*1.6,biome===3?.103:.063,span*.49,air*(bar%2?.6:1.55),biome===2?3:.61)
      if (biome===4 && bar%2) metal(score,at+.06,354,.038)
    }
    if (n===0 || n===half || (n===meter-1 && heat>.37)) {
      drum(score,at,!n?.13+heat*.118:.062+heat*.082,n!==0)
    }
    if (heat>.55 && (n===half-1 || n===half+1)) {
      brush(score,at,1550,.21,.11,.004,820)
      if (heat>.8) drum(score,at+.048,.076,true)
    }
    if (n===1 || n===half+1 || (n===meter-1 && bar%2===0)) {
      const interval=n===1?12:n===half+1?19:24
      lute(stereo(score,.29),at+.008,base+interval,.092-heat*.029,beat*4.1)
    }
    // Leave every third phrase open for the rhythm section. The return
    // doubles the melody an octave lower under intense fighting.
    if (bar%8!==4 && bar%8!==5) {
      const phrase=(bar%8<2 || bar%8>=6 && bar<8)?call:reply
      for (const [slot,offset,len] of phrase) {
        if (slot!==n+(bar%2)*meter) continue
        const pitch=tonic+offset+(lead==='pipe'?24:12)
        wind(stereo(score,-.13),at,pitch,beat*len,.092-heat*.035,lead)
        if (heat>.66 && len>=3) wind(score,at+.024,tonic+offset,beat*len,.063,'horn')
      }
    }
    step=(step+1)%(meter*16)
    nextBeat+=beat
  }
}
function metal(bus,at,pitch,volume) {
  tone(bus,at,pitch,.35,volume)
  tone(bus,at,pitch*1.53,.61,volume*.67)
  tone(bus,at,pitch*2.72,.24,volume*.41)
  brush(bus,at,pitch*2,.09,volume*1.8)
}
// A dry transient identifies the frame of contact. The material speaks
// immediately afterwards. Leave the higher, longer ring to a timed parry.
function impactSound(bus,at,v,victim,heavy,spare){
  const timber=victim?.type===-1||victim?.ram
  const soft=victim?.type===0||victim?.type===2
  const weight=heavy?1.26:1
  const pitch=v*(heavy?.73:1)
  if(timber){
    // Hollow oak and a second, smaller knock from the crossbar.
    brush(bus,at,1460*pitch,.082,.236*weight,.0015,402)
    tone(bus,at,193*pitch,.215,.205*weight,'gut',99*pitch,.002)
    tone(bus,at+.019,364*pitch,.139,.079,'pipe',324*pitch,.002)
    if(!spare)brush(bus,at+.046,874*pitch,.142,.135,.004,307,2.1)
    return
  }
  brush(bus,at,(soft?1250:2730)*pitch,.088,.215*weight,.0016,soft?359:810)
  tone(bus,at,268*pitch,.188,.169*weight,'gut',91*pitch,.002)
  if(heavy)tone(bus,at+.002,113*v,.327,.164,'sine',52,.003)
  if(soft){
    // A cut against cloth has a short rasp, with no metal tail.
    if(!spare)brush(bus,at+.011,882*v,.13,.132,.007,268,.61)
    return
  }
  const f=(victim?.type===4?565:711)*pitch
  tone(bus,at+.002,f,.284,.085,'sine',f*.985,.0015)
  if(!spare){
    tone(bus,at+.003,f*2.13,.168,.049,'sine',f*2.09,.0014)
    tone(bus,at+.008,f*1.54,.333,.042)
  }
}
const contacts={hit:.104, heavy:.19, bow:.146, fall:.37, shaft:.105, block:.126, swing:.21, parry:.235}
// Both the music and combat pass through the bed. The command bus
// bypasses it, as do player orders, so an immediate response is audible.
const priority={gateHorn:.79,hammerLift:.51,braceNow:.21,chargeHorn:.54,fieldHorn:1.04}
let clearAt=0
function makeRoom(at,length){
  if(!effectsLevel)return
  clearAt=Math.max(at+length,clearAt)
  bed.gain.cancelScheduledValues(at)
  bed.gain.setTargetAtTime(1-.62*effectsLevel,at,.016)
  bed.gain.setTargetAtTime(1,clearAt,.127)
}
const intervals={...contacts, pick:.25, pouch:.18, gateHorn:.9, hammerLift:.6, braceNow:.36, chargeHorn:.5, watch:.42, rally:.42, gold:.32, train:.18, attack:.86, retreat:.86, hold:.56}
export function sound(name, position=0, victim=null) {
  if (!ctx || !effects || muted || hidden() || ctx.state==='closed') return
  if(!effectsLevel)return
  const at=ctx.currentTime+.005
  const x=Number.isFinite(position)?position:0
  const contact=contacts[name]&&name!=='parry'
  const far=contact&&Math.abs(x)>1
  // A distant strike must never use up the next nearby strike's slot.
  if (at-(recent.get(name)??-1)<(intervals[name]||.045)&&
      !(contact&&!far&&distant.has(name))) return
  if(contact){
    if(at-clusterAt>=.091){clusterAt=at;clusterSize=0}
    const limit=far?1:name==='heavy'?4:name==='hit'||name==='block'?3:2
    if(clusterSize>=limit)return
    clusterSize++
    if(far)distant.add(name)
    else distant.delete(name)
  }
  recent.set(name,at)
  if(priority[name])makeRoom(at,priority[name])
  const pan=Math.max(-.8,Math.min(.8,x*.72))
  const level=Math.max(.32,1-Math.max(0,Math.abs(x)-.53)*.47)
  let bus=effects
  if (contacts[name]) {
    pressure(at,name==='heavy'?.17:.084)
    if (name==='parry') {
      // Carve out a short opening in the melee. Orders stay clear throughout.
      field.gain.cancelScheduledValues(at)
      field.gain.setTargetAtTime(.48,at,.008)
      field.gain.setTargetAtTime(1,at+.096,.089)
      bus=gain(stereo(effects,pan*.6),Math.max(.72,level))
    } else {
      // Thin out overlapping tails without softening the first blow.
      density*=Math.exp(-(at-lastContact)/.24)
      lastContact=at
      bus=gain(stereo(combat,pan),.87*level/Math.sqrt(1+.26*density))
      density+=level
    }
  } else if (x) bus=gain(stereo(effects,pan),level)
  const spare=contact&&(far||clusterSize>=3||density>4.5)
  const v=.88+Math.random()*.24
  switch (name) {
    case 'bell':
      // Slightly inharmonic partials and a long, low hum of cast bronze.
      for (const [ratio,amp,decay] of [[.5,.075,3.8],[1,.13,3.1],[1.19,.058,2.4],[1.51,.042,1.9],[2.02,.051,1.4],[2.73,.024,.82]]) {
        tone(bus,at,294*ratio,decay,amp)
        tone(bus,at+.66,293*ratio,decay*.86,amp*.72)
      }
      metal(bus,at,613,.048)
      break
    case 'pick':
      // One strike on the ore tick, then the short scatter of chips.
      brush(bus,at,2150*v,.098,.26,.002,441)
      tone(bus,at,204*v,.205,.168,'gut',82)
      metal(bus,at+.005,725*v,.094)
      for(let j=0;j<3;j++)brush(bus,at+.067+j*.051,3160-j*511,.064,.092-j*.02)
      break
    case 'pouch':
      brush(bus,at,630,.19,.148,.025,220)
      tone(bus,at+.032,1188,.143,.078,'wire',1163)
      tone(bus,at+.098,1651,.21,.062,'wire')
      break
    case 'forge':
      for(let i=0;i<3;i++){
        const strike=at+i*.29
        metal(bus,strike,445+18*i,.078)
        brush(bus,strike,1710,.63,.17,.08,348)
      }
      break
    case 'select':
      brush(bus,at,1400,.05,.15)
      tone(bus,at,525*v,.095,.105,'gut',306*v)
      break
    case 'train':
      tone(bus,at,221*v,.24,.122,'gut',175*v)
      brush(bus,at+.043,780,.23,.1)
      metal(bus,at+.082,602*v,.043)
      break
    case 'gold':
      metal(bus,at,1322*v,.039)
      metal(bus,at+.046,1590*v,.031)
      break
    case 'drawBow':
      brush(bus,at,375,.325,.075,.08,930,3)
      tone(bus,at+.05,114,.25,.043,'gut',189,.082)
      break
    case 'bow':
      tone(bus,at,342*v,.2,.11,'wire',104*v)
      brush(bus,at+.018,3100*v,.29,.145,.047,855)
      break
    case 'shaft':
      // Flight time belongs to the simulation. Only sound the thud on arrival.
      brush(bus,at,2380*v,.073,.21,.002,674)
      tone(bus,at,192*v,.167,.16,'gut',91,.003)
      tone(bus,at+.008,427*v,.112,.049,'wire',343)
      break
    case 'block':
      brush(bus,at,3270*v,.085,.24,.002,1070)
      tone(bus,at,375*v,.176,.175,'gut',257,.002)
      // Shield boss, then the short sympathetic rattle of the rim.
      tone(bus,at+.006,721*v,.224,.069,'wire',689)
      if(!spare)brush(bus,at+.032,2480*v,.098,.124,.002,1110,2.35)
      break
    case 'swing':
      // Low haft creak into a rising air cut, before the hammer lands.
      brush(bus,at,392*v,.38,.249,.119,1280,.69)
      brush(bus,at+.048,1110*v,.36,.15,.113,265,.91)
      tone(bus,at,123*v,.26,.073,'gut',61,.036)
      break
    case 'parry':
      // The caught edge rings in two closely spaced modes. Keep its
      // pitch stable so players can recognise a successful Hold by ear.
      brush(bus,at,3940*v,.113,.268,.0015,1310)
      tone(bus,at,352*v,.15,.164,'gut',145,.002)
      tone(bus,at+.003,968,.429,.106,'sine',963,.002,.026)
      tone(bus,at+.005,2593,.213,.049)
      tone(bus,at+.009,1522,.72,.082,'sine',1519,.002,.071)
      tone(bus,at+.014,1530,.58,.046)
      break
    case 'hit':
    case 'heavy':
      impactSound(bus,at,v,victim,name==='heavy',spare)
      break
    case 'fall':
      brush(bus,at,770,.4,.18,.07,311)
      tone(bus,at+.041,147*v,.28,.128,'gut',72)
      if(!spare&&victim?.type!==0&&victim?.type!==2)metal(bus,at+.098,440*v,.04)
      break
    case 'pulse':
      pressure(at,.38)
      for (let i=0;i<5;i++) {
        const flight=stereo(bus,(i%3-1)*.52)
        const t=at+i*.068
        brush(flight,t,3600*v,.51,.168,.113,650,2.4)
        tone(flight,t+.244,214*v,.19,.14,'gut',88)
        brush(flight,t+.244,980,.19,.16)
      }
      break
    case 'hold':
      drum(bus,at,.19,true)
      drum(bus,at+.14,.148,true)
      charge=0
      break
    case 'retreat':
    case 'attack': {
      const advance=name==='attack'
      charge=advance?at+5:0
      const root=themes[(biome||1)-1][0]+12
      wind(bus,at,root+(advance?0:7),.26,.129)
      wind(bus,at+.183,root+(advance?7:0),.67,.142)
      break
    }
    case 'gateHorn':
      // Two clipped high calls above the lower, falling patrol signal.
      for(const t of [at,at+.32]){
        wind(bus,t,64,.28,.155)
        wind(bus,t+.006,52,.29,.098)
      }
      wind(bus,at+.61,59,.43,.134)
      break
    case 'chargeHorn':
      drum(bus,at,.164,true)
      wind(bus,at,46,.37,.176)
      wind(bus,at+.227,53,.54,.157)
      break
    case 'hammerLift':
      drum(bus,at,.196)
      tone(bus,at,109,.62,.135,'horn',174,.052,.25)
      brush(bus,at,302,.53,.195,.16,1270)
      break
    case 'braceNow':
      metal(bus,at,879,.126)
      tone(bus,at+.025,1318,.251,.07,'wire')
      break
    case 'fieldHorn':
      wind(bus,at+.18,50,.29,.135)
      wind(bus,at+.44,57,.59,.159)
      wind(bus,at+1.01,62,.44,.118)
      break
    case 'rally':
    case 'watch':
      pressure(at,.51)
      drum(bus,at,.195)
      wind(bus,at,43,.78,.163)
      wind(bus,at+.49,38,.78,.16)
      break
    case 'shatter':
      brush(bus,at,1830,.098,.26,.004,460)
      brush(bus,at+.054,1140,.153,.17,.003,278)
      tone(bus,at,161,.19,.19,'gut',70,.004)
      metal(bus,at+.12,675,.063)
      break
    case 'breach':
      drum(bus,at,.26)
      brush(bus,at,450,1.3,.32,.067,130)
      break
    case 'victory':
      for (const [t,n,l] of [[0,50,.39],[.22,57,.41],[.45,62,.43],[.69,66,.66],[1.04,69,1.51]]) {
        wind(bus,at+t,n,l,.178)
        lute(bus,at+t,n+12,.098)
      }
      wind(bus,at+1.04,50,1.51,.153,'viol')
      drum(bus,at+1.04,.24)
      break
    case 'defeat':
      wind(bus,at,50,2.65,.18,'viol')
      for (const [i,n] of [65,62,57,50].entries()) lute(bus,at+i*.36,n,.191,1.87)
      break
    case 'colours':
      for(const [i,n] of [62,66,69,74].entries())lute(bus,at+.08+i*.1,n,.118)
      wind(bus,at+.28,57,.29,.108)
      wind(bus,at+.55,62,.85,.132)
      drum(bus,at+.55,.16)
      break
    case 'upgrade':
      for (const [i,n] of [50,57,62,66,69].entries()) lute(bus,at+i*.072,n,.148)
      break
    case 'start':
      drum(bus,at,.235)
      wind(bus,at+.04,50,.6,.129)
      wind(bus,at+.38,57,.96,.142)
      break
  }
}
