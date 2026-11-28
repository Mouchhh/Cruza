// One editor, reusing canonical inputs, archive actions and export handlers.
document.addEventListener("DOMContentLoaded", () => {
  const root = $("task-causerie"),
    form = $("match-plan-form"),
    options = $("causerie-eleven-options");
  if (!root || !form || !options) return;
  root.classList.add("causerie-clean-editor");
  const legacy = el("div");
  legacy.id = "causerie-legacy-fields";
  legacy.hidden = true;
  const header = form.querySelector(".section-heading"),
    actions = el("div", "causerie-clean-actions");
  if (window.CLUB_CLOUD_CONFIG?.clubId) {
    const control = el("label", "causerie-visibility");
    const toggle = el("input");
    toggle.type = "checkbox";
    toggle.setAttribute("role", "switch");
    toggle.setAttribute("aria-label", "Rendre la causerie privée");
    toggle.setAttribute("aria-describedby", "causerie-visibility-help");
    const mark = el("span", "causerie-visibility-track");
    mark.setAttribute("aria-hidden", "true");
    const stateLabel = el("strong");
    const hint = el("small", "", "Validez puis attendez la synchronisation. La composition associée suit le même réglage.");
    hint.id = "causerie-visibility-help";
    control.append(toggle, mark, stateLabel, hint);
    header.append(control);
    function paintVisibility() {
      toggle.checked = getCompositionBoard().causerieVisibility === "private";
      stateLabel.textContent = toggle.checked ? "Privé · moi uniquement" : "Partagé au club";
    }
    toggle.onchange = () => {
      const board = getCompositionBoard(), old = board.causerieVisibility;
      board.causerieVisibility = toggle.checked ? "private" : "club";
      if (persist() === false) {
        if (old === undefined) delete board.causerieVisibility;
        else board.causerieVisibility = old;
      }
      paintVisibility();
    };
    const renderPreparation = renderMatchPreparation;
    renderMatchPreparation = function (...args) {
      const result = renderPreparation.apply(this, args);
      paintVisibility();
      return result;
    };
    paintVisibility();
  }
  const submit = form.querySelector("[type=submit]"),
    close = $("match-plan-close"),
    ppt = $("causerie-download"),
    oldActions = form.querySelector(".causerie-direct-actions"),
    canva = oldActions?.querySelector("[data-causerie-export]");
  submit.textContent = "Valider";
  ppt.textContent = "Télécharger en PPT";
  close.textContent = "Fermer la causerie";
  close.setAttribute("aria-label", "Fermer la causerie");
  if (canva) {
    canva.textContent = "Créer / voir ma causerie dans Canva ↗";
    canva.className = "causerie-canva-badge";
    canva.setAttribute(
      "aria-label",
      "Créer ou voir ma causerie dans Canva",
    );
    actions.append(canva);
  }
  actions.append(ppt, submit, close);
  actions.setAttribute("aria-label", "Actions de la causerie");
  actions.setAttribute("role", "group");
  const info = el("div", "causerie-clean-match");
  for (const [id, title] of [
    ["match-plan-date", "Date du match"],
    ["match-plan-match", "Match"],
  ]) {
    const input = $(id),
      label = input.closest("label");
    label.firstChild.textContent = title;
    info.append(label);
  }
  const opponent = el("section", "causerie-clean-opponent"),
    opponentLabel = $("match-plan-opponent").closest("label");
  opponentLabel.firstChild.textContent = "Information adversaire";
  $("match-plan-opponent").rows = 7;
  $("match-plan-opponent").placeholder =
    "Organisation, forces et points à exploiter…";
  opponent.append(opponentLabel);
  const context = el("section", "causerie-clean-context"),
    contextInput = $("match-plan-context"),
    contextLabel = contextInput.closest("label");
  context.append(el("h3", "", "Contexte du match"));
  contextLabel.firstChild.textContent = "Les éléments à partager au groupe";
  contextInput.rows = 5;
  contextInput.setAttribute("aria-label", "Contexte du match");
  contextInput.placeholder = "Enjeu du match, situation du groupe, éléments à prendre en compte…";
  context.append(contextLabel);
  // Le groupe en ce moment : dernier match, semaine d'entraînement, dynamique du groupe.
  const group = el("section", "causerie-clean-context causerie-clean-group");
  group.append(el("h3", "", "Le groupe en ce moment"));
  for (const title of ["Dernier match", "Semaine d’entraînement", "Dynamique du groupe"]) {
    const field = options.querySelector('[aria-label="' + title + '"]');
    if (!field) continue;
    const fieldLabel = field.closest("label");
    fieldLabel.firstChild.textContent = title;
    field.rows = 4;
    group.append(fieldLabel);
  }
  const grid = el("div", "causerie-clean-grid"),
    cards = new Map();
  const definitions = [
    ["defensive", "Animation Défensive", $("match-plan-defensive")],
    ["offensive", "Animation Offensive", $("match-plan-offensive")],
    [
      "offDef",
      "Transition OFF / DEF",
      options.querySelector('[aria-label="Transition OFF / DEF · À la perte"]'),
    ],
    [
      "defOff",
      "Transition DEF / OFF",
      options.querySelector(
        '[aria-label="Transition DEF / OFF · À la récupération"]',
      ),
    ],
    [
      "setPiecesAgainst",
      "CPA Défensif",
      options.querySelector('[aria-label="CPA défensifs"]'),
    ],
    [
      "setPiecesFor",
      "CPA Offensif",
      options.querySelector('[aria-label="CPA offensifs"]'),
    ],
    [
      "closingMessage",
      "Mot d’ordre final",
      options.querySelector('[aria-label="Mot d’ordre final"]'),
    ],
  ];
  for (const [key, title, input] of definitions) {
    const card = el("section", "causerie-clean-card");
    card.dataset.phase = key;
    card.append(el("h3", "", title));
    const label = input.closest("label");
    label.firstChild.textContent = "Consignes";
    input.rows = 8;
    input.setAttribute("aria-label", title + " · Consignes");
    input.placeholder =
      key === "closingMessage"
        ? "Le message à transmettre au groupe…"
        : "Vos consignes essentielles…";
    card.append(label);
    grid.append(card);
    cards.set(key, card);
  }
  // Move unused controls rather than deleting their saved values or DOM hooks.
  for (const selector of [
    ".match-plan-top",
    ".match-plan-context-grid",
    ".match-plan-animations",
  ]) {
    const node = form.querySelector(selector);
    if (node) legacy.append(node);
  }
  legacy.append(options.querySelector(".causerie-eleven-fields"));
  const format = options
    .querySelector('select[aria-label="Format des animations des 11 slides"]')
    .closest("label");
  format.classList.add("causerie-clean-format");
  const body = el("div", "causerie-clean-body");
  const exportOptions = el("details", "causerie-export-options");
  exportOptions.append(el("summary", "", "Options d’export"), format);
  header.append(exportOptions);
  const objectives = form.querySelector(".match-plan-objectives");
  objectives.classList.add("causerie-clean-objectives");
  objectives.querySelector("legend").textContent = "Nos idées fortes";
  body.append(info, context, group, opponent, objectives, grid, actions);
  header.after(body);
  form.append(legacy);
  const status = $("causerie-ppt-status");
  if (status) actions.before(status);
  for (const button of root.querySelectorAll("button"))
    if (button.textContent.trim() === "Gérer mes visuels") button.remove();
  $("causerie-demos-open")?.remove();
  $("workflow-match-links")?.remove();
  $("personal-canva-download")?.setAttribute("hidden", "");
  $("personal-canva")?.setAttribute("hidden", "");
  root.querySelector(".tactical-animation-attach")?.setAttribute("hidden", "");
  options.hidden = true;
  function integrate() {
    for (const section of options.querySelectorAll(
      ".causerie-eleven-phases>section",
    )) {
      const key = section.dataset.phase,
        card = cards.get(key);
      if (!card) continue;
      const wasOpen = card.querySelector(".causerie-clean-library")?.open;
      card.querySelector(".causerie-clean-library")?.remove();
      const drawer = el("details", "causerie-clean-library"),
        summary = el("summary", "", "Exercices & animations · Mon Club");
      drawer.open = !!wasOpen;
      drawer.append(summary);
      section.querySelector("h4")?.remove();
      drawer.append(section);
      card.append(drawer);
      const count = () => {
        const n = section.querySelectorAll(
          "input[type=checkbox]:checked",
        ).length;
        summary.textContent = n
          ? n +
            " contenu" +
            (n > 1 ? "s" : "") +
            " sélectionné" +
            (n > 1 ? "s" : "") +
            " · animations et exercices"
          : "Choisir une animation déjà créée";
      };
      section.addEventListener("change", count);
      count();
    }
  }
  document.addEventListener("causerie:options-rendered", integrate);
  integrate();
  // Preserve the options module status even though its old container is hidden.
  const optionStatus = options.querySelector("[role=status]");
  if (optionStatus) actions.before(optionStatus);
  const leftovers = form.querySelector(":scope>.report-actions");
  if (leftovers && !leftovers.querySelector("button")) leftovers.hidden = true;
});
