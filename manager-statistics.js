/* Category/educator reporting, derived from scoped shared snapshots only. */
(() => {
 'use strict';
 const $=id=>document.getElementById(id),root=$('statistics-panel');
 let rows=null,cacheKey='',loading=false,sequence=0,shownPlayers=12,truncated=false,total=0,pendingFocus=null;
 const node=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
 const pct=v=>v===null?'—':new Intl.NumberFormat('fr-FR',{maximumFractionDigits:1}).format(v)+' %';
 const num=v=>new Intl.NumberFormat('fr-FR',{maximumFractionDigits:1}).format(v);
 const date=v=>new Intl.DateTimeFormat('fr-FR',{day:'numeric',month:'short'}).format(new Date(v+'T12:00:00Z'));
 const labels={project:'Projet de jeu',defence:'Animation défensive',attack:'Animation offensive',physical:'État physique',cohesion:'Cohésion',attitude:'Investissement',emotions:'Gestion émotionnelle'};
 const day=d=>new Intl.DateTimeFormat('fr-CA',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit'}).format(d);
 const today=()=>day(new Date());
 const shift=(v,n)=>{const d=new Date(v+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
 const skeleton=`<div id="report-label" aria-live="polite"></div>
 <div id="report-feedback" role="status"></div>
 <div class="stats-filters"><label>Éducateur<select id="stats-owner"><option value="">Tous les éducateurs</option></select></label><label>Catégorie<select id="stats-category"><option value="">Toutes les catégories</option></select></label><label>Période<select id="stats-range"><option value="30">30 derniers jours</option><option value="90">90 derniers jours</option><option value="season">Saison en cours</option><option value="all">Tout l’historique chargé</option><option value="custom">Dates personnalisées</option></select></label><label>Du<input id="stats-from" type="date"></label><label>Au<input id="stats-to" type="date"></label></div>
 <div id="stats-status" role="status" aria-live="polite"></div><div id="stats-body" hidden><p id="stats-invites" role="status" hidden></p><div id="stats-metrics" class="metrics stats-metrics"></div>
 <section class="card stats-category-card"><div class="card-heading"><div><h2>Équipes et éducateurs</h2><p>Sélectionnez un groupe pour consulter son bilan sur la période.</p></div><button class="text-button" id="stats-reset">Réinitialiser les filtres ×</button></div><div class="stats-table-scroll" role="region" aria-label="Synthèse par catégorie" tabindex="0"><table class="stats-table"><thead><tr><th>Éducateur / catégorie</th><th>Séances</th><th>Pointées /<br>passées</th><th>Assiduité</th><th>Bilans de<br>match</th><th>V · N · D</th><th></th></tr></thead><tbody id="stats-groups"></tbody></table></div>
 <div class="report-legend"><span>Assiduité</span><span class="positive">85 % et plus</span><span class="moderate">70 à moins de 85 %</span><span class="negative">Moins de 70 %</span><span>Gris si moins de 3 réponses</span></div></section>
 <div class="stats-chart-grid"><section class="card"><div class="card-heading"><div><h2>Séances par semaine</h2><p>Préparations partagées et séances avec un pointage enregistré.</p></div></div><div id="stats-week-chart"></div><div class="stats-legend"><span><i class="legend-prepared"></i>Séances renseignées</span><span><i class="legend-pointed"></i>Avec pointage connu</span></div></section><section class="card"><div class="card-heading"><div><h2>Présences aux séances</h2><p>Une réponse « à confirmer » reste distincte d’une absence.</p></div></div><div id="stats-attendance"></div></section></div>
 <div class="stats-chart-grid"><section class="card"><div class="card-heading"><div><h2>Thèmes des séances</h2><p>Nombre de séances préparées pour chaque thème.</p></div></div><div id="stats-themes"></div></section><section class="card"><div class="card-heading"><div><h2>Évaluations de l’équipe</h2><p>Moyennes sur 5 renseignées dans les bilans de match.</p></div></div><div id="stats-ratings"></div></section></div>
 <section class="card stats-results-card"><div class="card-heading"><div><h2>Résultats sportifs</h2><p>Seuls les matchs avec un score complet sont comptabilisés dans les résultats.</p></div></div><div id="stats-results" class="stats-results"></div></section>
 <section class="card"><div class="card-heading"><div><h2>Suivi des joueurs</h2><p>Présences pointées et statistiques saisies. « — » signifie non renseigné, pas zéro.</p></div></div><div class="stats-table-scroll" role="region" aria-label="Suivi des joueurs" tabindex="0"><table class="stats-table stats-player-table"><thead><tr><th>Joueur / catégorie</th><th>Présent / connu</th><th>Présence</th><th>Minutes<br>cumul joueur</th><th>Buts</th><th>Passes</th><th>Cartons<br>J / R</th></tr></thead><tbody id="stats-players"></tbody></table></div><button class="button" id="stats-more" hidden>Afficher davantage de joueurs ↓</button><p class="stats-footnote">Identités rapprochées par identifiant de joueur, jamais par numéro de maillot. Un même joueur suivi dans deux équipes reste présenté séparément.</p></section>
 <section class="stats-quality" id="stats-quality"></section><p class="stats-footnote">Les données proviennent des documents partagés accessibles à votre compte.</p></div>`;
 root.innerHTML=skeleton; // Static markup, no fetched content interpolated.
 const state=()=>window.cruzaManager?.context();
 const name=id=>state()?.educators.find(c=>c.id===id)?.name||'Éducateur';
 const fakeRows=()=>window.CruzaManagerDemo.documents();
 function allowedRows(){const meta=state();return (rows||[]).filter(d=>!(meta?.demo&&meta.scope==='formation')||['U13','U15','U17','U19'].includes(d.category));}
 function optionList(id,options,first){const select=$(id),previous=select.value;select.replaceChildren(new Option(first,''),...options.map(([value,label])=>new Option(label,value)));select.value=options.some(o=>o[0]===previous)?previous:'';}
 function setDates(){const range=$('stats-range').value,end=today();if(range==='custom')return;$('stats-to').value=range==='all'?'':end;let start='';if(['30','90'].includes(range))start=shift(end,1-Number(range));if(range==='season'){const year=Number(end.slice(0,4))-(Number(end.slice(5,7))<7?1:0);start=year+'-07-01';}$('stats-from').value=start;}
 function options(){const docs=allowedRows(),meta=state();
  const ids=new Set(docs.map(d=>d.owner_id));
  if(!meta.demo||meta.scope!=='formation')for(const c of meta.educators)ids.add(c.id);
  optionList('stats-owner',[...ids].map(id=>[id,name(id)]).sort((a,b)=>a[1].localeCompare(b[1],'fr')),'Tous les éducateurs');optionList('stats-category',[...new Set(docs.map(d=>d.category))].sort((a,b)=>a.localeCompare(b,'fr',{numeric:true})).map(c=>[c||'__uncategorized__',c||'Sans catégorie']),'Toutes les catégories');}
 function args(){return {owner:$('stats-owner').value,category:$('stats-category').value,from:$('stats-from').value,to:$('stats-to').value};}
 const {grade}=window.CruzaReport;
 function metric(title,value,detail,tone=''){
  const card=node('article','metric');
  card.append(node('div','',title),node('strong',tone,value),node('p','',detail));return card;
 }
 function renderMetrics(s){
  const count=s.present+s.absent;
  $('stats-metrics').replaceChildren(
   metric('Séances préparées',num(s.sessions),s.pointedSessions+' pointées sur '+s.dueSessions+' passées'),
   metric('Assiduité',pct(s.attendanceRate),num(s.present)+' présences sur '+num(count)+' réponses',grade(s.attendanceRate,count)),
   metric('Volume préparé',s.knownDurationSessions?num(Math.round(s.preparedMinutes/6)/10)+' h':'—',s.knownDurationSessions+' durées renseignées'),
   metric('Bilans de match',num(s.matches),s.scoredMatches+' avec score complet'));
 }
 function record(g){
  const box=node('div','match-record');
  if(!g.scoredMatches){box.textContent='—';return box}
  for(const [key,tone,label] of [['wins','positive','Victoires'],['draws','moderate','Nuls'],['losses','negative','Défaites']]){
   const value=node('span',tone,g[key]);value.title=label;box.append(value);
  }
  return box;
 }
 function renderGroups(groups){
  const body=$('stats-groups');body.replaceChildren();
  for(const g of groups){
   const row=node('tr'),who=node('td'),rate=node('td'),results=node('td');
   who.append(node('strong','',name(g.owner)),node('small','',g.category||'Sans catégorie'));
   rate.append(node('span','stats-rate '+grade(g.attendanceRate,g.present+g.absent),pct(g.attendanceRate)));
   results.append(record(g));
   row.append(who,node('td','',num(g.sessions)),node('td','',g.pointedSessions+' / '+g.dueSessions),rate,node('td','',num(g.matches)),results);
   const cell=node('td'),button=node('button','text-button','Voir le bilan →');
   button.setAttribute('aria-label','Explorer '+g.category+' · '+name(g.owner));
   button.onclick=()=>{
    $('stats-owner').value=g.owner;$('stats-category').value=g.category||'__uncategorized__';
    shownPlayers=12;render();window.scrollTo(0,0);
   };
   cell.append(button);row.append(cell);body.append(row);
  }
  if(!groups.length){
   const tr=node('tr'),td=node('td','empty','Aucune donnée datée pour cette sélection.');td.colSpan=7;tr.append(td);body.append(tr);
  }
 }
 function weekChart(s){const box=$('stats-week-chart');box.replaceChildren();if(!s.weeks.length){box.append(node('p','empty','Aucune séance datée sur la période.'));return;}const weeks=s.weeks.slice(-12),max=Math.max(1,...weeks.map(w=>w.sessions));const chart=node('div','stats-bars');for(const w of weeks){const col=node('div','stats-bar-column');col.append(node('span','stats-bar-value',String(w.sessions)));const track=node('div','stats-bar-track'),a=node('i','prepared'),b=node('i','pointed');a.style.height=w.sessions/max*100+'%';b.style.height=w.pointed/max*100+'%';track.append(a,b);track.title='Semaine du '+date(w.date)+' : '+w.sessions+' renseignées, '+w.pointed+' avec pointage';col.append(track,node('span','stats-bar-date',date(w.date)));chart.append(col);}box.append(chart);if(s.weeks.length>12)box.append(node('p','stats-footnote','Graphique : les 12 dernières semaines avec données. Les totaux portent sur toute la période.'));}
 function attendanceCard(s){const box=$('stats-attendance');box.replaceChildren();const big=node('div','stats-big-rate');big.append(node('strong',grade(s.attendanceRate,s.present+s.absent),pct(s.attendanceRate)),node('span','','de présences sur les réponses connues'));box.append(big);const total=s.present+s.absent+s.uncertain,bar=node('div','stats-attendance-track');bar.setAttribute('role','img');bar.setAttribute('aria-label',s.present+' présences, '+s.absent+' absences, '+s.uncertain+' à confirmer');for(const [key,label,cls] of [['present','Présences','present'],['absent','Absences','absent'],['uncertain','À confirmer','uncertain']]){const part=node('span',cls);part.style.width=(total?s[key]/total*100:0)+'%';bar.append(part);}box.append(bar);const legend=node('div','stats-attendance-legend');for(const [key,label] of [['present','Présences'],['absent','Absences'],['uncertain','À confirmer']]){const item=node('div');item.append(node('b','',num(s[key])),node('span','',label));legend.append(item);}box.append(legend,node('p','stats-footnote','Réponses connues : '+pct(s.coverage)+' des pointages inclus. Couverture des séances échues : '+pct(s.pointageCoverage)+'.'));}
 function themes(s){const box=$('stats-themes');box.replaceChildren();if(!s.themes.length){box.append(node('p','empty','Aucun thème renseigné.'));return;}const max=Math.max(...s.themes.map(t=>t.count));for(const theme of s.themes.slice(0,7)){const row=node('div','stats-theme-row'),head=node('div');head.append(node('span','',theme.name),node('strong','',theme.count+' séance'+(theme.count>1?'s':'')));const track=node('div','stats-theme-track'),fill=node('i');fill.style.width=theme.count/max*100+'%';track.append(fill);row.append(head,track);box.append(row);}box.append(node('p','stats-footnote','Une séance peut comporter plusieurs thèmes : les occurrences ne s’additionnent pas en un pourcentage de temps.'));}
 function ratings(s){const box=$('stats-ratings');box.replaceChildren();for(const r of s.ratings){const row=node('div','stats-rating-row');row.append(node('span','',labels[r.key]),node('strong',grade(r.average,r.n,true),r.average===null?'—':num(r.average)+' / 5'),node('small','',r.n+' bilan'+(r.n>1?'s':'')));box.append(row);}box.append(node('p','stats-footnote','Vert à partir de 4 sur 5, orange de 3 à moins de 4, rouge sous 3. Gris si moins de 3 bilans.'));}
 function results(s){const box=$('stats-results');box.replaceChildren();for(const [label,value,cls] of [['Victoires',s.scoredMatches?s.wins:'—','positive'],['Nuls',s.scoredMatches?s.draws:'—','moderate'],['Défaites',s.scoredMatches?s.losses:'—','negative'],['Buts marqués',s.scoredMatches?s.goalsFor:'—',''],['Buts encaissés',s.scoredMatches?s.goalsAgainst:'—',''],['Minutes joueurs',s.knownMinuteRows?num(s.playingMinutes):'—','']]){const el=node('div',cls);el.append(node('strong','',String(value)),node('span','',label));box.append(el);}box.append(node('p','stats-footnote',s.scoredMatches+' / '+s.matches+' bilans de match avec score complet. Minutes : '+s.knownMinuteRows+' lignes renseignées, '+s.missingMinuteRows+' non renseignées ; cumul des minutes individuelles, pas la durée des matchs.'));}
 function players(s){const body=$('stats-players');body.replaceChildren();for(const p of s.players.slice(0,shownPlayers)){const row=node('tr'),who=node('td');who.append(node('strong','',p.name),node('small','',(p.team||p.category)+' · '+name(p.owner_id)));row.append(who);row.append(node('td','',p.present+' / '+p.known));const rate=node('td');rate.append(node('span','stats-rate '+grade(p.rate,p.known),pct(p.rate)));if(p.known&&p.known<3)rate.append(node('small','','Peu de pointages'));row.append(rate);const mins=node('td','',p.minuteRows?num(p.minutes):'—');if(p.missingMinutes)mins.append(node('small','',p.missingMinutes+' saisie(s) manquante(s)'));row.append(mins,node('td','',p.goalRows?num(p.goals):'—'),node('td','',p.assistRows?num(p.assists):'—'),node('td','',(p.yellowRows?num(p.yellowCards):'—')+' / '+(p.redRows?num(p.redCards):'—')));body.append(row);}if(!s.players.length){const tr=node('tr'),td=node('td','empty','Aucun joueur avec identifiant dans les données partagées de cette période.');td.colSpan=7;tr.append(td);body.append(tr);}$('stats-more').hidden=s.players.length<=shownPlayers;$('stats-more').textContent='Afficher davantage de joueurs ('+Math.min(shownPlayers,s.players.length)+' / '+s.players.length+') ↓';}
 function quality(s){const box=$('stats-quality');box.replaceChildren(node('h3','','Qualité des données'));const messages=[];if(!s.dueSessions)messages.push('Aucune séance échue renseignée : impossible d’évaluer la couverture des présences.');else if(s.pointedSessions<s.dueSessions)messages.push((s.dueSessions-s.pointedSessions)+' séance(s) échue(s) sans pointage connu. Cela ne prouve pas qu’elles n’ont pas eu lieu.');if(s.uncertain)messages.push(s.uncertain+' réponse(s) « à confirmer », exclues du taux d’assiduité.');if(s.missingMinuteRows)messages.push(s.missingMinuteRows+' ligne(s) joueur sans minutes renseignées.');if(s.matches>s.scoredMatches)messages.push((s.matches-s.scoredMatches)+' bilan(s) de match sans score complet.');if(s.missingDates)messages.push(s.missingDates+' document(s) du périmètre sans date exploitable, exclus du filtre de période.');if(s.unlinkedRows)messages.push(s.unlinkedRows+' ligne(s) sans lien joueur vérifiable : non rapprochées d’une fiche individuelle.');if(truncated)messages.push('Limite : '+rows.length+' documents chargés sur '+total+'. Les indicateurs ne couvrent pas tout l’historique.');if(!messages.length)messages.push('Les champs nécessaires aux indicateurs affichés sont renseignés. Cela ne constitue pas une validation de leur exactitude sur le terrain.');for(const m of messages)box.append(node('p','',m));}
 let inviteRun=0;
 async function renderInvites(opts){
  const run=++inviteRun, box=$('stats-invites'), meta=state();
  box.hidden=true;
  if(!meta || meta.demo)return;
  try{
   const r=await window.cruzaManager.request('cruza_invite_stats',{
    period_from:opts.from||'1900-01-01',period_to:opts.to||'2100-12-31',
    coach:opts.owner||null,group_name:opts.category||null
   });
   if(run!==inviteRun||state()?.key!==meta.key||!r?.total)return;
   box.textContent='Convocations match · '+r.total+' invitations · '+r.yes+' oui · '+r.no+' non · '+r.maybe+' à confirmer · '+r.pending+' sans réponse · '+r.seats+' places proposées · '+r.rides+' demandées';
   box.hidden=false;
  }catch{if(run===inviteRun){box.textContent='Statistiques de convocations indisponibles.';box.hidden=false;}}
 }
 function render(){if(!rows)return;
  window.CruzaReport.clear();report=null;buttons();$('report-feedback').replaceChildren();$('report-label').textContent='';
  options();if(pendingFocus){if(pendingFocus.period){$('stats-range').value=pendingFocus.period;setDates()}$('stats-owner').value=pendingFocus.owner||'';$('stats-category').value=pendingFocus.category||'';pendingFocus=null;}if($('stats-from').value&&$('stats-to').value&&$('stats-from').value>$('stats-to').value){$('stats-status').textContent='La date de début doit précéder la date de fin.';$('stats-body').hidden=true;return;}$('stats-status').textContent=truncated?'Historique partiel : seuls les '+rows.length+' derniers documents autorisés sont chargés.':'';const opts=args(),docs=allowedRows(),s=CruzaManagerStats.aggregate(docs,opts),groups=CruzaManagerStats.groups(docs,opts);renderMetrics(s);renderGroups(groups);weekChart(s);attendanceCard(s);themes(s);ratings(s);results(s);players(s);quality(s);$('stats-body').hidden=false;
  renderInvites(opts);
  const meta=state(),individual=!!opts.owner;
  const scope=individual?name(opts.owner):$('scope').selectedOptions[0].text;
  const category=opts.category?$('stats-category').selectedOptions[0].text:'';
  const heading=individual?'Bilan individuel':'Bilan collectif';
  $('report-label').textContent=[heading,scope,category].filter(Boolean).join('   /   ');
  report={heading,scope,category,individual,opts,s,groups:groups.map(g=>({...g,coach:name(g.owner)})),labels,
   demo:meta.demo,club:$('club-name').textContent,logo:$('club-badge').querySelector('img')?.src,
   truncated,total,count:rows.length};
  buttons();}
 async function sync(){const meta=state();if(!meta||meta.tab!=='statistics')return;if(rows&&cacheKey===meta.key){render();return;}if(loading)return;loading=true;const run=++sequence;cacheKey=meta.key;$('stats-status').textContent='Chargement des statistiques du périmètre…';$('stats-body').hidden=true;$('stats-export').disabled=true;try{const response=meta.demo?{documents:fakeRows(),truncated:false}:await window.cruzaManager.request('club_management_statistics');if(run!==sequence||state()?.key!==meta.key)return;if(!Array.isArray(response.documents)||response.documents.some(d=>!d||typeof d.owner_id!=='string'||typeof d.category!=='string'||!['training','report'].includes(d.kind)||!d.stats||typeof d.stats!=='object'))throw Error('Les données statistiques sont incomplètes.');rows=response.documents;truncated=!!response.truncated;total=response.total_documents||rows.length;render();}catch(error){if(run===sequence)$('stats-status').textContent=error.message;}finally{if(run===sequence)loading=false;}}
 let report=null,working=false;
 function buttons(){
  for(const id of ['stats-export','stats-print','stats-pdf'])$(id).disabled=working||!report||!report.groups.length;
 }
 async function publish(print){
  if(working||!report||!report.groups.length)return;
  const current=report,feedback=$('report-feedback');
  working=true;buttons();feedback.textContent='Préparation du bilan…';
  try{
   const file=await window.CruzaReport.build(current);
   if(current!==report||state()?.tab!=='statistics')return;
   feedback.replaceChildren();
   window.CruzaReport.deliver(file,print,feedback);
  }catch(error){
   if(current===report)feedback.textContent='Création du PDF impossible. Vérifiez la connexion et réessayez.';
  }finally{working=false;buttons()}
 }
 $('stats-print').onclick=()=>publish(true);
 $('stats-pdf').onclick=()=>publish(false);
 function csv(){if(!rows)return;const groups=CruzaManagerStats.groups(allowedRows(),args()),values=[['Catégorie','Éducateur','Séances renseignées','Séances échues','Avec pointage connu','Présents','Absents','À confirmer','Taux présence (%)','Bilans de match','Scores complets','Victoires','Nuls','Défaites','Minutes joueurs connues','Lignes minutes manquantes']];for(const g of groups)values.push([g.category,name(g.owner),g.sessions,g.dueSessions,g.pointedSessions,g.present,g.absent,g.uncertain,g.attendanceRate===null?'':g.attendanceRate,g.matches,g.scoredMatches,g.wins,g.draws,g.losses,g.knownMinuteRows?g.playingMinutes:'',g.missingMinuteRows]);const quote=v=>'"'+String(typeof v==='string'&&/^[=+\-@\t\r]/.test(v)?"'"+v:v).replaceAll('"','""')+'"';const blob=new Blob(['\ufeff'+values.map(r=>r.map(quote).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=node('a');a.href=url;a.download='CRUZA-statistiques-categories.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 $('stats-range').onchange=()=>{setDates();shownPlayers=12;render();};for(const id of ['stats-owner','stats-category'])$(id).onchange=()=>{shownPlayers=12;render();};for(const id of ['stats-from','stats-to'])$(id).onchange=()=>{$('stats-range').value='custom';shownPlayers=12;render();};$('stats-more').onclick=()=>{shownPlayers+=12;render();};$('stats-export').onclick=csv;$('stats-reset').onclick=()=>{$('stats-owner').value='';$('stats-category').value='';$('stats-range').value='30';setDates();shownPlayers=12;render();};
 document.addEventListener('manager-reset',()=>{sequence++;loading=false;rows=null;pendingFocus=null;report=null;buttons();
  window.CruzaReport.clear();$('report-feedback').replaceChildren();$('report-label').textContent='';
  cacheKey='';$('stats-body').hidden=true;$('stats-status').textContent='';});
 document.addEventListener('manager-statistics-focus',event=>{pendingFocus=event.detail;shownPlayers=12;if(rows)render();});
 document.addEventListener('manager-updated',sync);setDates();sync();
})();
