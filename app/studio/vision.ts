import { path, type Print, type Layer } from '@/lib/catalog'

let worker: Worker | undefined

let cancel: (()=>void) | undefined
export function cancelDraft() { cancel?.() }

function stopVision() {
  worker?.terminate()
  worker = undefined
}

function describe(image: ImageData, progress: (s: string) => void) {
  return new Promise<string>((resolve, reject) => {
    const w = worker ??= new Worker('/studio-vision.js', { type: 'module' })
    let timer: ReturnType<typeof setTimeout>
    function fail(message: string) {
      clearTimeout(timer)
      cancel=undefined
      stopVision()
      reject(Error(message))
    }
    function reset() {
      clearTimeout(timer)
      timer = setTimeout(() => fail('Model timed out. Retry on a faster connection.'), 150000)
    }
    reset()
    cancel = () => fail('Draft cancelled.')
    w.onerror = () => fail('Vision worker failed to start.')
    w.onmessage = ({ data }) => {
      if (data.error) return fail(data.error)
      if (data.progress) {
        reset()
        progress(data.progress)
        return
      }
      clearTimeout(timer)
      cancel=undefined
      resolve(data.caption)
    }
    w.postMessage(image, [image.data.buffer])
  })
}

type Point = { x:number; y:number; light:number; edge:number; tint:number; hue:string }
function zone(p: Point) {
  const row = p.y < 34 ? 'upper' : p.y > 66 ? 'lower' : 'middle'
  const col = p.x < 34 ? 'left' : p.x > 66 ? 'right' : 'centre'
  return row === 'middle' && col === 'centre' ? 'centre' : row + ' ' + col
}

function colour(r:number,g:number,b:number) {
  const hi = Math.max(r,g,b), lo = Math.min(r,g,b)
  if (hi - lo < 18) return hi > 190 ? 'pearl' : hi < 75 ? 'charcoal' : 'silver'
  if (hi === r) return b > g ? 'rose' : g - b > (hi-lo)*.55 ? 'gold' : g - b > 18 ? 'amber' : 'red'
  if (hi === g) return b > r + 10 ? 'teal' : 'green'
  return r > g + 12 ? 'violet' : 'blue'
}

// Average small regions so a single bright or noisy pixel cannot win a marker.
export function measure(rgb: Uint8ClampedArray) {
  const points: Point[] = []
  const luma = (i:number) => .2126*rgb[i]+.7152*rgb[i+1]+.0722*rgb[i+2]
  for(let y=0;y<12;y++) for(let x=0;x<12;x++) {
    let r=0,g=0,b=0,light=0,edge=0
    for(let j=0;j<10;j++) for(let k=0;k<10;k++){
      const i=((y*10+j)*120+x*10+k)*4
      r+=rgb[i]; g+=rgb[i+1]; b+=rgb[i+2]
      light+=luma(i)
      if (k && j) edge+=Math.abs(luma(i)-luma(i-4))+Math.abs(luma(i)-luma(i-480))
    }
    points.push({x:Math.round((x+.5)*100/12),y:Math.round((y+.5)*100/12),
      light:light/100,edge:edge/162,tint:(Math.max(r,g,b)-Math.min(r,g,b))/100,hue:colour(r/100,g/100,b/100)})
  }
  const avg=points.reduce((s,p)=>s+p.light,0)/points.length
  const best=(score:(p:Point)=>number, avoid:Point[]=[])=>points
    .filter(p=>avoid.every(q=>Math.hypot(q.x-p.x,q.y-p.y)>25))
    .reduce((a,b)=>score(a)>=score(b)?a:b)
  const light=best(p=>p.light)
  const detail=best(p=>p.edge,[light])
  const accent=best(p=>p.tint+.35*Math.abs(p.light-avg)+p.edge,[light,detail])
  return {light,detail,accent,avg}
}

export type Draft = {title:string; alt:string; story:string; layers:Layer[]}
const cap=(s:string)=>s.charAt(0).toUpperCase()+s.slice(1)

function shortTitle(first:string, colour:string, high:boolean) {
  const words=first.toLowerCase().replace(/^(?:there (?:is|are) )?(?:an? |the )?/,'')
  const subjects=words.match(/\b(?:mountains?|peaks?|valley|waterfall|clouds?|river|boat|ship|sea|ocean|waves|shore|beach|forest|trees?|skyline|alley|street|road|path|bridge|tower|staircase|window|arch|buildings?|bicycle|cyclist|umbrella|birds?|tiger|cat|dog|elephants?|horse|flowers?|sunset|sunrise|moon|stars|rain|mist|snow|reflection|silhouette|portrait|eyes?|hands|face|figure|crowd|dancers?|child|children|couple|woman|man|people|person)\b/g) || []
  const subject=subjects.find(s=>!['woman','man','person','people','child','children'].includes(s)) || subjects[0]
  const hue=cap(colour)
  if(!subject) return high ? hue+' Against Shadow' : 'A Study in '+hue
  if(['man','person','woman','child'].includes(subject)) return 'A Figure in '+hue
  if(subject==='mountain')return hue+' Above the Ridge'
  if(['mountains','clouds','peaks','trees','waves','buildings'].includes(subject))return hue+' Between the '+cap(subject)
  if(['umbrella','arch','bridge','window','alley'].includes(subject))return 'The '+cap(subject)
  if(['street','river','sea','forest','road','valley','shore','ocean','beach','skyline'].includes(subject))return hue+' Along the '+cap(subject)
  return cap(subject)+(high?' Against the Light':' in '+hue)
}

export function compose(caption:string, analysis:ReturnType<typeof measure>):Draft {
  const {light,detail,accent,avg}=analysis
  const clean=caption
    .replace(/(?:in |on )?(?:the |this )?(?:image|photo(?:graph)?|picture),? (?:we|you|i) can (?:also )?see /gi,'')
    .replace(/(?:we|you|i) can (?:also )?see /gi,'')
    .replace(/^(a|an) ([a-z]+) (standing|sitting|walking|flying|floating|riding|lying|wearing|looking|holding)\b/i,'$1 $2 is $3')
    .replace(/^(?:the |this )?(?:image|photo(?:graph)?|picture) (?:shows|features|depicts|captures) /i,'').trim()
  // Small details and personal attributes are common captioning errors.
  const uncertain = /\b(?:eyes?|ethnicity|nationality|years? old|appears to be|seems to be|probably|possibly|might be|looks like|taken (?:at|in|by|with))\b/i
  const sentences=cap(clean).match(/[^.!?]+[.!?]?/g)?.map(s=>s.trim()).filter(Boolean) || []
  const usable=sentences.filter(t=>!uncertain.test(t) && t.length>6)
  const first=usable[0] || 'A photograph with '+light.hue+' light in the '+zone(light)+'.'
  const contrast=light.light-avg
  const title=shortTitle(usable.join(" "),accent.hue,contrast>110)
  const lightLine=contrast>110 ? 'A small patch of light stands well clear of the darker tones around it.'
    : contrast>55 ? 'The brightest area draws the eye across a quieter field of midtones.'
    : 'The brightest tones sit close to the rest of the frame. The transition is gentle.'
  const direction=Math.abs(detail.x-light.x)>Math.abs(detail.y-light.y)*1.8?'across':Math.abs(detail.y-light.y)>Math.abs(detail.x-light.x)*1.8?'vertically through':'diagonally through'
  const cue=accent.tint>25 ? 'a trace of '+accent.hue : accent.light<avg ? 'a darker shape' : 'a pale shape'
  const ending=accent.tint>25 ? 'Follow the colour back to the brightest part. Which detail holds your eye longer?' :
    'Cover this area for a moment. Notice how the balance between light and shadow changes.'
  const layer=(p:Point,title:string,note:string)=>({x:p.x,y:p.y,title,note})
  const detailSentences=Array.from(new Set(usable.slice(1))).filter(t=>
    /[.!?]$/.test(t) && t!==first && !/overall|^the image|^the photo/i.test(t)
  )
  const scene=detailSentences.length ? detailSentences.slice(0,2).map(cap).join(' ') : first
  const context=usable.join(' ')
  const closing = /looking (?:directly )?(?:at|into) the camera/i.test(context)
    ? 'Look away for a moment and come back. The gaze is the first thing that finds you.'
    : /\b(mountains?|cliffs?|peaks?)\b/i.test(context) && /\b(person|figure|hiker|man|woman)\b/i.test(context)
    ? 'For a moment the figure is the measure of everything around it.'
    : /\b(reflections?|reflected|reflecting)\b/i.test(context)
    ? 'Follow the reflection back to its source and the scene comes together a second time.'
    : /\b(walking|running|riding|flying|cycling)\b/i.test(context)
    ? 'The next instant is easy to imagine, just outside the frame.'
    : accent.tint>50
    ? 'A trace of '+accent.hue+' in the '+zone(accent)+' lingers after the rest of the scene fades.'
    : avg<90 ? 'In the shadows, the detail at the '+zone(detail)+' takes a little longer to appear.'
    : 'The smallest details gather in the '+zone(detail)+', away from the brightest patch.'
  return {
    title,alt:[first,detailSentences[0]].filter(Boolean).join(' ').slice(0,500),
    story:scene + ' ' + closing,
    layers:[
      layer(light,cap(light.hue)+' light',lightLine+' Start in the '+zone(light)+'.'),
      layer(detail,direction==='across'?'Across the frame':direction==='vertically through'?'A vertical path':'A diagonal path','Trace a line '+direction+' the frame to the '+zone(detail)+'. '+(detail.edge>10?'Fine changes in tone gather here, slowing the eye.':'Look for the small shifts in tone along the way.')),
      layer(accent,cap(cue),'Pause in the '+zone(accent)+'. '+ending),
    ],
  }
}

export async function author(p:Print, progress:(s:string)=>void):Promise<Draft> {
  progress('Preparing image preview')
  const res=await fetch(path(p,'md'))
  if(!res.ok)throw Error('Image preview unavailable.')
  const bitmap=await createImageBitmap(await res.blob())
  const canvas=document.createElement('canvas')
  const ctx=canvas.getContext('2d',{willReadFrequently:true})
  if(!ctx){bitmap.close();throw Error('Canvas unavailable.')}
  try {
    canvas.width=canvas.height=120
    ctx.drawImage(bitmap,0,0,120,120)
    const analysis=measure(ctx.getImageData(0,0,120,120).data)
    canvas.width=bitmap.width
    canvas.height=bitmap.height
    ctx.drawImage(bitmap,0,0)
    progress('Starting vision model')
    return compose(await describe(ctx.getImageData(0,0,bitmap.width,bitmap.height),progress),analysis)
  } finally {
    bitmap.close()
    canvas.width=0
  }
}
