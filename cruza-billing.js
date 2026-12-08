(() => {
 if (window.CRUZA_BILLING_TEST !== true) return;
 let panel;
 let requestNumber = 0;
 const rpc = (club) => clubNetworkRequest('/rest/v1/rpc/cruza_billing_info', {
  method: 'POST', body: {p_club: club},
 });

 async function render() {
  const turn = ++requestNumber;
  panel?.remove();
  if (!clubNetworkBound() || !clubNetworkClubId) return;
  const club = clubNetworkClubId;
  let plan;
  try {
   plan = await rpc(club);
  } catch {
   return;
  }
  if (!plan || turn !== requestNumber || !clubNetworkBound()) return;

  panel = el('section', 'report-panel');
  panel.append(el('h2', '', 'Abonnement · Mode test'));
  const status = el('p', 'hint');
  status.setAttribute('role', 'status');
  status.textContent = plan.paid ? 'Abonnement actif' :
   plan.status === 'existing_club' ? 'Club existant' : 'Aucun abonnement payé confirmé';
  if (new URLSearchParams(location.search).has('paiement')) {
   status.textContent += ' · Stripe peut prendre quelques secondes pour confirmer le paiement.';
  }
  panel.append(status);
  if (plan.seats && plan.offer === 'club') panel.append(el('p', '', plan.seats + ' places'));

  if (plan.can_manage) {
   const form = el('form');
   const submit = el('button', 'export', plan.has_portal ? 'Gérer mon abonnement test' : 'Payer en mode test');
   submit.type = 'submit';
   const cadence = el('select');
   const seats = el('input');
   seats.type = 'number';
   seats.min = '3';
   seats.max = '100';
   seats.value = '3';
   seats.required = true;
   if (!plan.has_portal) {
    const label = el('label', '', 'Facturation ');
    for (const [value, name] of [
     ['month', plan.offer === 'club' ? 'Au mois' : '8 € par mois'],
     ['year', plan.offer === 'club' ? 'À la saison' : '79 € par saison'],
    ]) {
     const option = el('option', '', name);
     option.value = value;
     cadence.append(option);
    }
    label.append(cadence);
    form.append(label);
    if (plan.offer === 'club') {
     const count = el('label', '', ' Nombre de places ');
     const price = el('p', 'hint');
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
     const result = await clubNetworkRequest('/functions/v1/cruza-billing', {
      method: 'POST', body: {
       action: plan.has_portal ? 'portal' : 'checkout',
       club, cadence: cadence.value, seats: plan.offer === 'club' ? seats.valueAsNumber : 1,
      },
     });
     const destination = new URL(result.url);
     if (!['https://checkout.stripe.com', 'https://billing.stripe.com'].includes(destination.origin)) {
      throw new Error('Adresse de paiement invalide.');
     }
     if (turn === requestNumber && clubNetworkBound()) location.assign(destination.href);
    } catch (error) {
     status.textContent = error.message || 'Le paiement test est indisponible.';
    } finally {
     submit.disabled = false;
    }
   });
   panel.append(form);
  }
  const target = document.getElementById('club-home');
  target?.prepend(panel);
 }
 document.addEventListener('club-session-ready', render);
 document.addEventListener('club-binding-changed', render);
})();
