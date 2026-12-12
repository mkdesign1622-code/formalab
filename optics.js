/* A texture encodes bevel normals, interior distance and coverage. All four
   optical materials use the same silhouette and a periodic lighting rig. */
function createOptics() {
 const canvas=document.createElement("canvas");
 const gl=canvas.getContext("webgl",{alpha:true,premultipliedAlpha:false,preserveDrawingBuffer:true,antialias:false});
 if(!gl)return null;
 const vs="attribute vec2 point;varying vec2 uv;void main(){uv=vec2(point.x,-point.y)*.5+.5;gl_Position=vec4(point,0.,1.);}";
 const fs=`precision highp float;
 varying vec2 uv;
 uniform sampler2D profile, image;
 uniform float finish, material, depth, angle, phase;
 uniform vec3 tint, lowColor, highColor;
 vec3 room(vec3 r){
   float k=r.y+.36*sin(3.4*r.x+1.6*r.z)+.18*r.x;
   float strip=smoothstep(-.38,-.13,k)*(1.-smoothstep(.08,.31,k));
   float window=smoothstep(.22,.67,r.x-r.y*.57);
   return vec3(.035,.045,.080)+strip*vec3(.68,.74,.82)+window*.42+
     vec3(1.,.62,.31)*exp(-9.*abs(k+.58));
 }
 void main(){
  vec4 f=texture2D(profile,uv),src=texture2D(image,uv);
  if(f.a<.004){gl_FragColor=vec4(0.);return;}
  vec2 p=uv*2.-1.;float a=angle+.52*sin(phase);
  float lum=dot(src.rgb,vec3(.2126,.7152,.0722));
  float bend=sin(4.2*p.y+2.7*p.x+.8*cos(phase));
  vec2 grad=(f.rg*2.-1.)*(.25+sqrt(depth)*.94);
  vec3 n=normalize(vec3(grad+p*.27+vec2(.24*bend,.20*cos(5.*p.x+sin(phase))),.77));
  vec3 r=reflect(normalize(vec3(.18*p,-1.)),n);
  r.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*r.xz;
  vec3 env=room(r);float edge=pow(1.-abs(n.z),1.6);
  float field=.5+.5*sin(p.x*4.+p.y*2.+3.9*f.b+1.6*r.x+1.9*sin(phase)+lum);
  vec3 col;
  if(material<.5){
   vec3 dispersion=vec3(room(normalize(r+vec3(.12*depth,0.,0.))).r,env.g,room(normalize(r-vec3(.14*depth,.03,0.))).b);
   vec2 flow=vec2(sin(p.y*4.+sin(phase)),cos(p.x*3.+cos(phase)));
   vec2 offset=(n.xy*.8+flow*.2)*(.002+.023*depth)*f.b;
   vec3 through=vec3(texture2D(image,uv+offset*1.14).r,texture2D(image,uv+offset).g,texture2D(image,uv+offset*.83).b);
   float rim=pow(1.-abs(n.z),2.3);
   col=mix(through*.36+tint*(.17+.20*field),dispersion,.36+.48*rim)+.13*edge;
   vec3 frost=mix(vec3(.30,.39,.45),tint,.21)+.36*room(n)+.20*rim;
   vec3 smoked=mix(vec3(.045,.037,.053),tint,.085)+dispersion*(.24+.50*rim)+vec3(.32,.23,.18)*pow(field,4.);
   if(finish>.5)col=finish<1.5?frost:smoked;
  }else if(material<1.5){
   col=env*(.78+.22*tint)+.12*tint*field+edge*.20;
  }else if(material<2.5){
   vec2 dir=vec2(cos(a+.25*sin(phase)),sin(a+.25*sin(phase)));
   vec2 curl=p+.29*depth*vec2(sin(p.y*3.+phase),cos(p.x*3.-phase));
   float heat=clamp(.5+.69*dot(curl,dir)+.32*(f.b-.5)+.16*depth*sin(phase+2.*p.y),0.,1.);
   col=mix(lowColor,highColor,smoothstep(.04,.96,heat));
  }else if(material<3.5){
   vec3 bands=.5+.5*cos(6.283*(vec3(.03,.37,.69)+dot(r,vec3(.48,.33,.13))+.23*f.b+depth*field));
   col=(bands*.68+tint*.16)*(.65+.4*env)+edge*.18;
  }else if(material<4.5){
   vec3 pearl=.70+.20*cos(vec3(.3,2.1,4.2)+4.*dot(n,r)+phase+depth*3.*p.y);
   col=mix(pearl,tint,.22)*(.65+.32*env)+.14*edge;
  }else if(material<5.5){
   vec2 wave=p*3.+vec2(sin(phase+p.y*3.+a),cos(phase-p.x*2.));
   float focus=exp(-abs(sin(wave.x+wave.y)+.65*cos(wave.y*1.9))*mix(2.,9.,depth));
   col=tint*(.31+.52*field)+vec3(.72,.86,1.)*.60*focus;
  }else{
   float ridge=.5+.5*cos((p.x+.035*sin(phase+a))*mix(96.,25.,depth));
   col=mix(src.rgb*.48+tint*.26,tint*.55+.39,smoothstep(.12,.98,ridge));
  }
  gl_FragColor=vec4(clamp(material==2.?col:col*(.83+.17*lum),0.,1.),src.a);
 }`;
 const program=gl.createProgram();
 for(const [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
  const shader=gl.createShader(type);gl.shaderSource(shader,src);gl.compileShader(shader);
  if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))return null;gl.attachShader(program,shader);
 }
 gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))return null;
 gl.useProgram(program);
 const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
 const pos=gl.getAttribLocation(program,"point");gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0);
 const uni=Object.fromEntries(["finish","profile","image","material","depth","angle","phase","tint","lowColor","highColor"].map(k=>[k,gl.getUniformLocation(program,k)]));
 const textures=[gl.createTexture(),gl.createTexture()];
 function bind(unit){gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,textures[unit]);}
 textures.forEach((t,i)=>{bind(i);for(const key of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,key,gl.LINEAR);for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE);});
 gl.uniform1i(uni.profile,0);gl.uniform1i(uni.image,1);
 let version=-1;
 function bake(source,revision){
  const n=source.width,data=source.getContext("2d").getImageData(0,0,n,n),d=new Float32Array(n*n);
  for(let i=0;i<d.length;i++)d[i]=data.data[i*4+3]>100?n:0;
  for(let i=n+1;i<d.length-n-1;i++)d[i]=Math.min(d[i],d[i-n]+1,d[i-1]+1,d[i-n-1]+1.414,d[i-n+1]+1.414);
  for(let i=d.length-n-2;i>n;i--)d[i]=Math.min(d[i],d[i+n]+1,d[i+1]+1,d[i+n+1]+1.414,d[i+n-1]+1.414);
  const relief=new Float32Array(d.length);for(let i=0;i<d.length;i++)relief[i]=Math.sqrt(1-Math.exp(-d[i]/30));
    // Smooth the distance field before taking its slope; diagonal artwork
  // otherwise reflects the pixel staircase along its entire bevel.
  const blur=new Float32Array(d.length);
  for(let pass=0;pass<4;pass++){
   for(let i=2;i<d.length-2;i++)blur[i]=(relief[i-2]+4*relief[i-1]+6*relief[i]+4*relief[i+1]+relief[i+2])/16;
   for(let i=2*n;i<d.length-2*n;i++)relief[i]=(blur[i-2*n]+4*blur[i-n]+6*blur[i]+4*blur[i+n]+blur[i+2*n])/16;
  }
  const map=new Uint8Array(d.length*4);
  for(let i=n+2;i<d.length-n-2;i++){const k=i*4;
   map[k]=128+127*Math.tanh((relief[i-2]-relief[i+2])*14);
   map[k+1]=128+127*Math.tanh((relief[i-2*n]-relief[i+2*n])*14);
   map[k+2]=relief[i]*255;map[k+3]=data.data[k+3];
  }
  bind(0);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,n,n,0,gl.RGBA,gl.UNSIGNED_BYTE,map);
  bind(1);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,n,n,0,gl.RGBA,gl.UNSIGNED_BYTE,data.data);version=revision;
 }
 return function(source,revision,mode,amount,angle,phase,color,size,low,high,finish=0){
  if(version!==revision)bake(source,revision);
  if(canvas.width!==size||canvas.height!==size){canvas.width=canvas.height=size;}
  gl.uniform1f(uni.finish,finish);gl.uniform3f(uni.lowColor,...low.map(v=>v/255));gl.uniform3f(uni.highColor,...high.map(v=>v/255));gl.viewport(0,0,size,size);gl.uniform1f(uni.material,mode);gl.uniform1f(uni.depth,amount/100);gl.uniform1f(uni.angle,angle*Math.PI/90);gl.uniform1f(uni.phase,phase);gl.uniform3f(uni.tint,...color.map(x=>x/255));gl.drawArrays(gl.TRIANGLE_STRIP,0,4);return canvas;
 };
}


