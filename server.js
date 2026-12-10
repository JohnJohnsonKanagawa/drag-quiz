const http=require('http'),fs=require('fs'),path=require('path');
const {WebSocketServer}=require('ws');
const PW=process.env.TEACHER_PASSWORD||'teacher123',PORT=process.env.PORT||3000;
const page=fs.readFileSync(path.join(__dirname,'index.html'));
const srv=http.createServer((q,r)=>{
  if(q.url==='/health'){r.end('ok');return}
  r.writeHead(200,{'content-type':'text/html; charset=utf-8'});r.end(page)});
const wss=new WebSocketServer({server:srv,maxPayload:32768});
let n=0,lastSt=null,dirtyT=false,dirtyS=false;
const send=(w,o)=>{if(w.readyState===1)w.send(typeof o==='string'?o:JSON.stringify(o))};
wss.on('connection',ws=>{
  ws.id='p'+(++n);ws.pr={};ws.t=false;ws.alive=true;ws.u=0;
  ws.on('pong',()=>ws.alive=true);ws.on('error',()=>{});
  send(ws,{k:'hi',id:ws.id});if(lastSt)send(ws,lastSt);
  ws.on('message',m=>{let d;try{d=JSON.parse(m)}catch(e){return}
    if(!d||typeof d!=='object')return;
    if(d.k==='auth'){ws.t=d.pw===PW;send(ws,{k:'auth',ok:ws.t})}
    else if(d.k==='p'&&d.p&&typeof d.p==='object'){ws.pr=d.p;ws.u=Date.now();dirtyT=dirtyS=true}
    else if(d.k==='e'&&ws.t&&d.t==='st'){lastSt={k:'e',t:'st',d:d.d};for(const c of wss.clients)if(c!==ws)send(c,lastSt)}});
  ws.on('close',()=>{dirtyT=dirtyS=true});
});
const snap=()=>JSON.stringify({k:'peers',list:[...wss.clients].filter(c=>c.readyState===1&&Object.keys(c.pr).length).map(c=>({id:c.id,presence:c.pr,u:c.u}))});
setInterval(()=>{if(!dirtyT)return;dirtyT=false;const s=snap();for(const c of wss.clients)if(c.t)send(c,s)},100);
setInterval(()=>{if(!dirtyS)return;dirtyS=false;const s=snap();for(const c of wss.clients)if(!c.t)send(c,s)},3000);
setInterval(()=>{for(const c of wss.clients){if(!c.alive){c.terminate();continue}c.alive=false;c.ping()}},25000);
srv.listen(PORT,()=>console.log('Drag Quiz running on port '+PORT));
process.on('uncaughtException',e=>console.log('error',e&&e.message));
