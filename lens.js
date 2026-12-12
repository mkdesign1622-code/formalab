/* Adapted from the supplied Jhey liquid toggle. A native range supplies the
   continuous value; SVG composites the same knockout, goo, shadow and cover. */
const sliderLens = (() => {
  const NS = "http://www.w3.org/2000/svg";
  const width = 46, height = 28;
  const states = new WeakMap();
  let ready = false;
  function optics() {
    if (ready) return;
    const c = document.createElement("canvas");
    c.width = width * 3; c.height = height * 3;
    const ctx = c.getContext("2d"), image = ctx.createImageData(c.width, c.height);
    for (let y=0;y<c.height;y++) for (let x=0;x<c.width;x++) {
      const nx = (x+.5)/c.width*2-1, ny = (y+.5)/c.height*2-1;
      const z = Math.sqrt(Math.max(0,1-nx*nx-ny*ny));
      const i = (y*c.width+x)*4;
      image.data[i] = 128 - nx*z*118;
      image.data[i+1] = 128 - ny*z*155 + (z*z*(nx*.55+.6)-.12)*47;
      image.data[i+2] = 128;
      image.data[i+3] = 255;
    }
    ctx.putImageData(image,0,0);
    const defs = document.createElementNS(NS,"svg");
    defs.classList.add("liquid-filter-defs");
    defs.setAttribute("aria-hidden","true");
    defs.innerHTML = `<defs>
      <filter id="fl-liquid-goo" x="-25%" y="-70%" width="150%" height="240%" color-interpolation-filters="sRGB">
        <feGaussianBlur in="SourceGraphic" stdDeviation="1.25" result="soft"/>
        <feColorMatrix in="soft" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 16 -10" result="goo"/>
        <feComposite in="SourceGraphic" in2="goo" operator="atop"/>
      </filter>
      <filter id="fl-liquid-refraction" filterUnits="userSpaceOnUse" x="0" y="0" width="46" height="28" color-interpolation-filters="sRGB">
        <feImage x="0" y="0" width="46" height="28" preserveAspectRatio="none" result="normalMap" href="${c.toDataURL()}"/>
        <feDisplacementMap in="SourceGraphic" in2="normalMap" scale="24" xChannelSelector="R" yChannelSelector="G"/>
        <feGaussianBlur stdDeviation=".4"/>
      </filter>
    </defs>`;
    document.body.append(defs);
    ready = true;
  }
  function install(range,shell) {
    optics();
    const cap=document.createElement("span");
    cap.className="lens-cap";cap.setAttribute("aria-hidden","true");
    // The clipped wrapper and moving liquid track are the goo window in
    // the original switch. For a slider, it samples the local fill boundary.
    cap.innerHTML=`<span class="liquid-wrapper"><svg viewBox="0 0 46 28" class="liquid-window" preserveAspectRatio="none">
      <g filter="url(#fl-liquid-refraction)"><g class="refracted-rail"><g filter="url(#fl-liquid-goo)">
        <rect class="liquid-track-rest" y="11" height="6" rx="3"/>
        <rect class="liquid-track-fill" y="11" height="6" rx="3"/>
      </g></g></g></svg></span><span class="liquid-shadow"></span><span class="liquid-cover"><span class="light-field"></span></span>`;
    shell.append(cap);
    const state = {range,shell,cap,track:cap.querySelector(".liquid-track-rest"),fill:cap.querySelector(".liquid-track-fill")};
    let pointer,prevX=0,lastTime=0;
    function followLight(e) {
      const bounds=shell.getBoundingClientRect();
      const x=Math.min(1,Math.max(-1,(e.clientX-bounds.left)/bounds.width*2-1));
      const y=Math.min(1,Math.max(-1,(e.clientY-bounds.top)/bounds.height*2-1));
      shell.style.setProperty("--light-x",x.toFixed(3));
      shell.style.setProperty("--light-y",y.toFixed(3));
    }
    function finish() {
      pointer=undefined;delete shell.dataset.active;
      shell.style.setProperty("--delta","0");
      shell.style.setProperty("--glance","0");
    }
    range.addEventListener("pointerdown",e=>{
      if(!e.isPrimary||e.button!==0)return;
      followLight(e);
      pointer=e.pointerId; prevX=e.clientX;lastTime=e.timeStamp;
      shell.dataset.active="true";
      range.setPointerCapture(pointer);
    });
    range.addEventListener("pointermove",e=>{
      followLight(e);
      if(e.pointerId!==pointer)return;
      const v=(e.clientX-prevX)/Math.max(4,e.timeStamp-lastTime);
      shell.style.setProperty("--delta",Math.min(1,Math.abs(v)/1.8));
      shell.style.setProperty("--glance",Math.max(-1,Math.min(1,v)));
      prevX=e.clientX;lastTime=e.timeStamp;
    });
    range.addEventListener("pointerleave",()=>{
      if(pointer===undefined){
        shell.style.removeProperty("--light-x");
        shell.style.removeProperty("--light-y");
      }
    });
    for(const event of ["pointerup","pointercancel","lostpointercapture","blur"])range.addEventListener(event,finish);
    range.addEventListener("keydown",e=>{
      if(["Home","End","ArrowLeft","ArrowRight","ArrowUp","ArrowDown","PageDown","PageUp"].includes(e.key))shell.dataset.active="true";
    });
    range.addEventListener("keyup",finish);
    states.set(range,state);
    return state;
  }
  function update(range,shell,p) {
    const state = states.get(range) || install(range,shell);
    const span = Math.max(0,shell.clientWidth-width);
    if(state.span===span && state.p===p)return;
    const start=width/2-span*p;
    state.track.setAttribute("x",start);
    state.track.setAttribute("width",span);
    state.fill.setAttribute("x",start);
    state.fill.setAttribute("width",span*p);
    state.cap.style.setProperty("--travel",p);
    state.span=span;state.p=p;
  }
  function refresh() {
    for(const range of document.querySelectorAll(".rail input[type=range]")){
      const state=states.get(range);
      if(state)update(range,state.shell,state.p);
    }
  }
  window.addEventListener("resize",refresh);
  document.addEventListener("toggle",refresh,true);
  return update;
})();
