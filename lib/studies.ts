import {type Print, type Layer} from './catalog'

type Study = [number,number,string,string]
const studies: Record<string, Study[]> = {
  summit: [
    [79,22,'A break in the cloud','Start at the brightest seam. Light catches the upper edge of the cloud, leaving the valley below in cool shadow.'],
    [43,51,'Two slopes meet','The dark ridge on the left falls towards the ledge on the right. Their opposing diagonals leave a pocket of light between them.'],
    [69,64,'A measure of height','Cover the red jacket with a fingertip. Without that tiny figure the ledge could be a few feet across or the side of a mountain.']
  ],
  crossing: [
    [56,31,'A stripe of daylight','The diagonal across the wall is just bright enough to separate the white wings from the stone.'],
    [83,27,'A second curve','The umbrella repeats the wings at a larger scale. Its black underside draws the eye down to the walker.'],
    [62,77,'A longer stride','The shadow reaches almost to the bottom edge. Follow it back to the feet to see where the two directions of movement cross.']
  ],
  gaze: [[71,31,'A narrow opening','The warm band touches the brow and cheek, leaving most of the face in shade.'],[48,53,'A fold of red','The diagonal edge of the cloth narrows the space around the face.'],[77,29,'A point of contact','One reflection inside the iris holds the gaze against a much larger field of red.']],
  tiger: [[61,29,'Broken sunlight','Small patches of gold reveal the head before the body.'],[84,56,'A screen of grass','The crossing stems repeat the stripes and make the face hard to separate from the grass.'],[69,37,'Looking back','The eyes sit across the vertical pattern, interrupting its rhythm.']],
  angles: [[47,53,'Reflected warmth','Light bouncing off the courtyard lifts even the shaded stone into orange.'],[34,61,'A tapered edge','The arch narrows to a point where it meets the floor. Follow its curve back up towards the sky.'],[68,73,'Counting steps','Each shallow shadow marks a step. These small intervals give the tall walls their scale.']],
  ferry: [[71,21,'A softened sun','Haze spreads a small disk of light into a broad patch of gold.'],[71,81,'A path on water','The vertical reflection crosses the long horizontal hull.'],[81,54,'A single passenger','The upright figure gives a human scale to a bank nearly lost in mist.']],
  trace: [[81,69,'A wet surface','White reflections stretch vertically beneath the passing coat.'],[48,73,'Trailing colour','The red diagonal runs against the horizontal streaks of the street.'],[76,13,'An outline survives','The head is still legible even as the edges of the coat dissolve.']],
  shore: [[82,17,'Thin light','A pale sky separates the furthest stacks from the cloud.'],[60,38,'A line out to sea','Each peak grows smaller as the eye moves towards the horizon.'],[63,65,'Water against stone','Smooth trails of foam make the broken rock look sharper.']],
  cycle: [[69,77,'An opening ahead','A strip of sun breaks through the dark passage and touches the rear wheel.'],[53,29,'A low ceiling','Orange fabric cuts across the blue walls and lowers the apparent height of the alley.'],[59,63,'A narrow passage','The shoulders fit inside the gap between the hanging cloth and the sunlit ground.']],
  silver: [[22,23,'A soft edge','Side light separates individual hairs against the dark wall.'],[51,55,'A triangle of white','The beard echoes the opening of the shirt and directs attention back up the face.'],[32,38,'The near eye','A small white reflection survives in the deep shadow under the brow.']],
  herd: [[76,20,'Filtered sun','Branches break the brightest patch into points of amber.'],[41,35,'A high canopy','The curve of the tree makes a shelter above both animals.'],[36,64,'A small interval','A gap of mist lets the two silhouettes read separately.']],
  curve: [[39,55,'A wash of grey','Light rolls across the concrete, revealing a change in slope.'],[68,29,'A tightening spiral','Follow the outside edge into the dark opening. Each turn shows less of the next.'],[47,75,'A seam in the surface','Small marks in the concrete bring the abstract curve back to the scale of a building.']],
  nets: [[76,15,'A line of gold','The reflection connects the sky to the rim of the boat.'],[68,44,'A field of loops','The blue mesh repeats in loose circles against the straight gunwale.'],[51,47,'A knot in progress','The fingertips draw a single strand out of the tangle.']],
  ember: [[74,31,'A fine highlight','Only the crest catches the full warmth of the light.'],[40,49,'Intersecting ripples','Two sloping lines meet and briefly draw a diamond.'],[67,78,'A pause in the pattern','A deep trough leaves a quiet gap before the next bright edge.']]
}
export const labels = ['Light','Composition','Moment','Colour','Emotion']
export function layers(p:Print): Layer[] {
  return p.layers ?? (studies[p.id] || []).map(([x,y,title,note])=>({x,y,title,note}))
}