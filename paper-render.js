function makePaperRenderer(){
 const canvas=document.createElement("canvas"),gl=canvas.getContext("webgl2",{alpha:true,preserveDrawingBuffer:true,premultipliedAlpha:true});
 if(!gl)return null;
 const programs=new Map(),swatch=document.createElement("canvas").getContext("2d");
 function shader(type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
 const vert=shader(gl.VERTEX_SHADER,paperVertex),buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
 function program(key){if(programs.has(key))return programs.get(key);
 const p=gl.createProgram();gl.attachShader(p,vert);gl.attachShader(p,shader(gl.FRAGMENT_SHADER,paperLibrary[key].shader));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
 const uniforms=[];for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){const u=gl.getActiveUniform(p,i);uniforms.push({name:u.name.replace("[0]",""),type:u.type,loc:gl.getUniformLocation(p,u.name)});}const result={p,uniforms};programs.set(key,result);return result;}
 function upload(unit,img,repeat=false){gl.activeTexture(gl.TEXTURE0+unit);const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);gl.generateMipmap(gl.TEXTURE_2D);for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,repeat?gl.REPEAT:gl.CLAMP_TO_EDGE);return t;}
 const random=new ImageData(128,128);for(let i=0;i<random.data.length;i++)random.data[i]=i%4===3?255:Math.random()*255;upload(1,random,true);
 let last=-1,textures=[];
 const colors=new Map();function rgba(v){if(colors.has(v))return colors.get(v);swatch.clearRect(0,0,1,1);swatch.fillStyle=v||"#fff";swatch.fillRect(0,0,1,1);const c=Array.from(swatch.getImageData(0,0,1,1).data,x=>x/255);colors.set(v,c);return c;}
 return function(key,src,revision,s,phase,size,angle){
 if(last!==revision){textures.forEach(t=>gl.deleteTexture(t));const pixels=src.getContext("2d").getImageData(0,0,800,800),heat=new ImageData(800,800),metal=new ImageData(800,800),d=new Float32Array(640000);
 for(let i=0;i<d.length;i++)d[i]=pixels.data[i*4+3]>100?800:0;
 for(let i=801;i<639199;i++)d[i]=Math.min(d[i],d[i-1]+1,d[i-800]+1,d[i-801]+1.414,d[i-799]+1.414);
 for(let i=639198;i>=801;i--)d[i]=Math.min(d[i],d[i+1]+1,d[i+800]+1,d[i+801]+1.414,d[i+799]+1.414);
 for(let i=0;i<d.length;i++){const j=i*4,a=pixels.data[j+3],v=Math.exp(-d[i]/24);heat.data.set([a,255*v,255*Math.exp(-d[i]/5),a],j);metal.data.set([255*(1-v),a,0,255],j);}
 textures=[upload(0,src),upload(2,heat),upload(3,metal)];last=revision;}
 if(canvas.width!==size||canvas.height!==size){canvas.width=canvas.height=size;}
 const {p,uniforms}=program(key),entry=paperLibrary[key],params={...entry.presets[s.preset||0].params,...s.params};
 gl.useProgram(p);gl.viewport(0,0,size,size);
 const palette=key==="heatmap"?(s.gradientColors||params.colors):params.colors;
 const vals={u_resolution:[size,size],u_pixelRatio:size/600,u_imageAspectRatio:1,u_edgeField:2,u_time:phase*2*(params.speed??1)+2,u_fit:1,u_originX:.5,u_originY:.5,u_scale:key==="heatmap"?.57143:1,u_isImage:1,u_colors:palette?.map(rgba).flat(),u_colorsCount:palette?.length,u_rotation:(params.rotation||0)+angle,u_angle:(params.angle||0)+angle,u_image:key==="heatmap"?2:key==="liquid-metal"?3:0,u_noiseTexture:1};
 if(key==="heatmap")vals.u_innerGlow=params.innerGlow??.5;
 for(const {name,type,loc} of uniforms){const [field,lookup]=entry.uniforms[name]||[];let v=vals[name]??params[field]??0;if(lookup&&vals[name]==null)v=lookup[v]??0;
 if(type===gl.FLOAT_VEC4){if(typeof v==="string")v=rgba(v);gl.uniform4fv(loc,Array.isArray(v)?v:[0,0,0,1]);}
 else if(type===gl.FLOAT_VEC2)gl.uniform2fv(loc,Array.isArray(v)?v:[0,0]);else if(type===gl.FLOAT)gl.uniform1f(loc,Number(v)||0);else gl.uniform1i(loc,Number(v)||0);}
 gl.drawArrays(gl.TRIANGLE_STRIP,0,4);return canvas;
 };
}
