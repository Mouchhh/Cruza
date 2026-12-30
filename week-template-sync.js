(() => {
  let running = false, retry = false;
  function context() {
    if (!clubNetworkBound()) return null;
    return JSON.stringify([clubNetworkGeneration,activeCoach.id,activeCoachTeam.id]);
  }
  async function sync() {
    const identity = context();
    if (!identity) return;
    if (running) { retry = true; return; }
    running = true;
    const team = activeCoachTeam.id;
    const path = '/rest/v1/cruza_week_templates';
    const query = path+'?club_id=eq.'+encodeURIComponent(clubNetworkClubId)+'&team_id=eq.'+encodeURIComponent(team);
    try {
      const [record] = await clubNetworkRequest(query+'&select=plan');
      if (identity !== context()) return;
      const local = agendaRecurringRead(), remote = record?.plan;
      if (remote && !agendaRecurringValid(remote)) return;
      if (remote && (!local || remote.revision > local.revision)) {
        if (local) coachStorageSet("vestiaire-agenda-backup:"+team, JSON.stringify(local));
        coachStorageSet(agendaRecurringKey, JSON.stringify(remote));
        document.dispatchEvent(new CustomEvent('agenda-recurrence-updated'));
        renderCoachAgenda();
      } else if (local && !remote) {
        await clubNetworkRequest(path,{method:'POST',body:{club_id:clubNetworkClubId,team_id:team,plan:local}});
      } else if (local && local.revision > remote?.revision) {
        await clubNetworkRequest(query+'&plan->>revision=eq.'+remote.revision,{method:'PATCH',body:{plan:local}});
      }
    } catch (error) {
      if (identity === context()) console.warn('Synchronisation de la semaine type indisponible',error.code || error.name);
    } finally {
      running = false;
      if (retry) { retry=false; sync(); }
    }
  }
  for (const event of ['club-session-ready','coach-teams-updated','agenda-recurrence-updated'])
    document.addEventListener(event,sync);
  document.addEventListener('club-binding-changed',()=>setTimeout(sync,0));
  window.addEventListener('online',sync);
  setInterval(sync,30000);
})();
