/* The inspector owns the picker so the canvas stays visible and interactive. */
document.addEventListener("DOMContentLoaded", () => {
  const inspector = document.querySelector(".inspector");
  const panel = document.createElement("dialog");
  panel.className = "picker";
  panel.setAttribute("aria-labelledby", "pickTitle");
  panel.innerHTML = `
    <header><h2 id="pickTitle">Цвет материала</h2><button type="button" class="dismiss" aria-label="Закрыть палитру">×</button></header>
    <div class="color-map">
      <div class="color-wheel" tabindex="0" role="group" aria-label="Цветовой круг. Влево и вправо — цвет, вверх и вниз — насыщенность"><i></i></div>
      <label class="lightness"><input type="range" min="0" max="100" step="1" aria-label="Яркость"><i></i></label>
    </div>
    <label class="hexRow"><span>HEX</span><input maxlength="7" autocomplete="off" spellcheck="false" aria-label="HEX"></label>
    <button class="done" type="button">Готово</button>`;
  inspector.prepend(panel);
  const wheel = panel.querySelector(".color-wheel");
  const level = panel.querySelector(".lightness input");
  const hex = panel.querySelector(".hexRow input");
  let source = null, hue = 0, saturation = 1, brightness = 1;

  function read(color) {
    const [r, g, b] = color.match(/[0-9a-f]{2}/gi).map(x => parseInt(x, 16) / 255);
    brightness = Math.max(r, g, b);
    const delta = brightness - Math.min(r, g, b);
    saturation = brightness ? delta / brightness : 0;
    if (delta) hue = ((brightness === r ? (g-b)/delta : brightness === g ? (b-r)/delta+2 : (r-g)/delta+4)*60+360)%360;
  }
  function display() {
    const angle = hue * Math.PI / 180;
    wheel.style.setProperty("--x", (50 + 50 * saturation * Math.sin(angle)) + "%");
    wheel.style.setProperty("--y", (50 - 50 * saturation * Math.cos(angle)) + "%");
    wheel.style.setProperty("--shade", 1-brightness);
    level.value = Math.round(100 * brightness);
    panel.style.setProperty("--level", brightness);
    panel.style.setProperty("--light", "hsl("+hue+" 100% "+(100-50*saturation)+"%)");
    panel.style.setProperty("--picked", source.value);
    hex.value = source.value.toUpperCase();
  }
  function showProcessed(){
    const compare=document.getElementById("original");
    if (compare.getAttribute("aria-pressed")==="true") compare.click();
  }
  function write() {
    showProcessed();
    const channel = n => {
      const k = (n + hue/60) % 6;
      return Math.round(255*brightness*(1-saturation*Math.max(0, Math.min(k, 4-k, 1)))).toString(16).padStart(2,"0");
    };
    source.value = "#" + channel(5) + channel(3) + channel(1);
    source.dispatchEvent(new Event("input", {bubbles:true}));
    display();
  }
  function close(restoreFocus) {
    if (!source) return;
    const input = source;
    source = null;
    panel.close();
    inspector.classList.remove("picking");
    if (input.isConnected) {
      input.dispatchEvent(new Event("change", {bubbles:true}));
      if (restoreFocus) input.focus({preventScroll:true});
    }
  }
  document.addEventListener("click", event => {
    const input = event.target;
    if (!input.matches('input[type=color]')) return;
    event.preventDefault();
    if (source && source !== input) close(false);
    showProcessed();
    source = input;
    panel.querySelector("h2").textContent = input.getAttribute("aria-label") || input.closest("label")?.textContent.trim() || "Цвет";
    read(input.value);
    inspector.classList.add("picking");
    panel.show();
    inspector.scrollTop = 0;
    display();
    wheel.focus({preventScroll:true});
    if (matchMedia("(max-width:860px)").matches) document.querySelector(".bench").scrollIntoView({block:"start"});
  });
  new MutationObserver(() => {
    if (source && !source.isConnected) close(false);
  }).observe(document.getElementById("specific"), {childList:true});
  document.getElementById("presets").addEventListener("click", event => {
    if (event.target.closest("button")) close(false);
  }, true);
  function point(event) {
    const rect = wheel.getBoundingClientRect();
    const x = 2*(event.clientX-rect.left)/rect.width - 1;
    const y = 2*(event.clientY-rect.top)/rect.height - 1;
    saturation = Math.min(1, Math.hypot(x,y));
    if (saturation > .001) hue = (Math.atan2(x,-y)*180/Math.PI + 360)%360;
    write();
  }
  wheel.onpointerdown = e => { if (!e.isPrimary || e.button !== 0) return; wheel.setPointerCapture(e.pointerId); point(e); };
  wheel.onpointermove = e => { if (wheel.hasPointerCapture(e.pointerId)) point(e); };
  wheel.onkeydown = e => {
    if (!e.key.startsWith("Arrow")) return;
    e.preventDefault();
    const step = e.shiftKey ? 10 : 1;
    if (e.key==="ArrowLeft") hue = (hue+360-step)%360;
    if (e.key==="ArrowRight") hue = (hue+step)%360;
    if (e.key==="ArrowUp") saturation = Math.min(1,saturation+step/100);
    if (e.key==="ArrowDown") saturation = Math.max(0,saturation-step/100);
    write();
  };
  level.oninput = () => {brightness = level.valueAsNumber/100; write();};
  hex.oninput = () => {if (/^#?[0-9a-f]{6}$/i.test(hex.value)) {read(hex.value); write();}};
  hex.onblur = () => {if(source) hex.value=source.value.toUpperCase();};
  panel.querySelectorAll("button").forEach(button => button.onclick = () => close(true));
  document.addEventListener("keydown", e => {
    if (source && (e.key==="Escape" || (e.key==="Enter" && e.target===hex))) {e.preventDefault();close(true);}
  });
});
