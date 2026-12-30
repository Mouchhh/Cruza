(() => {
  const context = () => JSON.stringify([clubNetworkGeneration,clubNetworkClubId,activeCoach.id,activeCoachTeam.id]);
  async function fetchRows(filters) {
    if (!clubNetworkBound()) return [];
    const key=context();
    const params=new URLSearchParams({club:'eq.'+clubNetworkClubId,team:'eq.'+activeCoachTeam.id,select:'player,answer,starts',...filters});
    const rows=await clubNetworkRequest('/rest/v1/cruza_invites?'+params);
    return key===context() && clubNetworkBound() ? rows : [];
  }
  async function proposed(session) {
    if (!session?.date || !session.time || session.attendance?.validatedAt) return new Map();
    const rows=await fetchRows({kind:'eq.training',starts:'eq.'+window.cruzaInviteParisTime(session.date,session.time)});
    const result=new Map();
    for(const row of rows) {
      const now=homeClubNow(new Date(row.starts));
      if(now.minutes!==Date.parse(session.date+'T'+session.time+':00Z')/60000)continue;
      if(row.answer==='yes'||row.answer==='no')result.set(row.player,row.answer==='yes'?'present':'absent');
    }
    return result;
  }
  async function profile(host,id,year) {
    if(!clubNetworkBound())return;
    const line=el('p','hint','Chargement des convocations…');
    host.append(line);
    try {
      const rows=await fetchRows({kind:'eq.match',player:'eq.'+id,
        and:'(starts.gte.'+year+'-07-01T00:00:00+02:00,starts.lt.'+(Number(year)+1)+'-07-01T00:00:00+02:00)'});
      const n=a=>rows.filter(r=>r.answer===a).length;
      line.textContent='Convocations match · '+rows.length+' au total · '+n('yes')+' oui · '+n('no')+' non · '+n('maybe')+' à confirmer · '+n(null)+' sans réponse. Ces réponses ne comptent pas comme des matchs joués.';
    } catch {line.textContent='Convocations indisponibles pour cette saison.';}
  }
  window.cruzaInviteStats={proposed,profile};
})();
