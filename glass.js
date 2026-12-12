function styleRange(range){
  const progress=(range.valueAsNumber-Number(range.min))/(Number(range.max)-Number(range.min));
  range.style.setProperty("--fill",100*progress+"%");
  let shell=range.parentElement;
  if(!shell)return;
  if(!shell.classList.contains("rail")){
    shell=document.createElement("span");shell.className="rail";
    range.before(shell);shell.append(range);

  }
  shell.style.setProperty("--p",progress);
  sliderLens(range,shell,progress);
  const out=document.getElementById(range.id+"Reading");
  if(out)out.value=range.value+(range.id==="pitch"?"":"%");
}
document.addEventListener("DOMContentLoaded",()=>{

  for(const id of ["pitch","grain","speed"]){
    const range=document.getElementById(id),out=document.createElement("output");
    out.id=id+"Reading";out.htmlFor=id;(range.closest(".rail")||range).before(out);
  }
  document.querySelectorAll('.inspector section input[type=range]').forEach(styleRange);
  document.addEventListener("input",e=>{if(e.target.matches(".inspector section input[type=range]"))styleRange(e.target)});



});
