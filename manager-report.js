// Les données restent dans le navigateur. Chargement du moteur PDF à la demande.
(() => {
 'use strict';
 const grade=(value,count,rating=false)=>{
  if(value==null||count<3)return 'neutral';
  return value>=(rating?4:85)?'positive':value>=(rating?3:70)?'moderate':'negative';
 };
 const palette={ink:'#10243e',muted:'#50637a',rule:'#d9e1eb',soft:'#f2f5f9',white:'#ffffff',
  navy:'#0e2542',blue:'#2555a4',teal:'#157a78',positive:'#087350',moderate:'#995406',negative:'#b23244',neutral:'#637287'};
 const fmt=n=>n==null?'—':n.toLocaleString('fr-FR',{maximumFractionDigits:1}).replaceAll('\u202f',' ');
 const percent=n=>n==null?'—':fmt(n)+' %';
 const date=iso=>iso.split('-').reverse().join('/');
 const clean=s=>String(s??'').normalize('NFC').replace(/[\x00-\x1f\x7f\u202f]/g,' ').replace(/\s+/g,' ').trim();
 const filename=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9]+/g,'-').slice(0,70);
 let dependencies;
 async function font(name){
  const res=await fetch('assets/manager/'+name+'.ttf');
  if(!res.ok)throw Error('font');
  const bytes=new Uint8Array(await res.arrayBuffer());
  let result='';
  for(let i=0;i<bytes.length;i+=8192)result+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(result);
 }
 function load(){
  if(!dependencies){
   const engine=window.jspdf?Promise.resolve():new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src='vendor/jspdf/jspdf-4.2.1.min.js';
    script.onload=resolve;script.onerror=reject;document.head.append(script);
   });
   dependencies=Promise.all([engine,font('InstrumentSans-420'),font('InstrumentSans-610'),font('Newsreader-480')]).catch(error=>{dependencies=null;throw error});
  }
  return dependencies;
 }
 async function crest(src){
  if(!src)return null;
  try{
   const img=new Image();img.src=src;await img.decode();
   const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
   canvas.width=canvas.height=192;
   if(src.endsWith('/club-logo.jpg')){ctx.beginPath();ctx.arc(96,96,96,0,Math.PI*2);ctx.clip()}
   const ratio=192/Math.max(img.naturalWidth,img.naturalHeight);
   const w=img.naturalWidth*ratio,h=img.naturalHeight*ratio;
   ctx.drawImage(img,(192-w)/2,(192-h)/2,w,h);
   return canvas.toDataURL('image/png');
  }catch{return null}
 }
 async function build(report){
  const [[,regular,bold,display],logo]=await Promise.all([load(),crest(report.logo)]);
  const pdf=new window.jspdf.jsPDF({unit:'mm',format:'a4',compress:true,putOnlyUsedFonts:true});
  for(const [family,style,data] of [['InstrumentSans','normal',regular],['InstrumentSans','bold',bold],['Newsreader','normal',display]]){
   const file=family+'-'+style+'.ttf';
   pdf.addFileToVFS(file,data);pdf.addFont(file,family,style);
  }
  const {s,groups,club,scope,individual,category,opts,labels}=report;
  const period=opts.from&&opts.to?'Du '+date(opts.from)+' au '+date(opts.to):
   opts.from?'Depuis le '+date(opts.from):opts.to?'Jusqu’au '+date(opts.to):'Tout l’historique disponible';
  const subject=[scope,category].filter(Boolean).join('   /   ');
  const stamp=new Date().toLocaleDateString('fr-FR',{timeZone:'Europe/Paris'});
  pdf.setProperties({title:report.heading+' · '+subject,author:club,subject:period,creator:'Cruza'});
  const fill=(x,y,w,h,tone)=>pdf.setFillColor(palette[tone]).rect(x,y,w,h,'F');
  const line=(x,y,right=194,tone='rule')=>pdf.setDrawColor(palette[tone]).setLineWidth(.25).line(x,y,right,y);
  function text(str,x,y,size=10,tone='ink',weight=false,width=178,align='left'){
   pdf.setFont(weight==='display'?'Newsreader':'InstrumentSans',weight===true?'bold':'normal').setFontSize(size).setTextColor(palette[tone]);
   let value=clean(str);
   while(pdf.getTextWidth(value)>width&&size>8){size-=.5;pdf.setFontSize(size)}
   if(pdf.getTextWidth(value)>width){
    value=value.slice(0,140);
    while(value.length&&pdf.getTextWidth(value+'…')>width)value=value.slice(0,-1);
    value+='…';
   }
   pdf.text(value,x,y,{align});
  }
  const right=(str,x,y,size=10,tone='ink',weight=false,w=50)=>text(str,x,y,size,tone,weight,w,'right');
  function head(){
   fill(16,10,13,1.3,'teal');fill(29,10,165,1.3,'navy');
   if(logo)pdf.addImage(logo,'PNG',16,15,12,12,'crest');
   const left=logo?32:16;
   text(club,left,20.5,12,'ink',true,122);
   text(report.demo?'DÉMONSTRATION   /   DONNÉES FICTIVES':'DIRECTION SPORTIVE   /   USAGE INTERNE',left,25.5,7.5,'muted',true);
   right('cruza',191,23,18,'navy',true);
   pdf.setFillColor('#e14852').circle(192.6,22.35,.8,'F');
   line(16,31);
  }
  function section(n,title,y,x=16){
   text(n,x,y,9,'teal',true);text(title,x+9,y,15,'ink','display',155);
  }
  function progress(x,y,w,ratio,tone){
   fill(x,y,w,1.7,'rule');
   if(ratio>0)fill(x,y,w*Math.min(1,ratio),1.7,tone);
  }
  function info(str,x,y,w=177){
   pdf.setFont('InstrumentSans','normal').setFontSize(9);
   for(const [i,t] of pdf.splitTextToSize(str,w).entries())text(t,x,y+i*4.3,9,'muted',false,w);
  }
  head();
  text(report.heading.toLocaleUpperCase('fr-FR'),16,40,9,'teal',true);
  text(subject,16,52,27,'ink','display',178);
  text(period,16,60,10,'muted');
  right('Édité le '+stamp,194,60,9,'muted');
  const count=s.present+s.absent;
  const highlights=[
   ['SÉANCES',fmt(s.sessions),s.pointedSessions+' pointées sur '+s.dueSessions+' passées'],
   ['ASSIDUITÉ',percent(s.attendanceRate),fmt(s.present)+' présences sur '+fmt(count),grade(s.attendanceRate,count)],
   ['VOLUME PRÉPARÉ',s.knownDurationSessions?fmt(s.preparedMinutes/60)+' h':'—',s.knownDurationSessions+' durées connues'],
   ['BILANS DE MATCH',fmt(s.matches),s.scoredMatches+' scores complets']
  ];
  fill(16,67,178,32,'soft');
  highlights.forEach(([title,value,detail,tone],i)=>{
   const x=20+44.5*i;
   if(i)fill(x-4,72,.25,22,'rule');
   text(title,x,75,8,'muted',true,38);
   text(value,x,86,19,tone||'navy',true,38);
   text(detail,x,94,8,'muted',false,37);
  });
  section('01','Résultats sportifs',113);
  const known=s.scoredMatches,diff=s.goalsFor-s.goalsAgainst;
  const results=[['Victoires',s.wins,'positive'],['Nuls',s.draws,'moderate'],['Défaites',s.losses,'negative'],['Buts marqués',s.goalsFor],['Buts encaissés',s.goalsAgainst],['Différence',diff>0?'+'+diff:diff,diff===0?'neutral':diff>0?'positive':'negative']];
  results.forEach(([title,value,color],i)=>{
   const x=16+i*30;
   text(known?value:'—',x,126,17,known&&color||'ink',true,26);
   text(title,x,132,8.5,'muted',false,27);
  });
  if(known){
   let x=16;
   for(const [,n,tone] of results.slice(0,3)){
    const width=n*178/known;if(n)fill(x,138,width,2,tone);x+=width;
   }
  }else line(16,139);
  text(known+' sur '+s.matches+' bilans avec score complet. Les scores manquants sont exclus.',16,147,8.5,'muted');
  section('02','Thèmes des séances',162);
  section('03','Évaluations de l’équipe',162,108);
  line(16,166,99);line(108,166);
  if(!s.themes.length)text('Aucun thème renseigné.',16,176,9,'muted');
  s.themes.slice(0,7).forEach((theme,i)=>{
   const y=174+i*9.2;
   text(theme.name,16,y,9.5,'ink',false,70);right(theme.count,99,y,9,'blue',true,12);
   progress(16,y+2,83,theme.count/s.themes[0].count,'blue');
  });
  s.ratings.forEach((r,i)=>{
   const y=174+i*9.2,tone=grade(r.average,r.n,true);
   text(labels[r.key],108,y,9.5,'ink',false,49);
   right(r.n+(r.n===1?' bilan':' bilans'),172,y,8,'muted',false,17);
   right(r.average==null?'—':fmt(r.average)+' / 5',194,y,9,tone,true,20);
   progress(108,y+2,86,r.average/5,tone);
  });
  info('Jusqu’à sept thèmes, par nombre de séances. Une séance peut traiter plusieurs thèmes.',16,239,82);
  info('Moyennes des appréciations saisies par les éducateurs dans les bilans de match.',108,239,85);
  fill(16,253,178,20,'soft');
  text('Assiduité',20,260,8,'ink',true);
  text('Évaluations sur 5',20,266,8,'muted');
  for(const [i,tone,pct,score] of [[0,'positive','85 % et plus','4 et plus'],[1,'moderate','70 à moins de 85 %','3 à moins de 4'],[2,'negative','Sous 70 %','Sous 3'],[3,'neutral','Moins de 3','observations']]){
   const x=64+i*32.5;
   text(pct,x,260,8,tone,true,31);text(score,x,266,8,'muted',false,31);
  }
  // Repeat column titles on each sheet and never split an educator row.
  const chunks=[];
  for(let start=0;start<groups.length;start+=16)chunks.push(groups.slice(start,start+16));
  for(const [page,list] of chunks.entries()){
   pdf.addPage();head();
   text(individual?'Suivi de l’éducateur':'Détail par équipe',16,44,21,'ink','display');
   text(subject,16,52,10,'muted',true,106);right(period,194,52,9,'muted',false,70);
   fill(16,60,178,10,'navy');
   text('Éducateur et catégorie',19,66.5,8,'white',true);
   const cols=[92,117,143,161,171,181,191];
   ['Séances','Pointées¹','Assiduité','Bilans','V','N','D'].forEach((t,i)=>right(t,cols[i],66.5,8,'white',true,22));
   let y=70;
   for(const g of list){
    text(g.coach,19,y+5,9.5,'ink',true,53);text(g.category||'Sans catégorie',19,y+10,8,'muted',false,50);
    const values=[g.sessions,g.pointedSessions+' / '+g.dueSessions,percent(g.attendanceRate),g.matches,g.wins,g.draws,g.losses];
    const tones=['ink','muted',grade(g.attendanceRate,g.present+g.absent),'ink','positive','moderate','negative'];
    values.forEach((value,i)=>right(i>=4&&!g.scoredMatches?'—':value,cols[i],y+8.5,9,tones[i],i!==1,i>=4?9:22));
    line(16,y+13);y+=13;
   }
   if(page===chunks.length-1){
    if(y>161){
     pdf.addPage();head();y=43;
     text(subject,16,y,13,'ink',true,104);right(period,194,y,9,'muted',false,70);y+=9;
    }
    text('¹ Séances avec pointage validé sur les séances passées. V, N et D désignent les victoires, nuls et défaites.',16,y+6,8,'muted');
    y+=18;
    section('04','Présences aux séances',y);
    const total=count+s.uncertain;
    const counts=[['Présences',s.present,'positive'],['Absences',s.absent,'negative'],['À confirmer',s.uncertain,'moderate']];
    let x=16;
    if(!total)line(16,y+6);
    counts.forEach(([title,n,tone],i)=>{
     const width=total?178*n/total:0;
     if(width)fill(x,y+5,width,2.2,tone);x+=width;
     text(title+'   '+fmt(n),16+i*60,y+14,9,tone,true);
    });
    text('Les réponses à confirmer sont exclues du taux d’assiduité.',16,y+21,9,'muted');
    y+=35;
    const showWeeks=individual&&s.weeks.length&&y<=164;
    if(showWeeks){
     section('05','Rythme des entraînements',y);
     const weeks=s.weeks.slice(-8),peak=Math.max(...weeks.map(w=>w.sessions));
     right('Séances par semaine · dont pointées en bleu',194,y,8,'muted',false,80);
     const step=178/weeks.length;
     weeks.forEach((week,i)=>{
      const x=16+(i+.5)*step,h=week.sessions*17/peak;
      fill(x-5,y+27-h,10,h,'rule');
      if(week.pointed)fill(x-5,y+27-17*week.pointed/peak,10,17*week.pointed/peak,'blue');
      text(week.sessions,x,y+25-h,8,'ink',true,18,'center');
      text(date(week.date).slice(0,5),x,y+32,8,'muted',false,20,'center');
     });
     line(16,y+27);
     text('Semaines identifiées par leur lundi. Jusqu’à huit semaines avec séances sur la période.',16,y+39,8,'muted');
     y+=52;
    }
    section(showWeeks?'06':'05',individual?'Préparation de l’entretien':'Points à aborder en réunion',y);
    const prompts=individual?['Points d’appui et retour de l’éducateur','Objectifs sur le terrain et hors terrain','Actions convenues et prochain point']:['Ce qui fonctionne dans les équipes','Besoins des éducateurs','Décisions, responsables et échéances'];
    const gap=(270-y)/3;
    prompts.forEach((prompt,i)=>{
     const top=y+9+i*gap;
     text(prompt,16,top,9,'muted',true);
     for(let step=7;step<=gap-6;step+=8)line(16,top+step);
    });
   }
  }
  const pages=pdf.getNumberOfPages();
  for(let page=1;page<=pages;page++){
   pdf.setPage(page);
   line(16,281);
   const source=report.truncated?'Historique partiel · '+report.count+' documents sur '+report.total:'Documents partagés dans Cruza';
   text(source+'   /   '+(report.demo?'Données fictives':'Diffusion interne'),16,287,8,report.truncated?'moderate':'muted',false,145);
   right(page+'   /   '+pages,194,287,8,'ink',true);
  }
  return {blob:pdf.output('blob'),name:'Cruza-Bilan-'+filename(individual?subject:club+'-'+subject)+'-'+(opts.to||'historique')+'.pdf'};
 }
 let url,frame,timer;
 function clear(){
  clearTimeout(timer);frame?.remove();frame=null;
  if(url)URL.revokeObjectURL(url);
  url=null;
 }
 function deliver(file,print,feedback){
  clear();
  url=URL.createObjectURL(file.blob);
  const link=document.createElement('a');link.href=url;link.download=file.name;
  link.textContent='Télécharger le bilan PDF';
  if(!print){link.click();timer=setTimeout(clear,60000);return}
  feedback.append('Si la fenêtre d’impression ne s’ouvre pas, utilisez ce lien. ',link);
  const current=document.createElement('iframe');frame=current;
  current.title='Bilan à imprimer';
  current.style.cssText='position:fixed;left:-200vw;top:0;width:800px;height:1100px;border:0';
  current.onload=()=>{
   if(frame!==current)return;
   try{current.contentWindow.focus();current.contentWindow.print()}catch{/* The PDF link stays available. */}
  };
  current.src=url;document.body.append(current);
 }
 window.CruzaReport=Object.freeze({grade,build,deliver,clear});
})();
