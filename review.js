import {battle} from './battle.js'
import {daily} from './daily.js'

// Store the player's commands and a restore point every five seconds.
// Each seek then needs at most 149 simulation steps. Bound long Night
// Watch recordings to the most recent ten minutes of play.
const copy=value=>JSON.parse(JSON.stringify(value))
export function recorder(source){
 let tick=0
 const clips=[]
 function capture(){
  clips.push({tick,snapshot:copy(source.checkpoint()),inputs:[]})
  if(clips.length>121)clips.shift()
 }
 capture()
 function step(){
  tick++
  if(tick%150===0&&!source.result)capture()
 }
 function command(name,arg){
  clips.at(-1).inputs.push([tick,name,arg])
 }
 function reader(){
  let current=-1,state,index,clip
  function seek(target){
   target=Math.max(clips[0].tick,Math.min(tick,Math.floor(target)))
   const chosen=clips[Math.min(clips.length-1,Math.floor((target-clips[0].tick)/150))]
   if(clip!==chosen||target<current){
    clip=chosen
    const c=copy(clip.snapshot)
    state=battle(c.stage,c.perks,c.difficulty,c.watch,c.oath,c.seed)
    if(c.daily)daily(new Date(c.daily)).setup(state)
    state.restore(c)
    current=clip.tick
    index=0
   }
   for(;;){
    while(index<clip.inputs.length&&clip.inputs[index][0]===current){
     const [,action,arg]=clip.inputs[index++]
     if(action==='select'){state.selected=state.units[arg]||null;if(state.selected)state.selected.goal=null}
     else if(action==='move'){if(state.selected)state.selected.goal=arg}
     else if(action==='order')state.command(arg)
     else if(action==='train')state.train(arg)
     else if(action==='strike')state.strike()
     else if(action==='cast')state.cast()
    }
    if(current===target)return state
    state.step(1/30)
    current++
   }
  }
  return {seek,first:clips[0].tick,last:tick}
 }
 return {step,command,reader}
}
