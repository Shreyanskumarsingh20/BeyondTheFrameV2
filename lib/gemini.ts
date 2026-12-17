import type { Layer, Print } from './catalog'

export const stylesAI = ['Cinematic','Poetic','Documentary','Minimalist'] as const
export const targets = ['All fields','Title','Description','Story','Anatomy','Light','Composition','Moment','Colour','Emotion'] as const
export type Target = typeof targets[number]
export type Voice = typeof stylesAI[number]
export type Suggestion = Partial<Pick<Print,'title'|'alt'|'story'>> & { layers?: Layer[] }
export const anatomy = targets.slice(5)

export function repeated(a:string,b:string) {
  const words=(v:string)=>v.toLowerCase().match(/[\p{L}\p{N}]+/gu) || []
  const x=words(a), y=words(b)
  if(!x.length || !y.length)return false
  if(x.join(' ')===y.join(' '))return true
  if(Math.min(x.length,y.length)<7)return false
  if(x.slice(0,7).join(' ')===y.slice(0,7).join(' '))return true
  const phrases=(a:string[])=>new Set(a.slice(2).map((_,i)=>a.slice(i,i+3).join(' ')))
  const left=phrases(x),right=phrases(y)
  return [...left].filter(t=>right.has(t)).length / Math.min(left.size,right.size)>.55
}
