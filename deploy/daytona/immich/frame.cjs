// A same-origin frame keeps the Immich opener policy intact. The launcher
// can observe closure of the outer tab without reading the private app.
const http=require("node:http")
const target={hostname:"127.0.0.1",port:2283}
const page=`<!doctype html><html lang="en"><meta charset="utf-8">
<title>Immich · Repo Arcade</title>
<style>html,body,iframe{margin:0;width:100%;height:100%;border:0;display:block;background:#111}</style>
<iframe src="/" title="Immich"></iframe></html>`
const server=http.createServer((req,res)=>{
  if(req.method==="GET"&&req.url==="/__arcade"){
    res.writeHead(200,{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store",
      "X-Frame-Options":"DENY","Referrer-Policy":"no-referrer"})
    return res.end(page)
  }
  const upstream=http.request({...target,path:req.url,method:req.method,headers:req.headers},reply=>{
    res.writeHead(reply.statusCode,reply.headers)
    reply.pipe(res)
    res.on("close",()=>reply.destroy())
  })
  upstream.on("error",()=>{res.writeHead(502);res.end()})
  req.on("error",()=>upstream.destroy())
  req.pipe(upstream)
})
server.on("upgrade",(req,socket,head)=>{
  const upstream=http.request({...target,path:req.url,headers:req.headers,method:req.method})
  upstream.on("upgrade",(res,stream,data)=>{
    socket.write("HTTP/1.1 101 Switching Protocols\r\n")
    for(let i=0;i<res.rawHeaders.length;i+=2) socket.write(res.rawHeaders[i]+": "+res.rawHeaders[i+1]+"\r\n")
    socket.write("\r\n")
    if(data.length)socket.write(data)
    if(head.length)stream.write(head)
    socket.on("error",()=>stream.destroy())
    stream.on("error",()=>socket.destroy())
    stream.pipe(socket).pipe(stream)
  })
  upstream.on("error",()=>socket.destroy())
  upstream.on("response",res=>{res.resume();socket.destroy()})
  upstream.end()
})
server.listen(2284,"0.0.0.0")
