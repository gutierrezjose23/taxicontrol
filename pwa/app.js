import {
  calculateExpenses,
  calculateIncome,
  createInitialState,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  monthlyTotals,
  parseAmount,
  parseLegacyText,
  POCKETS,
  pocketBalance,
  salaryAssignable,
  STORAGE_KEY,
  validateState,
} from "./model.mjs";

const view = document.querySelector("#view");
const notice = document.querySelector("#notice");
const tabs = [...document.querySelectorAll(".tabs [data-tab]")];
const modeButtons = [...document.querySelectorAll("[data-mode]")];
const MODE_STORAGE_KEY = "taxicontrol.mode.v1";
let activeTab = "inicio";
let state;
let mode = "taxi";
let loadError = "";

function localDate(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function currentMonth() {
  return localDate().slice(0, 7);
}

function modeName() {
  return mode === "colectivo" ? "Colectivo" : "Taxi";
}

function money(cents) {
  return `S/ ${new Intl.NumberFormat("es-PE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cents / 100)}`;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

function showNotice(message, isError = false) {
  notice.textContent = message;
  notice.classList.toggle("error", isError);
  notice.hidden = !message;
}

function load() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? validateState(JSON.parse(stored)) : createInitialState();
  } catch (error) {
    loadError = `No se pudieron leer los datos guardados: ${error.message}`;
    showNotice(`${loadError} No se guardarán cambios para proteger el historial.`, true);
    return createInitialState();
  }
}

function loadMode() {
  try {
    const stored = localStorage.getItem(MODE_STORAGE_KEY);
    if (!stored || stored === "taxi" || stored === "colectivo") return stored || "taxi";
    showNotice("La modalidad guardada no es válida. Se usará Taxi.", true);
    return "taxi";
  } catch (error) {
    if (!loadError) loadError = `No se pudo leer la modalidad: ${error.message}`;
    showNotice(`${loadError} No se guardarán cambios para proteger los datos.`, true);
    return "taxi";
  }
}

function commit(nextState, message) {
  try {
    if (loadError) throw new Error(loadError);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
    state = nextState;
    render();
    showNotice(message);
  } catch (error) {
    showNotice(`No se guardaron los cambios: ${error.message}`, true);
  }
}

function pageHeading(title, subtitle) {
  return `<header class="page-heading">
    <h1>${title}</h1>
    <p class="subtitle">${subtitle}</p>
  </header>`;
}

function summaryCard(label, value, accent) {
  return `<article class="card summary-card" style="--accent:${accent}">
    <span class="summary-label">${label}</span>
    <strong class="summary-value">${money(value)}</strong>
  </article>`;
}

function renderHome() {
  const today = localDate();
  const income = calculateIncome(state.movements, today);
  const expenses = calculateExpenses(state.movements, today);
  const profit = income - expenses;
  const assigned = pocketBalance(state.movements, "Sueldo personal");
  const maintenance = pocketBalance(state.movements, "Mantenimiento");
  const operational = pocketBalance(state.movements, "Dinero operativo");
  return `${pageHeading(`Resumen de ${modeName()}`, "Anota lo que recibes y gastas; tus totales se calculan automáticamente.")}
    <div class="grid summary-grid">
      ${summaryCard("Ingresos de hoy", income, "#27835e")}
      ${summaryCard("Gastos de hoy", expenses, "#c45d4d")}
      ${summaryCard("Ganancia neta de hoy", profit, "#3c74b6")}
      ${summaryCard("Sueldo acumulado", assigned, "#765ca2")}
      ${summaryCard("Fondo de mantenimiento", maintenance, "#c28b31")}
      ${summaryCard("Dinero operativo", operational, "#388099")}
    </div>
    <section class="panel">
      <h2>¿Qué deseas hacer?</h2>
      <p class="subtitle">Registra tus ingresos y gastos juntos en una sola pantalla.</p>
      <div class="actions">
        <button class="button" type="button" data-tab="registro">Registrar movimientos</button>
        <button class="button secondary" type="button" data-tab="historial">Ver historial</button>
      </div>
    </section>`;
}

function entryFields(categories, kind) {
  return categories.map((category, index) => `
    <label class="field">
      ${escapeHtml(category)}
      <input class="money-input entry-amount" name="${kind}-${index}"
        data-kind="${kind}" data-category="${escapeHtml(category)}"
        type="text" inputmode="decimal" autocomplete="off"
        placeholder="0.00" value="0.00" aria-label="${escapeHtml(category)}">
    </label>`).join("");
}

function renderEntryForm() {
  return `${pageHeading("Registrar movimientos", "Escribe los montos. El resumen se actualizará automáticamente.")}
    <form class="panel" id="entry-form">
      <div class="entry-groups">
        <section class="entry-group income-group">
          <h2>Ingresos de hoy</h2>
          <div class="form-grid">${entryFields(INCOME_CATEGORIES, "Ingreso")}</div>
        </section>
        <section class="entry-group expense-group">
          <h2>Gastos de hoy</h2>
          <div class="form-grid">${entryFields(EXPENSE_CATEGORIES, "Gasto")}</div>
        </section>
      </div>
      <section class="entry-totals" aria-live="polite">
        <div><span>Ingresos</span><strong id="entry-income-total">${money(0)}</strong></div>
        <div><span>Gastos</span><strong id="entry-expense-total">${money(0)}</strong></div>
        <div class="net-total"><span>Te queda</span><strong id="entry-net-total">${money(0)}</strong></div>
      </section>
      <p class="form-error" id="form-error" hidden></p>
      <div class="actions">
        <button class="button" type="submit">Guardar movimientos de hoy</button>
      </div>
    </form>`;
}

function renderPockets() {
  const cards = POCKETS.map((pocket) => `
    <article class="card pocket-card">
      <span>${escapeHtml(pocket)}</span>
      <strong>${money(pocketBalance(state.movements, pocket))}</strong>
    </article>`).join("");
  const options = POCKETS.map((pocket) => (
    `<option value="${escapeHtml(pocket)}">${escapeHtml(pocket)}</option>`
  )).join("");
  return `${pageHeading("Mis bolsillos", "Organiza tu dinero sin alterar ingresos ni gastos.")}
    <div class="grid pocket-grid">${cards}</div>
    <section class="panel">
      <h2>Sueldo personal</h2>
      <p class="subtitle">Objetivo diario: lo que se asigna no supera la ganancia disponible.</p>
      <form id="salary-form">
        <div class="form-grid">
          <label class="field">Sueldo objetivo por día (S/)
            <input name="salary" type="text" inputmode="decimal" value="${(state.salaryTarget / 100).toFixed(2)}">
          </label>
        </div>
        <div class="actions">
          <button class="button secondary" type="submit">Guardar sueldo objetivo</button>
          <button class="button" type="button" id="assign-salary">Asignar sueldo de hoy</button>
        </div>
      </form>
    </section>
    <section class="panel">
      <h2>Transferir entre bolsillos</h2>
      <form id="transfer-form">
        <div class="form-grid">
          <label class="field">Desde<select name="origin">${options}</select></label>
          <label class="field">Hacia<select name="destination">${options}</select></label>
          <label class="field">Monto (S/)
            <input name="amount" type="text" inputmode="decimal" placeholder="0.00" required>
          </label>
        </div>
        <div class="actions"><button class="button" type="submit">Transferir</button></div>
      </form>
    </section>`;
}

function displayDate(date) {
  const [year, month, day] = date.split("-");
  return `${day}/${month}/${year}`;
}

function movementRows(movements) {
  if (!movements.length) {
    return `<tr><td class="empty-state" colspan="5">Aún no hay movimientos guardados.</td></tr>`;
  }
  return [...movements].reverse().map((movement) => {
    const isIncome = movement.type === "Ingreso";
    let description = movement.description;
    if (movement.type === "Transferencia") {
      description = `${movement.origin} → ${movement.destination}`;
    }
    return `<tr>
      <td>${displayDate(movement.date)}</td>
      <td>${escapeHtml(movement.type)}</td>
      <td>${escapeHtml(description)}${movement.type === "Transferencia"
        ? ` (${money(movement.amount)})` : ""}</td>
      <td class="${isIncome ? "amount-in" : ""}">${isIncome ? money(movement.income) : "—"}</td>
      <td class="${movement.type === "Gasto" ? "amount-out" : ""}">
        ${movement.type === "Gasto" ? money(movement.expense) : "—"}</td>
    </tr>`;
  }).join("");
}

function renderHistory() {
  return `${pageHeading("Historial", "Movimientos guardados únicamente en este dispositivo.")}
    <div class="table-wrap">
      <table>
        <thead><tr><th>Fecha</th><th>Tipo</th><th>Descripción</th><th>Ingreso</th><th>Gasto</th></tr></thead>
        <tbody>${movementRows(state.movements)}</tbody>
      </table>
    </div>
    <section class="panel history-actions">
      <p class="subtitle">Eliminar los movimientos también reinicia los saldos de Taxi y Colectivo. Tu sueldo objetivo se conservará.</p>
      <button class="button danger" type="button" id="clear-history"
        ${state.movements.length ? "" : "disabled"}>Eliminar todo el historial</button>
    </section>`;
}

function renderReports() {
  const month = currentMonth();
  const totals = monthlyTotals(state.movements, month);
  const allIncome = calculateIncome(state.movements);
  const allExpenses = calculateExpenses(state.movements);
  return `${pageHeading("Reportes", "Consulta los resultados del mes o del historial completo.")}
    <label class="month-control">Mes
      <input id="report-month" type="month" value="${month}">
    </label>
    <div class="grid summary-grid" id="month-summary">
      ${summaryCard("Ingresos del mes", totals.income, "#27835e")}
      ${summaryCard("Gastos del mes", totals.expenses, "#c45d4d")}
      ${summaryCard("Ganancia neta del mes", totals.profit, "#3c74b6")}
    </div>
    <section class="panel">
      <h2>Historial completo</h2>
      <div class="grid summary-grid">
        ${summaryCard("Ingresos totales", allIncome, "#27835e")}
        ${summaryCard("Gastos totales", allExpenses, "#c45d4d")}
        ${summaryCard("Ganancia neta total", allIncome - allExpenses, "#3c74b6")}
      </div>
    </section>`;
}

function renderBackup() {
  return `${pageHeading("Respaldo de datos", "Guarda una copia o recupera tu historial en este dispositivo.")}
    <section class="panel">
      <h2>Instalar en iPhone</h2>
      <p class="backup-note">Abre esta página en Safari, toca <strong>Compartir</strong> y elige
        <strong>Añadir a pantalla de inicio</strong>. Una vez instalada y abierta, podrás usarla sin conexión.
        La aplicación necesita estar publicada en una dirección segura (HTTPS) para poder instalarse.</p>
    </section>
    <section class="panel">
      <h2>Tu historial es local</h2>
      <p class="subtitle">Esta copia solo se guarda en el navegador de este dispositivo.
        No hay cuentas ni sincronización entre personas. Al cambiar de iPhone, importa el respaldo allí.</p>
      <div class="actions">
        <button class="button" type="button" id="export-backup">Descargar respaldo</button>
        <label class="button secondary" for="import-file">Importar respaldo o archivo de escritorio</label>
        <input id="import-file" type="file" accept=".json,.txt,application/json,text/plain" hidden>
      </div>
      <p class="subtitle">También puedes importar el archivo movimientos.txt que usa la versión de escritorio.</p>
    </section>`;
}

function render() {
  tabs.forEach((tab) => tab.classList.toggle("active", tab.dataset.tab === activeTab));
  modeButtons.forEach((button) => {
    const selected = button.dataset.mode === mode;
    button.classList.toggle("active", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
  document.title = `JAGE | ${modeName()}`;
  const pages = {
    inicio: renderHome,
    registro: renderEntryForm,
    bolsillos: renderPockets,
    historial: renderHistory,
    reportes: renderReports,
    respaldo: renderBackup,
  };
  view.innerHTML = pages[activeTab]();
}

function switchTab(tab) {
  if (!["inicio", "registro", "bolsillos", "historial", "reportes", "respaldo"].includes(tab)) {
    return;
  }
  activeTab = tab;
  render();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function showFormError(message) {
  const error = view.querySelector("#form-error");
  if (!error) {
    showNotice(message, true);
    return;
  }
  error.textContent = message;
  error.hidden = false;
}

function handleEntry(form) {
  try {
    const entries = [...form.querySelectorAll(".entry-amount")].map((input) => ({
      kind: input.dataset.kind,
      description: input.dataset.category,
      amount: input.value.trim() ? parseAmount(input.value) : 0,
    })).filter((entry) => entry.amount > 0);
    if (!entries.length) throw new Error("Ingresa al menos un monto mayor que cero.");

    const next = {
      ...state,
      movements: [...state.movements, ...entries.map((entry) => ({
        date: localDate(),
        type: entry.kind,
        description: entry.description,
        income: entry.kind === "Ingreso" ? entry.amount : 0,
        expense: entry.kind === "Gasto" ? entry.amount : 0,
        origin: null,
        destination: null,
        amount: 0,
      }))],
    };
    commit(next, "Movimientos guardados. Tus totales ya están actualizados.");
  } catch (error) {
    showFormError(error.message);
  }
}

function handleSalary(form) {
  try {
    const salaryTarget = parseAmount(new FormData(form).get("salary"));
    commit({ ...state, salaryTarget }, "Sueldo diario actualizado.");
  } catch (error) {
    showNotice(error.message, true);
  }
}

function handleTransfer(form) {
  try {
    const data = new FormData(form);
    const origin = data.get("origin");
    const destination = data.get("destination");
    const amount = parseAmount(data.get("amount"), { allowZero: false });
    if (origin === destination) throw new Error("Selecciona dos bolsillos distintos.");
    if (pocketBalance(state.movements, origin) < amount) {
      throw new Error("El bolsillo de origen no tiene saldo suficiente.");
    }
    const next = {
      ...state,
      movements: [...state.movements, {
        date: localDate(),
        type: "Transferencia",
        description: `${origin} → ${destination}`,
        income: 0,
        expense: 0,
        origin,
        destination,
        amount,
      }],
    };
    commit(next, "Transferencia guardada. No modifica ingresos ni gastos.");
  } catch (error) {
    showNotice(error.message, true);
  }
}

function handleAssignSalary() {
  const today = localDate();
  const amount = salaryAssignable(state, today);
  if (amount <= 0) {
    showNotice("No hay ganancia disponible para asignar el sueldo.", true);
    return;
  }
  const next = {
    ...state,
    movements: [...state.movements, {
      date: today,
      type: "Transferencia",
      description: "Dinero operativo → Sueldo personal",
      income: 0,
      expense: 0,
      origin: "Dinero operativo",
      destination: "Sueldo personal",
      amount,
    }],
  };
  const partial = amount < state.salaryTarget;
  commit(next, partial
    ? `Se asignó ${money(amount)}; la ganancia disponible no alcanzó el objetivo diario.`
    : `Se asignaron ${money(amount)} a tu sueldo personal.`);
}

function handleClearHistory() {
  if (!state.movements.length) {
    showNotice("No hay movimientos en el historial.", true);
    return;
  }
  const confirmed = window.confirm(
    "¿Eliminar todo el historial? Se borrarán ingresos, gastos, transferencias y saldos de Taxi y Colectivo. Esta acción no se puede deshacer. Descarga un respaldo antes si quieres conservarlos.",
  );
  if (!confirmed) return;
  commit(
    { ...state, movements: [] },
    "Se eliminó todo el historial. El sueldo objetivo se conservó.",
  );
}

function parseBackup(text) {
  try {
    const parsed = JSON.parse(text);
    if (parsed?.format === "taxicontrol-backup" && parsed.version === 1) {
      return validateState(parsed.data);
    }
    return validateState(parsed);
  } catch (error) {
    if (error instanceof SyntaxError) return parseLegacyText(text);
    throw error;
  }
}

function exportBackup() {
  try {
    const backup = {
      format: "taxicontrol-backup",
      version: 1,
      exportedAt: new Date().toISOString(),
      data: state,
    };
    const file = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = `taxicontrol-respaldo-${localDate()}.json`;
    link.click();
    URL.revokeObjectURL(url);
    showNotice("Respaldo descargado. Guárdalo en Archivos o en otro lugar seguro.");
  } catch (error) {
    showNotice(`No se pudo crear el respaldo: ${error.message}`, true);
  }
}

async function importFile(file) {
  if (!file) return;
  try {
    const imported = parseBackup(await file.text());
    if (!window.confirm(`Se reemplazará el historial actual por ${imported.movements.length} movimientos. ¿Continuar?`)) {
      return;
    }
    commit(imported, `Se importaron ${imported.movements.length} movimientos.`);
  } catch (error) {
    showNotice(`No se pudo importar el archivo: ${error.message}`, true);
  }
}

view.addEventListener("click", (event) => {
  const tabButton = event.target.closest("[data-tab]");
  if (tabButton) {
    switchTab(tabButton.dataset.tab);
    return;
  }
  if (event.target.closest("#assign-salary")) handleAssignSalary();
  if (event.target.closest("#export-backup")) exportBackup();
  if (event.target.closest("#clear-history")) handleClearHistory();
});

document.querySelector(".mode-toggle").addEventListener("click", (event) => {
  const button = event.target.closest("[data-mode]");
  if (!button || button.dataset.mode === mode) return;
  try {
    if (loadError) throw new Error(loadError);
    localStorage.setItem(MODE_STORAGE_KEY, button.dataset.mode);
    mode = button.dataset.mode;
    render();
    showNotice(`Modo ${modeName()} activado. El historial y los saldos se comparten.`);
  } catch (error) {
    showNotice(`No se pudo cambiar de modalidad: ${error.message}`, true);
  }
});

view.addEventListener("submit", (event) => {
  event.preventDefault();
  if (event.target.id === "entry-form") handleEntry(event.target);
  if (event.target.id === "salary-form") handleSalary(event.target);
  if (event.target.id === "transfer-form") handleTransfer(event.target);
});

view.addEventListener("input", (event) => {
  if (!event.target.classList.contains("entry-amount")) return;
  updateEntryTotals();
});

view.addEventListener("focusin", (event) => {
  if (event.target.classList.contains("entry-amount") && event.target.value === "0.00") {
    event.target.value = "";
    updateEntryTotals();
  }
});

view.addEventListener("focusout", (event) => {
  if (event.target.classList.contains("entry-amount") && !event.target.value.trim()) {
    event.target.value = "0.00";
    updateEntryTotals();
  }
});

function updateEntryTotals() {
  const inputs = [...view.querySelectorAll(".entry-amount")];
  try {
    const totalFor = (kind) => inputs
      .filter((input) => input.dataset.kind === kind)
      .reduce((sum, input) => (
        sum + (input.value.trim() ? parseAmount(input.value) : 0)
      ), 0);
    const income = totalFor("Ingreso");
    const expenses = totalFor("Gasto");
    view.querySelector("#entry-income-total").textContent = money(income);
    view.querySelector("#entry-expense-total").textContent = money(expenses);
    view.querySelector("#entry-net-total").textContent = money(income - expenses);
    view.querySelector(".net-total").classList.toggle("negative", income < expenses);
  } catch {
    view.querySelector("#entry-income-total").textContent = "Revisa los montos";
    view.querySelector("#entry-expense-total").textContent = "Revisa los montos";
    view.querySelector("#entry-net-total").textContent = "—";
    view.querySelector(".net-total").classList.remove("negative");
  }
}

view.addEventListener("change", (event) => {
  if (event.target.id === "report-month" && event.target.value) {
    const totals = monthlyTotals(state.movements, event.target.value);
    const summary = view.querySelector("#month-summary");
    summary.innerHTML = `
      ${summaryCard("Ingresos del mes", totals.income, "#27835e")}
      ${summaryCard("Gastos del mes", totals.expenses, "#c45d4d")}
      ${summaryCard("Ganancia neta del mes", totals.profit, "#3c74b6")}`;
  }
  if (event.target.id === "import-file") {
    const [file] = event.target.files;
    importFile(file);
    event.target.value = "";
  }
});

document.querySelector(".tabs").addEventListener("click", (event) => {
  const tab = event.target.closest("[data-tab]");
  if (tab) switchTab(tab.dataset.tab);
});

state = load();
mode = loadMode();
render();
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").catch((error) => {
    showNotice(`La aplicación funciona, pero no pudo activar el modo sin conexión: ${error.message}`, true);
  });
}
