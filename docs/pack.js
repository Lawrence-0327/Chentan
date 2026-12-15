self.window=self
importScripts('zip.js')
self.onmessage=({data})=>{
  const bytes=self.ZipTools.zipSync(data,{level:1})
  self.postMessage(bytes,[bytes.buffer])
}
