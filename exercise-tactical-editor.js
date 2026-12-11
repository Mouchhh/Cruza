// Extension de présentation et de dessin des exercices personnels uniquement.
(() => {
 const baseValid=validExerciseBoard;
 const dimensionValid=value=>typeof value==='number'&&Number.isFinite(value)&&value>=.1&&value<=1000;
 validExerciseBoard=b=>baseValid(b)&&(!b.view||['full','half','area'].includes(b.view))&&(!b.surface||['grass','synthetic','indoor'].includes(b.surface))&&(!b.zoning||['none','corridors','halfspaces','thirds'].includes(b.zoning))&&(!b.drawings||Array.isArray(b.drawings)&&b.drawings.length<=200&&b.drawings.every(d=>d&&['pass','run','zone','text'].includes(d.type)&&['x','y','xx','yy'].every(k=>Number.isFinite(d[k])&&d[k]>=0&&d[k]<=100)&&(d.cones===undefined||d.type==='zone'&&[0,4,8,12,16,20,24].includes(d.cones))&&['lengthM','widthM'].every(key=>d[key]===undefined||d.type==='zone'&&dimensionValid(d[key]))&&typeof d.text==='string'&&d.text.length<=120));
 let selectedZone=null;
 const render=drawExerciseBoard;
 drawExerciseBoard=function(canvas,board,objects,previous){
  render(canvas,board,objects,previous);
  const c=canvas.getContext('2d');c.save();
  if(board.surface==='synthetic'||board.surface==='indoor'){c.fillStyle=board.surface==='indoor'?'#ad885955':'#09654b33';c.fillRect(0,0,1200,750);}
  c.strokeStyle='#ffffff65';c.lineWidth=2;c.setLineDash([9,8]);
  const cuts=board.zoning==='halfspaces'?[20,40,60,80]:board.zoning==='corridors'?[33.33,66.67]:[];
  for(const y of cuts){c.beginPath();c.moveTo(30,y*7.5);c.lineTo(1170,y*7.5);c.stroke();}
  if(board.zoning==='thirds')for(const x of [410,790]){c.beginPath();c.moveTo(x,30);c.lineTo(x,720);c.stroke();}
  let zoneNumber=0;
  for(const d of board.drawings||[]){const x=d.x*12,y=d.y*7.5,xx=d.xx*12,yy=d.yy*7.5;c.strokeStyle=c.fillStyle='#ffffff';c.lineWidth=3;c.setLineDash(d.type==='run'?[12,8]:[]);
   if(d.type==='zone'){
    zoneNumber++;
    if(board===exerciseDraft&&d===selectedZone){
     c.fillStyle='#ffe58c';for(const [hx,hy] of [[x,y],[xx,y],[xx,yy],[x,yy]])c.fillRect(hx-7,hy-7,14,14);
    }
    c.fillStyle='#e41f282b';c.fillRect(x,y,xx-x,yy-y);c.strokeRect(x,y,xx-x,yy-y);
    const corners=[[x,y],[xx,y],[xx,yy],[x,yy]],perSide=(d.cones||0)/4;
    for(let i=0;i<4;i++){
     const [a,b]=corners[i],[u,v]=corners[(i+1)%4];
     for(let j=0;j<perSide;j++)drawTrainingEquipment(c,'cone',a+(u-a)*j/perSide,b+(v-b)*j/perSide,'#ffcf52',1.45);
    }
    const dimensions=exerciseZoneDimensions(d,true);
    const portrait=canvas.dataset.portrait==='true';
    const inset=portrait?0:board.view==='half'?600:board.view==='area'?876:0;
    if(dimensions&&Math.max(x,xx)>=inset){
     const label='Zone '+zoneNumber+' · '+dimensions;
     c.save();
     c.font='700 25px Arial';c.textAlign='center';c.textBaseline='middle';
     const length=c.measureText(label).width+24;
     const mx=portrait?Math.max(20,Math.min(1180,(x+xx)/2)):Math.max(inset+length/2,Math.min(1200-length/2,(x+xx)/2));
     const my=portrait?Math.max(length/2,Math.min(750-length/2,(y+yy)/2)):Math.max(20,Math.min(730,(y+yy)/2));
     c.translate(mx,my);
     if(portrait)c.rotate(Math.PI/2);
     c.fillStyle='#102a3cf5';c.beginPath();c.roundRect(-length/2,-19,length,38,7);c.fill();
     c.fillStyle='#fff';c.fillText(label,0,0);c.restore();
    }
   }
   else if(d.type==='text'){c.font='600 22px Arial';c.fillText(d.text,x,y);}
   else {c.beginPath();c.moveTo(x,y);c.lineTo(xx,yy);c.stroke();const a=Math.atan2(yy-y,xx-x);c.setLineDash([]);c.beginPath();c.moveTo(xx-18*Math.cos(a-.45),yy-18*Math.sin(a-.45));c.lineTo(xx,yy);c.lineTo(xx-18*Math.cos(a+.45),yy-18*Math.sin(a+.45));c.stroke();}
  }c.restore();
  if(board.view&&board.view!=='full'&&canvas.dataset.portrait!=='true'){const copy=document.createElement('canvas');copy.width=canvas.width;copy.height=canvas.height;copy.getContext('2d').drawImage(canvas,0,0);c.setTransform(1,0,0,1,0,0);const start=board.view==='half'?.5:.73;c.clearRect(0,0,canvas.width,canvas.height);c.drawImage(copy,canvas.width*start,0,canvas.width*(1-start),canvas.height,0,0,canvas.width,canvas.height);}
 };
 let syncWorkshop=()=>{};
 const refresh=exerciseEditorRefresh;
 exerciseEditorRefresh=function(){
  refresh();syncWorkshop();
  if(exerciseDraft.view&&exerciseDraft.view!=='full'){
   const canvas=$('exercise-board-canvas');
   drawExerciseBoard(canvas,exerciseDraft,exerciseDraft.frames[exerciseFrame].objects,exerciseFrame?exerciseDraft.frames[exerciseFrame-1].objects:null);
   const o=exerciseDraft.frames[exerciseFrame].objects.find(o=>o.id===exerciseSelected);
   if(o){const c=canvas.getContext('2d'),start=exerciseDraft.view==='half'?.5:.73;c.save();c.setTransform(1,0,0,1,0,0);c.strokeStyle='#ffffff';c.lineWidth=3;c.setLineDash([7,5]);c.strokeRect((o.x/100-start)/(1-start)*canvas.width-35,o.y/100*canvas.height-35,70,70);c.restore();}
  }
 };
 document.addEventListener('DOMContentLoaded',()=>{
  const form=$('custom-training-form'),dialog=$('custom-training-dialog'),layout=form.querySelector('.studio-board-layout'),toolbar=form.querySelector('.studio-toolbar'),canvas=$('exercise-board-canvas');
  dialog.classList.add('tactical-exercise-workspace');
  const lines=$('exercise-lines').closest('label');lines.classList.add('exercise-lines-compact');form.querySelector(':scope>.section-heading').append(lines);

  const left=el('nav','tactical-tools');left.setAttribute('aria-label','Outils de dessin');
  const right=el('aside','tactical-options');right.append(el('h3','','Options du terrain'));
  for(const [key,label,options]of [['view','Vue du terrain',[['full','Terrain complet'],['half','Demi-terrain'],['area','Surface']]],['zoning','Découpage',[['none','Aucun'],['corridors','Couloirs'],['halfspaces','Demi-espaces'],['thirds','3 zones']]],['surface','Revêtement',[['grass','Gazon naturel'],['synthetic','Synthétique'],['indoor','Salle']]]]){
   const field=el('label','',label),select=document.createElement('select');select.id='exercise-field-'+key;for(const [v,t]of options)select.add(new Option(t,v));field.append(select);right.append(field);select.onchange=()=>{exerciseDraft[key]=select.value;exerciseEnabled=true;exerciseEditorRefresh();};
  }
  const numberField=el('label','','Afficher les numéros'),numbers=el('input');
  numbers.type='checkbox';numberField.prepend(numbers);
  const sizeLabel=$('exercise-scale').closest('label');
  sizeLabel.firstChild.textContent='Taille du joueur ou du matériel';
  $('exercise-scale').type='range';
  numbers.onchange=()=>{exerciseDraft.showNumbers=numbers.checked;exerciseEnabled=true;exerciseEditorRefresh();};
  const textField=el('label','','Texte à placer'),textInput=document.createElement('input');textInput.id='exercise-drawing-text';textInput.maxLength=120;textInput.placeholder='Votre annotation';textField.append(textInput);textField.classList.add('exercise-inline-text');textField.hidden=true;toolbar.append(textField);
  const oldInspector=form.querySelector('.studio-inspector'),inspector=el('section','studio-inspector');for(const child of [...oldInspector.children])inspector.append(child);oldInspector.remove();right.append(inspector);
  const oldPalette=form.querySelector('.studio-tools'),palette=el('section','studio-tools');for(const child of [...oldPalette.children])palette.append(child);oldPalette.remove();palette.querySelector('summary').textContent='Matériel';left.append(palette);palette.open=true;
  const equipmentActions=new Map();
  for(const [i,button] of [...palette.querySelectorAll('button')].entries()){
   const key=Object.keys(exerciseEquipment)[i];
   const icon=button.querySelector('canvas'),ctx=icon.getContext('2d'),art=document.createElement('canvas');art.width=240;art.height=240;const a=art.getContext('2d');a.translate(120,120);exerciseEquipmentArt(a,{type:key,color:({blue:'#2855a2',red:'#e41f28',keeper:'#edc641',pole:'#8655c5'}[key]||'#ffb23e')});
   const pixels=a.getImageData(0,0,240,240).data;let x0=240,y0=240,x1=0,y1=0;
   for(let y=0;y<240;y++)for(let x=0;x<240;x++)if(pixels[(y*240+x)*4+3]>40){x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);}
   const w=x1-x0+1,h=y1-y0+1,scale=Math.min(144/w,96/h);ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,160,112);ctx.drawImage(art,x0,y0,w,h,(160-w*scale)/2,(112-h*scale)/2,w*scale,h*scale);
   const labels={blue:'Bleu club',red:'Adversaire',keeper:'Joker',ball:'Ballon',goal:'Grand but',mini:'Mini-but',disc:'Coupelle',cone:'Cône',pole:'Jalon',dummy:'Mannequin',ladder:'Échelle',hurdle:'Haie',hoop:'Cerceau',bib:'Chasuble',zone:'Zone + coupelles'};button.querySelector('span').textContent=labels[key];
   equipmentActions.set(key,button.onclick);button.dataset.tool=key;button.title=key==='goal'?'Grand but mobile':exerciseEquipment[key];button.draggable=true;button.onclick=()=>choose(key);button.addEventListener('dragstart',e=>{e.dataTransfer.setData('application/x-exercise-equipment',key);e.dataTransfer.effectAllowed='copy';});
  }
  const adjustments=el('div','exercise-quick-adjustments');
  adjustments.append(numberField,sizeLabel);
  left.prepend(adjustments);
  layout.prepend(left);layout.append(right);
  let tool='select',start=null,resize=null;
  const lineButton=el('button','export exercise-equipment-button');
  lineButton.type='button';lineButton.dataset.tool='coneLine';
  const lineIcon=document.createElement('canvas');lineIcon.width=160;lineIcon.height=112;
  lineIcon.setAttribute('aria-hidden','true');
  for(const x of [37,80,123])drawTrainingEquipment(lineIcon.getContext('2d'),'cone',x,51,'#ffcf52',2.2);
  lineButton.append(lineIcon,el('span','','Ligne de coupelles'));$('exercise-palette').append(lineButton);
  lineButton.onclick=()=>choose('coneLine');
  const terrain=el('section','exercise-terrain-controls');
  terrain.append(el('strong','','Terrain'),$('exercise-field-view').closest('label'));
  const marking=el('label'),markingCheck=el('input');markingCheck.type='checkbox';
  marking.append(markingCheck,document.createTextNode(' Lignes de match'));terrain.append(marking);
  markingCheck.onchange=()=>{$('exercise-lines').checked=markingCheck.checked;$('exercise-lines').dispatchEvent(new Event('change'));};
  left.prepend(terrain);
  const props=el('div','exercise-live-properties'),hint=el('span'),count=el('select');
  const countLabel=el('label','','Coupelles sur la zone ');
  count.setAttribute('aria-label','Coupelles sur la zone');
  for(const n of [0,4,8,12,16,20,24])count.add(new Option(String(n),String(n)));
  countLabel.append(count);
  const inventory=el('span','exercise-live-inventory');
  const dimensions=el('fieldset','exercise-zone-fields');
  dimensions.append(el('legend','','Dimensions de la zone'));
  const dimensionsInputs=new Map();
  for(const [key,text] of [['lengthM','Longueur (m)'],['widthM','Largeur (m)']]){
   const label=el('label','',text),input=el('input');
   input.type='number';input.min='.1';input.max='1000';input.step='any';input.inputMode='decimal';input.placeholder='—';
   label.append(input);dimensions.append(label);dimensionsInputs.set(key,input);
   input.oninput=()=>{
    if(!selectedZone||!input.validity.valid)return;
    if(input.value==='')delete selectedZone[key];
    else selectedZone[key]=input.valueAsNumber;
    exerciseEnabled=true;exerciseEditorRefresh();
   };
  }
  props.append(hint,countLabel,dimensions,inventory);
  layout.after(props);
  count.onchange=()=>{if(selectedZone){selectedZone.cones=Number(count.value);exerciseEnabled=true;exerciseEditorRefresh();}};
  syncWorkshop=()=>{
   if(!dialog.open)return;
   if(!exerciseDraft.drawings?.includes(selectedZone))selectedZone=null;
   countLabel.hidden=dimensions.hidden=!selectedZone;
   for(const [key,input] of dimensionsInputs)if(document.activeElement!==input)input.value=selectedZone?.[key]??'';
   if(selectedZone)count.value=String(selectedZone.cones||0);
   markingCheck.checked=exerciseDraft.lines;
   hint.textContent=tool==='zone'?'Glisse pour tracer une zone.':tool==='coneLine'?'Glisse pour répartir les coupelles.':equipmentActions.has(tool)?'Clique sur le terrain pour poser le matériel.':selectedZone?'Tire un coin pour redimensionner.':'Sélectionne un joueur ou un objet sur le terrain.';
   const total=exerciseDraft.frames[exerciseFrame].objects.filter(o=>!['blue','red','keeper','zone'].includes(o.type)).length+
    (exerciseDraft.drawings||[]).reduce((sum,d)=>sum+(d.cones||0),0);
   inventory.textContent=total?total+' élément'+(total>1?'s':'')+' de matériel':'';
  };
  function coneLine(from,to,commit=false){
   const length=Math.hypot((to.x-from.x)*12,(to.y-from.y)*7.5);
   if(length<20)return [];
   const n=Math.max(2,Math.min(20,Math.round(length/45)+1));
   return Array.from({length:n},(_,i)=>({id:commit?crypto.randomUUID():'preview-'+i,type:'disc',x:from.x+(to.x-from.x)*i/(n-1),y:from.y+(to.y-from.y)*i/(n-1),label:'',color:'#ffcf52',rotation:0,scale:1}));
  }
  function choose(next){tool=next;textField.hidden=next!=='text';left.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tool===tool)));canvas.style.cursor=tool==='select'?'default':'crosshair';syncWorkshop();}
  for(const [key,icon,label]of [['select','↖','Sélection / déplacer'],['blue','●','Joueur bleu'],['red','●','Joueur rouge'],['ball','◉','Ballon'],['pass','↗','Passe'],['run','⇢','Course'],['zone','▱','Zone'],['text','T','Texte'],['delete','⌫','Supprimer la sélection']]){
   const b=el('button','',icon);const paths={select:'M5 3v17l5-6 6-2Z',blue:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18',red:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18',ball:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18 M12 8l5 4-2 5H9l-2-5Z',pass:'M4 20 20 4M9 4h11v11',run:'M4 18h3m3-4 3-3m3-3 4-4M12 4h8v8',zone:'M4 5h16v14H4Z',text:'M5 5h14M12 5v15M8 20h8',delete:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7'};
   b.innerHTML='<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[key]+'"/></svg>';
   b.type='button';b.dataset.tool=key;b.title=label;b.setAttribute('aria-label',label);b.onclick=()=>{if(key==='delete'){if(exerciseSelected)$('exercise-delete').click();else if(exerciseDraft.drawings?.length){exerciseDraft.drawings.pop();exerciseEditorRefresh();}return;}choose(key);};left.append(b);
  }choose('select');
  function placeEquipment(key,p){
   if(exerciseDraft.frames[0].objects.length>=100)return notify('100 éléments maximum.');
   equipmentActions.get(key)();
   for(const f of exerciseDraft.frames){const o=f.objects.find(o=>o.id===exerciseSelected);o.x=p.x;o.y=p.y;o.color=({blue:'#2855a2',red:'#e41f28',keeper:'#edc641',pole:'#ffd66a',mini:'#f6f1dc',ball:'#f9f4e3',bib:'#69d8f6',hurdle:'#f9edda',cone:'#ff9c45'}[key]||o.color);}
   exerciseEditorRefresh();
  }
  canvas.addEventListener('dragover',e=>{if([...e.dataTransfer.types].includes('application/x-exercise-equipment')){e.preventDefault();e.dataTransfer.dropEffect='copy';}});
  canvas.addEventListener('drop',e=>{const key=e.dataTransfer.getData('application/x-exercise-equipment');if(!equipmentActions.has(key))return;e.preventDefault();placeEquipment(key,point(e));choose('select');});
  const point=e=>{const r=canvas.getBoundingClientRect(),u=(e.clientX-r.left)/r.width*100,v=(e.clientY-r.top)/r.height*100;if(canvas.dataset.portrait==='true')return{x:Math.max(0,Math.min(100,100-v)),y:Math.max(0,Math.min(100,u))};const start=exerciseDraft.view==='half'?50:exerciseDraft.view==='area'?73:0;return{x:Math.max(0,Math.min(100,start+(e.clientX-r.left)/r.width*(100-start))),y:Math.max(0,Math.min(100,(e.clientY-r.top)/r.height*100))};};
  canvas.addEventListener('pointerdown',e=>{
   if(tool==='select'){
    const p=point(e),previous=selectedZone;
    const corner=previous&&[[previous.x,previous.y,'x','y'],[previous.xx,previous.y,'xx','y'],[previous.x,previous.yy,'x','yy'],[previous.xx,previous.yy,'xx','yy']].find(([x,y])=>Math.hypot(x-p.x,y-p.y)<3);
    if(corner){
     e.preventDefault();e.stopImmediatePropagation();exercisePlayback++;
     resize={zone:previous,backup:{...previous},x:corner[2],y:corner[3]};
     canvas.setPointerCapture(e.pointerId);return;
    }
    if(!exerciseDraft.frames[exerciseFrame].objects.some(o=>Math.hypot(o.x-p.x,o.y-p.y)<4)){
     selectedZone=(exerciseDraft.drawings||[]).findLast(d=>d.type==='zone'&&p.x>=Math.min(d.x,d.xx)&&p.x<=Math.max(d.x,d.xx)&&p.y>=Math.min(d.y,d.yy)&&p.y<=Math.max(d.y,d.yy))||null;
     exerciseEditorRefresh();
    }
    return;
   }e.preventDefault();e.stopImmediatePropagation();exercisePlayback++;const p=point(e);canvas.setPointerCapture(e.pointerId);
   if(tool!=='zone'&&equipmentActions.has(tool)){placeEquipment(tool,p);return;}
   if(tool==='text'){const text=textInput.value;if(!text.trim()){textInput.focus();return;}if(text.trim())addDrawing({...p,xx:p.x,yy:p.y,type:'text',text:text.trim().slice(0,120)});return;}
   start={...p,type:tool,...(tool==='zone'?{cones:8}:{})};
  },true);
  canvas.addEventListener('pointermove',e=>{if(resize){
   e.stopImmediatePropagation();const p=point(e);resize.zone[resize.x]=p.x;resize.zone[resize.y]=p.y;exerciseEditorRefresh();return;
  }if(!start)return;const p=point(e);if(start.type==='coneLine'){drawExerciseBoard(canvas,exerciseDraft,[...exerciseDraft.frames[exerciseFrame].objects,...coneLine(start,p)]);return;}drawExerciseBoard(canvas,{...exerciseDraft,drawings:[...(exerciseDraft.drawings||[]),{...start,xx:p.x,yy:p.y,text:''}]},exerciseDraft.frames[exerciseFrame].objects);});
  canvas.addEventListener('pointerup',e=>{if(resize){
   e.stopImmediatePropagation();
   if(Math.abs(resize.zone.x-resize.zone.xx)<2||Math.abs(resize.zone.y-resize.zone.yy)<2)Object.assign(resize.zone,resize.backup);
   resize=null;exerciseEnabled=true;exerciseEditorRefresh();return;
  }if(!start)return;e.stopImmediatePropagation();const p=point(e);
  if(start.type==='coneLine'){
   const objects=coneLine(start,p,true);start=null;
   if(exerciseDraft.frames[0].objects.length+objects.length>100){notify('100 éléments maximum.');exerciseEditorRefresh();return;}
   if(objects.length){for(const frame of exerciseDraft.frames)frame.objects.push(...structuredClone(objects));exerciseEnabled=true;}
   exerciseEditorRefresh();return;
  }
  if(start.type!=='zone'||(Math.abs(start.x-p.x)>=2&&Math.abs(start.y-p.y)>=2))addDrawing({...start,xx:p.x,yy:p.y,text:''});start=null;},true);
  canvas.addEventListener('pointercancel',()=>{if(resize)Object.assign(resize.zone,resize.backup);resize=null;start=null;exerciseEditorRefresh();});
  dialog.addEventListener('keydown',event=>{
   if(event.key!=='Escape'||tool==='select')return;
   event.preventDefault();event.stopPropagation();start=null;choose('select');exerciseEditorRefresh();
  },true);
  function addDrawing(d){exerciseDraft.drawings||=[];if(exerciseDraft.drawings.length>=200)return notify('200 tracés maximum.');exerciseDraft.drawings.push(d);if(d.type==='zone'){selectedZone=d;choose('select');}exerciseEnabled=true;exerciseEditorRefresh();}
  const clear=$('exercise-clear').onclick;$('exercise-clear').onclick=()=>{const before=exerciseDraft.frames;clear();if(before!==exerciseDraft.frames){exerciseDraft.drawings=[];exerciseEditorRefresh();}};
  const open=openCustomTrainingExercise;openCustomTrainingExercise=function(block=null){open(block);if(!dialog.open)return;form.querySelector('h2').textContent='Créer mon exercice';if(!block?.custom?.board){exerciseDraft.lines=false;$('exercise-lines').checked=false;}start=null;resize=null;selectedZone=null;choose('select');numbers.checked=exerciseDraft.showNumbers!==false;for(const key of ['view','zoning','surface'])$('exercise-field-'+key).value=exerciseDraft[key]||({view:'full',zoning:'none',surface:'grass'}[key]);exerciseEditorRefresh();};
  form.querySelector('button[type=submit]').textContent='Enregistrer l’exercice';
  const next=el('button','primary','Suivant →');next.id='exercise-studio-next';next.type='button';form.querySelector('.studio-footer').append(next);
  next.onclick=()=>$('studio-tab-sheet').click();
  const options=el('button','export','Options du terrain');options.type='button';options.classList.add('tactical-options-toggle');options.setAttribute('aria-expanded','false');toolbar.prepend(options);
  options.onclick=()=>{const expanded=dialog.classList.toggle('tactical-options-open');options.setAttribute('aria-expanded',String(expanded));};
  function fit(){const stage=form.querySelector('.studio-stage'),r=stage.getBoundingClientRect();if(!r.width||!r.height)return;const width=Math.min(r.width,r.height*1.6);canvas.style.width=width+'px';canvas.style.height=width/1.6+'px';}
  new ResizeObserver(fit).observe(layout);new ResizeObserver(fit).observe(form.querySelector('.studio-stage'));
  const updateStep=()=>{next.hidden=form.dataset.studioMode==='sheet';requestAnimationFrame(fit);};
  new MutationObserver(updateStep).observe(form,{attributes:true,attributeFilter:['data-studio-mode']});updateStep();
  dialog.addEventListener('wheel',e=>{if(e.target===canvas||e.target.closest('.studio-stage'))e.preventDefault();},{passive:false});
 });
})();
