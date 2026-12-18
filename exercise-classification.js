const clubGamePhaseColors=Object.freeze({ball:"2855A2",loss:"B45309",win:"247342",off:"B92635",ludic:"F2C94C"});
// Grands axes et sous-parties de l’image fournie par le coach.
const bmfCategories={
 ball:{label:'Mon équipe possède le ballon'},
 loss:{label:'Mon équipe perd le ballon'},
 win:{label:'Mon équipe récupère le ballon'},
 off:{label:'Mon équipe ne possède pas le ballon'},
 ludic:{label:'Ludique'}
};
const bmfLegacyCategories={progress:'ball',finish:'ball',oppose:'off',protect:'off',complementary:'ludic'};
function bmfCanonicalCategory(key){return Object.hasOwn(bmfCategories,key)?key:(Object.hasOwn(bmfLegacyCategories,key)?bmfLegacyCategories[key]:'');}
const bmfExerciseGroups={
 ball:["passes","rondo","triangle","build","support","keeper-feet","touch","scan-receive","wall-pass","receive-back","escape-turn","rondo-direction","possession-neutral","possession-endzones","break-lines","attract-release","build-three","build-pivot","build-switch","throw-progression","freekick-restart","rondo-expand","possession-quadrants","switch","overlap","finish","cutback","duel","cpa-attack","thirdman-depth","forward-runs","wide-isolate","underlap","box-combine","finish-opposition","far-post","finish-rebound","corner-secondball","video-bounce-2v2","video-coordination-shot"],
 loss:["transition","counterpress-escape","rest-defence","retreat-delay"],
 win:["counter","recovery-firstpass","counter-wide","secure-regain","keeper-distribute","duel-renforts"],
 off:["press","trap","cover","block","press-goalkick","press-cover-three","block-two-lines","cpa-defence","keeper-duel","defend-depth","defend-cross","defend-outnumbered"],
 ludic:["warm","cool","freegame"]
};
const bmfSubcategories={
 'ludic-activation':{axis:'ludic',label:'Échauffement / Activation',ids:['warm']},
 'ludic-situation':{axis:'ludic',label:'Situations réduites ludiques',ids:[]},
 'ludic-motor':{axis:'ludic',label:'Coordination & motricité',ids:[]},
 'ludic-game':{axis:'ludic',label:'Jeux & défis',ids:['freegame']},
 'ludic-cool':{axis:'ludic',label:'Retour au calme',ids:['cool']},
 'ball-build':{axis:'ball',label:'Construire le jeu',ids:['passes','build','keeper-feet','touch','scan-receive','wall-pass','receive-back','escape-turn','build-three','build-pivot','build-switch','throw-progression','freekick-restart']},
 'ball-control':{axis:'ball',label:'Maîtriser et déstabiliser',ids:['rondo','triangle','support','rondo-direction','possession-neutral','possession-endzones','break-lines','attract-release','rondo-expand','possession-quadrants','switch','overlap','thirdman-depth','forward-runs','wide-isolate','underlap','video-bounce-2v2']},
 'ball-finish':{axis:'ball',label:'Finir les actions',ids:['finish','cutback','duel','cpa-attack','box-combine','finish-opposition','far-post','finish-rebound','corner-secondball','video-coordination-shot']},
 'loss-goal':{axis:'loss',label:'Défendre le but',ids:['rest-defence']},
 'loss-slow':{axis:'loss',label:'Freiner l’attaque',ids:['retreat-delay']},
 'loss-press':{axis:'loss',label:'Récupérer tout de suite',ids:['transition','counterpress-escape']},
 // « Mon équipe récupère le ballon » : trois priorités, dans cet ordre (validé par Hugo, 2026-12-18).
 'win-score':{axis:'win',label:'Marquer',ids:['counter','duel-renforts']},
 'win-forward':{axis:'win',label:'Aller vers l’avant',ids:['recovery-firstpass','keeper-distribute','counter-wide']},
 'win-keep':{axis:'win',label:'Conserver le ballon',ids:['secure-regain']},
 'off-low':{axis:'off',label:'Défendre bas',ids:['cpa-defence','keeper-duel','defend-depth','defend-cross','defend-outnumbered']},
 'off-control':{axis:'off',label:'Contrôler l’adversaire',ids:['cover','block','block-two-lines']},
 'off-high':{axis:'off',label:'Défendre haut',ids:['press','trap','press-goalkick','press-cover-three']}
};
// Anciennes clés encore présentes dans les séances et exercices enregistrés : elles se lisent comme la nouvelle.
// Non énumérées : elles ne créent ni tuile ni option en double.
const bmfLegacySubcategories={'win-zone3':'win-forward'};
for(const [old,key] of Object.entries(bmfLegacySubcategories))Object.defineProperty(bmfSubcategories,old,{value:bmfSubcategories[key],enumerable:false});
function bmfCanonicalSubcategory(key){return Object.hasOwn(bmfLegacySubcategories,key)?bmfLegacySubcategories[key]:(Object.hasOwn(bmfSubcategories,key)?key:'');}
// Les fiches de la Bible portent leur sous-thème en texte (ancien découpage par zones) : on les range dans les trois priorités.
function bmfWinSubLabel(view){
 const sub=String(view?.sub||''),obj=String(view?.obj||'');
 if(sub==='Conserver le ballon')return sub;
 if(/marquer/i.test(sub))return 'Marquer';
 if(/s[ée]curiser/i.test(sub)||/^(conserv|garder)/i.test(obj.trim()))return 'Conserver le ballon';
 return 'Aller vers l’avant';
}
const bmfWinSubLabels=['Marquer','Aller vers l’avant','Conserver le ballon'];
// Plus de « Zone 1 / 2 / 3 » dans les sous-thèmes (Hugo, 2026-12-18) : chaque fiche affiche l’un des trois sous-thèmes de son moment.
const bmfMomentAxes={possede:'ball',perd:'loss',recupere:'win',nepossede:'off'};
const bmfZoneSubcategories={ball:['ball-build','ball-control','ball-finish'],loss:['loss-goal','loss-slow','loss-press'],off:['off-low','off-control','off-high']};
function bmfSubLabel(view){
 const axis=bmfMomentAxes[view?.moment],sub=String(view?.sub||'');
 if(!axis)return sub;
 if(axis==='win')return bmfWinSubLabel(view);
 const known=Object.values(bmfSubcategories).find(s=>s.axis===axis&&s.label===sub);
 if(known)return sub;
 const zone=sub.match(/Zone\s*([123])/i)?.[1];
 return zone?bmfSubcategories[bmfZoneSubcategories[axis][zone-1]].label:sub;
}
function bmfMomentSubLabels(moment){const axis=bmfMomentAxes[moment];return axis?Object.values(bmfSubcategories).filter(s=>s.axis===axis).map(s=>s.label):null;}
function bmfTrainingThemes(axis,objective=''){
 const themes={'ball-build':['Relance'],'ball-control':['Conservation','Démarquage'],'ball-finish':['Finition'],'loss-goal':['Défense'],'loss-slow':['Transitions','Défense'],'loss-press':['Transitions','Pressing'],'win-score':['Transitions','Finition'],'win-forward':['Transitions','Relance'],'win-zone3':['Transitions','Relance'],'win-keep':['Transitions','Conservation'],'off-low':['Défense'],'off-control':['Défense'],'off-high':['Pressing']};
 const defaults={ball:['Conservation'],loss:['Transitions','Défense'],win:['Transitions'],off:['Défense'],ludic:['Technique']};
 return (Object.hasOwn(themes,objective)?themes[objective]:defaults[bmfCanonicalCategory(axis)]||[]).slice();
}
function bmfExerciseObjective(exercise){return Object.keys(bmfSubcategories).find(key=>bmfSubcategories[key].ids.includes(exercise.id))||'';}
function bmfObjectiveLabel(key){return bmfSubcategories[key]?.label||'';}
function bmfSubcategorySelect(select,axis='',value=''){
 if(!select)return;select.replaceChildren(new Option('Tous les sous-thèmes',''));
 for(const [key,category]of Object.entries(bmfCategories)){if(axis&&key!==axis)continue;const entries=Object.entries(bmfSubcategories).filter(([,sub])=>sub.axis===key);if(!entries.length)continue;const parent=axis?select:document.createElement('optgroup');if(!axis)parent.label=category.label;for(const [id,sub]of entries)parent.append(new Option(sub.label,id));if(!axis)select.append(parent);}
 value=bmfCanonicalSubcategory(value);
 select.value=value&&(!axis||bmfSubcategories[value].axis===axis)?value:'';
}
function bmfExerciseCategory(exercise){return Object.keys(bmfExerciseGroups).find(key=>bmfExerciseGroups[key].includes(exercise.id))||'ludic';}
function bmfCategoryLabel(key){return bmfCategories[bmfCanonicalCategory(key)]?.label||'';}
function bmfCategorySelect(select,allLabel){select.replaceChildren(new Option(allLabel,''));for(const [key,category]of Object.entries(bmfCategories))select.append(new Option(category.label,key));}
document.addEventListener('DOMContentLoaded',()=>{const select=$('training-bmf-category');if(select){bmfCategorySelect(select,'Tous les thèmes');select.value=bmfCanonicalCategory(currentTraining.bmfCategory||'');}});
