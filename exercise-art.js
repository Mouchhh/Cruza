// Matériel vectoriel : silhouette lisible sur fond clair, terrain et exports HD.
function exerciseEquipmentArt(c,o){
 const illustrated={ball:'ball',disc:'cone',cone:'marker',mini:'goal',pole:'pole',dummy:'mannequin',ladder:'ladder',hurdle:'hurdle',hoop:'hoop',bib:'bib'};
 if(Object.hasOwn(illustrated,o.type)){
  drawTrainingEquipment(c,illustrated[o.type],0,0,o.color||'#ffcf52',2.7);
  return;
 }
 const ink='#29445d',color=o.color||'#ffab2e';
 c.save();c.lineJoin='round';c.lineCap='round';c.lineWidth=1.6;
 const path=(p,fill,stroke=ink)=>{c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.stroke();}};
 const line=(x,y,xx,yy,s=ink,w=2)=>{c.strokeStyle=s;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(xx,yy);c.stroke();};
 const ellipse=(x,y,rx,ry,fill,stroke)=>{c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.stroke();}};
 if(o.type!=='zone'){ellipse(2,30,25,5,'#102a3610');ellipse(2,29,18,3,'#102a3614');}
 if(['blue','red','keeper'].includes(o.type)){
  // Pion tactique circulaire, partagé par la palette, le terrain et les exports.
  ellipse(1,7,28,27,'#102a3630');
  const face=c.createRadialGradient(-10,-12,2,0,0,28);face.addColorStop(0,color);face.addColorStop(1,color);
  ellipse(0,0,27,27,face,'#ffffff');
  c.lineWidth=1;ellipse(0,0,23.5,23.5,null,'#ffffff50');
  c.beginPath();c.arc(0,0,20,Math.PI*1.13,Math.PI*1.65);c.strokeStyle='#ffffff65';c.lineWidth=2.5;c.stroke();
 }else if(o.type==='goal'){
  const w=55,h=37,front='#f4f8fc';
  path([[-w,h/2],[w,h/2],[w-9,-h],[-w+9,-h]],'#e1edf7aa','#718aa1');
  c.save();c.beginPath();c.moveTo(-w,h/2);c.lineTo(w,h/2);c.lineTo(w-9,-h);c.lineTo(-w+9,-h);c.closePath();c.clip();
  for(let x=-w;x<w;x+=8)line(x,-h,x,h/2,'#8ca6bb99',.8);for(let y=-h;y<h/2;y+=7)line(-w,y,w,y,'#8ca6bb99',.8);c.restore();
  for(const [x,y,xx,yy]of [[-w,h/2,-w,-h+9],[-w,-h+9,w,-h+9],[w,-h+9,w,h/2],[-w,-h+9,-w+9,-h],[w,-h+9,w-9,-h],[-w+9,-h,w-9,-h]]){line(x,y,xx,yy,'#6e859b',5.5);line(x,y,xx,yy,front,3.6);}
  line(-w,h/2,w,h/2,'#536d80',2);ellipse(-w+4,h/2+3,4,4,ink);ellipse(w-4,h/2+3,4,4,ink);
 }else if(o.type==='zone'){
  path([[-80,-55],[80,-55],[80,55],[-80,55]],color+'25',null);c.setLineDash([9,7]);c.strokeStyle=color;c.lineWidth=2;c.strokeRect(-80,-55,160,110);
 }
 c.restore();
}

function drawTrainingEquipment(ctx,type,x,y,color,scale=1){
 ctx.save();
 ctx.translate(x,y);
 ctx.scale(scale,scale);
 ctx.lineCap='round';
 ctx.lineJoin='round';
 const oval=(x,y,w,h,fill)=>{
  ctx.beginPath();ctx.ellipse(x,y,w,h,0,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();
 };
 const path=(points,fill,stroke,width=1)=>{
  ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
  if(fill){ctx.closePath();ctx.fillStyle=fill;ctx.fill();}
  if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}
 };
 const gradient=(top,bottom)=>{
  const g=ctx.createLinearGradient(-7,-8,6,7);
  g.addColorStop(0,top);g.addColorStop(1,bottom);return g;
 };
 oval(1,8,type==='goal'?14:10,2.6,'#13274236');
 if(type==='cone'){
  oval(0,4,9,4,'#a96516');oval(0,2,9,4,gradient('#fff1aa',color));
  oval(0,0,6,3,color);oval(0,-.8,2.4,1.3,'#76501f');
 }else if(type==='marker'){
  path([[-9,5],[2,2],[9,5],[1,9]],gradient('#ffd292',color),'#a4561f',.7);
  path([[-5,4],[-1,-10],[2,-10],[5,4],[0,6]],gradient('#fff2ce',color),'#b85c26',.8);
  path([[-3,-2],[3,-2],[4,1],[-4,1]],'#fff6de');
 }else if(type==='pole'){
  oval(0,7,5,2,'#263b4a');path([[0,6],[0,-11]],'#a56225','#a56225',3);
  path([[-.7,5],[-.7,-11]],null,color,1.8);
 }else if(type==='goal'){
  path([[-11,7],[-11,-5],[6,-8],[13,-4],[13,5],[-4,9]],'#b9d1df99','#638098');
  for(const yy of [-2,1,4])path([[-10,yy],[7,yy-3],[12,yy-1]],null,'#647e9577',.65);
  for(const xx of [-7,-2,3,7])path([[xx,-5],[xx,6]],null,'#647e9577',.7);
  path([[-11,7],[-11,-5],[8,-6],[8,6]],null,'#253f5a',3);
  path([[-11,6],[-11,-5],[8,-6],[8,6]],null,color,1.7);
 }else if(type==='ball'){
  oval(0,0,8,8,gradient('#fff', '#a7b9cd'));
  path([[-2,-3],[3,-3],[5,0],[2,4],[-3,2]],'#192c45');
  for(const points of [[[3,-3],[4,-6]],[[-2,-3],[-5,-6]],[[-3,2],[-7,3]],[[2,4],[3,7]],[[5,0],[7,0]]])path(points,null,'#3f566e',.85);
  oval(-3,-4,1.6,.8,'#ffffffaa');
 }else if(type==='bib'){
  path([[-8,-5],[-4,-9],[-2,-6],[2,-6],[4,-9],[8,-5],[5,-1],[5,8],[-5,8],[-5,-1]],gradient('#cbf9ff',color),'#2585a0',1);
  path([[-3,4],[3,4]],null,'#ffffffaa',1);
 }else if(type==='hoop'){
  ctx.beginPath();ctx.ellipse(0,1,10,7,-.22,0,Math.PI*2);ctx.strokeStyle='#985d24';ctx.lineWidth=3.6;ctx.stroke();
  ctx.strokeStyle=color;ctx.lineWidth=2;ctx.stroke();
 }else if(type==='hurdle'){
  path([[-11,7],[-8,4],[-8,-5],[9,-7],[9,4],[12,6]],null,'#2d4863',3);
  path([[-8,-5],[9,-7]],null,color,2);
  path([[-7,-5],[8,-7]],null,'#ffffffad',.8);
 }else if(type==='ladder'){
  path([[-10,8],[-4,-9],[3,-9],[10,8]],'#263b4a');
  for(const yy of [-8,-4,0,4,8]){
   const w=3.5+(yy+8)*.39;path([[-w,yy],[w,yy]],null,color,2);
  }
  path([[-10,8],[-4,-9]],null,'#172a43',1.8);path([[10,8],[3,-9]],null,'#172a43',1.8);
 }else if(type==='mannequin'){
  oval(0,-8,3,3,gradient('#fff0ae',color));
  path([[-6,-4],[6,-4],[5,5],[-5,5]],gradient('#fff0ae',color),'#a36d28',.8);
  path([[-3,-3],[-3,3],[3,3],[3,-3]],null,'#fff5c3',1);
  path([[0,5],[0,9],[-6,9],[6,9]],null,'#a36d28',1.5);
 }
 ctx.restore();
}
