/* Each contour segment becomes a quadrilateral between the two caps of
   the extrusion. Marching squares also finds the boundaries of cut-outs. */
function makeObjects(){
 let revision=-1,edges=[],mask=null;
 function rebuild(src,version){
  const n=600,c=document.createElement("canvas");c.width=c.height=n;const ctx=c.getContext("2d");ctx.drawImage(src,0,0,n,n);const a=ctx.getImageData(0,0,n,n).data;
  edges=[];const step=800/n;
  for(let y=0;y<n-1;y++)for(let x=0;x<n-1;x++){
   const off=y*n+x,values=[off,off+1,off+n+1,off+n].map(i=>a[i*4+3]/255);
   const corners=[[0,0],[1,0],[1,1],[0,1]],hits=[];
   for(let j=0;j<4;j++){const k=(j+1)%4;if((values[j]>.5)===(values[k]>.5))continue;
    const f=(.5-values[j])/(values[k]-values[j]);hits.push([(x+.5+corners[j][0]+f*(corners[k][0]-corners[j][0]))*step-400,(y+.5+corners[j][1]+f*(corners[k][1]-corners[j][1]))*step-400]);}
   for(let j=0;j+1<hits.length;j+=2)edges.push([hits[j],hits[j+1]]);
  }
  mask=src;revision=version;
 }
 const gpuSolid=createSolidRenderer();
 function model(c,rgb,depth,rotation,finish){
  const axes=basis(rotation),[a,b,az,cx,d,cz,zx,zy,zz]=axes,z=depth*.88;
  if(gpuSolid){c.drawImage(gpuSolid(mask,edges,z,axes,finish),-430,-430,860,860);return;}
  function cap(side){c.save();c.transform(a,b,cx,d,zx*z*side,zy*z*side);c.drawImage(mask,-400,-400);c.restore();}
  const facing=zz>=0?1:-1;cap(-facing);
  const sorted=edges.slice().sort(([u],[v])=>(u[0]-v[0])*az+(u[1]-v[1])*cz);
  for(const [u,v] of sorted){
   const x1=a*u[0]+cx*u[1],y1=b*u[0]+d*u[1],x2=a*v[0]+cx*v[1],y2=b*v[0]+d*v[1];
   const k=.35+.33*Math.abs((x2-x1)/(Math.hypot(x2-x1,y2-y1)||1));
   c.fillStyle=c.strokeStyle="rgb("+rgb.map(val=>val*k)+")";c.beginPath();c.moveTo(x1-zx*z,y1-zy*z);c.lineTo(x2-zx*z,y2-zy*z);c.lineTo(x2+zx*z,y2+zy*z);c.lineTo(x1+zx*z,y1+zy*z);c.closePath();c.fill();c.stroke();
  }cap(facing);
 } return function(c,src,version,kind,rgb,amount,angle,phase,rotation,finish){
  if(version!==revision)rebuild(src,version);
  model(c,rgb,amount,rotation,finish);
 };
}
