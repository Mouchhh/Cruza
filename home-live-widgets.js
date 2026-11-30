// Read-only dashboard: canonical agenda, validated reports and recorded attendance.
function homeWidgetsSnapshot(){
 const now=playerStatsNow(),month=now.day.slice(0,7),previous=agendaCalendarMonth(month,-1);
 const monthly=[...playerMonthlySnapshot(month).values()];
 const entries=monthly.flatMap(p=>p.season.entries.filter(e=>e.kind==='training').map(e=>({...e,playerId:p.player.id})));
 const events=agendaCalendarAllEvents({from:agendaCalendarAdd(now.day,-60),to:agendaCalendarAdd(now.day,90)}).filter(e=>['training','match'].includes(e.kind)&&playerStatsInSeason(e.date,playerStatsSeason(now.day))&&(!e.session||playerStatsOwns(e.session)));
 const elapsed=e=>e.date<now.day||e.date===now.day&&!!e.time&&e.time<=now.time;
 const keys=[...new Set(events.filter(e=>e.kind==='training'&&elapsed(e)).map(e=>e.date+'T'+(e.time||'')))].sort().slice(-3);
 const recent=entries.filter(e=>keys.includes(e.date+'T'+e.time));
 const rate=rows=>{const known=rows.filter(e=>['present','absent'].includes(e.status));return known.length?Math.round(100*known.filter(e=>e.status==='present').length/known.length):null;};
 const currentRate=rate(entries.filter(e=>e.date.startsWith(month))),oldRate=rate(entries.filter(e=>e.date.startsWith(previous)));
 const reports=playerStatsUniqueEvents(reportLibrary.filter(r=>reportValid(r)&&playerStatsOwns(r)&&r.eventType!=='training'&&documentCompletionIsCompleted('report',r)&&elapsed({date:r.info.date,time:r.info.time})&&playerStatsInSeason(r.info.date,playerStatsSeason(now.day)))).sort((a,b)=>(b.info.date+b.info.time).localeCompare(a.info.date+a.info.time));
 const scored=reports.filter(r=>/^\d+$/.test(String(r.info.goalsFor))&&/^\d+$/.test(String(r.info.goalsAgainst))).slice(0,5);
 const form=scored.map(r=>Number(r.info.goalsFor)>Number(r.info.goalsAgainst)?'V':Number(r.info.goalsFor)===Number(r.info.goalsAgainst)?'N':'D');
 const upcoming=kind=>events.filter(e=>e.kind===kind&&!elapsed(e)).sort((a,b)=>(a.date+(a.time||'')).localeCompare(b.date+(b.time||'')))[0]||null;
 return {now,rate:rate(recent),active:new Set(recent.filter(e=>e.status==='present').map(e=>e.playerId)).size,sessions:keys.length,unknown:Math.max(0,keys.length*monthly.length-recent.filter(e=>['present','absent'].includes(e.status)).length),delta:currentRate!==null&&oldRate!==null?currentRate-oldRate:null,scored,form,points:form.reduce((n,v)=>n+(v==='V'?3:v==='N'?1:0),0),match:upcoming('match'),training:typeof trainingAgendaNext==='function'?trainingAgendaNext():upcoming('training'),recommendation:reports[0]?.plan?.priority||reports[0]?.plan?.sessionObjective||''};
}
const homeFormValues=form=>(Array.isArray(form)?form:[]).filter(v=>['V','N','D'].includes(v)).slice(0,5);
const homeFormPoints=form=>form.reduce((n,v)=>n+(v==='V'?3:v==='N'?1:0),0);
function homeSportcoricoTable(){return typeof homeSportcoricoData!=='undefined'&&homeSportcoricoData&&homeSportcoricoData.sourceURL===homeSportcoricoSourceURL()?homeSportcoricoData:null;}
// The opponent's table row: by Sportcorico id, otherwise a single row whose name contains every word of the fixture's name.
function homeOpponentRow(table,fixture){
 if(!table||!fixture)return null;
 if(Number.isInteger(fixture.opponentId))return table.rows.find(r=>r.team_id===fixture.opponentId&&r.team_id!==table.teamId)||null;
 const words=name=>String(name||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').split(/[^a-z0-9]+/).filter(w=>w&&!/^(u\d{2}|\d+|fc|us|as|es|sc)$/.test(w));
 const wanted=words(fixture.opponent);if(!wanted.length)return null;
 const found=table.rows.filter(r=>r.team_id!==table.teamId&&wanted.every(w=>words(r.team).includes(w)));
 return found.length===1?found[0]:null;
}
function renderHomeWidgets(){
 const root=$('home-live-widgets');if(!root)return;const s=homeWidgetsSnapshot();root.replaceChildren();
 const card=(title,kind)=>{const node=el('article','home-live-card '+kind);node.append(el('h2','',title));root.append(node);return node;};
 const ranking=card('Classement · Sportcorico','home-live-ranking');
 renderHomeSportcorico(ranking);
 const sc=!s.form.length&&window.sportcoricoSync?window.sportcoricoSync.form(typeof homeSportcoricoData!=='undefined'?homeSportcoricoData:null):null;if(sc){s.form=sc.form;s.points=sc.points;}
 // Without the match list (hourly club snapshot), the table still carries each team's form: use ours, then the next opponent's.
 const table=homeSportcoricoTable(),own=table?.rows.find(r=>r.team_id===table.teamId),tableForm=!s.form.length&&!sc&&!!own&&homeFormValues(own.form).length;
 if(tableForm){s.form=homeFormValues(own.form).reverse();s.points=homeFormPoints(s.form);}
 const form=card('Forme · 5 derniers matchs','home-live-form');form.append(el('strong','home-live-value',s.form.length?s.points+' pts / '+s.form.length*3:'Aucun résultat validé'));
 const circles=el('div','home-live-results');s.form.slice().reverse().forEach(v=>{const circle=el('span','home-live-result result-'+v,v);circle.title={V:'Victoire',N:'Match nul',D:'Défaite'}[v];circles.append(circle);});form.append(circles);
 const last=s.scored[0];form.append(el('p','',last?'Dernier match : '+last.info.goalsFor+' – '+last.info.goalsAgainst+' · '+last.info.opponent:sc?'Dernier match : '+sc.last.goalsFor+' – '+sc.last.goalsAgainst+' · '+sc.last.opponent:tableForm?'Forme du moment selon Sportcorico.':'Les résultats apparaîtront après validation des bilans.'));
 const label=e=>homeDayLabel(e.date,s.now.day)+(e.time?' · '+e.time:'')+' · '+e.title;
 form.append(el('p','home-live-caption',s.match?'Prochain rendez-vous : '+label(s.match):'Aucun prochain match planifié'));
 const rival=s.match&&homeOpponentRow(table,s.match.fff);
 if(rival){const box=el('div','home-live-opponent'),values=homeFormValues(rival.form),dots=el('div','home-live-results');
  for(const v of values){const dot=el('span','home-live-result result-'+v,v);dot.title={V:'Victoire',N:'Match nul',D:'Défaite'}[v];dots.append(dot);}
  box.append(el('h3','','Forme de l’adversaire · '+rival.team),el('p','home-live-caption',rival.rank+(rival.rank===1?'er':'e')+' · '+rival.points+' pts'+(values.length?' · '+homeFormPoints(values)+' pts / '+values.length*3+' sur ses derniers matchs':'')),dots);form.append(box);}
 const training=card('Agenda & séance','home-live-training'),event=s.training,nextMatch=!event&&s.match?s.match:null;
 training.append(el('strong','home-live-value',event?homeDayLabel(event.date,s.now.day):nextMatch?homeDayLabel(nextMatch.date,s.now.day):'À planifier'));
 training.append(el('h3','',nextMatch?'Prochain match':'Ce qui est prévu'),el('p','',event?[event.title,event.session?.themes?.join(' · '),event.time].filter(Boolean).join(' · '):nextMatch?[nextMatch.title,nextMatch.time].filter(Boolean).join(' · '):'Aucune prochaine séance dans l’agenda.'));
 training.append(el('h3','','Conseil issu du dernier bilan'),el('p','',s.recommendation||'Renseignez une priorité dans votre prochain bilan pour retrouver ici votre axe de travail.'));
 const open=el('button','home-live-open',event?'Ouvrir / Préparer la séance →':nextMatch?'Préparer le match →':'Ouvrir l’agenda →');open.type='button';open.onclick=()=>{if(nextMatch?.open){nextMatch.open();return;}if(event&&typeof trainingAgendaOpen==='function'){trainingAgendaOpen(event);return;}if(event?.session){loadTraining(event.session);if(currentTraining.id===event.session.id)workspaceNavigation.run('view-training',()=>trainingWizard.go(3));}else if(event?.open)event.open();else workspaceNavigation.run('view-coach-agenda',()=>workspaceFlows.agenda.go(1));};training.append(open);return s;
}
document.addEventListener('DOMContentLoaded',()=>{
 const root=el('section');root.id='home-live-widgets';root.setAttribute('aria-label','Tableau de bord de mon équipe');document.querySelector('.home-hero').after(root);
 let frame=0;const refresh=(event)=>{if(event?.target?.closest?.('#home-fff-import,.home-fff-actions'))return;cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{if(document.body.classList.contains('home-mode')&&!$('home-fff-import'))renderHomeWidgets();});};
 const old=renderHomeQuick;renderHomeQuick=function(){old();refresh();};
 for(const name of ['click','change','input','club-session-ready','workspace-draft-changed','training-library-updated','agenda-recurrence-updated'])document.addEventListener(name,refresh);window.addEventListener('storage',refresh);window.addEventListener('focus',refresh);
 new MutationObserver(refresh).observe(document.body,{attributes:true,attributeFilter:['class']});setInterval(refresh,60000);refresh();
});
