(() => {
 const mode = window.CRUZA_BILLING_MODE;
 if (mode !== "test" && mode !== "live") return;
 const testMode = mode === "test";
 let panel;
 let requestNumber = 0;
 let refreshTimer;
 let refreshAttempts = 0;
 const rpc = (name, body) => clubNetworkRequest('/rest/v1/rpc/cruza_billing_' + name, {
  method: 'POST', body,
 });

 function openClub(club) {
  if (!flushCoachWorkspace()) throw new Error('Enregistrez votre travail avant de changer d’espace.');
  const url = new URL(location.href);
  for (const key of ['auth', 'essai', 'offre', 'paiement', 'abonnement']) url.searchParams.delete(key);
  url.searchParams.set('club', club);
  url.hash = '';
  sessionStorage.setItem('vestiaire-private-session:' + clubNetworkBase + '/' + club,
   JSON.stringify({session: clubNetworkSession}));
  location.assign(url.href);
 }

 function paymentForm({club, offer, portal, status, turn, newClub = false, pending}) {
  const form = el('form');
  const submit = el('button', 'export', portal ? 'Gérer mon abonnement' : testMode ? 'Payer en mode test' : 'Souscrire');
  submit.type = 'submit';
  const cadence = el('select');
  const seats = el('input');
  seats.type = 'number';
  seats.min = '3';
  seats.max = '100';
  seats.value = '3';
  seats.required = true;
  const clubName = el('input');
  if (newClub) {
   const nameLabel = el('label', '', 'Nom du club ');
   clubName.required = true;
   clubName.minLength = 2;
   clubName.maxLength = 100;
   clubName.value = pending?.name || '';
   nameLabel.append(clubName);
   form.append(nameLabel);
  }
  if (!portal) {
   const label = el('label', '', 'Facturation ');
   for (const [value, name] of [
    ['month', offer === 'club' ? 'Au mois' : '8 € par mois'],
    ['year', offer === 'club' ? 'À la saison' : '79 € par saison'],
   ]) {
    const option = el('option', '', name);
    option.value = value;
    cadence.append(option);
   }
   label.append(cadence);
   form.append(label);
   if (offer === 'club') {
    const count = el('label', '', ' Nombre de places ');
    const price = el('p', 'hint');
    if (pending?.seats) seats.value = String(pending.seats);
    if (pending?.cadence) cadence.value = pending.cadence;
    const showPrice = () => {
     const n = seats.valueAsNumber;
     const monthly = 15 + Math.min(n - 3, 5) * 4 + Math.max(n - 8, 0) * 3;
     price.textContent = seats.validity.valid
      ? cadence.value === 'year' ? monthly * 10 + ' € / saison' : monthly + ' € / mois'
      : '';
    };
    seats.addEventListener('input', showPrice);
    cadence.addEventListener('change', showPrice);
    count.append(seats);
    form.append(count, price);
    showPrice();
   }
  }
  form.append(submit);
  form.addEventListener('submit', async (event) => {
   event.preventDefault();
   submit.disabled = true;
   try {
    const target = newClub ? await rpc('prepare_club', {p_name: clubName.value.trim()}) : club;
    if (turn !== requestNumber || !clubNetworkBound()) return;
    const result = await clubNetworkRequest('/functions/v1/cruza-billing', {
     method: 'POST', body: {
      action: portal ? 'portal' : 'checkout',
      club: target, cadence: cadence.value, seats: offer === 'club' ? seats.valueAsNumber : 1,
      personal: newClub ? club : undefined,
     },
    });
    const destination = new URL(result.url);
    if (!['https://checkout.stripe.com', 'https://billing.stripe.com'].includes(destination.origin)) {
     throw new Error('Adresse de paiement invalide.');
    }
    if (turn === requestNumber && clubNetworkBound()) location.assign(destination.href);
   } catch (error) {
    status.textContent = error.message || 'Le paiement est indisponible.';
   } finally {
    submit.disabled = false;
   }
  });
  return form;
 }

 async function render() {
  clearTimeout(refreshTimer);
  const turn = ++requestNumber;
  panel?.remove();
  if (!clubNetworkBound() || !clubNetworkClubId) return;
  const club = clubNetworkClubId;
  let plan, orders;
  try {
   plan = await rpc('info', {p_club: club});
   if (plan?.offer === 'educateur') orders = await rpc('my_clubs', {});
  } catch {
   return;
  }
  if (!plan || turn !== requestNumber || !clubNetworkBound()) return;

  panel = el('section', 'report-panel');
  panel.append(el('h2', '', testMode ? 'Abonnement · Mode test' : 'Abonnement'));
  const status = el('p', 'hint');
  status.setAttribute('role', 'status');
  status.textContent = plan.paid ? 'Abonnement actif' :
   plan.status === 'existing_club' ? 'Club existant' : 'Aucun abonnement payé confirmé';
  const query = new URLSearchParams(location.search);
  const target = query.get('abonnement');
  const confirmed = target === club ? plan.paid :
   Array.isArray(orders) && orders.some(order => order.club_id === target && !order.pending);
  if (query.has('paiement') && confirmed) {
   status.textContent = 'Paiement confirmé · Abonnement actif';
   const cleanUrl = new URL(location.href);
   cleanUrl.searchParams.delete('paiement');
   cleanUrl.searchParams.delete('abonnement');
   history.replaceState(history.state, '', cleanUrl.href);
  } else if (query.has('paiement')) {
   const refresh = el('button', 'export', 'Actualiser les droits');
   refresh.type = 'button';
   refresh.onclick = () => { refreshAttempts = 0; void render(); };
   status.textContent = 'Confirmation du paiement par Stripe en attente.';
   panel.append(refresh);
   if (refreshAttempts < 10) {
    refreshAttempts++;
    refreshTimer = setTimeout(render, 3000);
   }
  }
  panel.append(status);
  if (plan.seats && plan.offer === 'club') panel.append(el('p', '', plan.seats + ' places'));
  if (plan.can_manage) {
   panel.append(paymentForm({club, offer: plan.offer, portal: plan.has_portal, status, turn}));
  }
  if (Array.isArray(orders)) {
   for (const order of orders.filter((item) => !item.pending)) {
    const button = el('button', 'export', 'Ouvrir ' + order.name);
    button.type = 'button';
    button.onclick = () => {
     try { openClub(order.club_id); } catch (error) { status.textContent = error.message; }
    };
    panel.append(button);
   }
   const order = orders.find((item) => item.pending);
   const detail = el('details');
   detail.open = Boolean(order) || query.get('offre') === 'club';
   detail.append(el('summary', '', order ? 'Reprendre le paiement du club' : 'Créer un espace club'));
   detail.append(paymentForm({club, offer: 'club', status, turn, newClub: true, pending: order}));
   panel.append(detail);
  }
  document.getElementById('club-home')?.prepend(panel);
 }
 document.addEventListener('club-session-ready', render);
 document.addEventListener('club-binding-changed', render);
})();
