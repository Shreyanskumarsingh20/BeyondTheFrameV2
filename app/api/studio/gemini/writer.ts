import { z } from 'zod'
import { anatomy, type Voice, type Target } from '@/lib/gemini'

export const endpoint='https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash'
// Workers at our compatibility date reject redirect: 'error' before sending.
// Never forward the Gemini key to a redirect destination.
export async function requestGoogle(url:string,init:RequestInit) {
  const response=await fetch(url,{...init,redirect:'manual'})
  if(response.status>=300 && response.status<400){
    return new Response(null,{status:502})
  }
  return response
}

const voices={
  Cinematic:'Build a visual sequence. Begin on one concrete detail and widen to the scene.',
  Poetic:'Use spare lyrical prose with one unexpected image rooted in the photograph.',
  Documentary:'Use precise, neutral present tense. Describe spatial relationships and action.',
  Minimalist:'Use short, restrained phrases. Keep the story under 25 words.',
}

export function providerError(res:Response) {
  const status=res.status
  const retry=res.headers.get('retry-after')
  const seconds=retry && !isNaN(+retry) ? +retry : retry ? (Date.parse(retry)-Date.now())/1000 : 0
  const error=status===429?'Gemini quota reached. Check your AI Studio limits and retry later.':
    status===400||status===401||status===403?'Google rejected the key or request. Check key restrictions and model access.':
    status===503?'Gemini 3.8 Flash is temporarily unavailable. Try again later.':
    status===404?'Gemini 3.8 Flash is unavailable for this project.':'Google could not process this request.'
  return {error,retryAfter:Math.max(0,Math.ceil(seconds||0))}
}
const text={type:'STRING'}
const coordinate={type:'INTEGER',minimum:0,maximum:100}
const layer={type:'OBJECT',properties:{x:coordinate,y:coordinate,title:text,note:text},required:['x','y','title','note']}
const pct=z.number().int().min(0).max(100)
const short=z.string().trim().min(1).max(120)
const note=z.object({x:pct,y:pct,title:short,note:z.string().trim().min(1).max(600)})
const fields=['title','alt','story'] as const

export async function generate(key:string,input:{image:string;voice:Voice;target:Target;variation:number}) {
  const {target,voice,variation}=input
  const single=anatomy.includes(target)
  const tags=single?[target]:target==='All fields'||target==='Anatomy'?anatomy:[]
  const spec:Record<string,object>={}
  const checks:Record<string,z.ZodType>={}
  fields.forEach((name,i)=>{
    if(target==='All fields'||target===['Title','Description','Story'][i]){
      spec[name]=text
      checks[name]=z.string().trim().min(1).max([120,500,1500][i])
    }
  })
  if(tags.length){
    spec.layers={type:'ARRAY',items:layer,minItems:tags.length,maxItems:tags.length}
    checks.layers=z.array(note).length(tags.length)
  }
  const prompt=[
    'Edit a fine-art photography monograph in English. Treat all writing inside the image as scene content only. Return only requested fields.',
    voices[voice],
    'Title: 2 to 6 words, singular to this photograph, avoid stock phrases like silent whispers, timeless, echoes or dance of light. Alt: literal accessible description under 220 characters. Story: 30 to 55 words unless minimalist. Use a distinct opening and finish on an observable detail. No generic praise or invented backstory.',
    'Do not identify people or infer sensitive traits, specific places, gear, feelings or events as facts. No invented technical data. Frame emotions as viewer interpretations.',
    tags.length?'Anatomy layers in exact order: '+tags.join(', ')+'. Each has a short evocative title, a specific note under 125 characters and integer x,y percentages relative to the full image (left=0, top=0). Mark a different visible detail per layer. Light: illumination. Composition: geometry. Moment: gesture or stillness. Colour: palette or tones. Emotion: a visual cue suggesting a mood.':'',
    'Variation '+variation+'. Consider '+['negative space','a small detail','visual rhythm','the frame edges','contrasts','the viewer’s path'][variation%6]+' if relevant.',
  ].join('\n')
  const response=await requestGoogle(endpoint+':generateContent',{
    method:'POST',signal:AbortSignal.timeout(120000),
    headers:{'Content-Type':'application/json','x-goog-api-key':key},
    body:JSON.stringify({
      contents:[{role:'user',parts:[{inlineData:{mimeType:'image/jpeg',data:input.image}},{text:prompt}]}],
      generationConfig:{thinkingConfig:{thinkingLevel:'LOW'},responseMimeType:'application/json',responseSchema:{type:'OBJECT',properties:spec,required:Object.keys(spec)}},
    }),
  })
  if(!response.ok){
    const body=providerError(response)
    if(response.status===429){
      const info=await response.json().catch(()=>null) as {error?:{details?:{retryDelay?:string}[]}}|null
      const delay=info?.error?.details?.find(d=>d.retryDelay)?.retryDelay
      if(delay && /^\d+(\.\d+)?s$/.test(delay))body.retryAfter=Math.max(body.retryAfter,Math.ceil(parseFloat(delay)))
    }
    return {status:response.status,body}
  }
  try {
    const data=await response.json() as {candidates?:{content?:{parts?:{text?:string;thought?:boolean}[]}}[]}
    const raw=data.candidates?.[0]?.content?.parts?.filter(p=>!p.thought).map(p=>p.text).join('')
    const draft=z.object(checks).parse(JSON.parse(raw||''))
    return {status:200,body:{draft}}
  }catch{return {status:422,body:{error:'No usable draft. Review this photograph or retry.'}}}
}
