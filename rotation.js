// Unit quaternions compose drags in screen coordinates, even after a flip.
function turn(axis, radians) {
 const k=Math.sin(radians/2)/(Math.hypot(...axis)||1);
 return [axis[0]*k,axis[1]*k,axis[2]*k,Math.cos(radians/2)];
}
function compose([a,b,c,d],[x,y,z,w]){
 const q=[d*x+a*w+b*z-c*y,d*y-a*z+b*w+c*x,d*z+a*y-b*x+c*w,d*w-a*x-b*y-c*z];
 const n=Math.hypot(...q);return q.map(v=>v/n);
}
function basis([x,y,z,w]){
 return [1-2*(y*y+z*z),2*(x*y+z*w),2*(x*z-y*w),
  2*(x*y-z*w),1-2*(x*x+z*z),2*(y*z+x*w),
  2*(x*z+y*w),2*(y*z-x*w),1-2*(x*x+y*y)];
}
const homePose=compose(turn([1,0,0],-.19),turn([0,1,0],-.32));
let pose=homePose;
function createSolidRenderer(){
 const cv=document.createElement("canvas");cv.width=cv.height=880;
 const gl=cv.getContext("webgl",{alpha:true,antialias:true,preserveDrawingBuffer:true,premultipliedAlpha:false});
 if(!gl)return null;
 const pr=gl.createProgram();
 const shaders=[
  [gl.VERTEX_SHADER,`attribute vec3 pos,color,normal;uniform mat3 rot;uniform float thick;varying vec2 uv;varying vec3 side;varying float axial;varying vec3 norm;void main(){norm=rot*normal;axial=pos.z;vec3 v=rot*vec3(pos.xy,pos.z*thick);gl_Position=vec4(v.x/430.,-v.y/430.,-v.z/620.,1.);uv=pos.xy/800.+.5;side=color;}`],
  [gl.FRAGMENT_SHADER,`precision mediump float;uniform sampler2D img;uniform bool wall;uniform float finish;varying vec2 uv;varying vec3 side;varying vec3 norm;varying float axial;void main(){vec4 c=texture2D(img,uv);if(!wall&&c.a<.01)discard;vec3 n=normalize(norm);
 float diffuse=abs(dot(n,normalize(vec3(-.43,-.65,.63))));
 float lip=smoothstep(.78,1.,abs(axial));
 vec3 base=side*(.43+.44*diffuse)+vec3(.11)*lip;
 vec3 face=c.rgb*(.94+.06*diffuse);
 if(finish>.5){float shine=pow(abs(dot(n,normalize(vec3(-.25,-.28,.92)))),finish<1.5?8.:3.);
 vec3 tone=finish<1.5?vec3(.78,.84,.93):vec3(.96,.61,.27);
 face=mix(face,tone,.55)*(.48+.42*diffuse)+shine*.28;base=tone*(.24+.52*diffuse)+shine*.35+lip*.09;}
 gl_FragColor=wall?vec4(base,1.):vec4(face,c.a);}`]
 ];
 for(const [type,src] of shaders){const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))return null;gl.attachShader(pr,sh);}
 gl.linkProgram(pr);if(!gl.getProgramParameter(pr,gl.LINK_STATUS))return null;gl.useProgram(pr);
 const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
 for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE);
 for(const key of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,key,gl.LINEAR);
 const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);
 for(const [name,offset] of [["pos",0],["color",12],["normal",24]]){const loc=gl.getAttribLocation(pr,name);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,3,gl.FLOAT,false,36,offset);}
 const uniforms=Object.fromEntries(["rot","thick","wall","finish"].map(k=>[k,gl.getUniformLocation(pr,k)]));
 gl.enable(gl.DEPTH_TEST);gl.viewport(0,0,880,880);
 let last=null,count=0;
 return function(src,edges,depth,rotation,finish=0){
  if(last!==edges){
   const data=[],pixels=src.getContext("2d").getImageData(0,0,800,800).data;
   for(const z of [-1,1])for(const [x,y] of [[-400,-400],[400,-400],[-400,400],[-400,400],[400,-400],[400,400]])data.push(x,y,z,1,1,1,0,0,z);
   for(const [u,v] of edges){
    const x=Math.round(400+(u[0]+v[0])/2),y=Math.round(400+(u[1]+v[1])/2);
    let best=-1,alpha=-1;
    for(const dy of [-2,0,2])for(const dx of [-2,0,2]){const i=((y+dy)*800+x+dx)*4;if(pixels[i+3]>alpha){alpha=pixels[i+3];best=i;}}
    const coverage=(dx,dy)=>pixels[((y+dy)*800+x+dx)*4+3];
    let nx=coverage(-2,0)-coverage(2,0),ny=coverage(0,-2)-coverage(0,2);
    if(!nx&&!ny){nx=v[1]-u[1];ny=u[0]-v[0];}
    const len=Math.hypot(nx,ny)||1;
    const col=[0,1,2].map(j=>(.035+pixels[best+j]/255*.965));
    for(const [p,z] of [[u,-1],[v,-1],[u,1],[u,1],[v,-1],[v,1]])data.push(...p,z,...col,nx/len,ny/len,0);
   }
   gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);count=data.length/9;
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);last=edges;
  }
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.uniformMatrix3fv(uniforms.rot,false,rotation);gl.uniform1f(uniforms.thick,depth);gl.uniform1f(uniforms.finish,finish);
  gl.uniform1i(uniforms.wall,0);gl.drawArrays(gl.TRIANGLES,0,12);
  if(depth>0){gl.uniform1i(uniforms.wall,1);gl.drawArrays(gl.TRIANGLES,12,count-12);}
  return cv;
 };
}
