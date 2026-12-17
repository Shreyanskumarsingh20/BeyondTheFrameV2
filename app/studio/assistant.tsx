'use client'
import {useEffect,useRef,useState} from 'react'
import {Sparkles} from 'lucide-react'
import {path, type Print} from '@/lib/catalog'
import {layers} from '@/lib/studies'
import {anatomy,repeated,stylesAI,targets,type Target,type Voice,type Suggestion} from '@/lib/gemini'

const url='/api/studio/gemini'
type Result={connected?:boolean;draft?:Suggestion;error?:string;retryAfter?:number}
type Item={draft:Suggestion;target:Target;warning:string}
class RequestError extends Error {
  constructor(message:string,readonly status:number,readonly retry=0){super(message)}
}
async function call(body?:object,signal?:AbortSignal){
  const response=await fetch(url,{method:body?'POST':'GET',cache:'no-store',signal,
    headers:{'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined})
  const value=await response.json().catch(()=>({})) as Result
  if(!response.ok)throw new RequestError(value.error||'Studio service unavailable.',response.status,value.retryAfter)
  return value
}
async function preview(p:Print,signal:AbortSignal) {
  const r=await fetch(path(p,'md'),{signal})
  if(!r.ok)throw Error('Preview unavailable.')
  const image=await createImageBitmap(await r.blob())
  try{
    const scale=Math.min(1,1024/Math.max(image.width,image.height))
    const canvas=document.createElement('canvas')
    canvas.width=Math.max(1,Math.round(image.width*scale))
    canvas.height=Math.max(1,Math.round(image.height*scale))
    const ctx=canvas.getContext('2d')
    if(!ctx)throw Error('Cannot prepare image.')
    ctx.drawImage(image,0,0,canvas.width,canvas.height)
    return canvas.toDataURL('image/jpeg',.85).split(',')[1]
  }finally{image.close()}
}
function delay(seconds:number,signal:AbortSignal) {
  return new Promise<void>((resolve,reject)=>{
    const cancel=()=>{clearTimeout(timer);reject(Error('Stopped'))}
    const timer=setTimeout(()=>{signal.removeEventListener('abort',cancel);resolve()},seconds*1000)
    signal.addEventListener('abort',cancel,{once:true})
    if(signal.aborted)cancel()
  })
}
function merge(p:Print,item:Item):Print {
  const slot=anatomy.indexOf(item.target)
  const result={...p,...item.draft}
  if(slot>=0 && item.draft.layers){
    const old=layers(p)
    result.layers=anatomy.map((_,i)=>i===slot?item.draft.layers![0]:old[i]||{title:'',note:'',x:p.x,y:p.y})
  }
  return result
}

export function useAssistant(photos:Print[],current:Print|undefined,select:(id:string)=>void,
  update:(list:Print[])=>void,lock:(state:boolean)=>void,say:(message:string)=>void) {
  const key=useRef<HTMLInputElement>(null)
  const controller=useRef<AbortController|null>(null)
  const [connected,setConnected]=useState(false)
  const [pending,setPending]=useState(false)
  const [message,hint]=useState('')
  const [voice,tone]=useState<Voice>('Cinematic')
  const [target,aim]=useState<Target>('All fields')
  const [automatic,auto]=useState(false)
  const [approved,approve]=useState(false)
  const [chosen,choose]=useState<string[]>([])
  const [drafts,review]=useState<Record<string,Item>>({})
  const [retryIds,retry]=useState<string[]>([])
  const [retryTarget,setRetryTarget]=useState<Target>('All fields')
  const [job,track]=useState<{done:number;total:number}|null>(null)
  useEffect(()=>{
    let alive=true
    call().then(r=>{if(alive)setConnected(!!r.connected)}).catch(()=>{if(alive)hint('Could not check connection. Reload to retry.')})
    return ()=>{alive=false;controller.current?.abort()}
  },[])
  async function connect(remove=false) {
    const value=key.current?.value.trim()
    if(!remove&&!value){hint('Enter a new Google AI Studio key.');return}
    if(key.current)key.current.value=''
    setPending(true)
    hint(remove?'Removing connection…':'Verifying key with Google…')
    try{
      const r=await call(remove?{action:'disconnect'}:{action:'connect',key:value})
      setConnected(!!r.connected)
      approve(false);auto(false)
      hint(remove?'Key removed from Studio.':'Key verified. Select a writing style and review the sharing notice.')
    }catch(err){hint(err instanceof RequestError?err.message:'Could not reach Studio.')}
    finally{setPending(false)}
  }
  const allowed=connected&&approved&&!pending
  const selected=photos.filter(a=>chosen.includes(a.id))
  const waiting=photos.filter(a=>retryIds.includes(a.id))
  const ready=photos.filter(a=>drafts[a.id])
  function apply(list:Print[],discard=false){
    const ids=new Set(list.map(a=>a.id))
    if(!discard)update(photos.map(a=>ids.has(a.id)&&drafts[a.id]?merge(a,drafts[a.id]):a))
    review(prev=>Object.fromEntries(Object.entries(prev).filter(([id])=>!ids.has(id))))
    hint(discard?'Draft discarded.':'Applied to the editor. Review and save changes when ready.')
  }
  async function run(list:Print[],requested:Target=target,onUpload?:(items:Print[])=>void){
    if(!allowed || !list.length || controller.current){onUpload?.(list);return}
    const ctrl=new AbortController()
    controller.current=ctrl
    const signal=ctrl.signal
    lock(true)
    retry([])
    setRetryTarget(requested)
    hint('')
    const left=new Set(list.map(a=>a.id))
    const known=photos.map(a=>({id:a.id,title:drafts[a.id]?.draft.title||a.title,story:drafts[a.id]?.draft.story||a.story}))
    const generated:Record<string,Item>={}
    const issues:string[]=[]
    let done=0
    try{
      for(const photo of list){
        if(signal.aborted)break
        track({done,total:list.length})
        const prefix=(done+1)+' / '+list.length+' · '
        say(prefix+'Reading '+photo.title)
        try{
          const image=await preview(photo,signal)
          let variation=Math.floor(Math.random()*9900)
          let quotaRetried=false, repeats=0
          while(!signal.aborted){
            try{
              if(quotaRetried||repeats)say(prefix+'Retrying '+photo.title)
              const {draft}=await call({action:'draft',voice,target:requested,image,variation},signal)
              if(!draft)throw Error('Empty draft.')
              const conflict=known.find(a=>a.id!==photo.id &&
                ((draft.title&&repeated(a.title,draft.title))||(draft.story&&repeated(a.story,draft.story))))
              if(conflict&&repeats++===0){variation++;say(prefix+'Trying a more distinct draft…');continue}
              const item={draft,target:requested,warning:conflict?'Similar to “'+conflict.title+'”. Check before applying.':''}
              generated[photo.id]=item
              known.push({id:photo.id,title:draft.title||photo.title,story:draft.story||photo.story})
              left.delete(photo.id)
              break
            }catch(err){
              // Yield to the next photo on a transient service failure. A quota
              // response applies to the project, so give it one bounded wait.
              if(!(err instanceof RequestError)||err.status!==429||quotaRetried||err.retry>60)throw err
              quotaRetried=true
              const seconds=Math.max(err.retry,15)
              say(prefix+'Waiting '+seconds+' seconds to retry…')
              await delay(seconds,signal)
            }
          }
        }catch(err){
          if(signal.aborted)break
          const message=err instanceof Error?err.message:'Generation failed.'
          issues.push(photo.title+' — '+message)
          if(err instanceof RequestError && [401,403,404,409,429].includes(err.status))break
        }
        done++
      }
    }finally{
      controller.current=null
      const count=Object.keys(generated).length
      const needsReview=Object.values(generated).filter(i=>i.warning).length
      if(onUpload){
        const items=list.map(a=>generated[a.id]&&!generated[a.id].warning?merge(a,generated[a.id]):a)
        onUpload(items)
        review(old=>({...old,...Object.fromEntries(Object.entries(generated).filter(([,i])=>i.warning))}))
      }else{
        review(old=>({...old,...generated}))
        if(count)select(Object.keys(generated)[0])
      }
      retry([...left])
      track(null);lock(false)
      const summary=count+' of '+list.length+' drafts ready.'+(needsReview?' '+needsReview+' similar drafts flagged.':'')+
        (signal.aborted?' Stopped.':'')+(left.size && !signal.aborted?' '+left.size+' unfinished.':'')+(count?' Review before saving.':'')
      say(summary);hint([summary,...issues].join('\n'))
    }
  }
  const item=current&&drafts[current.id]
  const controls=<section className="gemini">
    <div className="gem-head"><small><Sparkles size={15}/> Studio AI　 /　 Gemini 3.8 Flash</small>
      <span>{connected?'Connected':'Not connected'}</span></div>
    <h2>Write the capture notes</h2>
    {!connected?<div>
      <p>Connect a fresh <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">Google AI Studio key ↗</a>. Studio verifies it with Google and encrypts it on the server.</p>
      <div className="gem-key"><label>Gemini API key<input ref={key} type="password" autoComplete="off" spellCheck={false} placeholder="Paste a new key here" maxLength={512}/></label>
      <button className="gem-primary" disabled={pending} onClick={()=>connect()}>Connect Gemini</button></div>
    </div>:<>
      <div className="gem-options">
        <label>Writing style<select value={voice} onChange={e=>tone(e.target.value as Voice)}>{stylesAI.map(s=><option key={s}>{s}</option>)}</select></label>
        <label>Generate for selection<select value={target} onChange={e=>aim(e.target.value as Target)}>{targets.map(t=><option key={t}>{t}</option>)}</select></label>
      </div>
      <p>Google receives a resized preview without file metadata. Free-tier inputs and responses may be reviewed by people and used to improve Google products. Exclude personal, confidential and sensitive images. Your project’s quotas and billing apply. <a href="https://ai.google.dev/gemini-api/terms" target="_blank" rel="noreferrer">Terms ↗</a></p>
      <label className="check"><input type="checkbox" checked={approved} onChange={e=>{approve(e.target.checked);auto(false)}}/>Allow selected previews to be sent to Google this session</label>
      <label className="check"><input type="checkbox" disabled={!allowed} checked={automatic} onChange={e=>auto(e.target.checked)}/>Automatically draft all fields for every new upload and replacement this session</label>
      <details><summary>Choose existing photographs · {selected.length} selected</summary>
        <div className="row"><button onClick={()=>choose(photos.map(a=>a.id))}>Select all {photos.length}</button><button onClick={()=>choose([])}>Clear selection</button></div>
        <div className="gem-list">{photos.map(a=><label className="check" key={a.id}><input type="checkbox" checked={chosen.includes(a.id)} onChange={e=>choose(e.target.checked?[...chosen,a.id]:chosen.filter(id=>id!==a.id))}/><img loading="lazy" src={path(a,'sm')} alt=""/>{a.title}</label>)}</div>
      </details>
      <div className="row">
        <button className="gem-primary" disabled={!allowed||!current} onClick={()=>current&&run([current])}>Generate for current photo</button>
        {!!selected.length&&<button disabled={!allowed} onClick={()=>run(selected)}>Generate for {selected.length} selected</button>}
        {!!waiting.length&&<button disabled={!allowed} onClick={()=>run(waiting,retryTarget)}>Retry unfinished ({waiting.length})</button>}
        <button disabled={pending} onClick={()=>{if(confirm('Remove the encrypted key from this Studio? This does not revoke it at Google.'))void connect(true)}}>Disconnect key</button>
      </div>
      {current&&<p>Current photograph · {current.title}</p>}
    </>}
    {message&&<p role="status" style={{whiteSpace:'pre-line'}}>{message}</p>}
    {!!ready.length&&<div className="gem-proof">
      <small>Review drafts · {ready.length}</small>
      <select aria-label="Review a draft" value={item?current?.id:''} onChange={e=>select(e.target.value)}>
        <option value="" disabled>Choose a draft</option>{ready.map(a=><option key={a.id} value={a.id}>{drafts[a.id].warning?'Check · ':''}{a.title}</option>)}
      </select>
      {current&&item&&<>
        <img className="gem-photo" src={path(current,'md')} alt={current.alt}/>
        {item.warning&&<p role="alert">{item.warning}</p>}
        {item.draft.title&&<h2>{item.draft.title}</h2>}
        {item.draft.alt&&<p><b>Description</b>　{item.draft.alt}</p>}
        {item.draft.story&&<p><b>Story</b>　{item.draft.story}</p>}
        {item.draft.layers?.map((l,i)=><p key={i}><b>{item.draft.layers!.length===1?item.target:anatomy[i]} · {l.title}</b>　{l.note} ({l.x}%, {l.y}%)</p>)}
        <p>Apply replaces the suggested fields in the editor. Unapplied drafts expire on reload.</p>
        <div className="row"><button onClick={()=>apply([current])}>Apply draft</button><button onClick={()=>apply([current],true)}>Discard</button></div>
      </>}
      {ready.length>1&&<button className="text-link" onClick={()=>{const clean=ready.filter(a=>!drafts[a.id].warning);if(clean.length&&confirm('Replace suggested fields on '+clean.length+' photos in the editor?'))apply(clean)}}>Apply all unflagged drafts</button>}
    </div>}
  </section>
  return {controls,automatic:automatic&&allowed,run,job,stop:()=>controller.current?.abort(),hasDrafts:!!ready.length}
}
