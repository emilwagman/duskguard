import {captains} from './orders.js'

// The seal identifies the writer. Keep the order aligned with the campaign.
const letters = [
  [5, 'My sister Nell came up from the mine to find our last grain cart gone. We caught it at Westford.'],
  [0, 'Rowan, I know that blue fletching. You still bind your arrows the way I taught you.'],
  [0, 'The mill is yours. Send a sack to my bowmen’s widows and I’ll show you the winter road.'],

  [1, 'Aldren promised us flour if we held the ridge. Now that it’s yours, who feeds the pass?'],
  [5, 'We put the flour on the last wagon. Nell walked beside it with her pit lamp so the stragglers could follow.'],
  [1, 'The bread is still warm. I’ve sent my fastest rider down to the coast to speak for you.'],

  [2, 'Maud’s rider found me. I’ve a hundred sacks in the hold and a son in the Marshal’s guard. What would you do?'],
  [5, 'We found the city’s tally in the gatehouse. Even the royal guard is down to half a loaf a day.'],
  [2, 'My ships caught the tide. Tell my lad I sent the grain upriver, and let him judge me for himself.'],

  [3, 'I sent men to take your mine. They came back with a loaf apiece and a letter from Nell.'],
  [3, 'Your sister asks how many ploughshares I can make from a suit of plate. Depends on the knight.'],
  [3, 'The last of the iron went into wagon rims. You’ll get Rolf’s grain across the ford before the rains.'],

  [4, 'I emptied five provinces to keep this city alive. Now you bring me the grain I took and call it mercy.'],
  [4, 'Rolf’s lad opened the abbey gate for those carts. I’ve spared him, Rowan, but I’ll hold the keep myself.'],
  [5, 'Rolf’s boy has the first watch at the open gate. Nell is coming with her lamp.']
]

export function dispatch(stage) {
  if (!Number.isInteger(stage) || stage < 1 || stage > letters.length) return null
  const [portrait, text] = letters[stage - 1]
  return {author: portrait === 5 ? 'Captain Rowan' : captains[portrait][0], portrait, text}
}
