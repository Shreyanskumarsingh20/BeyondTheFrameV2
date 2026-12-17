// Dedicated Studio worker. Only model files and runtime code are fetched remotely.
let engine
async function load() {
  const { env, AutoProcessor, Florence2ForConditionalGeneration, RawImage } =
    await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.6/dist/transformers.min.js')
  env.allowLocalModels = false
  env.backends.onnx.wasm.numThreads = 1
  const id = 'onnx-community/Florence-2-base-ft'
  const loaded = new Map()
  let last = -1
  const progress_callback = ({ status, file, loaded: bytes }) => {
    if (status !== 'progress' || !bytes) return
    loaded.set(file, bytes)
    const mb = Math.round([...loaded.values()].reduce((a,b) => a+b,0) / 1e6)
    if (mb === last) return
    last = mb
    self.postMessage({ progress: 'Loading vision model · ' + mb + ' MB' })
  }
  const processor = await AutoProcessor.from_pretrained(id)
  const model = await Florence2ForConditionalGeneration.from_pretrained(id, {
    dtype: 'q8', device: 'wasm', progress_callback,
  })
  return { model, processor, RawImage }
}

self.onmessage = async ({ data }) => {
  try {
    engine ??= load()
    const { model, processor, RawImage } = await engine
    self.postMessage({ progress: 'Reading the photograph' })
    const image = new RawImage(data.data, data.width, data.height, 4).rgb()
    const input = await processor(image, '<MORE_DETAILED_CAPTION>')
    const output = await model.generate({ ...input, max_new_tokens: 112, num_beams: 1 })
    const caption = processor.batch_decode(output, { skip_special_tokens: true })[0].trim()
    if (!caption) throw Error('No caption returned')
    self.postMessage({ caption })
  } catch (error) {
    engine = null
    self.postMessage({ error: String(error?.message || error).slice(0, 160) })
  }
}
