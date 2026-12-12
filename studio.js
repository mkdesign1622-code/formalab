"use strict";
const $=id=>document.getElementById(id);
function surface(w,h=w){const c=document.createElement("canvas");c.width=w;c.height=h;return c;}
const source=surface(800),sc=source.getContext("2d",{willReadFrequently:true}), art=$("art");
const opticalRenderer=createOptics();
const modes=[
 {name:"3D Object",amount:"Толщина",depth:32,tilt:-27},
 {name:"Рифление",amount:"Ширина рёбер",depth:50,tilt:9},null,
 {name:"Liquid Glass",amount:"Кривизна",depth:52,tilt:-12},
 {name:"Mirror Chrome",amount:"Глубина рельефа",depth:50,tilt:22},
 {name:"Flow Gradient",amount:"Текучесть",depth:56,tilt:14},
 {name:"Iridescent Film",amount:"Толщина плёнки",depth:48,tilt:3},
 {name:"Mother of Pearl",amount:"Перелив",depth:60,tilt:5},
 {name:"Caustics",amount:"Фокус света",depth:56,tilt:10}
];
const drawObject=makeObjects();
const palettes=[
 {name:"Киноварь",face:[255,94,49],side:"#7d2630",line:"#ffb35a",dark:"#201920",paper:"#eedcc5"},
 {name:"Кобальт",face:[87,145,255],side:"#262d80",line:"#8cf6fa",dark:"#151d30",paper:"#e1e4dc"},
 {name:"Серебро",face:[184,185,192],side:"#446349",line:"#faf7b3",dark:"#17251c",paper:"#e8e7c9"}
];
let mode=0,original=false,busy=false,sourceVersion=0,uploadId=0;
let paperDraw,libraryReady;
function loadLibrary(){
 if(!libraryReady)libraryReady=new Promise((resolve,reject)=>{
  if(typeof paperLibrary!=="undefined"){try{paperDraw=makePaperRenderer();if(!paperDraw)throw Error();resolve();}catch(e){reject(e);}return;}
  const script=document.createElement("script");script.src="paper.js";
  script.onload=()=>{try{paperDraw=makePaperRenderer();if(!paperDraw)throw Error();resolve();}catch(e){reject(e)}};
  script.onerror=reject;document.head.append(script);
 }).catch(e=>{libraryReady=null;throw e;});
 return libraryReady;
}
let selection=0;
// Last column is the thumbnail position in materials.webp.
const shaderEffects=[
 ["heatmap","Thermal Gradient",18],
 ["liquid-metal","Liquid Metal",21],
 ["dithering","Dither",9],
 ["dot-orbit","Orbit Dots",11],
 ["gem-smoke","Smoked Crystal",13],
 ["grain-gradient","Grain Gradient",15],
 ["halftone-dots","Halftone Dots",17],
 ["neuro-noise","Light Threads",24],
 ["paper-texture","Paper Texture",25],
 ["pulsing-border","Pulse Outline",26],
 ["simplex-noise","Cloud Noise",27],
 ["smoke-ring","Smoke Ring",28],
 ["static-radial-gradient","Radial Gradient",30],
 ["voronoi","Cell Mosaic",32],
 ["warp","Warp",33],
 ["water","Water Ripple",34]
];
if(window.WebGL2RenderingContext)for(const [key,name,tile] of shaderEffects)modes.push({key,name,tile,amount:"Наложение",depth:100,tilt:0});
const settings=modes.map((m,i)=>m&&({depth:m.depth,angle:m.tilt,phase:0,pattern:0,pitch:12,grain:0,speed:100,motion:!matchMedia("(prefers-reduced-motion: reduce)").matches,palette:([2,1,0,1,0,1,2,1,1][i]??1)}));
const defaultGradient=["#351273","#ff7952"];
const cache=new Map();
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
function demo(){
 sc.clearRect(0,0,800,800);sc.save();sc.translate(400,400);
 // Eight folded vanes around a sharply cut central opening.
 for(let i=0;i<8;i++){
  sc.save();sc.rotate(i*Math.PI/4);const g=sc.createLinearGradient(0,-300,150,-30);g.addColorStop(0,"#fff8df");g.addColorStop(1,"#a89978");
  sc.fillStyle=g;sc.beginPath();sc.moveTo(-24,-73);sc.lineTo(39,-305);sc.quadraticCurveTo(44,-320,60,-315);sc.lineTo(136,-287);sc.lineTo(59,-98);sc.lineTo(6,-51);sc.closePath();sc.fill();sc.restore();
 }sc.restore();
}
demo();
function noise(x,y){let v=Math.imul(x+971,374761393)+Math.imul(y+451,668265263)|0;v=Math.imul(v^(v>>>13),1274126177);return ((v^(v>>>16))>>>0)/4294967296;}
function prepare(m,pid,depth){
 const key=[sourceVersion,m,pid,m===2?depth:0].join("/");if(cache.has(key))return cache.get(key);
 const p=palettes[pid],c=surface(800),cx=c.getContext("2d");
 const data=sc.getImageData(0,0,800,800),a=data.data;
 for(let y=0;y<800;y++)for(let x=0;x<800;x++){const k=(y*800+x)*4;if(!a[k+3])continue;
  const lum=(a[k]*.2126+a[k+1]*.7152+a[k+2]*.0722)/255;
  if(m===2){
   const wear=depth/100,n=noise(x,y),patch=noise(x>>3,y>>3);
   const screen=(Math.cos((x*.92+y*.35)*.89)+Math.cos((y*.92-x*.35)*.89))*.25+.5;
   const density=.99-lum*.47-wear*.23;
   if(screen>density || n<wear*(patch>.77?.47:.09)){a[k+3]=0;continue;}
   const ink=.09+.16*n+.05*lum;for(let j=0;j<3;j++)a[k+j]=p.face[j]*ink;
  }else{
   const v=.38+.62*lum,edge=1-.12*y/800;
   for(let j=0;j<3;j++)a[k+j]=m===0?p.face[j]*v*edge:Math.min(255,p.face[j]*(.48+lum*.52)*.63+a[k+j]*.47);
  }
 }
 cx.putImageData(data,0,0);function tint(color){const out=surface(800),o=out.getContext("2d");o.drawImage(m===2?c:source,0,0);o.globalCompositeOperation="source-in";o.fillStyle=color;o.fillRect(0,0,800,800);return out;}
 const result={face:c,edge:tint(m===2?'rgb('+p.face.join(",")+')':p.side),stripe:tint(p.line)};
 if(cache.size>=12)cache.delete(cache.keys().next().value);cache.set(key,result);return result;
}
const paper=surface(192),paperCtx=paper.getContext("2d"),grain=paperCtx.createImageData(192,192);
for(let i=0;i<grain.data.length;i+=4){grain.data[i+3]=noise(i%768,i>>9)*39;}paperCtx.putImageData(grain,0,0);
let backdrop=null,photoRevision=0,phase=0;function drawBase(canvas,m,s,angle=s.angle,plain=false,cycle=phase,transparent=true,rotation=pose){
 const c=canvas.getContext("2d"),w=canvas.width,h=canvas.height,p=palettes[s.palette],size=Math.min(w*.93,h*.88);
 c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,w,h);
 if(backdrop){
  const k=Math.max(w/backdrop.width,h/backdrop.height);
  c.drawImage(backdrop,(w-backdrop.width*k)/2,(h-backdrop.height*k)/2,backdrop.width*k,backdrop.height*k);
 }else if(!transparent){c.fillStyle="#f1f1f3";c.fillRect(0,0,w,h);}
 if(!plain&&modes[m].key){
  const key=modes[m].key,px=canvas.width<300?144:800;
  const layer=paperDraw(key,source,sourceVersion,s,cycle,px,angle);
  const target=stencil(px);target.clearRect(0,0,px,px);target.drawImage(source,0,0,px,px);
  target.globalCompositeOperation="source-atop";target.globalAlpha=s.depth/100;target.drawImage(layer,0,0,px,px);
  target.globalCompositeOperation="source-over";target.globalAlpha=1;c.drawImage(target.canvas,(w-size)/2,(h-size)/2,size,size);return;
 }
 if(!plain&&m===0){  c.save();c.translate(w/2,h/2);c.scale(size/860*(s.zoom||1),size/860*(s.zoom||1));
  drawObject(c,source,sourceVersion,m,s.tint||p.face,s.depth,angle,cycle,rotation,s.finish||0);c.restore();return;
 }
 if(opticalRenderer&&m!==0&&!plain){
  const layer=opticalRenderer(source,sourceVersion,m===1?6:m-3,s.depth,angle,cycle,s.tint||p.face,canvas.width<300?144:Math.min(1024,canvas.height),rgb((s.gradientColors||defaultGradient)[0]),rgb((s.gradientColors||defaultGradient)[1]),s.preset||0);
  c.drawImage(layer,(w-size)/2,(h-size)/2,size,size);return;
 }
 c.save();c.translate(w/2,h/2);c.scale(size/800,size/800);
 if(plain)c.drawImage(source,-400,-400);
 else{
 const tex=prepare(m,s.palette,s.depth),r=angle*Math.PI/180,amt=s.depth/100;
  const period=8+amt*39,shift=(r+.35*Math.sin(cycle))*22;
  c.drawImage(tex.edge,-405,-396);
  for(let x=0;x<800;x+=2){const u=((x+shift+period*4)%period)/period;
   const sx=clamp(x+(u-.5)*period*.94+Math.sin(u*Math.PI*2)*4,0,798);
   c.globalAlpha=1;c.drawImage(tex.face,sx,0,2,800,x-400,-400,2.1,800);
   c.globalAlpha=.48*Math.pow(Math.max(0,1-u),5);c.drawImage(tex.stripe,sx,0,2,800,x-400,-400,2.1,800);
  }
 }c.restore();
}
const stencils=new Map();
function stencil(size){if(!stencils.has(size))stencils.set(size,surface(size).getContext("2d"));return stencils.get(size);}
const grainTile=surface(96),grainContext=grainTile.getContext("2d"),grainPixels=grainContext.createImageData(96,96);
for(let i=0;i<grainPixels.data.length;i+=4){grainPixels.data.fill(Math.random()>.5?0:255,i,i+3);grainPixels.data[i+3]=180;}grainContext.putImageData(grainPixels,0,0);
const foreground=surface(1920,1080);
const previewBuffer=surface(960,540);
function render(canvas,m,s,angle=s.angle,plain=false,cycle=phase,transparent=true,rotation=pose,preview=false){
 const buffer=preview?previewBuffer:foreground;
 const photo=backdrop;backdrop=null;
 try{drawBase(buffer,m,s,angle,plain,cycle,true,rotation);}finally{backdrop=photo;}
 const f=buffer.getContext("2d");f.save();f.scale(buffer.width/1920,buffer.height/1080);f.globalCompositeOperation="source-atop";
 if(m!==0&&!plain&&s.pattern){
 const n=s.pitch,tile=surface(n),t=tile.getContext("2d"),k=s.pattern;
 t.fillStyle="#121217";if(k===1){t.beginPath();t.arc(n/2,n/2,n*.2,0,Math.PI*2);t.fill();}else{t.fillRect(0,0,n,2);if(k===3)t.fillRect(0,0,2,n);}
 f.globalAlpha=.4;f.fillStyle=f.createPattern(tile,"repeat");f.fillRect(0,0,1920,1080);}
 if(m!==0&&!plain&&s.grain){f.globalAlpha=s.grain/100*.65;f.translate(Math.round(12*Math.sin(cycle)),0);f.fillStyle=f.createPattern(grainTile,"repeat");f.fillRect(-20,0,1960,1080);}f.restore();
 const c=canvas.getContext("2d");c.clearRect(0,0,canvas.width,canvas.height);
 if(photo){const scale=Math.max(canvas.width/photo.width,canvas.height/photo.height);c.drawImage(photo,(canvas.width-photo.width*scale)/2,(canvas.height-photo.height*scale)/2,photo.width*scale,photo.height*scale);}
 else if(!transparent){c.fillStyle="#202025";c.fillRect(0,0,canvas.width,canvas.height);}
 c.drawImage(buffer,0,0,canvas.width,canvas.height);
}
let queued=false;function paint(){if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;if(!busy)render(art,mode,settings[mode],settings[mode].angle,original,phase,true,pose,true);});}
function hasMotion(m){return m!==0 && !["halftone-dots","paper-texture","static-radial-gradient"].includes(modes[m].key);}
function sync(thumbs=false){
 if(mode===0)art.tabIndex=0;
 else{stopOrbit();art.removeAttribute("tabindex");}
 art.setAttribute("aria-label",mode===0?"Вращение 3D-объекта мышью или стрелками. Home возвращает ракурс.":"Предпросмотр логотипа");
 $("texture").hidden=mode===0;refreshInspector();
 const s=settings[mode],m=modes[mode];const isHeat=m.key==="heatmap";$("pattern").selectedIndex=s.pattern;$("motion").checked=s.motion;for(const id of ["pitch","grain","speed"]){$(id).value=s[id];styleRange($(id));}if(mode===5||isHeat)showGradient(s.gradientColors||(isHeat?paperLibrary.heatmap.presets[s.preset||0].params.colors:defaultGradient));$("speedRow").hidden=!hasMotion(mode);$("title").textContent=m.name;$("customWrap").hidden=mode===1;$("inks").closest(".row").hidden=mode===0||mode===5||!!m.key;$("gradient").hidden=mode!==5&&!isHeat;$("motion").closest(".row").hidden=!hasMotion(mode);$("custom").value="#"+(s.tint||palettes[s.palette].face).map(v=>v.toString(16).padStart(2,"0")).join("");$("strengthLabel").textContent=m.amount;$("amount").value=s.depth;$("value").value=s.depth+"%";styleRange($("amount"));
 $("original").setAttribute("aria-pressed",original);$("original").textContent=original?"К обработке":"Исходник";
 $("presets").querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",+b.dataset.mode===mode));
 Array.from($("inks").children).forEach((b,i)=>b.setAttribute("aria-pressed",!s.tint&&i===s.palette));paint();
}
const shaderIds=modes.flatMap((m,i)=>m?.key?[i]:[]);
const catalog=[...shaderIds.slice(0,1),0,...shaderIds.slice(1,2),...(opticalRenderer?[4,5,7,8,6]:[]),...shaderIds.slice(2)];
for(const i of catalog){
 const b=document.createElement("button");b.dataset.mode=i;b.title=modes[i].name;b.append(surface(144,100),document.createTextNode(modes[i].name));
 b.onclick=async()=>{const ticket=++selection;if(modes[i].key&&!paperDraw){try{await loadLibrary();}catch{message("Для этого эффекта нужен WebGL 2. Проверь аппаратное ускорение браузера.");return;}}if(ticket!==selection)return;settings[mode].phase=phase;mode=i;phase=settings[i].phase;original=false;sync();};$("presets").append(b);
}
const searchEffects=$("findEffect");
function filterEffects(){
 const query=searchEffects.value.trim().toLocaleLowerCase("ru");
 let total=0;
 for(const button of $("presets").children){
  button.hidden=!button.textContent.toLocaleLowerCase("ru").includes(query);
  if(!button.hidden)total++;
 }
 $("count").value=total;
 $("noEffects").hidden=total>0;
 $("presets").scrollTop=0;
}
searchEffects.addEventListener("input",filterEffects);
filterEffects();
function rgb(hex){return hex.slice(1).match(/../g).map(v=>parseInt(v,16));}
function showGradient(colors){
 $("from").value=colors[0];$("to").value=colors.at(-1);
 $("ramp").style.background="linear-gradient(90deg,"+colors.join(",")+")";
 const pair=colors.join("").toLowerCase();
 for(const btn of $("pairs").children)btn.setAttribute("aria-pressed",btn.dataset.pair===pair);
}
function changeGradient(colors){
 settings[mode].gradientColors=colors;
 showGradient(colors);
 original=false;sync();
}
for(const [label,a,b] of [["Закат","#351273","#ff7952"],["Лагуна","#124e70","#abffe5"],["Кобальт","#0b164c","#648dff"],["Янтарь","#752744","#ffd890"],["Орхидея","#42327e","#f699cc"],["Графит","#22232a","#e7e5df"]]){
 const btn=document.createElement("button");btn.title=label;btn.setAttribute("aria-label",label);btn.dataset.pair=a+b;
 btn.style.background="linear-gradient(110deg,"+a+","+b+")";btn.onclick=()=>changeGradient([a,b]);$("pairs").append(btn);
}
$("from").oninput=$("to").oninput=()=>changeGradient([$("from").value,$("to").value]);
palettes.forEach((p,i)=>{const b=document.createElement("button");b.title=p.name;b.setAttribute("aria-label",p.name);b.style.background='rgb('+p.face.join(",")+')';b.onclick=()=>{settings[mode].tint=null;settings[mode].palette=i;original=false;sync(true);};$("inks").append(b);});
$("custom").oninput=e=>{settings[mode].tint=e.target.value.slice(1).match(/../g).map(v=>parseInt(v,16));original=false;sync();};
$("custom").onchange=()=>sync(true);
function edit(key,value){settings[mode][key]=Number(value);original=false;sync();}
$("amount").oninput=e=>edit("depth",e.target.value);
$("original").onclick=()=>{original=!original;sync();};
let orbitDrag=null;
function stopOrbit(){
 const active=orbitDrag;
 orbitDrag=null;
 if(active&&art.hasPointerCapture(active.id))art.releasePointerCapture(active.id);
}
function trackball(e){
 const rect=art.getBoundingClientRect(),radius=Math.min(rect.width,rect.height)*.4;
 const x=(e.clientX-rect.left-rect.width/2)/radius,y=(e.clientY-rect.top-rect.height/2)/radius;
 const len=Math.hypot(x,y);
 return len>1?[x/len,y/len,0]:[x,y,Math.sqrt(Math.max(0,1-len*len))];
}
art.onpointerdown=e=>{
 if(mode!==0||busy||orbitDrag||e.button!==0)return;
 if(original){original=false;sync();}
 art.focus({preventScroll:true});
 orbitDrag={id:e.pointerId,v:trackball(e)};
 art.setPointerCapture(e.pointerId);
};
art.onpointermove=e=>{
 if(mode!==0||busy||orbitDrag?.id!==e.pointerId)return;
 const [a,b,c]=orbitDrag.v,v=trackball(e),[x,y,z]=v;
 const axis=[b*z-c*y,c*x-a*z,a*y-b*x],sin=Math.hypot(...axis);
 if(sin>1e-8)pose=compose(turn(axis,Math.atan2(sin,a*x+b*y+c*z)),pose);
 orbitDrag.v=v;paint();
};
for(const event of ["pointerup","pointercancel","lostpointercapture"])art.addEventListener(event,e=>{
 if(orbitDrag?.id===e.pointerId)stopOrbit();
});
art.onkeydown=e=>{
 if(mode!==0||busy)return;
 const axis={ArrowLeft:[0,-1,0],ArrowRight:[0,1,0],ArrowUp:[1,0,0],ArrowDown:[-1,0,0]}[e.key];
 if(!axis&&e.key!=="Home")return;
 e.preventDefault();original=false;
 pose=axis?compose(turn(axis,(e.shiftKey?1:5)*Math.PI/180),pose):homePose;sync();
};
$("photo").onclick=()=>$("photoFile").click();
$("photoFile").onchange=async e=>{
 const f=e.target.files[0];if(!f)return;const id=++photoRevision,url=URL.createObjectURL(f);
 try{const img=new Image();img.src=url;await img.decode();if(id!==photoRevision)return;
 backdrop=img;$("photo").textContent="Заменить фото";$("removePhoto").hidden=false;paint();
 }catch{message("Не удалось открыть фотографию.");}finally{URL.revokeObjectURL(url);e.target.value="";}
};
$("removePhoto").onclick=()=>{photoRevision++;backdrop=null;$("photo").textContent="Добавить фото";$("removePhoto").hidden=true;paint();};let timer;function message(text){clearTimeout(timer);$("msg").textContent=text;timer=setTimeout(()=>$("msg").textContent="",4000);}
async function loadFile(f){
 if(!f)return;const id=++uploadId,url=URL.createObjectURL(f);try{
 const img=new Image();img.src=url;await img.decode();if(id!==uploadId)return;
 const tmp=surface(800),c=tmp.getContext("2d"),scale=740/Math.max(img.naturalWidth,img.naturalHeight);
 const w=img.naturalWidth*scale,h=img.naturalHeight*scale;c.drawImage(img,(800-w)/2,(800-h)/2,w,h);c.getImageData(0,0,1,1);
 sc.clearRect(0,0,800,800);sc.drawImage(tmp,0,0);sourceVersion++;previews();cache.clear();original=false;sync(true);
 }catch{message("Не удалось открыть файл. Попробуй PNG, JPG, WebP или SVG.");}finally{URL.revokeObjectURL(url);}
}
$("upload").onclick=()=>$("file").click();$("file").onchange=e=>{loadFile(e.target.files[0]);e.target.value="";};
const stage=document.querySelector(".stage");stage.ondragover=e=>{e.preventDefault();stage.classList.add("over");};stage.ondragleave=()=>stage.classList.remove("over");stage.ondrop=e=>{e.preventDefault();stage.classList.remove("over");loadFile(e.dataTransfer.files[0]);};
function save(blob,ext){const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="forma-"+(modes[mode].key||["sculpt","flute","press","glass","mercury","thermal","dichroic","pearl","caustics"][mode])+"."+ext;a.click();setTimeout(()=>URL.revokeObjectURL(url),20000);}

$("png").onclick=()=>{render(art,mode,settings[mode],settings[mode].angle,false,phase,true);art.toBlob(blob=>{if(blob)save(blob,"png");paint();});};
const mime=window.MediaRecorder&&["video/mp4","video/webm;codecs=vp9","video/webm"].find(t=>MediaRecorder.isTypeSupported(t));
if(!mime||!art.captureStream){$("video").disabled=true;$("video").textContent="Видео недоступно в браузере";}
$("video").onclick=()=>{
 if(busy)return;busy=true;const m=mode,s={...settings[m]},start=performance.now();let stream,raf,stop;
 document.querySelector("main").inert=true;document.querySelector("header").inert=true;message("Готовим видео…");
 function finish(){clearTimeout(stop);cancelAnimationFrame(raf);stream?.getTracks().forEach(t=>t.stop());busy=false;document.querySelector("main").inert=false;document.querySelector("header").inert=false;paint();}
 try{render(art,m,s,s.angle,false,phase,false);stream=art.captureStream(30);const rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:8000000}),chunks=[];
 rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};rec.onstop=()=>{finish();if(chunks.length){save(new Blob(chunks,{type:rec.mimeType}),mime.includes("mp4")?"mp4":"webm");message("Видео готово");}};rec.onerror=()=>{finish();message("Запись прервалась");};
 rec.start();function frame(now){const delta=(now-start)*Math.PI/3000;render(art,m,s,s.angle,false,phase+($("motion").checked?delta*+$("speed").value/100:0),false,m===0?compose(turn([0,1,0],delta),pose):pose);raf=requestAnimationFrame(frame);}raf=requestAnimationFrame(frame);stop=setTimeout(()=>{if(rec.state==="recording")rec.stop();},6000);
 }catch{finish();message("Не удалось записать видео в этом браузере.");}
};
sync(true);

$("motion").checked=!matchMedia("(prefers-reduced-motion: reduce)").matches;
let lastLight=performance.now();
function animateLight(now){
 if(now-lastLight>=33){
  if(hasMotion(mode)&&!busy&&!original&&$("motion").checked&&!document.hidden){
   phase=(phase+Math.min(now-lastLight,100)*Math.PI/3000*+$("speed").value/100);paint();
  }
  lastLight=now;
 }
 requestAnimationFrame(animateLight);
}
requestAnimationFrame(animateLight);





for(const id of ["pattern","pitch","grain","speed","motion"])$(id).oninput=()=>{settings[mode][id]=id==="pattern"?$("pattern").selectedIndex:id==="motion"?$("motion").checked:Number($(id).value);original=false;sync();};
let previewObserver,previewEpoch=0;
function previews(){
 const epoch=++previewEpoch;
 previewObserver?.disconnect();
 const opticalTiles={0:0,4:2,5:3,7:4,8:5,6:6};
 const atlas=new Image();atlas.src="materials.webp";
 previewObserver=new IntersectionObserver(entries=>{
  for(const entry of entries){
   if(!entry.isIntersecting)continue;
   const b=entry.target,i=Number(b.dataset.mode);previewObserver.unobserve(b);
   const draw=async()=>{
    if(epoch!==previewEpoch)return;
    const j=modes[i].tile??opticalTiles[i];
    if(!sourceVersion&&j>=0&&!["pulsing-border","water"].includes(modes[i].key)){try{await atlas.decode();if(epoch===previewEpoch)b.firstChild.getContext("2d").drawImage(atlas,144*(j%7),100*Math.floor(j/7),144,100,0,0,144,100);return;}catch{}}
    if(modes[i].key)await loadLibrary();
    if(epoch===previewEpoch)drawBase(b.firstChild,i,settings[i],settings[i].angle,false,.8,true);
   };draw().catch(()=>{});
  }
 },{root:$("presets"),rootMargin:"80px"});
 for(const b of $("presets").children)previewObserver.observe(b);
}
previews();
if(shaderIds.length)$("presets").firstElementChild.click();
const pointer=$("pointer");
const cursorButtons="button:enabled,summary,input[type=range],input[type=checkbox]";
const reducedCursorMotion=matchMedia("(prefers-reduced-motion: reduce)");
let clickPulse;
function hidePointer(){
 pointer.hidden=true;
 pointer.classList.remove("over-control","pressed");
 document.documentElement.classList.remove("customPointer");
}
function trackPointer(e){
 if(e.pointerType!=="mouse"||e.target.closest("dialog,select,input[type=color],input[type=search],input[type=text]")){
  hidePointer();return;
 }
 pointer.hidden=false;
 document.documentElement.classList.add("customPointer");
 pointer.classList.toggle("over-control",!!e.target.closest(cursorButtons));
 pointer.style.transform="translate3d("+e.clientX+"px,"+e.clientY+"px,0) translate(-50%,-50%)";
}
window.addEventListener("pointermove",trackPointer);
window.addEventListener("pointerover",trackPointer);
window.addEventListener("pointerdown",e=>{
 trackPointer(e);
 if(!pointer.hidden&&e.button===0&&e.target.closest(cursorButtons)){
  pointer.classList.add("pressed");
  if(!reducedCursorMotion.matches){
   clickPulse?.cancel();
   clickPulse=pointer.firstElementChild.animate([
    {transform:"rotate(35deg) scale(1.12)"},{transform:"rotate(63deg) scale(.67)",offset:.35},{transform:"rotate(80deg) scale(1.12)"}
   ],{duration:270,easing:"ease-out"});
  }
 }
});
window.addEventListener("pointerup",()=>pointer.classList.remove("pressed"));
window.addEventListener("pointercancel",hidePointer);
document.addEventListener("pointerleave",hidePointer);
window.addEventListener("blur",hidePointer);
