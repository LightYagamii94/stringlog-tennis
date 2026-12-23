const STORAGE_KEY = "stringlog-data-v2";
const OLD_STORAGE_KEY = "stringlog-data-v1";
const DATA_VERSION = 5;
const MAX_RACKETS = 6;
const VIEWS = ["rackets", "tests", "stats"];
const THEMES = ["auto", "light", "dark"];

const state = loadData();
let selectedRacketId = state.selectedRacketId || "r1";
let selectedView = VIEWS.includes(state.selectedView) ? state.selectedView : "rackets";
let selectedTestType = state.selectedTestType === "tension" ? "tension" : "string";
let selectedStatsGroup = state.selectedStatsGroup === "tension" ? "tension" : "string";
let racketDraft = [];
let deferredPrompt = null;

const $ = (id) => document.getElementById(id);
// Data locale: toISOString() darebbe la data UTC, sbagliata dopo la mezzanotte italiana
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
};
const newId = () => crypto.randomUUID ? crypto.randomUUID() : String(Date.now());

const TEST_TYPES = {
  string: {
    label: "TEST CORDA",
    question: "Che corda stai testando?",
    intro: "Prova corde diverse e annota le sensazioni sessione dopo sessione.",
    empty: "Nessun test di corde"
  },
  tension: {
    label: "TEST TENSIONE",
    question: "Che tensione stai testando?",
    intro: "Prova tensioni diverse e annota come cambia la risposta della racchetta.",
    empty: "Nessun test di tensioni"
  }
};

function defaultState(){
  return {
    version: DATA_VERSION,
    selectedRacketId: "r1",
    rackets: [
      { id: "r1", name: "Racchetta 1" },
      { id: "r2", name: "Racchetta 2" }
    ],
    stringings: [],
    tests: [],
    settings: { reminderHours: 0, reminderDays: 0, theme: "auto" }
  };
}

function normalizeState(data){
  const out = data || defaultState();
  out.version = DATA_VERSION;
  out.rackets = (Array.isArray(out.rackets) ? out.rackets : [])
    .filter(r => r && r.id)
    .slice(0, MAX_RACKETS)
    .map(r => ({ id: String(r.id), name: String(r.name || "Racchetta") }));
  if(!out.rackets.length) out.rackets = defaultState().rackets;
  if(!out.rackets.some(r => r.id === out.selectedRacketId)){
    out.selectedRacketId = out.rackets[0].id;
  }
  if(!Array.isArray(out.stringings)) out.stringings = [];
  out.stringings.forEach(s => {
    if(!s.racketId) s.racketId = out.rackets[0].id;
    if(!Array.isArray(s.sessions)) s.sessions = [];
    if(!("notes" in s)) s.notes = "";
    s.sessions.forEach(sess => {
      if(!("notes" in sess)) sess.notes = "";
    });
  });
  if(!Array.isArray(out.tests)) out.tests = [];
  out.tests.forEach(t => {
    if(t.type !== "tension") t.type = "string";
    if(!Array.isArray(t.entries)) t.entries = [];
    t.entries = t.entries.filter(e => e && e.text);
    t.rating = Math.min(5, Math.max(0, Math.round(Number(t.rating) || 0)));
    if(typeof t.stringingId !== "string") t.stringingId = "";
  });
  const settings = { ...defaultState().settings, ...(out.settings || {}) };
  out.settings = {
    reminderHours: Math.max(0, Math.round(Number(settings.reminderHours) || 0)),
    reminderDays: Math.max(0, Math.round(Number(settings.reminderDays) || 0)),
    theme: THEMES.includes(settings.theme) ? settings.theme : "auto"
  };
  return out;
}

function loadData(){
  try{
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if(parsed && Array.isArray(parsed.stringings)){
      return normalizeState(parsed);
    }
  }catch(e){}

  try{
    const old = JSON.parse(localStorage.getItem(OLD_STORAGE_KEY));
    if(old && Array.isArray(old.stringings)){
      const migrated = defaultState();
      migrated.stringings = old.stringings.map(s => ({
        ...s,
        racketId: "r1",
        sessions: Array.isArray(s.sessions) ? s.sessions : []
      }));
      localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
      return migrated;
    }
  }catch(e){}

  return defaultState();
}

function saveData(){
  state.version = DATA_VERSION;
  state.selectedRacketId = selectedRacketId;
  state.selectedView = selectedView;
  state.selectedTestType = selectedTestType;
  state.selectedStatsGroup = selectedStatsGroup;
  try{
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }catch(e){
    alert("Non è stato possibile salvare i dati sul dispositivo (memoria piena o navigazione privata). Fai subito un backup.");
  }
  render();
}

function currentRacket(){
  return state.rackets.find(r => r.id === selectedRacketId) || state.rackets[0];
}

function stringingsFor(racketId){
  return state.stringings.filter(s => s.racketId === racketId);
}

function activeStringing(racketId = selectedRacketId){
  return state.stringings.find(s => s.racketId === racketId && !s.brokenDate) || null;
}

function findStringing(id){
  return state.stringings.find(s => s.id === id) || null;
}

function findTest(id){
  return state.tests.find(t => t.id === id) || null;
}

function racketName(id){
  return state.rackets.find(r => r.id === id)?.name || "";
}

function testTitle(t){
  return (t.type === "tension" ? t.tension : t.stringName) || "—";
}

function totalHours(s){
  return (s.sessions || []).reduce((sum, x) => sum + Number(x.hours || 0), 0);
}

function formatDate(iso){
  if(!iso) return "—";
  return new Intl.DateTimeFormat("it-IT",{day:"2-digit",month:"2-digit",year:"numeric"})
    .format(new Date(iso+"T12:00:00"));
}

function formatHours(hours){
  if(hours == null || Number.isNaN(hours)) return "—";
  const totalMinutes = Math.round(hours * 60);
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  if(h && m) return `${h}h ${m}m`;
  if(h) return `${h}h`;
  return `${m}m`;
}

function hoursToParts(value){
  const total = Math.round(Number(value || 0) * 60);
  return {h: Math.floor(total / 60), m: total % 60};
}

function partsToHours(h, m){
  return Number(h || 0) + Number(m || 0) / 60;
}

function escapeHtml(value){
  return String(value ?? "").replace(/[&<>"']/g, ch => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"
  }[ch]));
}

function render(){
  applyTheme();
  renderView();
  renderBackupStatus();
  renderRackets();
  renderActive();
  renderHistory();
  renderStats();
  renderTests();
  renderStatsView();
}

function applyTheme(){
  const theme = state.settings.theme;
  if(theme === "auto") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
}

function renderView(){
  VIEWS.forEach(view => {
    $(`view${view[0].toUpperCase()}${view.slice(1)}`).classList.toggle("hidden", selectedView !== view);
  });
  document.querySelectorAll(".nav-btn").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.view === selectedView);
  });
}

// Promemoria reincordatura: confronta l'incordatura con i limiti impostati
function restringStatus(s){
  const { reminderHours, reminderDays } = state.settings;
  const hours = totalHours(s);
  const days = Math.max(0, daysSince(s.date) || 0);
  const meters = [];
  if(reminderHours){
    meters.push({ label: "Ore di gioco", value: hours, limit: reminderHours, text: `${formatHours(hours)} su ${reminderHours}h` });
  }
  if(reminderDays){
    meters.push({ label: "Giorni montata", value: days, limit: reminderDays, text: `${days} su ${reminderDays} giorni` });
  }
  return { meters, due: meters.some(m => m.value >= m.limit) };
}

function restringHtml(s){
  const status = restringStatus(s);
  if(!status.meters.length) return "";
  return `
    <div class="restring ${status.due ? "due" : ""}">
      ${status.due
        ? `<div class="restring-title alert"><span aria-hidden="true">⏰</span> È ora di reincordare</div>`
        : `<div class="restring-title">Promemoria reincordatura</div>`}
      ${status.meters.map(m => `
        <div class="meter-row">
          <div class="meter-label"><span>${m.label}</span><strong>${m.text}</strong></div>
          <div class="meter ${m.value >= m.limit ? "over" : ""}" role="meter" aria-label="${m.label}"
            aria-valuemin="0" aria-valuemax="${m.limit}" aria-valuenow="${Math.round(m.value)}">
            <span style="width:${Math.min(100, m.value / m.limit * 100)}%"></span>
          </div>
        </div>`).join("")}
    </div>`;
}

function renderBackupStatus(){
  const hasData = state.stringings.length > 0 || state.tests.length > 0;
  const days = daysSince(state.lastBackupAt);
  const stale = hasData && (days == null || days > 30);
  $("backupStatus").textContent = days == null
    ? "Mai fatto"
    : `Ultimo: ${days === 0 ? "oggi" : days === 1 ? "ieri" : `${days} giorni fa`}`;
  $("backupStatus").classList.toggle("warn", stale);
}

function renderRackets(){
  const racket = currentRacket();
  $("selectedRacketTitle").textContent = racket.name;
  $("dialogRacketName").textContent = racket.name;

  $("racketSelector").innerHTML = state.rackets.map((r, index) => {
    const active = activeStringing(r.id);
    const status = active
      ? `${escapeHtml(active.stringName)} · ${formatHours(totalHours(active))}`
      : "Nessuna corda attiva";
    const due = active && restringStatus(active).due;

    return `
      <button class="racket-tab ${r.id === selectedRacketId ? "active" : ""}" data-racket-id="${escapeHtml(r.id)}" type="button">
        <span class="racket-number">RACCHETTA ${index + 1}</span>
        <span class="racket-name">${escapeHtml(r.name)}</span>
        <span class="racket-status">${status}</span>
        ${due ? `<span class="racket-due"><span aria-hidden="true">⏰</span> Da reincordare</span>` : ""}
      </button>`;
  }).join("");

  document.querySelectorAll(".racket-tab").forEach(btn => {
    btn.addEventListener("click", () => {
      selectedRacketId = btn.dataset.racketId;
      saveData();
    });
  });
}

function sessionsNewestFirst(stringing){
  return (stringing.sessions || []).map((session, index) => ({...session, _index:index}))
    .sort((a,b) => (b.date || "").localeCompare(a.date || "") || b._index - a._index);
}

function daysSince(iso){
  if(!iso) return null;
  const [y, m, d] = iso.split("-").map(Number);
  const [ty, tm, td] = today().split("-").map(Number);
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(y, m - 1, d)) / 86400000);
}

function sessionHtml(stringing, session, index, showDelete = true){
  return `
    <div class="session">
      <div class="session-main">
        <span>${formatDate(session.date)} · <strong>${formatHours(session.hours)}</strong></span>
        ${session.notes ? `<small>${escapeHtml(session.notes)}</small>` : ""}
      </div>
      <div></div>
      <div class="session-actions">
        <button class="mini-btn edit-session" type="button"
          data-stringing-id="${escapeHtml(stringing.id)}" data-session-index="${index}">Modifica</button>
        ${showDelete ? `<button class="mini-btn delete delete-session" type="button"
          data-stringing-id="${escapeHtml(stringing.id)}" data-session-index="${index}">Elimina</button>` : ""}
      </div>
    </div>`;
}

function bindSessionButtons(scope = document){
  scope.querySelectorAll(".edit-session").forEach(btn => {
    btn.addEventListener("click", () => {
      openEditSessionDialog(btn.dataset.stringingId, Number(btn.dataset.sessionIndex));
    });
  });
  scope.querySelectorAll(".delete-session").forEach(btn => {
    btn.addEventListener("click", () => {
      deleteSession(btn.dataset.stringingId, Number(btn.dataset.sessionIndex));
    });
  });
}

function renderActive(){
  const holder = $("activeCard");
  const current = activeStringing();

  if(!current){
    holder.innerHTML = $("emptyActiveTemplate").innerHTML;
    return;
  }

  const hours = totalHours(current);
  const sessions = sessionsNewestFirst(current)
    .map(s => sessionHtml(current, s, s._index))
    .join("");
  const days = daysSince(current.date);

  holder.innerHTML = `
    <article class="active-card">
      <div class="active-head">
        <div>
          <h3>${escapeHtml(current.stringName)}</h3>
          <p>${escapeHtml(currentRacket().name)}</p>
        </div>
        <div class="hours-ring">
          <strong>${new Intl.NumberFormat("it-IT",{maximumFractionDigits: hours < 100 ? 1 : 0}).format(hours)}</strong>
          <span>ORE</span>
        </div>
      </div>

      <div class="meta">
        <div><span>Incordata</span><strong>${formatDate(current.date)}</strong>${days > 0 ? `<small>${days === 1 ? "ieri" : `${days} giorni fa`}</small>` : ""}</div>
        <div><span>Tensione</span><strong>${escapeHtml(current.tension || "—")}</strong></div>
        <div><span>Calibro</span><strong>${escapeHtml(current.gauge || "—")}</strong></div>
        <div><span>Sessioni</span><strong>${(current.sessions || []).length}</strong></div>
      </div>

      ${restringHtml(current)}

      <div class="actions">
        <button id="addHoursBtn" class="primary" type="button">+ Aggiungi ore</button>
        <button id="editActiveBtn" class="ghost" type="button">Modifica</button>
        <button id="markBrokenBtn" class="ghost" type="button">Corda rotta</button>
      </div>
      <div class="secondary-actions">
        <button id="deleteActiveBtn" class="soft-danger" type="button">Elimina incordatura</button>
        <span></span>
      </div>

      ${(current.sessions || []).length ? `
      <div class="session-list">
        <h4>Sessioni di gioco — puoi correggerle in qualsiasi momento</h4>
        ${sessions}
      </div>` : ""}
    </article>`;

  $("addHoursBtn").addEventListener("click", openHoursDialog);
  $("editActiveBtn").addEventListener("click", () => openEditStringingDialog(current.id));
  $("markBrokenBtn").addEventListener("click", openBreakDialog);
  $("deleteActiveBtn").addEventListener("click", () => deleteStringing(current.id));
  bindSessionButtons(holder);
}

function renderHistory(){
  const history = stringingsFor(selectedRacketId)
    .filter(s => s.brokenDate)
    .sort((a,b) => b.brokenDate.localeCompare(a.brokenDate));

  if(!history.length){
    $("historyList").innerHTML = `<div class="no-history">Le incordature concluse di questa racchetta appariranno qui.</div>`;
    return;
  }

  $("historyList").innerHTML = history.map(s => {
    const sessions = sessionsNewestFirst(s).map(session => sessionHtml(s, session, session._index)).join("");
    return `
      <article class="history-item">
        <div class="history-top">
          <div>
            <h3>${escapeHtml(s.stringName)}</h3>
            <p>${formatDate(s.date)} → ${formatDate(s.brokenDate)}</p>
          </div>
          <div class="history-hours">${formatHours(totalHours(s))}</div>
        </div>
        <div class="history-meta">
          ${s.gauge ? `<span class="chip">${escapeHtml(s.gauge)}</span>` : ""}
          ${s.tension ? `<span class="chip">${escapeHtml(s.tension)}</span>` : ""}
          <span class="chip">${s.sessions.length} ${s.sessions.length === 1 ? "sessione" : "sessioni"}</span>
        </div>
        <div class="history-actions">
          <button class="mini-btn edit-history" data-id="${escapeHtml(s.id)}" type="button">Modifica</button>
          <button class="mini-btn delete delete-history" data-id="${escapeHtml(s.id)}" type="button">Elimina</button>
        </div>
        ${(s.sessions || []).length ? `
          <details class="history-sessions">
            <summary>Mostra / correggi sessioni di gioco</summary>
            ${sessions}
          </details>` : ""}
      </article>`;
  }).join("");

  document.querySelectorAll(".edit-history").forEach(btn => {
    btn.addEventListener("click", () => openEditStringingDialog(btn.dataset.id));
  });

  document.querySelectorAll(".delete-history").forEach(btn => {
    btn.addEventListener("click", () => deleteStringing(btn.dataset.id));
  });

  bindSessionButtons($("historyList"));
}

function renderStats(){
  const all = stringingsFor(selectedRacketId);
  const closed = all.filter(s => s.brokenDate);
  const values = closed.map(totalHours);
  $("statCount").textContent = all.length;
  $("statAverage").textContent = values.length
    ? formatHours(values.reduce((a,b)=>a+b,0)/values.length) : "—";
  $("statBest").textContent = values.length ? formatHours(Math.max(...values)) : "—";
}

function groupKey(value){
  return String(value || "").trim().toLowerCase().replace(/\s+/g, " ");
}

function average(values){
  return values.length ? values.reduce((a,b) => a + b, 0) / values.length : null;
}

function statsGroups(field){
  const groups = new Map();
  [...state.stringings]
    .sort((a,b) => (b.date || "").localeCompare(a.date || ""))
    .forEach(s => {
      const key = groupKey(s[field]);
      if(!groups.has(key)){
        groups.set(key, { label: key ? "" : (field === "tension" ? "Tensione non indicata" : "Corda non indicata"), items: [] });
      }
      groups.get(key).items.push(s);
    });

  // Nome mostrato: la grafia più recente con le maiuscole (es. "RPM Blast" invece di "rpm blast")
  groups.forEach((g, key) => {
    if(!key) return;
    const spellings = g.items.map(s => s[field].trim().replace(/\s+/g, " "));
    g.label = spellings.find(name => name !== name.toLowerCase()) || spellings[0];
  });

  return [...groups.values()].map(g => {
    const closed = g.items.filter(s => s.brokenDate);
    const hours = closed.map(totalHours);
    const days = closed.map(s => daysSince(s.date) - daysSince(s.brokenDate)).filter(d => d >= 0);
    return {
      label: g.label,
      closed: closed.length,
      active: g.items.length - closed.length,
      avg: average(hours),
      best: hours.length ? Math.max(...hours) : null,
      avgDays: average(days),
      rackets: [...new Set(g.items.map(s => racketName(s.racketId)).filter(Boolean))]
    };
  }).sort((a,b) => (b.avg ?? -1) - (a.avg ?? -1) || (b.closed + b.active) - (a.closed + a.active));
}

function renderStatsView(){
  const all = state.stringings;
  const closedHours = all.filter(s => s.brokenDate).map(totalHours);
  const avg = average(closedHours);
  $("sumHours").textContent = all.length ? formatHours(all.reduce((sum, s) => sum + totalHours(s), 0)) : "—";
  $("sumCount").textContent = all.length;
  $("sumAverage").textContent = avg == null ? "—" : formatHours(avg);

  document.querySelectorAll(".stats-segment").forEach(btn => {
    const active = btn.dataset.group === selectedStatsGroup;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-selected", String(active));
  });

  if(!all.length){
    $("statsList").innerHTML = `<div class="no-history">Le statistiche appariranno quando avrai registrato delle incordature.</div>`;
    return;
  }

  const groups = statsGroups(selectedStatsGroup === "tension" ? "tension" : "stringName");
  const max = Math.max(...groups.map(g => g.avg || 0)) || 1;
  $("statsList").innerHTML = groups.map(g => {
    const details = [
      g.closed ? `${g.closed} ${g.closed === 1 ? "conclusa" : "concluse"}` : "",
      g.active ? `${g.active} in corso` : "",
      g.best != null && g.closed > 1 ? `record ${formatHours(g.best)}` : "",
      g.avgDays != null ? `durata media ${Math.round(g.avgDays)} giorni` : ""
    ].filter(Boolean).join(" · ");
    return `
      <article class="stat-row">
        <div class="stat-row-head">
          <h3>${escapeHtml(g.label)}</h3>
          <strong>${g.avg == null ? "in corso" : formatHours(g.avg)}</strong>
        </div>
        ${g.avg == null ? "" : `<div class="bar" aria-hidden="true"><span style="width:${Math.max(2, g.avg / max * 100)}%"></span></div>`}
        <p class="stat-row-meta">${details}</p>
        ${g.rackets.length ? `<div class="history-meta">${g.rackets.map(r => `<span class="chip">${escapeHtml(r)}</span>`).join("")}</div>` : ""}
      </article>`;
  }).join("");
}

function ratingHtml(rating){
  if(!rating) return "";
  return `<div class="rating" aria-label="Voto ${rating} su 5">${"★".repeat(rating)}<span class="off">${"★".repeat(5 - rating)}</span></div>`;
}

function noteHtml(test, entry, index){
  return `
    <div class="session note-entry">
      <div class="session-main">
        <span class="note-date">${formatDate(entry.date)}</span>
        <p class="note-text">${escapeHtml(entry.text)}</p>
      </div>
      <div></div>
      <div class="session-actions">
        <button class="mini-btn edit-note" type="button"
          data-test-id="${escapeHtml(test.id)}" data-note-index="${index}">Modifica</button>
        <button class="mini-btn delete delete-note" type="button"
          data-test-id="${escapeHtml(test.id)}" data-note-index="${index}">Elimina</button>
      </div>
    </div>`;
}

function testHtml(t){
  const secondary = t.type === "tension"
    ? t.stringName
    : (t.tension ? `Tensione ${t.tension}` : "");
  const racket = racketName(t.racketId);
  const linked = findStringing(t.stringingId);
  const notes = t.entries.map((entry, index) => ({...entry, _index:index}))
    .sort((a,b) => (b.date || "").localeCompare(a.date || ""))
    .map(entry => noteHtml(t, entry, entry._index))
    .join("");

  return `
    <article class="history-item test-item">
      <div class="history-top">
        <div>
          <h3>${escapeHtml(testTitle(t))}</h3>
          <p>${secondary ? `${escapeHtml(secondary)} · ` : ""}dal ${formatDate(t.date)}</p>
        </div>
        ${ratingHtml(t.rating)}
      </div>
      <div class="history-meta">
        ${t.gauge ? `<span class="chip">${escapeHtml(t.gauge)}</span>` : ""}
        ${racket ? `<span class="chip">${escapeHtml(racket)}</span>` : ""}
        ${linked ? `<span class="chip chip-strong">⏱ ${formatHours(totalHours(linked))} giocate${linked.brokenDate ? " · conclusa" : ""}</span>` : ""}
        <span class="chip">${t.entries.length} ${t.entries.length === 1 ? "nota" : "note"}</span>
      </div>
      <div class="history-actions">
        <button class="mini-btn add-note" data-id="${escapeHtml(t.id)}" type="button">+ Nota</button>
        <button class="mini-btn edit-test" data-id="${escapeHtml(t.id)}" type="button">Modifica</button>
        <button class="mini-btn delete delete-test" data-id="${escapeHtml(t.id)}" type="button">Elimina</button>
      </div>
      ${t.entries.length ? `<div class="test-notes">${notes}</div>` : ""}
    </article>`;
}

function renderTests(){
  const type = TEST_TYPES[selectedTestType];
  document.querySelectorAll(".segment[data-test-type]").forEach(btn => {
    const active = btn.dataset.testType === selectedTestType;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-selected", String(active));
  });
  $("countString").textContent = state.tests.filter(t => t.type === "string").length;
  $("countTension").textContent = state.tests.filter(t => t.type === "tension").length;
  $("testIntro").textContent = type.intro;

  const tests = state.tests
    .filter(t => t.type === selectedTestType)
    .sort((a,b) => (b.date || "").localeCompare(a.date || ""));

  if(!tests.length){
    $("testList").innerHTML = `
      <div class="empty-card">
        <div class="ball">🧪</div>
        <h3>${type.empty}</h3>
        <p>Inizia il primo test: potrai aggiungere note dopo ogni sessione e modificarle quando vuoi.</p>
        <button id="emptyNewTestBtn" class="primary empty-action" type="button">+ Inizia un test</button>
      </div>`;
    $("emptyNewTestBtn").addEventListener("click", () => openTestDialog());
    return;
  }

  $("testList").innerHTML = tests.map(testHtml).join("");

  document.querySelectorAll(".add-note").forEach(btn => {
    btn.addEventListener("click", () => openNoteDialog(btn.dataset.id));
  });
  document.querySelectorAll(".edit-test").forEach(btn => {
    btn.addEventListener("click", () => openTestDialog(btn.dataset.id));
  });
  document.querySelectorAll(".delete-test").forEach(btn => {
    btn.addEventListener("click", () => deleteTest(btn.dataset.id));
  });
  document.querySelectorAll(".edit-note").forEach(btn => {
    btn.addEventListener("click", () => openNoteDialog(btn.dataset.testId, Number(btn.dataset.noteIndex)));
  });
  document.querySelectorAll(".delete-note").forEach(btn => {
    btn.addEventListener("click", () => deleteNote(btn.dataset.testId, Number(btn.dataset.noteIndex)));
  });
}

function openStringingDialog(){
  if(activeStringing()){
    alert("Questa racchetta ha già un'incordatura attiva. Segnala prima la rottura della corda corrente.");
    return;
  }
  $("stringingForm").reset();
  $("stringDate").value = today();
  $("dialogRacketName").textContent = currentRacket().name;
  openDialog("stringingDialog");
}

function openEditStringingDialog(id){
  const s = findStringing(id);
  if(!s) return;

  $("editStringingId").value = s.id;
  $("editStringDate").value = s.date || today();
  $("editStringName").value = s.stringName || "";
  $("editGauge").value = s.gauge || "";
  $("editTension").value = s.tension || "";
  $("editNotes").value = s.notes || "";
  $("editBrokenDate").value = s.brokenDate || "";

  const isClosed = Boolean(s.brokenDate);
  $("editBrokenDateWrap").classList.toggle("hidden", !isClosed);

  openDialog("editStringingDialog");
}

function openHoursDialog(){
  $("hoursForm").reset();
  $("playDate").value = today();
  $("playDate").min = activeStringing()?.date || "";
  $("playHours").value = 1;
  $("playMinutes").value = 0;
  openDialog("hoursDialog");
}

function openEditSessionDialog(stringingId, index){
  const s = findStringing(stringingId);
  const session = s?.sessions?.[index];
  if(!s || !session) return;

  const parts = hoursToParts(session.hours);
  $("editSessionStringingId").value = stringingId;
  $("editSessionIndex").value = String(index);
  $("editPlayDate").value = session.date || today();
  $("editPlayHours").value = parts.h;
  $("editPlayMinutes").value = parts.m;
  $("editPlayNotes").value = session.notes || "";
  openDialog("editSessionDialog");
}

function openBreakDialog(){
  $("breakForm").reset();
  $("breakDate").value = today();
  $("breakDate").min = activeStringing()?.date || "";
  openDialog("breakDialog");
}

function deleteStringing(id){
  const s = findStringing(id);
  if(!s) return;

  const label = s.brokenDate ? "questa incordatura dallo storico" : "l'incordatura attiva";
  if(!confirm(`Eliminare ${label}? Verranno eliminate anche tutte le ore di gioco associate. Questa operazione non può essere annullata.`)){
    return;
  }

  const idx = state.stringings.findIndex(x => x.id === id);
  if(idx >= 0){
    state.stringings.splice(idx,1);
    state.tests.forEach(t => { if(t.stringingId === id) t.stringingId = ""; });
    saveData();
  }
}

function deleteSession(stringingId, index){
  const s = findStringing(stringingId);
  const session = s?.sessions?.[index];
  if(!s || !session) return;

  if(!confirm(`Eliminare la sessione di ${formatHours(session.hours)} del ${formatDate(session.date)}?`)){
    return;
  }

  s.sessions.splice(index,1);
  saveData();
}

function setRatingInput(value){
  $("testRating").value = String(value);
  document.querySelectorAll("#ratingInput .star").forEach(star => {
    star.classList.toggle("on", Number(star.dataset.value) <= value);
  });
}

function setTestLayout(type){
  const isString = type === "string";
  $("testStringWrap").classList.toggle("main-field", isString);
  $("testTensionWrap").classList.toggle("main-field", !isString);
  $("testStringLabel").textContent = isString ? TEST_TYPES.string.question : "Corda";
  $("testTensionLabel").textContent = isString ? "Tensione" : TEST_TYPES.tension.question;
  $("testString").required = isString;
  $("testTension").required = !isString;
}

function stringingLabel(s, withRacket){
  return [
    s.stringName,
    s.tension,
    withRacket ? racketName(s.racketId) : "",
    s.brokenDate ? `${formatDate(s.date)} → ${formatDate(s.brokenDate)}` : `dal ${formatDate(s.date)} (attiva)`
  ].filter(Boolean).join(" · ");
}

function fillStringingOptions(racketId, selected){
  const list = state.stringings
    .filter(s => !racketId || s.racketId === racketId)
    .sort((a,b) => (b.date || "").localeCompare(a.date || ""));
  $("testStringing").innerHTML = `<option value="">Nessuna</option>` +
    list.map(s => `<option value="${escapeHtml(s.id)}">${escapeHtml(stringingLabel(s, !racketId))}</option>`).join("");
  $("testStringing").value = list.some(s => s.id === selected) ? selected : "";
}

function openTestDialog(id){
  const t = id ? findTest(id) : null;
  if(id && !t) return;
  const type = t ? t.type : selectedTestType;

  $("testForm").reset();
  $("testId").value = t ? t.id : "";
  $("testType").value = type;
  $("testRacket").innerHTML = `<option value="">Nessuna</option>` +
    state.rackets.map(r => `<option value="${escapeHtml(r.id)}">${escapeHtml(r.name)}</option>`).join("");

  if(t){
    $("testString").value = t.stringName || "";
    $("testTension").value = t.tension || "";
    $("testGauge").value = t.gauge || "";
    $("testDate").value = t.date || today();
    $("testRacket").value = t.racketId || "";
    fillStringingOptions($("testRacket").value, t.stringingId);
  }else{
    // Parte dall'incordatura attiva della racchetta selezionata, se c'è
    const active = activeStringing();
    $("testString").value = active?.stringName || "";
    $("testTension").value = active?.tension || "";
    $("testGauge").value = active?.gauge || "";
    $("testDate").value = today();
    $("testRacket").value = selectedRacketId;
    fillStringingOptions(selectedRacketId, active?.id || "");
  }

  setRatingInput(t ? t.rating : 0);
  setTestLayout(type);
  $("testDialogLabel").textContent = TEST_TYPES[type].label;
  $("testDialogTitle").textContent = t ? "Modifica test" : "Nuovo test";
  $("testFirstNoteWrap").classList.toggle("hidden", Boolean(t));
  openDialog("testDialog");
}

function openNoteDialog(testId, index = null){
  const t = findTest(testId);
  const entry = index == null ? null : t?.entries?.[index];
  if(!t || (index != null && !entry)) return;

  $("noteForm").reset();
  $("noteTestId").value = t.id;
  $("noteIndex").value = index == null ? "" : String(index);
  $("noteDate").value = entry ? entry.date || today() : today();
  $("noteText").value = entry ? entry.text : "";
  $("noteDialogTestName").textContent = `${TEST_TYPES[t.type].label} · ${testTitle(t)}`;
  $("noteDialogTitle").textContent = entry ? "Modifica nota" : "Nuova nota";
  openDialog("noteDialog");
}

function deleteTest(id){
  const t = findTest(id);
  if(!t) return;

  if(!confirm(`Eliminare il test "${testTitle(t)}"? Verranno eliminate anche tutte le note associate. Questa operazione non può essere annullata.`)){
    return;
  }

  state.tests.splice(state.tests.indexOf(t), 1);
  saveData();
}

function deleteNote(testId, index){
  const t = findTest(testId);
  const entry = t?.entries?.[index];
  if(!t || !entry) return;

  if(!confirm(`Eliminare la nota del ${formatDate(entry.date)}?`)){
    return;
  }

  t.entries.splice(index, 1);
  saveData();
}

// Ogni finestra aggiunge un passo alla cronologia: il tasto indietro di Android la chiude
function openDialog(id){
  $(id).showModal();
  history.pushState({ view: selectedView, dialog: true }, "");
}

document.querySelectorAll("dialog").forEach(dialog => {
  dialog.addEventListener("close", () => {
    if(history.state?.dialog) history.back();
  });
});

// Le pagine Test e Statistiche sono un passo avanti rispetto a Racchette:
// il tasto indietro riporta alle racchette invece di chiudere l'app
function setView(view){
  if(view === selectedView) return;
  if(view === "rackets" && history.state?.view && history.state.view !== "rackets"){
    history.back();
    return;
  }
  if(selectedView === "rackets") history.pushState({ view }, "");
  else history.replaceState({ view }, "");
  selectedView = view;
  saveData();
  window.scrollTo(0, 0);
}

window.addEventListener("popstate", () => {
  document.querySelectorAll("dialog[open]").forEach(dialog => dialog.close());
  const view = VIEWS.includes(history.state?.view) ? history.state.view : "rackets";
  if(view !== selectedView){
    selectedView = view;
    saveData();
    window.scrollTo(0, 0);
  }
});

if(!history.state){
  history.replaceState({ view: "rackets" }, "");
  if(selectedView !== "rackets") history.pushState({ view: selectedView }, "");
}else if(history.state.dialog){
  history.replaceState({ view: selectedView }, "");
}

// La × chiude il dialog senza inviare il modulo (altrimenti salverebbe i dati)
document.querySelectorAll("dialog .icon-btn").forEach(btn => {
  btn.addEventListener("click", (e) => {
    e.preventDefault();
    btn.closest("dialog").close();
  });
});

$("newStringingBtn").addEventListener("click", openStringingDialog);

$("stringingForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const item = {
    id: newId(),
    racketId: selectedRacketId,
    date: $("stringDate").value,
    stringName: $("stringName").value.trim(),
    gauge: $("gauge").value.trim(),
    tension: $("tension").value.trim(),
    notes: $("notes").value.trim(),
    sessions: [],
    brokenDate: null
  };
  state.stringings.unshift(item);
  $("stringingDialog").close();
  saveData();
});

$("editStringingForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const s = findStringing($("editStringingId").value);
  if(!s) return;

  const brokenDate = $("editBrokenDate").value || s.brokenDate;
  if(s.brokenDate && brokenDate < $("editStringDate").value){
    alert("La data di rottura non può essere precedente alla data di incordatura.");
    return;
  }

  s.date = $("editStringDate").value;
  s.stringName = $("editStringName").value.trim();
  s.gauge = $("editGauge").value.trim();
  s.tension = $("editTension").value.trim();
  s.notes = $("editNotes").value.trim();

  if(s.brokenDate){
    s.brokenDate = brokenDate;
  }

  $("editStringingDialog").close();
  saveData();
});

$("hoursForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const current = activeStringing();
  if(!current) return;

  const hours = partsToHours($("playHours").value, $("playMinutes").value);
  if(hours <= 0){
    alert("Inserisci una durata maggiore di zero.");
    return;
  }

  current.sessions.push({
    date: $("playDate").value,
    hours,
    notes: $("playNotes").value.trim()
  });

  $("hoursDialog").close();
  saveData();
});

$("editSessionForm").addEventListener("submit", (e) => {
  e.preventDefault();

  const s = findStringing($("editSessionStringingId").value);
  const index = Number($("editSessionIndex").value);
  const session = s?.sessions?.[index];
  if(!s || !session) return;

  const hours = partsToHours($("editPlayHours").value, $("editPlayMinutes").value);
  if(hours <= 0){
    alert("Inserisci una durata maggiore di zero.");
    return;
  }

  session.date = $("editPlayDate").value;
  session.hours = hours;
  session.notes = $("editPlayNotes").value.trim();

  $("editSessionDialog").close();
  saveData();
});

$("breakForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const current = activeStringing();
  if(!current) return;
  current.brokenDate = $("breakDate").value;
  $("breakDialog").close();
  saveData();
});

function syncRacketDraft(){
  document.querySelectorAll(".racket-name-input").forEach(input => {
    racketDraft[Number(input.dataset.index)].name = input.value;
  });
}

function renderRacketRows(){
  $("racketRows").innerHTML = racketDraft.map((r, i) => `
    <div class="racket-row">
      <label>Racchetta ${i + 1}
        <input class="racket-name-input" data-index="${i}" type="text" maxlength="40" value="${escapeHtml(r.name)}" required />
      </label>
      ${racketDraft.length > 1 ? `<button class="mini-btn delete remove-racket" data-index="${i}" type="button">Elimina</button>` : ""}
    </div>`).join("");
  $("addRacketBtn").classList.toggle("hidden", racketDraft.length >= MAX_RACKETS);

  document.querySelectorAll(".remove-racket").forEach(btn => {
    btn.addEventListener("click", () => {
      syncRacketDraft();
      const r = racketDraft[Number(btn.dataset.index)];
      const count = stringingsFor(r.id).length;
      const name = r.name.trim() || `Racchetta ${Number(btn.dataset.index) + 1}`;
      const message = count
        ? `Eliminare "${name}"? Al salvataggio verranno eliminate anche le sue ${count === 1 ? "incordatura" : `${count} incordature`} con le ore di gioco.`
        : `Eliminare "${name}"?`;
      if(!confirm(message)) return;
      racketDraft.splice(Number(btn.dataset.index), 1);
      renderRacketRows();
    });
  });
}

$("editRacketsBtn").addEventListener("click", () => {
  racketDraft = state.rackets.map(r => ({...r}));
  renderRacketRows();
  openDialog("racketsDialog");
});

$("addRacketBtn").addEventListener("click", () => {
  syncRacketDraft();
  if(racketDraft.length >= MAX_RACKETS) return;
  racketDraft.push({ id: newId(), name: `Racchetta ${racketDraft.length + 1}` });
  renderRacketRows();
  document.querySelector(`.racket-name-input[data-index="${racketDraft.length - 1}"]`)?.select();
});

$("racketsForm").addEventListener("submit", (e) => {
  e.preventDefault();
  syncRacketDraft();
  if(racketDraft.some(r => !r.name.trim())) return;

  const keep = new Set(racketDraft.map(r => r.id));
  state.rackets = racketDraft.map(r => ({ id: r.id, name: r.name.trim() }));
  state.stringings = state.stringings.filter(s => keep.has(s.racketId));
  state.tests.forEach(t => {
    if(t.racketId && !keep.has(t.racketId)) t.racketId = "";
    if(t.stringingId && !findStringing(t.stringingId)) t.stringingId = "";
  });
  if(!keep.has(selectedRacketId)) selectedRacketId = state.rackets[0].id;

  $("racketsDialog").close();
  saveData();
});

// --- Impostazioni
$("settingsBtn").addEventListener("click", () => {
  $("reminderHours").value = state.settings.reminderHours || "";
  $("reminderDays").value = state.settings.reminderDays || "";
  $("themeSelect").value = state.settings.theme;
  openDialog("settingsDialog");
});

$("settingsForm").addEventListener("submit", (e) => {
  e.preventDefault();
  state.settings = {
    reminderHours: Math.max(0, Math.round(Number($("reminderHours").value) || 0)),
    reminderDays: Math.max(0, Math.round(Number($("reminderDays").value) || 0)),
    theme: THEMES.includes($("themeSelect").value) ? $("themeSelect").value : "auto"
  };
  $("settingsDialog").close();
  saveData();
});

document.querySelectorAll(".nav-btn").forEach(btn => {
  btn.addEventListener("click", () => setView(btn.dataset.view));
});

document.querySelectorAll(".stats-segment").forEach(btn => {
  btn.addEventListener("click", () => {
    selectedStatsGroup = btn.dataset.group;
    saveData();
  });
});

document.querySelectorAll(".segment[data-test-type]").forEach(btn => {
  btn.addEventListener("click", () => {
    selectedTestType = btn.dataset.testType;
    saveData();
  });
});

$("newTestBtn").addEventListener("click", () => openTestDialog());

$("testRacket").addEventListener("change", () => {
  fillStringingOptions($("testRacket").value, $("testStringing").value);
});

// Scegliendo un'incordatura si completano i campi ancora vuoti
$("testStringing").addEventListener("change", () => {
  const s = findStringing($("testStringing").value);
  if(!s) return;
  if($("testRacket").value !== s.racketId){
    $("testRacket").value = s.racketId;
    fillStringingOptions(s.racketId, s.id);
  }
  if(!$("testString").value.trim()) $("testString").value = s.stringName || "";
  if(!$("testTension").value.trim()) $("testTension").value = s.tension || "";
  if(!$("testGauge").value.trim()) $("testGauge").value = s.gauge || "";
});

document.querySelectorAll("#ratingInput .star").forEach(star => {
  star.addEventListener("click", () => {
    const value = Number(star.dataset.value);
    // Un secondo tocco sulla stessa stella toglie il voto
    setRatingInput(Number($("testRating").value) === value ? 0 : value);
  });
});

$("testForm").addEventListener("submit", (e) => {
  e.preventDefault();

  const data = {
    type: $("testType").value === "tension" ? "tension" : "string",
    date: $("testDate").value,
    stringName: $("testString").value.trim(),
    tension: $("testTension").value.trim(),
    gauge: $("testGauge").value.trim(),
    racketId: $("testRacket").value,
    stringingId: $("testStringing").value,
    rating: Number($("testRating").value) || 0
  };

  const t = findTest($("testId").value);
  if(t){
    Object.assign(t, data);
  }else{
    const firstNote = $("testFirstNote").value.trim();
    state.tests.unshift({
      id: newId(),
      ...data,
      entries: firstNote ? [{date: data.date, text: firstNote}] : []
    });
  }

  $("testDialog").close();
  saveData();
});

$("noteForm").addEventListener("submit", (e) => {
  e.preventDefault();

  const t = findTest($("noteTestId").value);
  if(!t) return;

  const text = $("noteText").value.trim();
  if(!text){
    alert("Scrivi il testo della nota.");
    return;
  }

  const entry = {date: $("noteDate").value, text};
  const index = $("noteIndex").value;
  if(index === ""){
    t.entries.push(entry);
  }else if(t.entries[Number(index)]){
    t.entries[Number(index)] = entry;
  }

  $("noteDialog").close();
  saveData();
});

$("exportBtn").addEventListener("click", async () => {
  const payload = {
    app: "StringLog Tennis",
    version: DATA_VERSION,
    exportedAt: new Date().toISOString(),
    data: state
  };
  const json = JSON.stringify(payload,null,2);

  // Sul telefono apre il menu di condivisione, da cui si può scegliere Google Drive.
  // Il file è .txt perché Chrome non permette di condividere file .json; il contenuto resta JSON.
  const file = new File([json], `stringlog-backup-${today()}.txt`, {type:"text/plain"});
  if(navigator.canShare?.({files:[file]})){
    try{
      await navigator.share({files:[file], title:"Backup StringLog"});
      markBackupDone();
      return;
    }catch(e){
      if(e.name === "AbortError") return;
    }
  }

  const blob = new Blob([json], {type:"application/json"});
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `stringlog-backup-${today()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  markBackupDone();
});

function markBackupDone(){
  state.lastBackupAt = today();
  saveData();
}

$("importBtn").addEventListener("click", () => $("importInput").click());

$("importInput").addEventListener("change", async (event) => {
  const file = event.target.files?.[0];
  if(!file) return;
  try{
    const parsed = JSON.parse(await file.text());
    const incoming = parsed?.data?.stringings ? parsed.data : parsed;
    if(!incoming || !Array.isArray(incoming.stringings)) throw new Error("Formato non valido");

    let normalized;
    if(Array.isArray(incoming.rackets)){
      normalized = normalizeState(incoming);
    }else{
      normalized = defaultState();
      normalized.stringings = incoming.stringings.map(s => ({
        ...s,
        racketId: "r1",
        sessions: Array.isArray(s.sessions) ? s.sessions : []
      }));
    }

    if(!confirm("Ripristinare questo backup? I dati attuali verranno sostituiti.")) return;

    state.rackets = normalized.rackets;
    state.stringings = normalized.stringings;
    state.tests = normalized.tests;
    if(incoming.settings) state.settings = normalized.settings;
    selectedRacketId = normalized.selectedRacketId || state.rackets[0].id;
    saveData();
    alert("Backup ripristinato.");
  }catch(e){
    alert("Questo file non sembra essere un backup valido di StringLog.");
  }finally{
    event.target.value = "";
  }
});

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredPrompt = e;
  $("installBtn").classList.remove("hidden");
});

$("installBtn").addEventListener("click", async () => {
  if(!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  $("installBtn").classList.add("hidden");
});

window.addEventListener("appinstalled", () => {
  deferredPrompt = null;
  $("installBtn").classList.add("hidden");
});

if("serviceWorker" in navigator){
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js"));
}

render();
