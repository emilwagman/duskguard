import {axeShot} from './contact.js'
import {crossingLost} from './orders.js'
// Painted miniatures share a palette, but each SVG owns its paint servers so
// portraits in the field guide also work when the battle HUD is hidden.
const svg = (box, cls, art) => '<svg aria-hidden="true" focusable="false" class="'+cls+'" viewBox="0 0 '+box+'">'+art+'</svg>'
const colors = {
  steel:['#172031','#677587','#f3e8cc','#a9b5b9','#4b5a6c','#1d2735','#aeb6b4'],
  rim:['#9f7741','#ffe7a4','#bc8633','#704323','#ffe0a2'],
  cloth:['#101932','#274f95','#496bb0','#162f60','#244385','#0b1830'],
  leather:['#311e17','#805232','#aa7950','#6c4026','#2c1a14'],
  skin:['#60321f','#ce875b','#fac48a','#e9a475','#945037'],
  mail:['#171a22','#68717b','#232e40','#111921']
}
let serial = 0
const fleur = '<path fill="url(#rim)" d="M0 10 -1 6 -4 9 -4 6 -2 4 -5 4 -5 2 -3 2Q-4 -1 -6 0L-6 2Q-11 -3 -6 -5Q-3 -6 -1 2L-2 -5 0 -10 2 -5 1 2Q3 -6 6 -5Q11 -3 6 2L6 0Q4 -1 3 2H5V4H2L4 6V9L1 6Z"/>'
const face = (beard, curls) => `
  <path fill="#281813" d="M23 23Q24 6 43 7T58 34L51 48 46 58 26 47 20 39Z"/>
  <path fill="url(#skin)" d="M32 17Q48 9 57 21L57 29 62 35 58 37 58 40 56 41 57 43 55 48Q50 52 43 49L40 55 29 46 32 37Q25 37 27 30L30 28Z"/>
  <path fill="#723920" d="M32 36 44 43 50 49 40 53 29 46Z"/>
  <path fill="#a45833" d="M33 25Q40 30 47 25L54 28 51 31 43 32 38 39 34 36Z"/>
  <path fill="#f3b77f" d="M40 31 48 32 43 36ZM53 28 61 35 54 34Z"/>
  <path fill="#48291e" d="M39 26Q44 22 51 27L48 28ZM54 26 58 25 58 27 55 28ZM43 29 50 29 48 31 45 31ZM54 29H58L56 31ZM51 35 58 36 55 37 52 37Z"/>
  <path fill="${beard}" d="M31 28 36 28Q35 36 43 38Q48 35 54 37L58 39 51 39 47 41 51 44 56 43Q57 52 48 55L40 52Q34 49 30 40L30 34 26 35 26 27Z"/>
  <path fill="#261710" d="M49 40 57 40 54 41H51ZM23 28 31 30 33 23 37 21 41 16 53 18 42 10 26 14Z"/>
  <path fill="#f3b179" d="M29 30Q24 28 27 35L31 37 30 34 28 33Z"/>
  <path stroke="${curls}" stroke-width="1.25" fill="none" d="M35 37Q35 44 42 48M41 42Q42 47 48 49M45 42 48 46M51 46 50 51M47 39 52 37"/>
`
const mail = `
  <path fill="url(#mail)" d="M26 19 43 21 61 27 56 51 67 62 39 74 9 56 23 42Z"/>
  <path fill="url(#links)" d="M26 19 43 21 61 27 56 51 67 62 39 74 9 56 23 42Z"/>
`
const cote = `
  <path fill="url(#cloth)" d="M1 86Q5 60 17 55L29 49 45 60 57 50 72 56Q81 61 87 86Z"/>
  <path fill="#142142" d="M6 86 13 61 20 57 16 86ZM64 86 67 58 76 63 81 86Z"/>
  <path fill="url(#rim)" d="M21 54 25 52 31 86 27 86ZM62 53 66 54 62 86 59 86ZM27 51 46 58 56 50 61 53 47 64 26 55Z"/>
  <g transform="translate(46 75) scale(.93)">${fleur}</g>
`
const hat = `
  <path fill="url(#steel)" stroke="#101827" stroke-width="1.7" d="M15 22Q19 5 38 4Q55 3 62 20L74 28Q41 21 5 29Z"/>
  <path fill="#202c39" d="M14 21Q34 15 62 20L73 28Q45 21 6 29Z"/>
  <path fill="url(#steel)" d="M15 21Q40 15 62 20L70 26Q42 20 6 28Z"/>
  <path fill="none" stroke="#f5e1ba" stroke-width="1.5" d="M7 28Q40 20 73 28M25 14Q27 8 36 6"/>
  <path fill="#131c2c" d="M5 29Q39 21 74 28L57 30 25 29 12 32Z"/>
  <path fill="url(#rim)" d="M15 20Q31 14 62 19L63 21Q37 17 14 22Z"/>
`
const sword = `   <g transform="rotate(22 72 48)">
    <path fill="url(#steel)" stroke="#0f1824" d="M65 64 67 14 72 0 77 14 79 64Z"/>
    <path fill="#fff6da" d="M66 64 67 14 72 1 71 18 69 64Z"/>
    <path fill="#475667" d="M72 12 75 55 72 61Z"/>
    <path fill="url(#leather)" d="M69 64H75V100H69Z"/>
    <path fill="url(#rim)" stroke="#42331d" d="M49 67 53 62 69 60 72 57 75 60 92 62 95 67 77 65 72 69 66 65Z"/>
   </g>`
// The levy starts in a plain wool shirt. Its first campaign issue is a
// cloth headband and buckler. The mail portrait comes with the skullcap.
const levy = (buckler,iron) => `
  <path fill="url(#cloth)" stroke="#0f1c32" stroke-width="1.5" d="M1 88Q3 62 17 56L30 49 48 53 60 51Q77 57 84 87Z"/>
  <path fill="#557cc1" d="M3 83Q6 58 26 55L36 62 25 61 19 67 21 86H15L15 67Z"/>
  <path fill="#112444" d="M25 86L20 65 34 86ZM47 60 53 72 64 54 49 57Z"/>
  <path fill="url(#skin)" d="M28 34L27 51 46 64 54 43Z"/>
  <path fill="#d6b98c" d="M22 51L27 49 46 62 53 51 57 52 47 68Z"/>
  <path fill="url(#leather)" d="M12 56L20 53 60 86H49Z"/>
  <path fill="url(#rim)" fill-rule="evenodd" d="M31 70L38 62 47 70 40 77ZM35 70L38 66 43 70 40 74Z"/>
  ${face('#863d24','#b56938')}
  <path fill="#73331d" stroke="#351c16" stroke-width="1.5" d="M19 38Q11 36 16 28 9 20 17 15 14 9 25 10 29 1 43 7 58 1 64 15L56 22 48 19Q43 26 34 23L32 32 26 29 27 41Z"/>
  <path fill="#ba602e" d="M15 22Q14 15 29 14L21 23 23 17ZM27 11Q30 4 43 9L35 11 30 17ZM39 17Q48 5 61 14L54 14 47 19 48 14Z"/>
  <path fill="#f3a35b" d="M25 11L33 7 31 10ZM42 10L50 7 56 10 50 9Z"/>
  ${buckler?`<path fill="url(#cloth)" stroke="#122444" d="M17 20Q44 13 61 19L60 24 20 27 9 41 13 27 1 33Z"/>
  <path fill="#8da7d9" d="M18 20Q41 13 61 19L60 20Q38 16 18 23Z"/>
  <circle cx="12" cy="79" r="22" fill="url(#steel)" stroke="#1b2435" stroke-width="2"/>
  <circle cx="12" cy="79" r="17" fill="url(#cloth)"/><circle cx="12" cy="79" r="9" fill="url(#steel)"/>`:''}
  ${iron?`<g transform="rotate(22 72 48)"><path fill="#947157" stroke="#382718" d="M68 64V94H76V64Z"/><path fill="#84796c" stroke="#322c27" d="M65 64 66 30 77 19 79 64Z"/><path fill="#d0be9e" d="M66 63V30L77 19 70 34 69 63Z"/><path fill="#674b35" stroke="#382718" d="M56 61H87V67H56Z"/></g>`:sword}
`
const portraits = [
  // A leather cap, linen shirt and the long double-ended pick of a miner.
  `<path fill="url(#leather)" d="M4 86Q6 61 24 54L41 49 65 56Q77 59 85 86Z"/>
   <path fill="#bba27a" d="M3 86 8 63 17 57 20 86ZM61 56Q76 58 83 86H60Z"/>
   <path fill="url(#cloth)" d="M21 55 30 49 47 57 61 50 70 58 46 70Z"/>
   ${face('#6a3520','#ba7845')}
   <path fill="url(#leather)" stroke="#362015" d="M16 23 17 13Q23 3 39 4Q55 4 60 17L61 21 29 24 24 32 19 35 20 26Z"/>
   <path fill="#ce9451" d="M16 20Q26 15 59 16L60 19Q28 18 17 23Z"/>
   <path fill="#3c281c" d="M21 13 23 9 46 6 33 10ZM17 23 51 19 65 21 55 24 27 25 21 36 16 32Z"/>
   <path fill="url(#leather)" d="M13 57 19 54 28 70 53 70 63 53 68 56 59 86 21 86Z"/>
   <path fill="#cb9c60" d="M21 68H26V71H21ZM52 68H57V71H52ZM30 76H47L31 78Z"/>
   <g transform="rotate(16 74 31)">
     <path fill="url(#leather)" stroke="#281d19" d="M70 15H78V96H70Z"/>
     <path fill="url(#steel)" stroke="#101924" stroke-width="1.2" d="M47 29Q56 16 69 16L71 13H78L80 16Q93 17 104 31L82 23 78 26H70L66 22Z"/>
     <path fill="#e1dccc" d="M47 29Q60 14 72 17L68 19ZM81 17Q96 19 104 31L90 22Z"/>
   </g>`,
  // A foot soldier in a rounded bascinet with a mail aventail.
  `${cote}${mail}${face('#38251d','#815437')}
   <path fill="url(#steel)" stroke="#101623" stroke-width="1.4" d="M16 28Q15 8 40 2Q58 8 62 24L39 24 35 34 33 47 24 49 17 42Z"/>
   <path fill="#c6ced1" d="M20 21Q23 10 39 5L28 14 25 25 24 42 20 38Z"/>
   <path fill="url(#rim)" d="M17 25 35 19 61 21 63 25 37 24 18 30Z"/>
   <circle cx="27" cy="27" r="4.3" fill="#141b25"/><circle cx="27" cy="27" r="3" fill="#e2bb70"/>
   <path fill="url(#steel)" d="M2 80Q3 55 23 56L30 71 24 86H1Z"/>
   <path fill="none" stroke="#1b2233" stroke-width="2" d="M4 73 29 64M2 80 30 71"/>
   ${sword}`,
  // Yew longbow, fletchings and a woollen hood.
  `<g transform="rotate(-17 15 48)">
     <path stroke="#b48b55" stroke-width="2" d="M10 10V70M17 4V65M24 13V65"/>
     <path fill="#e9dcc3" d="M10 10 7 6 7 20 10 24 13 19 13 5ZM17 5 14 0 14 14 17 19 20 15 20 0ZM24 15 21 10V23L24 27 27 22 27 10Z"/>
     <path fill="url(#leather)" d="M3 29H33L30 76H7Z"/>
   </g>
   ${cote}
   <path fill="#13233c" d="M11 52 20 22 35 7 57 15 63 31 54 47 65 54 45 67 21 61Z"/>
   ${face('#854929','#c5884b')}
   <path fill="url(#cloth)" d="M7 56 15 40Q15 18 26 10L45 4Q59 7 65 27L52 19Q32 17 31 31L35 47 46 56 64 48 54 61 43 68 20 62 33 57 15 59Z"/>
   <path fill="#8196bc" d="M17 34 20 19 28 11 44 6 29 16ZM11 54 24 38 21 46 38 58Z"/>
   <path fill="none" stroke="#ddba6c" stroke-width="1.8" d="M64 26Q47 11 34 22Q21 39 47 57L61 51M10 56 42 68 54 61"/>
   <path fill="url(#leather)" d="M18 54 26 56 58 86H46Z"/>
   <path fill="none" stroke="#e1d3ac" stroke-width="1.5" d="M68 4 69 86"/>
   <path fill="#a3632d" stroke="#432e22" d="M66 2Q102 40 81 94L75 94Q94 45 66 2Z"/>
   <path fill="#ffe1a0" d="M66 2Q91 27 86 67Q87 28 66 2Z"/>
   <path fill="#442619" d="M81 52 89 53 87 68 80 67Z"/>`,
  // Infantryman's kettle hat, ash spear and a blue chevron shield.
  `${cote}${mail}${face('#39261e','#755039')}${hat}
   <path fill="url(#leather)" stroke="#241c1b" d="M79 24H85V86H79Z"/>
   <path fill="url(#steel)" stroke="#142033" d="M82 0Q78 12 74 20L79 30V36H85V30L90 20Z"/>
   <path fill="#fff1d2" d="M82 0 82 25 75 20Z"/>
   <path fill="#d0aa58" d="M78 32H86V36H78Z"/>
   <path fill="url(#rim)" stroke="#101829" stroke-width="1.7" d="M26 57Q53 49 77 55Q79 80 74 90H30Z"/>
   <path fill="#1e4381" d="M30 60Q53 53 74 58L72 88H33Z"/>
   <path fill="url(#rim)" d="M32 78 53 62 73 74 73 82 53 70 32 86Z"/>
   <g transform="translate(40 65) scale(.55)">${fleur}</g>
   <g transform="translate(65 63) scale(.55)">${fleur}</g>`,
  // A sallet with a pivoting visor, overlapping bevor, fluted plate and a war hammer.
  `<path fill="url(#cloth)" d="M3 86 15 56 33 46 64 50 82 86Z"/>
   <path fill="url(#steel)" stroke="#0a1120" stroke-width="2" d="M8 32 17 19Q20 5 38 4Q57 3 60 18L62 30 49 43 23 38Z"/>
   <path fill="#f4ead1" d="M19 18Q25 5 40 6L32 10 25 18 10 30Z"/>
   <path fill="#151c27" d="M14 32 35 18 61 19 64 25 50 36 25 35Z"/>
   <path fill="url(#steel)" stroke="#121a29" d="M23 22 43 14 61 15 68 23 51 21 34 23 36 27 51 25 68 24 62 36 46 42 30 35Z"/>
   <path fill="#e3e3db" d="M35 19 59 16 66 22 49 19ZM36 28 65 25 51 29Z"/>
   <path fill="#14202c" d="M52 31V36H50V31ZM56 30V35H54V30ZM60 29V34H58V29Z"/>
   <circle cx="30" cy="23" r="4" fill="#151922"/><circle cx="30" cy="23" r="2.7" fill="#d6b36c"/>
   <path fill="url(#steel)" stroke="#161c29" stroke-width="1.6" d="M23 31 49 41 65 33 59 49 66 59 48 70 18 51 24 45Z"/>
   <path fill="none" stroke="#f0cf87" stroke-width="2" d="M23 32 49 42 63 35M21 48 47 59 60 51"/>
   <path fill="url(#steel)" stroke="#161f2e" stroke-width="2" d="M5 86 14 58 26 53 49 63 66 52 77 63 78 87Z"/>
   <path fill="#30456b" d="M30 58 45 86H32L20 58ZM60 59 51 86H63L70 54Z"/>
   <path fill="#efcb7e" d="M31 58 45 86H42L27 57ZM60 59 51 86H54L63 57Z"/>
   <path fill="url(#steel)" stroke="#172030" stroke-width="1.4" d="M0 75Q-1 48 22 45L33 58 30 66 36 85 12 87Z"/>
   <path fill="none" stroke="#28303a" stroke-width="2" d="M3 72 29 61M6 79 32 68M10 85 34 76"/>
   <path fill="none" stroke="#e8cb85" stroke-width="1.7" d="M2 66Q6 50 21 47L31 58"/>
   <g transform="rotate(12 82 46)">
     <path fill="url(#leather)" stroke="#191d23" d="M77 19H84V90H77Z"/>
     <path fill="url(#steel)" stroke="#172133" stroke-width="1.4" d="M60 10H67L69 14H78V10H84V14Q94 14 102 26L86 22 82 27H77L74 22H69L67 26H60Z"/>
     <path fill="#fcf6e1" d="M61 11H66V25H61ZM69 15H90L97 20 86 17 69 18Z"/>
     <path fill="url(#rim)" d="M76 25H85V31H76ZM76 57H85V61H76Z"/>
   </g>`
]
export function bust(i,stage=15) {
  const id = 'retinue-' + serial++ + '-'
  const gradients = Object.entries(colors).map(([name, shades]) =>
    '<linearGradient id="'+id+name+'" x2="95%" y2="22%">'+shades.map((color,n) =>
      '<stop offset="'+n/(shades.length-1)+'" stop-color="'+color+'"/>').join('')+'</linearGradient>'
  ).join('')
  const rings = '<pattern id="'+id+'links" width="5" height="4" patternUnits="userSpaceOnUse"><path d="M0 0Q2 4 5 0M-2 2Q0 5 2 2M2 2Q4 5 7 2" stroke="#bbc7cf" stroke-opacity=".52" stroke-width=".85" fill="none"/></pattern>'
  const art=i===1&&stage<7?levy(stage>=4,stage<3):portraits[i]
  return svg('100 86','portrait','<defs>'+gradients+rings+'</defs>'+art.replaceAll('url(#','url(#'+id))
}

const orders = [
  'M2 6H5V9H9V6H12V9H16V6H19V12L17 14V23H13V17Q10 13 7 17V23H4V14L2 12ZM9 2 21 4 10 6Z',
  'M12 1 22 5 21 14 17 20 12 23 7 20 3 14 2 5ZM12 4 5 7 6 14 12 20 18 14 19 7ZM12 6 16 11 12 17 8 11Z',
  'M2 1 7 3 18 16 20 13 22 15 19 18 23 21 21 23 17 19 14 22 12 20 15 17 3 6ZM22 1 21 6 15 13 12 10 17 3ZM10 14 12 17 9 19 12 21 10 23 7 20 3 23 1 21 5 17 2 14 4 12 7 16Z'
]
export function dress(stage=1) {
  const hud = document.querySelector('#hud')
  hud.dataset.stage=stage
  if (hud.dataset.dressed) {
    hud.querySelectorAll('nav button')[1].querySelector('.portrait').outerHTML=bust(1,stage)
    return
  }
  hud.dataset.dressed = 'true'
  hud.querySelectorAll('nav button').forEach((el, i) => {
    el.querySelector('svg').outerHTML = bust(i,stage)
    const name = Array.from(el.childNodes).find(n => n.nodeType === 3 && n.textContent.trim())
    if (name) {
      const label = document.createElement('span')
      label.className = 'unit-name'
      name.replaceWith(label)
      label.append(name)
    }
  })
  hud.querySelectorAll('#orders button:not(#spell)').forEach((el, i) => {
    el.insertAdjacentHTML('afterbegin', svg('24 24','sigil','<path fill="currentColor" fill-rule="evenodd" d="'+orders[i]+'"/>'))
  })
  hud.querySelector('#count').insertAdjacentHTML('beforebegin', svg('24 24','helm',
    '<path fill="#c4cbd0" d="M2 14 4 6Q12 -1 20 6L22 14 19 12 18 20 13 23 13 17 17 14 17 11 12 14 7 11 7 14 11 17 11 23 6 20 5 12Z"/><path fill="#f1ca73" d="M3 9Q12 4 21 9L22 12Q12 7 2 12Z"/>'))
  const panel = document.querySelector('#panel')
  new MutationObserver(() => {
    panel.querySelectorAll('.wide').forEach((el,i) => {
      const icon = el.querySelector('svg:not(.portrait)')
      if (icon) icon.outerHTML = bust(el.tagName === 'BUTTON' ? [0,3,1][i] : i,+hud.dataset.stage)
    })
  }).observe(panel, {childList:true})
}

// Capacity includes reserved places. Count deployed troops separately.
export function musterReport(b){
 let miners=0,fighters=0
 for(const u of b.units){
  if(u.side!==1||u.hp<=0)continue
  if(u.type)fighters++
  else miners++
 }
 return fighters+' fighter'+(fighters===1?'':'s')+' · '+miners+' miner'+(miners===1?'':'s')+' · '+b.queue.length+' queued'
}

export function patrolPrompt(b){
 const need=b.patrolCounter()
 if(!need||b.warning||b.result||b.selected||b.aim||b.patrolTime()<=0)return ''
 const seconds=Math.ceil(b.patrolTime()-1e-8)
 const early=b.stage===2||b.stage===3
 if(!early&&b.wave>6)return ''
 const pos=b.queue.findIndex(q=>q.i===need||q.i===3)
 const action=pos>1?'Tap gold to move up':pos===1?'Next in training':pos===0?'Training':
  b.count()>=b.cap?'Army full':need===2?'Train an Archer':'Train a Swordsman'
 if(early){
  if(pos===1&&b.queue[0].t>b.patrolTime())return 'Patrol in '+seconds+'s · Queue too slow'
  if(pos>=0||b.count()>=b.cap)return 'Patrol in '+seconds+'s · '+action
  return action+' to stop the patrol · '+seconds+'s'
 }
 return (need===2?'Woodsmen':'Shields')+' · '+action+' · '+seconds+'s'
}
// One instruction at a time for the counterattack. A spent volley
// leaves the player free to use direct control or rally at home.
export function guardReturn(b){
 if(b.stage!==1||b.daily||b.watch||b.oath||b.result||b.selected||b.warning)return
 const keep=b.bases[1]
 if(!keep.guardsOut){
  if(keep.rallyUntil>b.time&&b.order===0&&b.units.some(u=>u.side===1&&u.type&&u.hp>0))
   return {order:2,label:'Guards defeated · Attack again'}
  return
 }
 const guards=b.units.filter(u=>u.gateGuard&&u.hp>0)
 if(!guards.length||b.gateReady())return
 if(b.order===0){
  if(!b.bases[0].spent)return {label:'Wait for the gold arrows'}
 }else if(guards.some(u=>u.x<=1)&&!b.bases[0].spent)
  return {order:0,label:'Fall back to draw guards closer'}
}
// Keep the initial instruction above the skyline. Live cues and
// the full battle report cover the subsequent steps.
export function openingOrder(b){
 if(!b.difficulty||b.watch||b.oath||b.daily)return b.brief
 return ({
  4:'Train a Spearman to stop the Knight.',
  5:'Keep two guards for the wagon.',
  6:'Save Volley for the Archers at 20s.',
  7:'Send two fighters past the flag.',
  8:'Save ◆345 for a Knight.',
  9:'Take the port before the tide.',
  10:'Guard the mine with an Archer.',
  11:'Burn the ram or send a Knight.',
  12:'Roll logs under the rams.',
  13:'Hold the far bank with two fighters.',
  14:'Send two past the abbey flag.',
  15:'Guard the mine before expanding.'
 })[b.stage]||b.brief
}
export function westfordCue(b){
 if(b.stage!==1||b.daily||b.watch||b.oath||b.result||b.selected||b.warning||b.order!==1||b.regroup)return
 const swords=b.units.filter(u=>u.side===1&&u.type===1&&u.hp>0)
 const training=b.queue.some(q=>q.i===1)
 if(!swords.length)return !training&&b.can(1)?'hire':null
 if(b.bases[1].reloadUntil>b.time)return 'advance'
 if(b.time<14&&b.teachHire&&swords.length===1&&!training&&b.can(1))return 'hire'
 if(b.line==null&&b.time<36&&!b.gateReady()&&b.units.some(u=>u.side<0&&u.hp>0&&u.type===2&&u.swing>0&&u.x<0))return 'advance'
}
// Salt Road's ordinary swords can each break a shield on contact.
// Reserve a place for a queued recruit and discount a javelin in flight.
export function saltLine(b){
 if(b.stage!==7||!b.duel||b.daily||b.result||b.captured)return null
 if(!b.sent&&!crossingLost(b))return null
 let shields=b.sent?0:2,swords=0
 for(const u of b.units){
  if(u.hp<=0)continue
  if(u.side===1&&u.type===1)swords++
  if(u.pavise&&!b.shots.some(a=>a.javelin&&a.to===u))shields++
 }
 if(!shields)return null
 const first=b.queue.findIndex(q=>q.i===1)
 for(const q of b.queue)if(q.i===1)swords++
 const need=Math.max(0,shields-swords)
 const label='Swords '+Math.min(shields,swords)+'/'+shields
 const full=b.count()>=b.cap
 const spear=b.units.some(u=>u.type===3&&u.hp>0&&u.side===1)
 const prompt=need&&!full?
   need===1?'Train a Swordsman':'Train '+need+' Swordsmen':
   first>1?'Tap gold to move a sword up':
   need?(spear?'Army full · Use a javelin':b.queue.length>1?'Tap gold to refund a recruit':'Train swords when space opens'):
   first>=0?'Swords in training':
   b.order===2?'Swords advancing':'Attack to send your swords'
 return {need,label,prompt,highlight:need>0&&!full}
}
// Teach a mixed line before its first advance. Count paid recruits when
// suggesting a purchase, but only fielded troops can lead the march.
export function musterCue(b){
 if((b.stage!==2&&b.stage!==3)||b.oath||b.daily||b.watch||b.result||
    b.warning||b.regroup||b.selected||b.aim||b.order!==1||b.patrolCounter()||
    b.previewVolley!=null||b.previewLine!=null||axeShot(b))return
 let swords=0,bows=0
 for(const u of b.units){
  if(u.side!==1||u.hp<=0)continue
  if(u.type===1)swords++
  if(u.type===2)bows++
 }
 if(b.line!=null){
  // A block should lead back to Attack without moving a custom rally.
  if(b.blocks&&b.salvo-b.time>26&&swords&&bows)return {advance:true,label:'Volley over · Tap Attack'}
  return
 }
 if(b.time+1e-8<(b.stage===2?3:0)||b.time>75)return
 if(b.time>=22&&swords>=2&&bows&&swords+bows>=4)
  return {advance:true,label:'Swords and bows ready · Tap Attack'}
 if(b.queue.length>=2)return
 for(const q of b.queue){
  if(q.i===1)swords++
  if(q.i===2)bows++
 }
 const miners=b.miners()
 const exposed=b.stage===2&&b.time<9&&b.units.some(v=>v.outrider&&v.hp>0)
 const hire=!swords||exposed&&swords<2?1:!bows?2:miners<3&&b.time<13?0:swords>=2*bows?2:1
 if(!b.can(hire))return
 return {hire,label:hire===0?(miners<2?'Hire a miner to pay for troops':'A third miner funds your archers'):
   hire===2?'Add an archer behind your swords':!swords?'Replace your fallen swordsman':'Try two swordsmen per archer'}
}
