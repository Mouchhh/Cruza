// Attendance is edited on player rows; the former collective disclosure is retired.
window.reportAttendanceRowsOnly = true;
// Reuse the existing inputs and canonical attendance commits; never persist aggregate counters.
document.addEventListener('DOMContentLoaded', () => {
  function ensureRow(player, entry) {
    let row = entry || currentReport.players.find(r => playerStatsResolve(r)?.id === player?.id);
    if (!row && player && currentReport.players.length < 40) {
      row = {id: crypto.randomUUID(), squadPlayerId: player.id, name: player.name, number: reportMatchNumber(currentReport, player), role: 'Titulaire', minutes: '', score: '', note: '', objective: ''};
      currentReport.players.push(row);
    }
    return row;
  }
  function week() {
    const anchor = trainingDateValid(currentReport.info.date) ? currentReport.info.date : playerStatsNow().day;
    const from = trainingWeekStart(anchor);
    return {includeFuture: true, from, to: agendaCalendarAdd(from, 6)};
  }
  function attendanceControls(player, events, options, reportRow) {
    const group = el('div', 'report-row-attendance');
    if (!player) {
      if (!reportRow) return group;
      const roster = squadPlayers();
      if (!roster.length) {
        group.append(el('small', 'hint', 'Ajoutez les fiches joueurs dans Votre effectif pour pointer leurs présences.'));
        return group;
      }
      const label = el('label', 'report-field report-attendance-player-link', 'Fiche joueur pour les présences'),picker = el('select');
      picker.setAttribute('aria-label', 'Associer la fiche de ' + reportRow.name);
      picker.append(new Option('Associer à votre effectif…', ''));
      const used = new Set(currentReport.players.filter(row => row.id !== reportRow.id).map(row => playerStatsResolve(row)?.id).filter(Boolean));
      for (const candidate of roster) {
        const option = new Option(candidate.name + (candidate.nickname ? ' « ' + candidate.nickname + ' »' : ''), candidate.id);
        option.disabled = used.has(candidate.id);picker.append(option);
      }
      const reportId = currentReport.id, owner = activeCoach.id + ':' + activeCoachTeam.id;
      picker.onchange = () => {
        if (currentReport.id !== reportId || owner !== activeCoach.id + ':' + activeCoachTeam.id) return;
        const row = currentReport.players.find(candidate => candidate.id === reportRow.id);
        const selected = squadPlayers().find(candidate => candidate.id === picker.value);
        if (!row || !selected || currentReport.players.some(candidate => candidate.id !== row.id && playerStatsResolve(candidate)?.id === selected.id)) { picker.value = '';return; }
        row.squadPlayerId = selected.id;row.name = selected.name;if (!row.number) row.number = reportMatchNumber(currentReport, selected);
        reportAutosave();renderReportContent();
      };
      label.append(picker);group.append(label);
      return group;
    }
    for (const event of events) {
      const label = el('div', 'report-row-day');
      const weekday = new Intl.DateTimeFormat('fr-FR', {weekday: 'short', timeZone: 'UTC'}).format(new Date(event.date + 'T12:00:00Z'));
      const dayNumber = new Date(event.date + 'T12:00:00Z').getUTCDay();
      const badge = el('button', 'report-presence-badge', ['D','L','Ma','M','J','V','S'][dayNumber]);
      badge.type = 'button';
      label.append(badge);
      if (events.filter(e => e.date === event.date).length > 1) label.append(el('small', '', event.time));
      const now = playerStatsNow();
      const future = event.date + 'T' + event.time > now.day + 'T' + now.time;
      if (future) badge.dataset.upcoming = 'true';
      label.title = agendaCalendarDateLabel(event.date) + ' · ' + event.time + (future ? ' · Séance à venir' : '');
      const select = el('select');
      select.classList.add('report-presence-native');
      select.tabIndex = -1;
      select.setAttribute('aria-hidden', 'true');
      select.setAttribute('aria-label', 'Présence ' + player.name + ' · ' + event.date + ' · ' + event.time);
      select.dataset.playerId = player.id;
      select.dataset.occurrence = playerAttendanceSessions.occurrenceKey(event);
      select.append(new Option('—', 'uncertain'), new Option('Présent', 'present'), new Option('Absent', 'absent'), new Option('Blessé', 'injured'), new Option('Autre motif', 'other'));
      const read = () => {
        const session = playerAttendanceSessions.sessionFor(event);
        const row = session?.attendance?.date === event.date && session?.attendance?.time === event.time
          ? session.attendance.rows.find(r => r.id === player.id || r.squadPlayerId === player.id) : null;
        return {session, value: row?.included ? row.status : 'uncertain'};
      };
      const initial = read();
      let baseline = JSON.stringify(initial.session || null);
      select.value = initial.value;
      select.dataset.status = initial.value;
      function paintBadge() {
        const text = {uncertain:'À confirmer',present:'Présent',absent:'Absent',injured:'Blessé',other:'Autre motif'}[select.value];
        badge.dataset.status = select.value;
        badge.setAttribute('aria-pressed', select.value === 'uncertain' ? 'mixed' : String(select.value === 'present'));
        badge.setAttribute('aria-label', player.name + ' · ' + weekday + ' · ' + event.time + ' · ' + text + (future ? ' · à venir' : ''));
        badge.title = label.title + ' · ' + text + ' · Cliquer pour changer';
      }
      paintBadge();
      badge.onclick = () => {
        const next = {uncertain:'present',present:'absent',absent:'injured',injured:'other',other:'uncertain'};
        select.value = next[select.value] || 'present';
        select.dispatchEvent(new Event('change'));
      };
      const reportId = currentReport.id, owner = activeCoach.id + ':' + activeCoachTeam.id;
      select.onchange = () => {
        try {
          if (currentReport.id !== reportId) throw Error('Le bilan a changé. Actualisez le pointage.');
          playerAttendanceSessions.commit({options, expectedOwner: owner, batches: [{key: playerAttendanceSessions.occurrenceKey(event), baseline, responses: [{playerId: player.id, status: select.value}]}]});
          const row = currentReport.players.find(r => playerStatsResolve(r)?.id === player.id);
          if (row) row.attendanceMode = 'auto';
          reportAutosave();
          baseline = JSON.stringify(read().session || null);
          select.dataset.status = select.value;
          paintBadge();
          status.textContent = 'Présence enregistrée.';
        } catch (error) {
          const value = read(); select.value = value.value;
          select.dataset.status = value.value;
          baseline = JSON.stringify(value.session || null);
          paintBadge();
          status.textContent = error.message || 'Pointage non enregistré. Réessayez.';
        }
      };
      // Other players may update this occurrence: the next change must use its latest snapshot.
      select._refreshAttendance = () => { const value = read(); baseline = JSON.stringify(value.session || null); select.value = value.value; select.dataset.status = value.value; paintBadge(); };
      label.append(select);
      group.append(label);
    }
    return group;
  }
  let status = el('p', 'report-row-status');
  status.setAttribute('role', 'status');
  let renderedOccurrences;
  const occurrenceSignature = events => events.map(playerAttendanceSessions.occurrenceKey).sort().join('|');
  function decorate() {
    const panel = $('report-players-panel');
    if (!panel) return;
    panel.classList.add('report-player-rows');
    const options = week();
    const events = playerAttendanceSessions.events(options).sort((a,b) => playerAttendanceSessions.occurrenceKey(a).localeCompare(playerAttendanceSessions.occurrenceKey(b)));
    renderedOccurrences = occurrenceSignature(events);
    panel.querySelector('.report-row-period')?.remove();
    panel.querySelector('.report-row-attendance-empty')?.remove();
    {
      const caption = el('p', 'hint report-row-period', 'Présences enregistrées à chaque clic et visibles dans Votre effectif · semaine du ' + options.from.split('-').reverse().join('/') + ' · « Tous présents », puis cliquez sur les absents');
      panel.prepend(caption);
    }
    panel.querySelector('.report-row-all-present')?.remove();
    // Toutes les séances de la semaine type comptent, faites ou à venir : l'éducateur pointe quand il veut.
    const past = events;
    if (past.length) {
      // Une séance non pointée reste « à confirmer » : seul ce bouton met le groupe présent, les absents déjà notés ne changent pas.
      const bar = el('div', 'report-row-all-present');
      bar.setAttribute('role', 'group');
      bar.setAttribute('aria-label', 'Tous présents par séance');
      for (const event of past) {
        const key = playerAttendanceSessions.occurrenceKey(event),
          day = new Intl.DateTimeFormat('fr-FR', {weekday: 'short', day: 'numeric', timeZone: 'UTC'}).format(new Date(event.date + 'T12:00:00Z')),
          button = el('button', 'export', 'Tous présents · ' + day + (events.filter(e => e.date === event.date).length > 1 ? ' ' + event.time : ''));
        button.type = 'button';
        button.onclick = () => {
          const selects = [...panel.querySelectorAll('.report-row-attendance select')].filter(x => x.dataset.occurrence === key && x.value === 'uncertain');
          if (!selects.length) { status.textContent = 'Tout le monde est déjà pointé pour cette séance.'; return; }
          try {
            const session = playerAttendanceSessions.sessionFor(event);
            playerAttendanceSessions.commit({options, expectedOwner: activeCoach.id + ':' + activeCoachTeam.id, batches: [{key, baseline: JSON.stringify(session || null), responses: [...new Set(selects.map(x => x.dataset.playerId))].map(playerId => ({playerId, status: 'present'}))}]});
            for (const row of currentReport.players) if (selects.some(x => x.dataset.playerId === playerStatsResolve(row)?.id)) row.attendanceMode = 'auto';
            reportAutosave();
            status.textContent = selects.length + ' joueur(s) pointé(s) présents. Cliquez sur les absents pour les corriger.';
          } catch (error) {
            status.textContent = error.message || 'Pointage non enregistré. Réessayez.';
          }
        };
        bar.append(button);
        const source = playerAttendanceSessions.sessionFor(event);
        if (!window.cruzaInviteStats || source?.attendance?.validatedAt) continue;
        const baseline = JSON.stringify(source || null), owner = activeCoach.id + ':' + activeCoachTeam.id;
        const report = currentReport.id;
        const current = () => bar.isConnected && report === currentReport.id && owner === activeCoach.id + ':' + activeCoachTeam.id;
        cruzaInviteStats.proposed(source || event).then(answers => {
          if (!current() || !answers.size) return;
          const players = squadPlayers().filter(p => {
            const row = source?.attendance?.rows.find(r => (r.squadPlayerId || r.id) === p.id);
            return answers.has(p.id) && (!row || (row.included && !row.pointedAt && row.status === 'uncertain'));
          });
          if (!players.length) return;
          const review = el('button','primary','Vérifier les réponses · '+day+' '+event.time+' ('+players.length+')');
          review.type = 'button';
          review.onclick = () => {
            const dialog = el('dialog','completion-dialog');
            dialog.append(el('h3','','Présences réelles · '+day+' '+event.time),
              el('p','hint','Réponses annoncées par les familles. Corrigez les écarts avant de valider.'));
            const fields = players.map(p => {
              const label = el('label','report-field',p.name), field = el('select');
              for(const [v,t] of [['present','Présent'],['absent','Absent'],['injured','Blessé'],['other','Autre'],['uncertain','Ne pas pointer']])
                field.add(new Option(t,v));
              field.value = answers.get(p.id);
              label.append(field);dialog.append(label);
              return {id:p.id,field};
            });
            const save = el('button','primary','Valider le pointage'), cancel = el('button','export','Annuler'), feedback=el('p','hint');
            cancel.onclick = () => dialog.close();
            save.onclick = () => {
              if(!current())return dialog.close();
              const responses=fields.filter(x=>x.field.value!=='uncertain').map(x=>({playerId:x.id,status:x.field.value}));
              if(!responses.length)return dialog.close();
              try{
                playerAttendanceSessions.commit({options,expectedOwner:owner,batches:[{key,baseline,responses}]});
                for(const row of currentReport.players)if(responses.some(x=>x.playerId===playerStatsResolve(row)?.id))row.attendanceMode='auto';
                dialog.close();reportAutosave();renderReportContent();
              }catch(error){feedback.textContent=error.message;}
            };
            dialog.append(feedback,save,cancel);
            const close=()=>dialog.close();
            document.addEventListener('club-binding-changed',close);
            dialog.onclose=()=>{document.removeEventListener('club-binding-changed',close);dialog.remove();};
            document.body.append(dialog);dialog.showModal();
          };
          button.after(review);
        }).catch(()=>{if(current())status.textContent='Réponses des familles indisponibles. Pointage manuel possible.';});
      }
      panel.querySelector('.report-row-period').after(bar);
    }
    if (!events.length) {
      const empty = el('div', 'report-panel report-row-attendance-empty');
      empty.setAttribute('role', 'status');
      const end = (options.cutoff || options.to).split('-').reverse().join('/'); // week() donne « to », pas « cutoff »
      empty.append(el('p', '', 'Aucune séance de l’agenda pour cette équipe du ' + options.from.split('-').reverse().join('/') + ' au ' + end + '. Les jours de présence apparaissent quand les entraînements sont programmés sur cette semaine.'));
      if (!trainingDateValid(currentReport.info.date)) empty.append(el('p', 'hint', 'Le bilan n’a pas encore de date de match : la semaine actuelle est affichée. Renseignez la date du match pour retrouver ses séances.'));
      const configure = el('button', 'export', 'Configurer les jours de séance');
      configure.type = 'button';
      configure.onclick = () => agendaRecurringConfigure();
      empty.append(configure);
      panel.querySelector('.report-row-period').after(empty);
    }
    // Rebuild only presence controls when the agenda changes; preserve active statistics inputs.
    for (const node of panel.querySelectorAll('.report-player-row-ready')) {
      const row = currentReport.players.find(r => r.id === node.dataset.reportPlayer);
      let player = row && playerStatsResolve(row);
      if (!player && node.dataset.attendanceRosterId) player = squadPlayers().find(p => p.id === node.dataset.attendanceRosterId);
      node.querySelector('.report-row-attendance')?.replaceWith(attendanceControls(player, events, options, row));
    }
    for (const card of panel.querySelectorAll('.report-player:not(.report-player-row-ready)')) {
      card.classList.add('report-player-row-ready');
      const row = currentReport.players.find(r => r.id === card.dataset.reportPlayer);
      if (!row) continue;
      const player = playerStatsResolve(row);
      const heading = card.querySelector('.section-heading');
      const quick = el('div', 'report-row-quick');
      quick.append(attendanceControls(player, events, options, row));
      for (const name of ['Minutes jouées', 'Cartons jaunes', 'Cartons rouges']) {
        const input = card.querySelector('[aria-label="' + name + '"]') || [...card.querySelectorAll('label')].find(l => l.querySelector('span')?.textContent === name)?.querySelector('input');
        if (input) { input.setAttribute('aria-label', name); quick.append(input.closest('label')); }
      }
      const details = el('details', 'report-row-details');
      details.append(el('summary', '', 'Détails'));
      for (const child of [...card.children]) if (child !== heading) details.append(child);
      const remove = heading?.querySelector('.report-player-remove');
      if (remove) details.append(remove);
      card.append(quick, details);
    }
    for (const line of panel.querySelectorAll('.report-minute-line:not(.report-player-row-ready)')) {
      line.classList.add('report-player-row-ready');
      const index = [...panel.querySelectorAll('.report-minute-line')].indexOf(line);
      const roster = reportConvokedPlayers();
      const entries = [...roster.map(player => ({player, row: currentReport.players.find(r => playerStatsResolve(r)?.id === player.id)})), ...currentReport.players.filter(r => !playerStatsResolve(r)).map(row => ({row, player:null}))];
      const entry = entries[index]; if (!entry) continue;
      if (entry.row) line.dataset.reportPlayer = entry.row.id;
      if (entry.player) line.dataset.attendanceRosterId = entry.player.id;
      line.querySelector(':scope > span').textContent = entry.player?.name || entry.row?.name || 'Joueur';
      line.insertBefore(attendanceControls(entry.player, events, options, entry.row), line.querySelector('label'));
      // Les cartons se notent dans les faits marquants : plus de cases sur la ligne.
      for (const [key, title] of []) {
        const field = reportField(title, entry.row?.[key] ?? '', value => {
          entry.row = ensureRow(entry.player, entry.row);
          if (entry.row) entry.row[key] = value;
        }, {type:'number',max:99});
        const input = field.querySelector('input'); input.setAttribute('aria-label', title + ' · ' + (entry.player?.name || entry.row?.name || 'Joueur'));
        input.readOnly = !!entry.row?.eventStats && Object.hasOwn(entry.row.eventStats,key);
        if (input.readOnly) field.title = 'Calculé depuis les faits marquants';
        input.disabled = !entry.row && currentReport.players.length >= 40;
        line.append(field);
      }
    }
    panel.append(status);
  }
  window.reportPlayerRowsDecorate = decorate;
  const render = renderReportContent;
  renderReportContent = function(...args) { const value = render.apply(this,args); decorate(); return value; };
  const minutes = renderReportQuickMinutes;
  renderReportQuickMinutes = function(...args) { const value = minutes.apply(this,args); decorate(); return value; };
  document.addEventListener('attendance-saved', () => {
    if (renderedOccurrences !== occurrenceSignature(playerAttendanceSessions.events(week()))) {
      decorate();
      return;
    }
    document.querySelectorAll('.report-row-attendance select').forEach(input => input._refreshAttendance?.());
  });
  document.addEventListener('agenda-recurrence-updated', () => {
    if (document.body.classList.contains('reports-mode')) {
      decorate();
      reportAttendanceInline.render();
    }
  });
  document.addEventListener('input', event => {
    if(event.target.matches('#report-content input[type="date"]') && !event.target.closest('#report-attendance-inline')) decorate();
  });
  decorate();
});
