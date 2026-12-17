import { env } from 'cloudflare:workers'
import { z } from 'zod'
import { owner, sameOrigin } from '@/lib/store'
import { stylesAI, targets } from '@/lib/gemini'
import { generate, endpoint, providerError, requestGoogle } from './writer'

const storageKey = 'private/studio/gemini.v1'
const reply = (obj:object,status=200)=>Response.json(obj,{status,headers:{'Cache-Control':'no-store'}})
const fail=(error:string,status:number)=>reply({error},status)
async function vault() {
  const secret=(env as Cloudflare.Env & {STUDIO_VAULT_KEY?:string}).STUDIO_VAULT_KEY
  if(!secret || !/^[a-f0-9]{64}$/.test(secret))throw Error('Configuration missing')
  const bytes=Uint8Array.from(secret.match(/../g)!, s=>parseInt(s,16))
  return crypto.subtle.importKey('raw',bytes,'AES-GCM',false,['encrypt','decrypt'])
}
const encoder=new TextEncoder()
const aad=encoder.encode(storageKey)
async function storeKey(value:string) {
  const iv=crypto.getRandomValues(new Uint8Array(12))
  const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad},await vault(),encoder.encode(value))
  const bytes=new Uint8Array(12+cipher.byteLength)
  bytes.set(iv)
  bytes.set(new Uint8Array(cipher),12)
  await env.BUCKET!.put(storageKey,bytes)
}
async function readKey(){
  const stored=await env.BUCKET!.get(storageKey)
  if(!stored)return null
  const bytes=new Uint8Array(await stored.arrayBuffer())
  return new TextDecoder().decode(await crypto.subtle.decrypt(
    {name:'AES-GCM',iv:bytes.slice(0,12),additionalData:aad},await vault(),bytes.slice(12)))
}

export async function GET() {
  if(!await owner())return fail('Owner access required.',403)
  try {return reply({connected:!!await env.BUCKET!.head(storageKey)})}
  catch {return fail('Key storage unavailable.',503)}
}

const requestSchema=z.discriminatedUnion('action',[
  z.object({action:z.literal('connect'),key:z.string().trim().min(20).max(512).regex(/^[a-zA-Z0-9_.-]+$/)}),
  z.object({action:z.literal('disconnect')}),
  z.object({action:z.literal('draft'),voice:z.enum(stylesAI),target:z.enum(targets),
    image:z.string().max(2500000).regex(/^\/9j\/[A-Za-z0-9+/]+=*$/),variation:z.number().int().min(0).max(9999)})
])

export async function POST(req:Request) {
  if(!sameOrigin(req)||!await owner())return fail('Owner access required.',403)
  if(!req.headers.get('content-type')?.startsWith('application/json') || Number(req.headers.get('content-length'))>2600000)
    return fail('Unsupported request.',400)
  const parsed=requestSchema.safeParse(await req.json().catch(()=>null))
  if(!parsed.success)return fail('Check the key or image and try again.',400)
  const input=parsed.data
  let stage='storage'
  try {
    if(input.action==='disconnect'){
      await env.BUCKET!.delete(storageKey)
      return reply({connected:false})
    }
    if(input.action==='connect'){
      stage='google'
      const check=await requestGoogle(endpoint,{headers:{'x-goog-api-key':input.key},signal:AbortSignal.timeout(15000)})
      if(!check.ok)return reply(providerError(check),check.status)
      stage='storage'
      await storeKey(input.key)
      return reply({connected:true})
    }
    const key=await readKey()
    if(!key)return fail('Connect Gemini in Studio first.',409)
    stage='google'
    const result=await generate(key,input)
    return reply(result.body,result.status)
  }catch(e){
    if(e instanceof Error && e.name==='TimeoutError')return fail('Gemini took too long to respond. Please retry later.',504)
    return fail(stage==='storage' ? 'Studio could not access encrypted key storage.' : 'Studio could not reach Google. Retry in a moment.',503)
  }
}
