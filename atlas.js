import {oaths,feat,missionBrief} from './orders.js'
import {allies} from './allies.js'
// The same journey runs west to east on wide displays and south to north on phones.
const provinces = ['The West March','Northern Passes','Southern Coast','The Borderlands','The Capital']
// A charter is won with the third victory in a province. These short
// reports follow the grain convoy described in the captains' letters.
const charters=[
  ['Edric opens the winter road.', 'M19 11V33M19 19Q11 15 13 10Q18 11 19 16M19 25Q10 24 9 17Q16 17 19 22M19 31Q10 30 9 24Q16 24 19 29M21 19Q29 15 27 10Q22 11 21 16M21 25Q30 24 31 17Q24 17 21 22M21 31Q30 30 31 24Q24 24 21 29'],
  ['Maud sends a rider to the coast.', 'M5 28L15 12L19 19L24 9L35 28ZM12 22L15 20L17 22L16 20L15 17ZM19 23L24 20L28 23L24 15Z'],
  ['Rolf sends the grain upriver.', 'M19 10H21V25H19ZM17 12L7 23H17ZM23 13Q31 15 32 23H23ZM5 25Q20 28 35 25L29 31H11Z'],
  ['Oswin fits iron rims to the carts.', 'M5 13H14V11H34V18H28Q23 19 23 23Q23 27 29 28V31H11V28Q17 27 17 23Q17 19 13 19L5 15Z'],
  ['Nell leads the convoy home.', 'M6 13L15 20L20 10L25 20L34 13L30 26H10ZM10 28H30V31H10Z']
]
function standard(i,held){
  const studs=[0,1,2].map(n=>`<circle cx="${12+n*8}" cy="6.8" r="2" fill="${n<held?'#ffe593':'#311e17'}"/>`).join('')
  return `<svg viewBox="0 0 40 46" aria-hidden="true">
    <path d="M1 2H39V17Q39 35 20 45Q1 35 1 17Z" fill="var(--rim)" stroke="#4b3323" stroke-width="1.7"/>
    <path d="M4 5H36V17Q36 33 20 41Q4 33 4 17Z" fill="var(--field)" stroke="#382818" stroke-width="1.1"/>
    <path d="M4 5H20V41Q4 33 4 17Z" fill="#ffffff" opacity=".09"/>
    <path d="${charters[i][1]}" fill-rule="evenodd" fill="var(--device)" stroke="var(--device)" stroke-width="${i===0?1.15:.3}" stroke-linejoin="round"/>
    ${studs}</svg>`
}
// A recruit is earned by winning the last stage with the smaller roster.
export function milestones(stages){
  const list=[]
  for(let n=1;n<=stages.length;n++){
    const type=stages[n]?.[2]>stages[n-1][2]?stages[n][2]-1:null
    const forge=n%3===0,volley=n===5,watch=n===3
    if(type||forge||volley||n===2||n===10)list.push({n,fire:n===10,type,forge,volley,watch,steel:n===2})
  }
  return list
}
const company={2:'Archers',3:'Spearmen',4:'Knights'}
export function reward(n,cleared,list){
  if(n<=cleared)return ''
  const win=list.find(m=>m.n===n)
  const earned=list.find(m=>m.n===n-1)
  if(win?.fire)return 'Win for Fire arrows'
  if(earned?.fire)return 'New · Fire arrows'
  if(win?.steel)return 'Win for Stonebridge steel'
  if(win?.type)return 'Win for '+company[win.type]+(win.forge?' + Forge':'')
  if(win?.volley)return 'Win for Volley'
  if(earned?.volley)return (n===cleared+1?'New · ':'')+'Volley · Win for Forge +1'
  if(win?.forge)return 'Win for '+(allies[n/3-1]?.name||'First light')+' + Forge'
  if(earned?.type)return (n===cleared+1?'New · ':'Unlocks here · ')+company[earned.type]
  if(n===13)return '3 victories to First light'
  return ({11:'Next · Black Forge',14:'Next · The Last Keep'})[n]||''
}
const style=`
#atlas .atlas-shell .oath[hidden]{display:none}
#atlas .atlas-shell .oath{width:100%;margin:7px 0 0;padding:5px;font:700 13px Georgia,serif;min-height:36px;border-radius:1px;color:#ffe0a4;white-space:normal}
#atlas .atlas-shell .oath[aria-pressed=true]{background:#672e2e}

#atlas {position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:0;border:0;border-radius:0;color:#fffbef;background:#071929;overflow:hidden;font:600 16px system-ui,sans-serif;text-align:left;overscroll-behavior:none}
#atlas *{box-sizing:border-box}
#atlas .atlas-shell{height:100%;display:grid;grid-template-areas:'top' 'land' 'brief';grid-template-rows:auto minmax(0,1fr) auto;grid-template-columns:100%;background:linear-gradient(130deg,#593925,#2d1f1b 27%,#422e24 86%,#21171a);padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);isolation:isolate}
#atlas button{font:700 14px system-ui,sans-serif;cursor:pointer;min-height:44px;background:#152e41;color:#fef2cc;border:1px solid #e8c07769;border-radius:9px;padding:8px 13px;letter-spacing:.025em;box-shadow:0 3px 6px #0003;display:flex;align-items:center;justify-content:center;gap:7px;touch-action:manipulation;white-space:nowrap;position:relative}
#atlas button:focus-visible{outline:2px solid white;outline-offset:1px}
#atlas button:active{filter:brightness(.85);transform:none}
#atlas svg{display:block;width:100%;height:100%;stroke:none;fill:none;margin:0;pointer-events:none;overflow:visible}
#atlas .atlas-top{grid-area:top;display:flex;align-items:center;gap:8px;padding:12px clamp(12px,3vw,40px);background:linear-gradient(#071524f5,#061b2b99,transparent);z-index:2}
#atlas .crest{width:37px;height:44px;flex-shrink:0}
#atlas .wordmark{font:700 clamp(20px,4vw,36px)/1 Georgia,serif;color:#ffedbc;letter-spacing:.075em;text-shadow:0 2px 6px #000b}
#atlas .counter{font-size:11px;text-transform:uppercase;letter-spacing:.13em;color:#e1cda5;line-height:1.75;white-space:nowrap}
#atlas .dispatch{flex:1}
#atlas .smith svg{width:21px;height:21px}
#atlas .land{grid-area:land;margin:6px;position:relative;min-width:0;min-height:0;isolation:isolate}
#atlas .illustration{position:absolute;inset:0;z-index:-1;overflow:hidden;background:#d8b576;box-shadow:0 3px 7px #160c08aa}
#atlas .illustration::after{content:'';position:absolute;inset:0;box-shadow:inset 0 0 4px 2px #432815a1,inset 0 0 34px #5e32177a;pointer-events:none}
#atlas .atlas-shell .marker span{font:700 clamp(13px,1.4vw,18px) Georgia,serif;background:#f0d7a4;color:#4e392c;border:1px solid #573b28;box-shadow:0 1px 3px #44250f66,inset 0 0 0 2px #edd09c,inset 0 0 0 3px #997550}
#atlas .atlas-shell .marker[data-state=done] span{background:#294965;border-color:#192e43;box-shadow:0 1px 3px #43251494,inset 0 0 0 1px #e6c691,inset 0 0 0 3px #243a57;color:#ffefc8}
#atlas .atlas-shell .marker[data-state=open] span{background:#862b36;color:#fff4d8;border-color:#4b1b1a;box-shadow:inset 0 0 0 1px #efcf97,0 1px 3px #43251494}
#atlas .atlas-shell .marker[aria-pressed=true] span{outline:2px solid #701f2a;outline-offset:3px;scale:1.04}
#atlas .marker[aria-pressed=true]::before{content:'';position:absolute;bottom:calc(50% + var(--pin)*.5 + 6px);border:6px solid transparent;border-top:8px solid #701f2a;border-bottom:0}
#atlas .marker .paused{position:absolute;top:calc(50% - var(--pin)*.5 - 4px);right:calc(50% + var(--pin)*.5 - 8px);border:1px solid #fff0be;background:#163550;color:#fff4c0;font:900 11px/15px Georgia;text-align:center;width:15px;border-radius:50%;z-index:2}
#atlas .marker:focus-visible{outline:2px solid #243b5d}
#atlas .atlas-shell .marker[data-state=locked] span::after{background:#59402d;box-shadow:0 0 0 1px #ffe0aa}
#atlas .atlas-shell .marker[data-state=locked] span::before{border-color:#59402d}
#atlas .atlas-shell .rating{border-color:#dfbd80;color:#ffe4a3;background:#213a50;box-shadow:0 1px 2px #5128108c}

#atlas .marker{position:absolute;translate:-50% -50%;width:var(--touch);min-height:0;height:var(--touch);padding:0;background:none;box-shadow:none;border:0;color:#fff4d7}
#atlas .marker span{height:var(--pin);width:var(--pin);display:grid;place-items:center;border-radius:50%;position:relative}


#atlas .marker[data-state=locked] span::after{content:'';position:absolute;right:-3px;bottom:-2px;height:7px;width:8px;border-radius:2px;background:#b9c9d6;box-shadow:0 0 0 1px #172439}
#atlas .marker[data-state=locked] span::before{content:'';position:absolute;right:-2px;bottom:2px;width:4px;height:6px;border:1px solid #b9c9d6;border-radius:4px}
#atlas .marker[aria-pressed=true]{z-index:2}
#atlas .brief{grid-area:brief;position:relative;margin:0 12px 12px;padding:17px 18px;align-self:center;border:1px solid #d5bb795e;border-radius:15px;background:linear-gradient(145deg,#193449f5,#091827 86%);box-shadow:inset 0 0 0 4px #0813235c,0 8px 40px #03142666;max-height:100%;overflow:auto}
#atlas .province{font-size:11px;text-transform:uppercase;color:#ffd782;letter-spacing:.14em;font-weight:800}
#atlas .mission{font:700 clamp(24px,4.7vw,34px)/1.12 Georgia,serif;color:#fffae9;margin:6px 0}
#atlas .objective{font-size:15px;font-weight:450;line-height:1.4;color:#d4e4ee;min-height:2.8em;text-wrap:pretty}
#atlas .launch{width:100%;margin-top:14px;background:linear-gradient(#ffe49b,#eeb859);border:1px solid #ffedb9;color:#241e24;box-shadow:0 3px 0 #915326;font-size:16px;min-height:46px}
#atlas .launch:disabled{background:#1e3448;box-shadow:none;color:#b9c7d7;border-color:#425669;cursor:default;font-size:14px}
@media(min-aspect-ratio:6/5){
 #atlas .atlas-shell{grid-template-areas:'top top' 'land brief';grid-template-columns:minmax(0,1fr) clamp(210px,28vw,370px);grid-template-rows:auto minmax(0,1fr)}
 #atlas .brief{margin:0 clamp(10px,2vw,24px) 12px 0;padding:clamp(15px,1.8vw,24px)}
 #atlas .objective{min-height:4.2em}
 #atlas .land{margin:8px clamp(4px,1vw,12px) 10px}
 #atlas .wordmark{font-size:clamp(20px,3vw,36px)}
}
@media(max-height:520px){
 #atlas .atlas-top{padding:5px 12px}
 #atlas .crest{width:30px;height:36px}
 #atlas .counter{line-height:1.4;font-size:10px}
 #atlas .mission{font-size:23px}
 #atlas .objective{font-size:14px;min-height:0}
 #atlas .launch{margin-top:10px;min-height:42px}
 #atlas .brief{padding:13px;margin:0 8px 6px 0}
 #atlas .province{font-size:10px;letter-spacing:.08em}
}
@media(max-width:410px){
 #atlas .atlas-top{gap:5px;padding:9px}
 #atlas .crest{width:27px}
 #atlas .wordmark{font-size:18px;letter-spacing:.03em}
 #atlas button{padding:7px 10px}
 #atlas .counter{font-size:10px}
 #atlas .smith svg{display:none}
 #atlas .brief{padding:14px}
}
@media(max-width:350px){#atlas .crest{display:none}#atlas .wordmark{font-size:16px}#atlas .objective{font-size:14px}}
#atlas{
  --gild:linear-gradient(115deg,#927045,#ffe3a2 25%,#af7641 48%,#67422d 65%,#f2ce86 88%,#96613b);
  --slate:linear-gradient(145deg,#344459,#18273b 34%,#0a1422 82%,#21324a);
  --cut:polygon(0 8px,8px 0,calc(100% - 8px) 0,100% 8px,100% calc(100% - 8px),calc(100% - 8px) 100%,8px 100%,0 calc(100% - 8px))
}
#atlas .wordmark{background:linear-gradient(#fff7d4 10%,#ffdb93 57%,#c09052);background-clip:text;color:transparent;text-shadow:none;filter:drop-shadow(0 2px 3px #000)}
#atlas .atlas-top{background:linear-gradient(180deg,#040b17f5,#0e2032ed 85%,#08111df2);box-shadow:0 6px 25px #04122177}
#atlas .atlas-top::after{content:'';height:2px;position:absolute;right:0;bottom:0;left:0;background:linear-gradient(90deg,transparent,#916039 10%,#edcb84 35%,#9c723e 55%,#deb97e 85%,transparent)}
#atlas .atlas-top{position:relative}
#atlas .atlas-top button,#atlas .brief{clip-path:var(--cut);border:1.5px solid transparent;border-radius:0;background:var(--slate) padding-box,var(--gild) border-box;box-shadow:inset 0 0 0 2px #09111d,inset 0 0 0 3px #ecc17240,inset 0 6px 6px #ffffff0f}
#atlas .atlas-top button:focus-visible,#atlas .launch:focus-visible{outline-offset:-5px}
#atlas button.home{width:44px;padding:10px}
#atlas .spark{border-radius:50%;font:800 12px/18px system-ui;text-align:center;width:18px;height:18px;color:#422209;background:linear-gradient(#fff2c2,#ffc250);box-shadow:0 1px 2px #1f120a}
#atlas .rating{position:absolute;top:calc(50% + var(--pin)*.5 - 2px);background:#10182c;border:1px solid #bd8c55;border-radius:10px;padding:0 3px;letter-spacing:1px;color:#ffda70;font:700 11px/13px Georgia,serif;box-shadow:0 1px 5px #071328}
#atlas .brief{--gutter:clamp(16px,1.7vw,22px);padding:var(--gutter);scrollbar-width:thin;scrollbar-color:#ad894a #091323;overscroll-behavior:contain}
#atlas .panorama{isolation:isolate;position:relative;display:flex;flex-direction:column;justify-content:flex-end;min-height:clamp(145px,26dvh,290px);margin:calc(5px - var(--gutter)) calc(5px - var(--gutter)) 0;padding:13px calc(var(--gutter) - 5px) 8px;overflow:hidden;background:#0b1829}
#atlas .panorama::after{content:'';position:absolute;inset:0;z-index:-1;background:linear-gradient(transparent 8%,#07142633 33%,#071426d6 78%,#0c182b);box-shadow:inset 0 0 22px #0007}
#atlas .vista{position:absolute;width:100%;height:100%;inset:0;object-fit:cover;object-position:center 42%;z-index:-2}
#atlas .mission,#atlas .province{text-shadow:0 1px 3px #030816,0 2px 6px #030816}
#atlas .mission{margin:5px 0 0;letter-spacing:-.02em}
#atlas .province{color:#ffdc89}
#atlas .record{margin:7px 0 0;font:700 13px system-ui;letter-spacing:.045em;color:#ffdc8c}
#atlas .record:empty{display:none}
#atlas .etch{height:13px;width:100%;margin:4px auto 9px}
#atlas .launch{font:700 17px Georgia,serif;letter-spacing:.035em;background:linear-gradient(#fff1bd 1%,#f8d78e 34%,#eeb964 75%,#ce8b48);border-color:#f6dfa6;border-radius:0;clip-path:var(--cut);box-shadow:inset 0 0 0 2px #81502e,inset 0 0 0 3px #ffe6a1;color:#291727}
#atlas .brief[data-sworn=yes] .launch:is(button)::before,#atlas .brief[data-sworn=yes] .launch:is(button)::after{display:none}
#atlas .launch:not(:disabled)::before,#atlas .launch:not(:disabled)::after{content:'';width:5px;height:5px;border:1px solid #875024;transform:rotate(45deg);margin:0 3px}
#atlas .marker:hover span{filter:brightness(1.13)}
@media(max-aspect-ratio:6/5){
  #atlas .brief{--gutter:15px;max-height:42dvh}
  #atlas .panorama{min-height:clamp(84px,13dvh,152px)}
  #atlas .objective{min-height:0}
  #atlas .etch{margin:1px 0 4px;height:10px}
  #atlas .launch{margin-top:11px}
  #atlas .record{margin-top:4px}
}
@media(max-height:620px){
  #atlas .brief{--gutter:13px}
  #atlas .panorama{min-height:clamp(72px,23dvh,126px);padding-top:8px;padding-bottom:5px}
  #atlas .etch{height:9px;margin:2px 0 6px}
  #atlas .launch{font-size:15px}
  #atlas .record{margin-top:4px;font-size:12px}
}
@media(max-height:345px),(max-aspect-ratio:6/5) and (max-height:650px){
  #atlas .vista,#atlas .etch{display:none}
  #atlas .panorama{min-height:0;margin:0 0 6px;padding:0;background:none}
  #atlas .panorama::after{display:none}
}
@media(max-width:370px){#atlas .smith{gap:4px;padding:7px}#atlas .dispatch{min-width:0}#atlas .counter{letter-spacing:.03em}}
#atlas .atlas-shell .ledger{display:flex;align-items:center;gap:14px;margin:0 12px;color:#ffe1a0;font:700 15px Georgia,serif;font-variant-numeric:tabular-nums}
#atlas .ledger span{display:flex;align-items:center;gap:5px}
#atlas .ledger svg{width:23px;height:27px}
#atlas .ledger b{color:#ffd27a;font-size:19px}
#atlas .marker .seal{position:absolute;left:calc(50% + var(--pin)*.5 - 8px);top:calc(50% - var(--pin)*.5 - 4px);width:16px;height:19px;filter:drop-shadow(0 1px 1px #2008);z-index:1}
#atlas .atlas-shell .marker[data-state=open] span{
  background:radial-gradient(ellipse at 38% 18%,#bc5740,#862b36 60%,#42131d);
  box-shadow:inset 0 0 0 1.5px #ffda84,0 1px 3px #311712,0 0 0 4px #ffdf97a8
}
#atlas .marker[data-state=open]::after{content:'';position:absolute;pointer-events:none;width:calc(var(--pin) + 10px);height:calc(var(--pin) + 10px);border:1.5px solid #83222a;border-radius:50%}
@media(prefers-reduced-motion:no-preference){
  #atlas .marker[data-state=open]::after{animation:map-ripple 2.4s ease-out infinite}
  @keyframes map-ripple{0%,12%{opacity:.9;transform:scale(.92)}80%,100%{opacity:0;transform:scale(1.48)}}
}
#atlas .record[data-benefit=yes]{color:#ffdc94;letter-spacing:.02em;line-height:1.2}
#atlas .record[data-benefit=yes]::before{content:'◆';margin-right:5px;font-size:.81em;color:#e5ad5d}
#atlas .feat{margin-top:7px;color:#f4d396;font-size:13px;font-weight:600;line-height:1.25}
#atlas .feat:empty{display:none}
#atlas .brief[data-replay=yes] .objective{min-height:0}
#atlas .brief[data-replay=yes][data-sworn=no] .objective{display:none}
#atlas .atlas-shell .oath[data-won=yes]{background:linear-gradient(115deg,#51212a,#381b24);border-color:#b2885f;color:#ffdca5}
#atlas .brief[data-replay=yes][data-sworn=no] .feat{margin-top:0}
#atlas .atlas-shell .launch{position:sticky;bottom:0;z-index:1}
@media(max-height:460px),(max-aspect-ratio:6/5) and (max-height:740px){
  #atlas .brief[data-replay=no] .feat{display:none}
  #atlas .brief[data-replay=yes] .panorama{min-height:0;margin:0 0 6px;padding:0;background:none}
  #atlas .brief[data-replay=yes] :is(.vista,.etch),#atlas .brief[data-replay=yes] .panorama::after{display:none}
  #atlas .atlas-shell .ledger{font-size:13px;gap:10px;margin:0 5px}
  #atlas .ledger svg{width:19px;height:22px}
  #atlas .atlas-shell .oath{min-height:36px;font-size:12px}
  #atlas .feat{font-size:12px}
}
@media(max-height:295px){
  #atlas .brief[data-replay=yes] .province{display:none}
  #atlas .atlas-shell .oath{margin-top:4px;min-height:34px}
  #atlas .record[data-benefit=yes]{font-size:11px}
  #atlas .atlas-shell .marker .seal{width:14px;height:16px}
}
@media(max-width:620px){
  #atlas .atlas-shell .ledger{display:none}
}
@media(min-height:461px) and (min-aspect-ratio:6/5), (min-height:741px) and (max-aspect-ratio:6/5){
  #atlas .brief[data-replay=yes][data-sworn=no] .objective{display:block}
}

/* The coast turns with the parchment. Each charter stays upright, with
   a finger-sized hit area independent of the painted shield. */
#atlas .atlas-shell .charter{
  position:absolute;translate:-50% -50%;width:var(--reach);height:var(--reach);
  padding:0;border:0;min-height:0;box-shadow:none;background:none;z-index:0;
  --field:#ae9c78;--device:#5e5038;--rim:#d7c393
}
#atlas .charter[data-state=front]{--field:#7b2630;--device:#ffe9b2;--rim:#ebb25e}
#atlas .charter[data-state=held]{--field:#173b62;--device:#ffdd88;--rim:#f9cd73}
#atlas .charter svg{height:var(--shield);width:auto;filter:drop-shadow(0 1px 1px #36231575)}
#atlas .charter[aria-pressed=true] svg{filter:drop-shadow(0 0 2px #fff3bb) drop-shadow(0 0 2px #fff3bb)}
#atlas .charter[aria-pressed=true]::before,#atlas .charter[aria-pressed=true]::after{
  position:absolute;content:'';width:5px;height:5px;transform:rotate(45deg);
  background:#ffe5a7;border:1px solid #553623;left:calc(50% - var(--shield)*.5 - 8px)
}
#atlas .charter[aria-pressed=true]::after{left:calc(50% + var(--shield)*.5 + 1px)}
#atlas .charter:focus-visible{outline:2px solid #223a52}
#atlas .marker{z-index:1}
@media(max-width:450px),(min-width:621px) and (max-width:740px){
  #atlas .counter span{display:none}
}
#atlas .record[data-report=yes]{font:italic 700 15px/1.26 Georgia,serif;letter-spacing:0;color:#ffe4a0}
#atlas .record[data-report=yes]::before{content:'✓ ';color:#a7e1d7}
#atlas .illustration .march{stroke-dasharray:6 6}
@media(prefers-reduced-motion:no-preference){
  #atlas .illustration .march{animation:map-march 1.6s linear infinite}
  @keyframes map-march{to{stroke-dashoffset:-12}}
}
@media(max-height:460px){
  #atlas .record[data-report=yes]{font-size:13px}
}

#atlas .atlas-top .ledger{margin:0;gap:12px}
@media(max-width:850px){#atlas .atlas-top .ledger span{display:none}}
@media(orientation:portrait) and (max-width:560px){
 #atlas .atlas-shell{grid-template-rows:auto minmax(0,1fr) min(44dvh,calc(252px + 9dvh))}
 #atlas .atlas-shell .brief{align-self:stretch;max-height:none;display:flex;flex-direction:column}
 #atlas .brief>*{flex-shrink:0}
 #atlas .atlas-shell .launch{margin-top:auto}
 #atlas .brief .objective,#atlas .brief .oath{margin-bottom:5px}
 #atlas .atlas-shell .brief[data-replay=no] .feat:not(:empty){display:block;font-size:12px;margin:0 0 6px}
}
@media(orientation:portrait) and (max-width:560px) and (max-height:740px){
 #atlas .atlas-shell{grid-template-rows:auto minmax(0,1fr) min(44dvh,278px)}
}
@media(orientation:portrait) and (max-width:560px) and (max-height:650px){
 #atlas .atlas-shell{grid-template-rows:auto minmax(0,1fr) min(44dvh,238px)}
}
@media(max-width:404px){
 #atlas .atlas-shell .atlas-top .wordmark{display:none}
 #atlas .atlas-shell .atlas-top .dispatch{min-width:0}
 #atlas .atlas-shell .atlas-top .counter{display:block;white-space:normal;line-height:1.2;font-size:10px}
 #atlas .atlas-shell .atlas-top .counter span{display:none}
 #atlas .atlas-shell .atlas-top button.ledger{display:flex;padding-inline:6px}
}
@media(max-width:349px){
 #atlas .atlas-shell .atlas-top .dispatch{display:none}
 #atlas .atlas-shell .atlas-top{justify-content:space-between}
}
@media(min-width:405px) and (max-width:620px){
 #atlas .atlas-top .ledger{display:flex}
}

#atlas .atlas-shell .panorama::after{background:linear-gradient(90deg,#061325ed,#07162adb 40%,#09152880 64%,transparent 80%),linear-gradient(0deg,#0714266b,transparent 28%)}
#atlas .panorama .vista{display:block;pointer-events:none}
#atlas .panorama :is(.record,.mission,.province){max-width:72%}
@media(max-height:345px),(max-aspect-ratio:6/5) and (max-height:650px){
 #atlas .brief[data-replay=no] .panorama{min-height:70px;margin:calc(4px - var(--gutter)) calc(4px - var(--gutter)) 6px;padding:5px 7px}
 #atlas .brief[data-replay=no] .panorama::after{display:block}
}
@media(max-height:460px){
 #atlas .panorama .record{font-size:11px;letter-spacing:0}
 #atlas .panorama .province{font-size:9px;letter-spacing:.04em}
}
`

const make=(tag,cls,content='')=>{
  const e=document.createElement(tag)
  e.className=cls;e.innerHTML=content
  return e
}
const crest='<svg viewBox="0 0 40 48"><path d="M2 3Q20 0 38 3V21Q38 37 20 46Q2 37 2 21Z" fill="#ecce8c"/><path d="M4 5H36V21Q36 35 20 43Q4 35 4 21Z" fill="#314e71"/><path d="M20 5H36V21H20V43Q4 35 4 21H20Z" fill="#7e2736"/><path d="M17 5H23V18H36V24H23V41L20 43L17 41V24H4V18H17Z" fill="#f3d9a1"/></svg>'
const hammer='<svg viewBox="0 0 24 24"><path fill="currentColor" d="M1 6H14V4H22V10L18 13H14V16L19 19V21H5V19L9 16V13Q4 13 1 6M6 2H12V4H6Z"/></svg>'

const etched='<svg viewBox="0 0 300 14" preserveAspectRatio="none"><path stroke="#b48b52" stroke-width="1" d="M0 7H126L135 3L144 7L135 11L126 7M300 7H174L165 3L156 7L165 11L174 7M150 0L157 7L150 14L143 7Z"/><path d="M150 3L154 7L150 11L146 7Z M0 4L8 7L0 10Z M300 4L292 7L300 10Z" fill="#ffe2a5"/></svg>'
const house='<svg viewBox="0 0 24 24"><path stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" d="M2 11L12 3L22 11M5 9V21H10V14H14V21H19V9"/></svg>'
const seal=`<svg viewBox="0 0 30 36" aria-hidden="true">
  <path d="M8 16L4 34L11 30L15 35L19 30L26 34L22 16Z" fill="#79222c" stroke="#41171c"/>
  <path d="M15 1L19 3L24 4L26 9L29 13L27 18L25 23L20 25L15 28L10 26L5 24L3 19L1 14L3 9L6 4L11 3Z" fill="#b03d31" stroke="#52201c" stroke-width="1.5"/>
  <circle cx="15" cy="14" r="10.5" stroke="#ffca72" stroke-width="1.5" fill="#841e24"/>
  <path fill="#ffe4a0" d="M7.5 10L12 13L15 7L18 13L22.5 10L21 18H9ZM9 19H21V21H9Z"/>
</svg>`
export function atlas({story=false,shield=crest,stages,cleared,current,onPlay,onForge,onRewards,onBack,onTitle,best={},available=0,savedTime=()=>undefined}){
  const list=milestones(stages)
  let selected=Math.min(stages.length,Math.max(1,current||1))
  const root=make('div','atlas-shell')
  root.append(make('style','',style))
  const banner=make('div','atlas-top','<div class="crest">'+shield+'</div><div class="dispatch"><div class="wordmark">DUSKGUARD</div><div class="counter"><span>'+cleared+'/'+stages.length+' battles · </span>'+Math.floor(cleared/3)+'/5 provinces</div></div>')
  const score=stages.slice(0,cleared).reduce((total,_,i)=>total+Math.min(3,Math.max(1,Number(best[i+1]?.stars)||1)),0)
  const seals=stages.slice(0,cleared).filter((_,i)=>best[i+1]?.oath).length
  const ledger=make('button','ledger',`Rewards<span><b>★</b>${score} / ${stages.length*3}</span><span>${seal}${seals} / ${stages.length}</span>`)
  ledger.title='Campaign rewards · '+score+' battle stars · '+seals+' oath seals'
  ledger.setAttribute('aria-label',ledger.title)
  ledger.onclick=()=>onRewards?.(n=>{
    selected=n;sworn=oathOnly(n);report=false;refresh()
    pins[n-1].focus?.({preventScroll:true})
  },score,seals)
  banner.append(ledger)
  const forge=make('button','smith',hammer+'Forge')
  if(available>0){
    const pip=make('span','spark')
    pip.textContent=available
    forge.append(pip)
    forge.setAttribute('aria-label','Forge, '+available+' point'+(available===1?'':'s')+' available')
  }
  forge.onclick=onForge
  banner.append(forge)
  if(onBack){const back=make('button','resume','Back · '+current);back.onclick=onBack;banner.append(back)}
  else if(onTitle){
    const home=make('button','home',house)
    home.onclick=onTitle
    home.title='Return to title'
    home.setAttribute('aria-label',home.title)
    banner.append(home)
  }
  const land=make('div','land')
  const art=make('div','illustration')
  art.setAttribute('aria-hidden','true')
  land.append(art)
  const panel=make('div','brief')
  const region=make('div','province'),name=make('div','mission'),objective=make('div','objective'),play=make('button','launch')
  const panorama=make('div','panorama'),vista=make('canvas','vista'),record=make('div','record')
  vista.setAttribute('aria-hidden','true')
  panorama.append(vista,region,name,record)
  const oath=make('button','oath'),challenge=make('div','feat')
  const oathOnly=n=>n<=cleared&&savedTime(n,true)!=null&&savedTime(n,false)==null
  let sworn=oathOnly(selected),report=false
  oath.onclick=()=>{sworn=!sworn;report=false;refresh()}
  panel.append(panorama,make('div','etch',etched),objective,challenge,oath,play)
  panel.setAttribute('aria-live','polite')
  root.append(banner,land,panel)
  play.onclick=()=>{if(selected<=cleared+1)onPlay(selected,sworn)}
  const stars=n=>n<=cleared?Math.min(3,Math.max(1,Number(best[n]?.stars)||1)):0
  const pins=stages.map(([title],index)=>{
    const n=index+1
    const pin=make('button','marker','<span>'+n+'</span>')
    pin.dataset.state=n<=cleared?'done':n===cleared+1?'open':'locked'
    if(n===cleared+1)pin.setAttribute('aria-current','step')
    if(best[n]?.oath&&n<=cleared)pin.append(make('i','seal',seal))
    const paused=savedTime(n,false)!=null||savedTime(n,true)!=null
    if(paused)pin.append(make('i','paused','Ⅱ'))
    pin.setAttribute('aria-label',n+' · '+title+(n>cleared+1?', locked':n<=cleared?', cleared with '+stars(n)+' of 3 stars'+(best[n]?.oath?', oath seal earned':''):', current destination')+(paused?', paused':''))
    if(stars(n))pin.append(make('div','rating','★'.repeat(stars(n))))
    pin.onclick=()=>{selected=n;sworn=oathOnly(n);report=false;refresh()}
    land.append(pin)
    return pin
  })
  const chartersOnMap=provinces.map((province,i)=>{
    const held=Math.max(0,Math.min(3,cleared-i*3))
    const button=make('button','charter',standard(i,held))
    button.dataset.state=held===3?'held':cleared>=i*3?'front':'locked'
    button.title=province+' · '+(held===3?charters[i][0]:held+' / 3 held')
    button.setAttribute('aria-label',button.title)
    button.onclick=()=>{
      selected=i*3+Math.min(held+1,3)
      sworn=oathOnly(selected);report=held===3
      refresh()
    }
    land.append(button)
    return button
  })
  function refresh(){
    const [title,brief]=stages[selected-1]
    const province=Math.floor((selected-1)/3)
    region.textContent='Stage '+String(selected).padStart(2,'0')+'  ·  '+provinces[province]
    chartersOnMap.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===province)))
    vista.dataset.stage=selected
    const seconds=Math.floor(best[selected]?.time)
    const benefit=reward(selected,cleared,list)
    record.dataset.benefit=benefit?'yes':'no'
    panel.dataset.replay=selected<=cleared?'yes':'no'
    panel.dataset.sworn=sworn?'yes':'no'
    record.textContent=stars(selected)?'★'.repeat(stars(selected))+'☆'.repeat(3-stars(selected))+
      (Number.isFinite(seconds)?'  ·  Best '+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0'):''):benefit
    record.dataset.report=report?'yes':'no'
    if(report)record.textContent=charters[province][0]
    name.textContent=title
    objective.textContent=sworn?oaths[province][1]:missionBrief(selected,brief,story)
    challenge.textContent=sworn||selected>cleared+1?'':'★ '+feat(selected)[0]
    oath.dataset.won=best[selected]?.oath?'yes':'no'
    oath.hidden=selected>cleared
    const elapsed=savedTime(selected,sworn)
    oath.textContent=sworn?(savedTime(selected,false)!=null?'Switch to paused battle':'Switch to normal battle'):(savedTime(selected,true)!=null?'Paused oath':best[selected]?.oath?'✓ Sealed':'Take oath')+' · '+oaths[province][0]
    oath.setAttribute('aria-pressed',String(sworn))
    play.disabled=selected>cleared+1
    play.textContent=elapsed!=null?(sworn?'Resume oath · ':'Resume · ')+Math.floor(elapsed/60)+':'+String(Math.floor(elapsed%60)).padStart(2,'0'):sworn?'Fight under oath':play.disabled?'Clear stage '+(selected-1)+' first':selected<=cleared?'Replay battle':'Start battle'
    pins.forEach((pin,index)=>pin.setAttribute('aria-pressed',String(index+1===selected)))
    panel.scrollTop=0
  }
  refresh()
  let lastWidth=0,lastHeight=0
  const observer=new ResizeObserver(()=>{
    if(!root.isConnected){observer.disconnect();return}
    const w=land.clientWidth,h=land.clientHeight
    if(!w||!h||(w===lastWidth&&h===lastHeight))return
    lastWidth=w;lastHeight=h
    // A shorter briefing changes the land area, not the device orientation.
    const wide=root.clientWidth>=root.clientHeight
    const {drawing,points,size}=illustrate(w,h,cleared,wide)
    art.innerHTML=drawing
    const along=wide?w:h,across=wide?h:w
    const reach=Math.max(40,Math.floor(Math.min(62,along*.134,across*.16)))
    const diameter=Math.min(reach-14,Math.max(21,Math.round(across*.115)))
    const edge=Math.max(reach*.5,across*.084)
    land.style.setProperty('--reach',reach+'px')
    land.style.setProperty('--shield',diameter+'px')
    chartersOnMap.forEach((button,i)=>{
      const x=along*(.22+i*.14)
      button.style.left=(wide?x:w-edge)+'px'
      button.style.top=(wide?h-edge:h-x)+'px'
    })
    land.style.setProperty('--pin',size+'px')
    land.style.setProperty('--touch',Math.min(54,Math.max(40,size+15))+'px')
    pins.forEach((pin,i)=>{pin.style.left=points[i][0]+'px';pin.style.top=points[i][1]+'px'})
  })
  observer.observe(land)
  return root
}

function illustrate(w,h,cleared,wide){
  // Chart coordinates stay fixed as the map turns. Trees, towns and lettering
  // are stamped upright in screen space, independent of the coastline.
  const along=wide?w:h,across=wide?h:w
  const scale=Math.min(along/1000,across/600)
  const point=([x,y])=>wide?[w*x/1000,h*y/600]:[w*y/600,h*(1-x/1000)]
  const stops=[[83,380],[152,272],[213,155],[301,238],[365,132],[445,241],[368,348],[451,435],[550,374],[610,248],[677,145],[776,220],[710,349],[808,415],[906,305]]
  const points=stops.map(point)
  const size=Math.round(Math.max(23,Math.min(39,scale*54)))
  let seed=414
  const rand=()=>((seed=seed*16807%2147483647)/2147483647)
  const ink='#553e2d',red='#8b3133',blue='#2c4962'
  const out=[],add=s=>out.push(s)
  const chart=wide?`scale(${w/1000} ${h/600})`:`translate(0 ${h}) rotate(-90) scale(${h/1000} ${w/600})`
  const coast='M-10 458L28 439 50 444 59 438 74 447 85 439 99 452 128 445 144 461 163 451 178 452 190 443 207 457 215 453 233 458 251 442 241 427 257 422 271 434 289 431 312 452 328 447 341 460 357 467 364 486 381 493 397 480 418 493 447 490 475 503 507 486 522 488 540 469 563 477 586 468 597 451 623 446 633 459 652 461 682 484 708 478 716 496 741 510 773 499 808 513 832 492 856 487 861 466 883 470 896 447 933 450 947 434 935 409 955 395 964 378 980 374 983 352 1008 345'
  const land=coast+'V-10H-10Z'
  const river='M270 89Q265 129 298 149T363 185C375 213 338 222 365 249S456 284 470 307C488 330 455 332 475 353S541 396 560 397Q604 399 596 423T609 454'
  add(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" fill="none" stroke-linecap="round" stroke-linejoin="round"><defs>
    <radialGradient id="vellum"><stop stop-color="#f6e5bb"/><stop offset=".76" stop-color="#e7ce98"/><stop offset="1" stop-color="#c59f67"/></radialGradient>
    <linearGradient id="tides" x2="0" y2="1"><stop stop-color="#bac6ae"/><stop offset="1" stop-color="#88a8a2"/></linearGradient>
    <pattern id="wave-lines" width="67" height="23" patternUnits="userSpaceOnUse"><path d="M1 4q6 -3 12 0t12 0t12 0M16 8h12M39 15q5 -3 10 0t10 0M53 19h8" stroke="#344b4d" stroke-width="1" opacity=".54"/></pattern>
    <pattern id="hatch" width="4" height="5" patternUnits="userSpaceOnUse"><path stroke="#513825" stroke-width=".8" d="M-1 5L4 0M3 6L5 4"/></pattern>
    <pattern id="grain" width="101" height="103" patternUnits="userSpaceOnUse">`)
  for(let i=0;i<320;i++)add(`<path stroke="${i%3?'#5c3722':'#fff7dd'}" opacity="${.06+rand()*.16}" stroke-width="${.4+rand()}" d="M${rand()*101|0} ${rand()*103|0}l${rand()*3|0} 1"/>`)
  add(`</pattern>
    <g id="beech" stroke="${ink}" stroke-width="1.1">
      <path d="M-9 1q8 -3 16 -1M-1 0l1 -9 2 9" fill="#806343"/>
      <path d="M-3 -5Q-11 -5 -8 -12Q-10 -16 -4 -18Q-1 -24 4 -19Q9 -19 8 -14Q13 -6 3 -5L0 -7Z" fill="#89905a"/>
      <path d="M-6 -14Q-5 -19 2 -19M-7 -10l3 -4" stroke="#e5d693" stroke-width="2"/>
      <path d="M1 -4l5 -8m-2 7 4 -6M0 -3l-4 -6M1 -2l-1 -9" fill="none"/>
    </g>
    <g id="fir" stroke="${ink}" stroke-width="1.05">
      <path fill="#647656" d="M-9 -4L-4 -11H-7L-3 -17H-5L0 -29L6 -16H3L8 -10H5L10 -4Z"/>
      <path d="M-8 0H6M0 0V-22M0 -17L4 -14M0 -12L5 -8M0 -9L6 -5"/>
      <path d="M-6 -6L-2 -10M-4 -12L-1 -16" stroke="#ddd292"/>
    </g>
    <g id="peak" stroke="${ink}" stroke-width="1.25">
      <path fill="#e1c48f" d="M-38 0L-24 -14L-20 -15L-11 -30L-7 -31L1 -49L12 -30L15 -30L25 -12L38 -2Q29 -3 24 -1Q10 -7 0 -3L-9 -5L-18 0Z"/>
      <path d="M1 -48L12 -30L15 -30L24 -12L37 -2L21 -5L13 -12L11 -7L2 -13L-3 -15L2 -22L-1 -26L3 -32Z" fill="#a08968" stroke="none"/>
      <path fill="url(#hatch)" stroke="none" d="M1 -48L12 -29L15 -30L25 -12L38 -2L18 -4L4 -10L0 -19L4 -26Z"/>
      <path d="M-11 -30L-7 -31L1 -49L12 -30L6 -32L4 -27L0 -36L-3 -28L-4 -32Z" fill="#fff5d5" stroke-width=".85"/>
      <path d="M-27 -6l10 -12 -3 8 6 -4M-11 -9l4 -13M-4 -9L0 -14M3 -25L10 -16L12 -11M8 -24l7 10M-30 4l16 -1M-1 0l16 1M24 3h7"/>
    </g>
    <g id="house" stroke="${ink}" stroke-width="1.3">
      <path d="M-10 0V-12L-4 -21L11 -20V0Z" fill="#f3deb1"/>
      <path d="M-4 -21L2 -11H15L9 -21Z" fill="#9d4634"/>
      <path d="M-11 -11L-4 -21L2 -11V0H10M5 -8V-5M8 -8V-5M-6 0V-7H-3V0M-5 -12V-14M-15 2H13"/>
    </g>
    <g id="burg" stroke="${ink}" stroke-width="1.3">
      <path d="M-29 1L-14 -7H19L32 2Q5 6 -29 1Z" fill="#a9a16e"/>
      <path d="M-11 -3V-32H-7V-27H-2V-32H3V-27H7V-32H11V-3Z" fill="#eacb97"/>
      <path d="M-8 -25H10V-6H6V-19H-8Z" fill="url(#hatch)" stroke="none"/>
      <path fill="#ecd7a6" d="M-22 -1V-20H-12V-15H12V-20H22V-1Z"/>
      <path fill="#9e4337" d="M-25 -20L-17 -33L-10 -20ZM10 -20L17 -33L25 -20Z"/>
      <path d="M-12 -1V-20M12 -1V-20M-21 -10H22M-17 -16V-13M17 -16V-13M-5 -23V-19M4 -23V-19M-22 -6H-15M14 -5H19M0 -28V-49"/>
      <path d="M0 -49Q7 -53 16 -47L11 -46L15 -42Q6 -46 0 -42Z" fill="currentColor"/>
      <path fill="${ink}" d="M-4 0V-6Q0 -13 4 -6V0Z"/>
    </g>
    <g id="cog" stroke="${ink}" stroke-width="1.6">
      <path d="M-28 -10Q-4 -4 27 -12L18 -1H-15Z" fill="#94643f"/>
      <path d="M-8 -10V-45M13 -10V-38M-26 -34L11 -39M5 -29L27 -33"/>
      <path d="M-24 -34Q-15 -24 -22 -12L6 -14Q13 -24 7 -38Z M8 -30Q15 -19 10 -14L25 -16Q28 -22 24 -33Z" fill="#eddebb"/>
      <path d="M-8 -45L-24 -42L-8 -39ZM13 -39L25 -37L13 -34Z" fill="${red}"/>
      <path d="M-29 2Q-22 0 -16 2T0 2T16 2T30 2M-12 6H14" stroke="#445a55"/>
    </g>
    <clipPath id="mainland"><path d="${land}"/></clipPath>
  </defs>`)
  // All relief and tributaries share the same coastline mask.
  add(`<g transform="${chart}">
    <path d="M0 0H1000V600H0Z" fill="url(#tides)"/>
    <path d="M0 0H1000V600H0Z" fill="url(#wave-lines)"/>
    <path d="${coast}" stroke="#3b534d" stroke-width="1.2" transform="translate(0 17)"/>
    <path d="${coast}" stroke="#e7d09e" stroke-width="5" transform="translate(0 8)"/>
    <path d="${coast}" stroke="#454a38" stroke-width="1.3" transform="translate(0 8)"/>
    <path d="${land}" fill="url(#vellum)" stroke="${ink}" stroke-width="3"/>
    <g clip-path="url(#mainland)">`)
  // Provincial ink washes. Follow natural boundaries and let the river,
  // hatching and towns show through the thin pigments.
  const borders=[
    'M-10 -10H250L270 89Q265 129 298 149L257 198L207 256L218 286L312 337L318 487H-10Z',
    'M250 -10H586L583 89C567 145 492 153 526 206S492 264 470 307L365 321L312 337L218 286L207 256L257 198L298 149Q265 129 270 89Z',
    'M312 337L365 321L470 307L521 274L632 314L676 318L674 504H318Z',
    'M586 -10H923L923 54C893 95 942 127 880 167S800 175 793 241L748 279L676 318L632 314L521 274L470 307C492 264 544 259 526 206S567 145 583 89Z',
    'M923 -10H1010V518H674L676 318L748 279L793 241C800 175 818 207 880 167S893 95 923 54Z'
  ]
  const washes=['#97ab5b','#98adbd','#55a49b','#cc8352','#af5050']
  borders.forEach((d,i)=>{
    const held=cleared>=3*(i+1)
    add(`<path d="${d}" fill="${held?'#458a9f':washes[i]}" fill-opacity="${held?.31:.19}" stroke="${held?blue:'#6b492e'}" stroke-width="${held?2.3:1.6}" stroke-dasharray="3 5" stroke-opacity=".56"/>`)
  })
  for(let i=0;i<82;i++){
    const x=rand()*1000,y=rand()*470
    add(`<ellipse cx="${x|0}" cy="${y|0}" rx="${15+rand()*65|0}" ry="${10+rand()*31|0}" opacity=".085" fill="${['#fff7d1','#8c6338','#94a066'][i%3]}" transform="rotate(${rand()*60-30|0} ${x|0} ${y|0})"/>`)
  }
  for(let i=0;i<90;i++){
    const x=rand()*1000|0,y=rand()*480|0
    add(`<path d="M${x} ${y}q10 -4 20 0m-11 3h8" stroke="${ink}" opacity=".28" stroke-width="1.2"/>`)
  }
  // Old parish lanes and boundaries are finer and fainter than the campaign road.
  add(`<path stroke="#835234" stroke-width="1.8" opacity=".65" stroke-dasharray="4 4" d="M-10 238Q83 207 152 272T330 307Q451 280 491 210T677 145Q786 88 882 133T1022 94M209 30Q126 125 213 155T221 344Q265 367 198 447M550 374Q610 401 658 359T776 220Q838 138 905 305L1010 240M677 145Q624 73 642 0"/>
    <path d="M923 54C893 95 942 127 880 167S800 175 793 241S748 279 775 315S834 338 845 383S822 439 857 501M89 25Q119 58 100 118T168 205Q190 228 155 258T173 372Q204 420 166 468M583 89C567 145 492 153 526 206S492 264 470 307M733 238Q683 263 676 318T560 397" stroke="#567571" stroke-width="3.3"/>
    <path d="${river}" stroke="#506664" stroke-width="10"/>
    <path d="${river}" stroke="#93b1a7" stroke-width="7"/>
    <path d="${river}" stroke="#efdfbb" stroke-width="1.1" stroke-dasharray="16 3 6 8"/>
    <path d="M594 422Q591 443 583 456L621 454L597 425Z" fill="#9bb6a9"/>
    </g></g>`)
  const stamp=(id,x,y,s,c=ink)=>add(`<use href="#${id}" color="${c}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${s.toFixed(3)})"/>`)
  const scenery=[]
  function place(id,u,v,f){
    const [x,y]=point([u,v])
    const r=(id==='peak'?30:10)*scale*f
    if(points.some(([a,b])=>Math.hypot(a-x,b-y+r*.6)<size*.7+r*.74))return
    if(x<8||x>w-8||y<8+r||y>h-9)return
    scenery.push({id,x,y,s:scale*f})
  }
  for(const [x,y,dx,dy,n] of [[35,84,38,5,12],[200,72,35,3,11],[540,91,36,-4,12],[203,405,34,-8,5],[838,218,32,-14,5],[527,276,24,-14,5]]){
    for(let i=0;i<n;i++)place('peak',x+dx*i,y+dy*i+rand()*20,.64+rand()*.89)
  }
  for(const [x,y,rx,ry,n] of [[65,180,69,55,33],[94,315,65,56,27],[267,248,63,93,51],[385,302,59,46,16],[493,154,50,45,19],[522,349,45,52,21],[610,170,54,49,34],[668,412,72,38,32],[854,266,47,51,17],[936,116,76,45,31],[903,394,52,31,24],[759,107,54,24,17]]){
    for(let i=0;i<n;i++){
      const a=i*2.39996,r=Math.sqrt(i/n)
      place(y<200||x>850?'fir':'beech',x+Math.cos(a)*rx*r,y+Math.sin(a)*ry*r,.64+rand()*.55)
    }
  }
  scenery.sort((a,b)=>a.y-b.y)
  for(const {id,x,y,s} of scenery)stamp(id,x,y,s)
  for(const [u,v] of [[164,382],[292,169],[450,318],[550,223],[619,398],[728,260],[819,147],[858,366]]){
    for(const a of [-1,0,1]){
      const [x,y]=point([u,v])
      stamp('house',x+a*14*scale,y+Math.abs(a)*5*scale,scale*(a?.65:1))
    }
  }
  // The garrisons change banners as the player takes their roads.
  for(const [u,v,s,stage] of [[82,256,.84,2],[278,380,.87,3],[417,164,1.08,6],[533,440,.85,9],[618,314,.95,10],[733,159,.8,12],[907,253,1.36,15]]){
    stamp('burg',...point([u,v]),scale*s,stage<=cleared?blue:red)
  }
  // Set geographic names only where the lettering clears the map pins.
  if(scale>.7){
    const labels=[[125,115,'West March'],[386,66,'Northern Passes'],[466,339,'Southern Coast'],[679,74,'Borderlands'],[886,112,'Capital']]
    for(const [u,v,title] of labels){
      const [x,y]=point([u,v])
      const font=Math.min(17,15*scale)
      if(points.some(([a,b])=>Math.abs(a-x)<font*title.length*.39+size*.7&&Math.abs(b-y)<size+font))continue
      add(`<text x="${x}" y="${y}" text-anchor="middle" fill="#5a3822" stroke="#ead2a3" stroke-width="${font*.3}" paint-order="stroke" font-family="Georgia,serif" font-size="${font}" font-style="italic" font-weight="bold" letter-spacing="${font*.06}">${title}</text>`)
    }
  }
  // Ink route under the actual HTML controls. Paper edging separates it from relief.
  for(let i=1;i<points.length;i++){
    const [x,y]=points[i-1],[u,v]=points[i]
    const sign=i%2?1:-1
    const d=`M${x} ${y}Q${(x+u)/2+(y-v)*.18*sign} ${(y+v)/2+(u-x)*.18*sign} ${u} ${v}`
    const next=i===cleared,held=i<cleared
    add(`<path d="${d}" stroke="${next?'#ffeb99':'#f1ddac'}" stroke-width="${Math.max(next?6:4,scale*8)}"/>
      <path d="${d}" stroke="${held?blue:next?red:'#956e51'}" stroke-width="${Math.max(next?3:2,scale*3.6)}" ${held?'':next?'class="march"':'stroke-dasharray="3 5"'}/>`)
  }
  // Timber crossing on the north road between the first two passes.
  const [bx,by]=point([351,176])
  add(`<g transform="translate(${bx} ${by}) scale(${scale}) rotate(${wide?21:-69})" stroke="${ink}">
    <path d="M-7 -13H7V13H-7Z" fill="#b68e59" stroke-width="1.4"/>
    <path d="M-6 -9H6M-6 -5H6M-6 -1H6M-6 3H6M-6 7H6M-6 11H6M-5 -14V14M5 -14V14" stroke-width="1.1"/>
    <path d="M-8 -15V-9M8 -15V-9M-8 9V15M8 9V15" stroke-width="3"/>
  </g>`)
  stamp('cog',...point([904,535]),scale*.91)
  const [cx,cy]=point([91,520])
  add(`<g transform="translate(${cx} ${cy}) scale(${scale})">
    <circle r="48" stroke="${ink}" stroke-width="2" fill="#e9ce95"/>
    <circle r="42" stroke="${red}" stroke-width="2"/><circle r="30" stroke="${ink}"/>`)
  for(let j=0;j<32;j++)add(`<path d="M0 -47v${j%4?4:9}" stroke="${ink}" stroke-width="1.4" transform="rotate(${j*11.25})"/>`)
  for(let j=0;j<8;j++){
    const r=j%2?33:56
    add(`<g transform="rotate(${j*45})" stroke="${ink}" stroke-width=".95"><path d="M0 -${r}L8 -8L0 0L-8 -8Z" fill="#fbebbf"/><path d="M0 -${r}L8 -8L0 0Z" fill="${j%2?blue:red}"/></g>`)
  }
  add(`<circle r="5" fill="#a27c3e" stroke="${ink}"/><text transform="translate(${wide?0:-65} ${wide?-59:5})" text-anchor="middle" fill="${ink}" font-family="Georgia,serif" font-size="16" font-weight="bold">N</text></g>`)
  // The shields occupy the sea margin, leaving the route and towns clear.
  add(`<rect width="100%" height="100%" fill="url(#grain)" opacity=".68"/>
    <rect x="4" y="4" width="${Math.max(0,w-8)}" height="${Math.max(0,h-8)}" stroke="${ink}" stroke-width="1.5"/>
    <rect x="7" y="7" width="${Math.max(0,w-14)}" height="${Math.max(0,h-14)}" stroke="#62401e" stroke-width=".8"/>`)
  for(const a of [1,-1])for(const b of [1,-1]){
    add(`<g transform="translate(${a===1?6:w-6} ${b===1?6:h-6}) scale(${a*scale} ${b*scale})" stroke="${ink}">
      <path d="M0 0H61Q19 2 14 14Q2 19 0 61Z" fill="${red}"/>
      <path d="M7 56Q13 24 31 16Q51 6 60 15Q64 25 54 25Q45 21 51 18M56 7Q24 13 16 31Q6 51 15 60Q25 64 25 54Q21 45 18 51" stroke-width="1.6"/>
      <path d="M8 41Q6 21 17 20Q20 28 8 41M41 8Q21 6 20 17Q28 20 41 8" fill="${blue}"/>
      <circle cx="7" cy="7" r="4" fill="#e3b46b"/></g>`)
  }
  add('</svg>')
  return {drawing:out.join(''),points,size}
}
