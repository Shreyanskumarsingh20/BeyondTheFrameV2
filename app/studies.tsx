'use client'
import {useState,useEffect,useRef} from 'react'
import {type Print, type Catalog, path, demo, fields, formatted} from '@/lib/catalog'
import {layers,labels} from '@/lib/studies'

type Props = {p:Print; go:(route:string)=>void}

export function Anatomy({p,go}:{p:Print;go:Props['go']}) {
  const [active,activate]=useState(0)
  const [visible,show]=useState(true)
  const notes=layers(p).map((n,i)=>({...n,label:labels[i]})).filter(n=>n.note.trim())
  const focus=notes[active]
  const stack=useRef<HTMLDivElement>(null)
  useEffect(()=>{
    const follow=()=>{
      const list=stack.current
      if(!list || window.innerWidth<801) return
      const rect=list.getBoundingClientRect()
      if(rect.top>innerHeight*.7 || rect.bottom<innerHeight*.3)return
      let index=0
      Array.from(list.children).forEach((el,i)=>{
        if(el.getBoundingClientRect().top<innerHeight*.51) index=i
      })
      activate(index)
    }
    window.addEventListener('scroll',follow,{passive:true})
    return ()=>window.removeEventListener('scroll',follow)
  },[])
  return <section className="anatomy">
    <div className="plate-head"><div><small>Field notes / {p.title}</small><h2>Anatomy of a Capture</h2></div>
    <p>{notes.length?'Select a note to see where it happens in the photograph.':'A closer look at the photograph and its story.'}</p></div>
    <div className="study-grid">
      <div className="study-left">
        <div className="plate-image" style={{'--ratio':p.width/p.height,width:'min(100%, '+(60*p.width/p.height)+'svh)'} as React.CSSProperties}>
          <img loading="lazy" src={path(p,'md')} width={p.width} height={p.height} alt={p.alt}/>
          {visible && focus && <span className="spot" aria-hidden style={{left:focus.x+'%',top:focus.y+'%'}}><b style={{[focus.x>60?'right':'left']:'110%'}}>{formatted(active+1)} · {focus.label}</b></span>}
        </div>
        <div className="plate-foot"><span>{p.title}{demo(p)?' · AI demo':''}</span>{focus && <button onClick={()=>show(!visible)}>{visible?'Hide':'Show'} guide</button>}</div>
        <div className="plate-meta">{Object.entries(fields).map(([k,label])=>{
          const v=p.metadata[k as keyof typeof fields]
          return v?<span key={k}>{label} · {v}</span>:null
        })}</div>
      </div>
      <div>
        <div ref={stack} className="study-notes">{notes.map((n,i)=><button key={i} aria-pressed={active===i} onClick={()=>{activate(i);show(true)}}>
          <small>{formatted(i+1)}　 /　 {n.label}</small><strong>{n.title || n.label}</strong><span>{n.note}</span>
        </button>)}</div>
        <p className="plate-story">{p.story || p.alt}</p>
        <button className="text-link" onClick={()=>go('print/'+p.id)}>View in Print Room</button>
      </div>
    </div>
  </section>
}

const sizes=[[40,50],[60,90],[80,120]]
const finishes=['Black ash','Natural oak','White']
const papers=['Cotton rag','Baryta']
export function specification(route:string){
 const [s,f,t]=route.split('/').slice(2).map(Number)
 return sizes[s] && finishes[f] && papers[t] ? sizes[s].join(' × ')+' cm, '+finishes[f]+' frame, '+papers[t]+' paper' : ''
}
export function PrintRoom({p,go,data}:Props & {data:Catalog}){
 const [s,size]=useState(1),[f,frame]=useState(0),[t,paper]=useState(0)
 const [short,long]=sizes[s]
 const landscape=p.width>=p.height
 const w=landscape?long:short, h=landscape?short:long
 const route=[p.id,s,f,t].join('/')
 return <section className="print-room">
  <div className="plate-head"><div><small>Print Room / Wall study</small><h1>Paper, Pigment &amp; Scale</h1></div><p>Try a photograph on a daylight wall. Choose the frame size, finish and paper for your print inquiry.</p></div>
  <div className="print-grid">
    <div className="wall">
      <div className="frame-preview" style={{width:w/1.9+'%', '--limit':(32*w/h)+'svh',aspectRatio:w+'/'+h,background:['#191715','#b48a60','#fff'][f]} as React.CSSProperties}>
        <div style={{background:t?'#fffcfa':'#faf6ec'}}><img src={path(p,'md')} alt={p.alt} style={{filter:t?'contrast(1.07)':'none'}}/></div>
      </div>
      <small>190 cm wall　 /　 {w} × {h} cm frame</small>
    </div>
    <div className="specs">
     <small>{formatted(data.photos.indexOf(p)+1)}　 /　 {data.collections.find(c=>c.id===p.collection)?.name}</small>
     <h2>{p.title}</h2><p>{p.story || p.alt}</p>
     <select aria-label="Choose photograph" value={p.id} onChange={e=>go('print/'+e.target.value)}>{data.photos.map(photo=><option value={photo.id} key={photo.id}>{photo.title}</option>)}</select>
     {demo(p)&&<small>AI demo · Preview only</small>}
     {[
      {label:'Frame size',opts:sizes.map(a=>a.join(' × ')+' cm'),value:s,set:size},
      {label:'Frame finish',opts:finishes,value:f,set:frame},
      {label:'Paper',opts:papers,value:t,set:paper}
     ].map(({label,opts,value,set},i)=><div className="spec" key={label}><small>{formatted(i+1)}　/　{label}</small>
       {opts.map((v,j)=><button key={v} aria-pressed={value===j} onClick={()=>set(j)}>{v}</button>)}</div>)}
     <p className="proof">{t?'A brighter white with deeper blacks.':'A warmer white with a matte surface.'} Preview is approximate. Sizes include the frame and mat.</p>
     {!demo(p)&&<button className="ask" onClick={()=>go('contact/'+route)}>Inquire about this print ↗</button>}
     <button className="text-link" onClick={()=>go('anatomy/'+p.id)}>Anatomy of this capture</button>
    </div>
  </div>
 </section>
}