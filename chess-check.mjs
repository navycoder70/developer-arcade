import {createRequire} from "node:module";
import {createServer} from "node:http";
import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
const {chromium}=createRequire(import.meta.url)("playwright-core");
const base=process.env.DUO_URL || "http://127.0.0.1:8958/duo/";
const server=process.env.DUO_URL?null:createServer((req,res)=>{
  const path=new URL(req.url,base).pathname;
  if(!/^\/duo\/[a-z.-]*$/.test(path)||path.includes(".."))return res.writeHead(404).end();
  try{
    const data=readFileSync("web"+(path.endsWith("/")?path+"index.html":path));
    res.setHeader("content-type",path.endsWith(".js")?"text/javascript":path.endsWith(".css")?"text/css":"text/html; charset=utf-8");
    res.end(data);
  }catch{res.writeHead(404);res.end()}
}).listen(8958,"127.0.0.1");
const b=await chromium.launch({channel:process.env.BROWSER||"chrome"});
const p=await b.newPage({viewport:{width:1280,height:950}});
p.setDefaultTimeout(12000);
const errors=[];
p.on("pageerror",e=>errors.push(e.message));
p.on("console",m=>{if(m.type()==="error")console.error(m.text())});
const act=x=>p.click('[data-act="'+x+'"]');
const play=async(a,b)=>{
  await p.click('[data-sq="'+a+'"]:enabled');
  await p.click('[data-sq="'+b+'"].legal,[data-sq="'+b+'"].capture');
};
async function shot(id){
  if(!process.env.SHOTS)return;
  await p.waitForTimeout(450);
  await p.screenshot({path:process.env.SHOTS+"/"+id+".png",fullPage:true});
}
async function layout(){
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 if(process.env.REQUIRE_VOLUME)await p.waitForSelector(".volume canvas");
}
async function projection(){
  const data=await p.evaluate(()=>{
    const canvas=document.querySelector(".volume canvas").getBoundingClientRect();
    const buttons=[...document.querySelectorAll(".volume [data-sq]")];
    const errors=buttons.map((el,i)=>{
      const cell=el.getBoundingClientRect();
      const x=canvas.x+canvas.width*(.5+(i%8-3.5)/8.8);
      const y=canvas.y+canvas.height*(.5+((i>>3)-3.5)*.88/8.2);
      return Math.hypot(x-cell.x-cell.width/2,y-cell.y-cell.height/2);
    });
    return {count:buttons.length,offset:Math.max(...errors),top:canvas.top,bottom:canvas.bottom,
      opaque:buttons.filter(el=>getComputedStyle(el).backgroundColor!=="rgba(0, 0, 0, 0)").map(el=>el.dataset.sq)};
  });
  assert.equal(data.count,64);
  assert(data.offset<1,JSON.stringify(data));
  assert.deepEqual(data.opaque,[]);
  return data;
}
try{
 for(const level of ["easy","medium","hard"]){
  await p.goto(base+"?game=chess&lang=tr");
  await p.check('input[value="'+level+'"]');
  if(level==="hard")await p.selectOption("#color","2");
  if(level==="easy")await shot("lobby");
  await act("cpu");
  await p.waitForSelector(".cpu-status");
  await layout();
  if(level==="hard"){
    await p.waitForSelector(".history span");
    assert.equal(await p.getAttribute("[data-sq]","data-sq"),"h1");
    await play("e7","e5");
  }else{
    if(level==="easy")await shot("opening");
    await play("e2","e4");
  }
  const count=level==="hard"?3:2;
  await p.waitForFunction(n=>document.querySelectorAll(".history span").length===n,count);
  await act("takeback");
  assert.equal(await p.locator(".history span").count(),count-2);
  assert(await p.isEnabled(level==="hard"?"[data-sq=e7]":"[data-sq=e2]"));
  await act("view");await p.waitForSelector(".board .piece:visible");
  await act("view");
  await layout();
  console.log(level,"AI, orientation and full-turn undo OK");
 }
 await p.setViewportSize({width:375,height:840});
 await p.goto(base+"?lang=tr");
 await act("pick3");await act("local");
 await layout();
 if(process.env.REQUIRE_VOLUME){
   await p.setViewportSize({width:760,height:600});
   const start=await projection();
   assert(start.top>=0 && start.bottom<=600,JSON.stringify(start));
   // The king's cross protrudes into the e2 button in the camera projection.
   const king=await p.locator("[data-sq=e1]").boundingBox();
   await p.mouse.click(king.x+king.width/2,king.y-king.height*.1);
   assert.equal(await p.getAttribute(".selected","data-sq"),"e1");
   await play("d2","d4");
   assert.equal((await projection()).top,start.top);
   await act("flip");await projection();
   await act("flip");await act("takeback");
   await p.setViewportSize({width:375,height:840});
   await projection();
   console.log("3D projection, mesh selection, dark squares and scroll stability OK");
 }
 await play("e2","e4");await play("d7","d5");
 await play("e4","d5");
 assert.equal(await p.locator(".impact").count(),1);
 await layout();await shot("capture");
 await act("shake");
 await play("d8","d5");
 assert.equal(await p.locator(".impact").count(),0);
 await act("shake");
 await p.emulateMedia({reducedMotion:"reduce"});
 await act("takeback");await play("d8","d5");
 assert.equal(await p.locator(".impact").count(),0);
 console.log("Mobile, capture, shake switch, reduced motion OK");
 await p.goto(base+"?game=chess&lang=en");
 await p.check('input[value=hard]');await act("cpu");
 await play("f2","f3");
 await act("takeback");
 await p.waitForTimeout(1600);assert.equal(await p.locator(".history span").count(),0);
 p.once("dialog",d=>d.accept());await act("resign");await act("again");
 await p.waitForSelector(".cpu-status");await layout();
 assert.deepEqual(errors,[]);
 console.log("Worker cancellation and rematch OK");
}finally{await b.close();server?.close()}
