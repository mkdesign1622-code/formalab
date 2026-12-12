let inspectorStamp="";
const paramNames={repetition:"Полосы",softness:"Мягкость",angle:"Направление",colorTint:"Оттенок",distortion:"Искажение",contour:"Контур",shiftRed:"Красный канал",shiftBlue:"Синий канал",size:"Размер",innerGlow:"Внутренний свет",outerGlow:"Внешний свет",contrast:"Контраст",density:"Плотность",spread:"Радиус",blur:"Размытие",frequency:"Частота",grainOverlay:"Зерно",colorHighlight:"Блики",colorShadow:"Тени",highlights:"Блики",shadows:"Тени",dispersion:"Дисперсия",noise:"Шум",mixing:"Смешивание",swirl:"Завихрение",roughness:"Шероховатость",gridNoise:"Смещение сетки",glow:"Свечение",intensity:"Интенсивность"};
function numberField(parent,title,value,lo,hi,apply){
 const row=document.createElement("label"),name=document.createElement("span"),out=document.createElement("output"),range=document.createElement("input");
 row.className="numberField";name.textContent=title;range.type="range";range.min=lo;range.max=hi;range.step=hi-lo<=4?.01:1;range.value=value;out.value=range.value;
 range.setAttribute("aria-label",title);
 range.oninput=()=>{out.value=range.value;apply(range.valueAsNumber);original=false;paint();styleRange(range)};
 row.append(name,out,range);parent.append(row);styleRange(range);
}
function refreshInspector(){
 const s=settings[mode],m=modes[mode],stamp=[mode,sourceVersion,s.preset,s.finish].join("/");
 if(inspectorStamp===stamp)return;inspectorStamp=stamp;
 const area=$("specific"),looks=$("looks");area.replaceChildren();looks.replaceChildren();
 const lib=m.key&&paperLibrary[m.key];
 let options=[];
 if(mode===0)options=["Исходный","Сталь","Бронза"];
 else if(mode===3)options=["Кристалл","Сатин","Дымчатое"];
 else if(lib?.presets.length>1)options=lib.presets.map(p=>p.name==="Default"?"Базовый":p.name);
 looks.hidden=options.length===0;
 document.querySelector(".inspector section h2").textContent=looks.hidden?"Настройки":lib?"Варианты":"Материал";
 options.forEach((name,i)=>{
  const btn=document.createElement("button"),thumb=surface(120,80);
  const sample={...s,preset:i,finish:i,params:{},gradientColors:undefined};
  drawBase(thumb,mode,sample,s.angle,false,.7,true);
  btn.append(thumb,document.createTextNode(name));
  btn.setAttribute("aria-pressed",i===(mode===0?s.finish||0:s.preset||0));
  btn.onclick=()=>{
   if(mode===0)s.finish=i;
   else {
    s.preset=i;
    if(lib){s.params={};delete s.gradientColors;inspectorStamp="";}
   }
   original=false;sync();
  };
  looks.append(btn);
 });
 if(mode===0){numberField(area,"Масштаб, %",(s.zoom||1)*100,35,135,v=>s.zoom=v/100);
  const reset=document.createElement("button");reset.textContent="Вернуть ракурс";
  reset.onclick=()=>{pose=homePose;original=false;sync();};area.append(reset);
 }
 if(!lib)return;
 const params={...lib.presets[s.preset||0].params,...s.params},mapped=new Set(Object.values(lib.uniforms).map(x=>x[0]));
 for(const [key,label,lo,hi] of parameterSpecs[m.key]||[]){
 if(!mapped.has(key)||key==="colorBack"||area.querySelector('[data-param="'+key+'"]'))continue;
 const update=v=>{(s.params??={})[key]=v;};
 if(typeof params[key]==="number"&&hi>lo){numberField(area,paramNames[key]||label,params[key],lo,hi,update);area.lastChild.dataset.param=key;}
 else if(typeof params[key]==="string"&&/^#[a-f0-9]{6}$/i.test(params[key])){const row=document.createElement("label"),pick=document.createElement("input");row.className="row";row.dataset.param=key;row.textContent=paramNames[key]||label;pick.type="color";pick.value=params[key];pick.oninput=()=>{update(pick.value);paint();};row.append(pick);area.append(row);}
 }
 if(Array.isArray(params.colors)&&m.key!=="heatmap"){const row=document.createElement("div");row.className="paletteEdit";params.colors.forEach((v,i)=>{const pick=document.createElement("input");pick.type="color";pick.setAttribute("aria-label","Цвет "+(i+1));pick.value=v.slice(0,7);pick.oninput=()=>{const colors=[...(s.params?.colors||params.colors)];colors[i]=pick.value;(s.params??={}).colors=colors;paint();};row.append(pick);});area.append(row);}
}
