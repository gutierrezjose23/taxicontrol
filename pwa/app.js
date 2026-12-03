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
const tabs = [...document.querySelectorAll("[data-tab]")];
let activeTab = "inicio";
let state;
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
  return `${pageHeading("Resumen de hoy", "Registra y consulta tus movimientos desde este dispositivo.")}
    <div class="grid summary-grid">
      ${summaryCard("Ingresos de hoy", income, "#27835e")}
      ${summaryCard("Gastos de hoy", expenses, "#c45d4d")}
      ${summaryCard("Ganancia neta de hoy", profit, "#3c74b6")}
      ${summaryCard("Sueldo acumulado", assigned, "#765ca2")}
      ${summaryCard("Fondo de mantenimiento", maintenance, "#c28b31")}
      ${summaryCard("Dinero operativo", operational, "#388099")}
    </div>
    <section class="panel">
      <h2>Accesos rápidos</h2>
      <p class="subtitle">Los ingresos y gastos se guardan con la fecha de hoy.</p>
      <div class="actions">
        <button class="button" type="button" data-tab="ingresos">Registrar ingresos</button>
        <button class="button secondary" type="button" data-tab="gastos">Registrar gastos</button>
        <button class="button secondary" type="button" data-tab="historial">Ver historial</button>
      </div>
    </section>`;
}

function renderEntryForm(kind, categories) {
  const isIncome = kind === "Ingreso";
  const title = isIncome ? "Registrar ingresos" : "Registrar gastos";
  const caption = isIncome
    ? "Agrega los ingresos recibidos hoy."
    : "Agrega los gastos realizados hoy.";
  const rows = categories.map((category, index) => `
    <label class="field">
      ${escapeHtml(category)}
      <input class="money-input entry-amount" name="amount-${index}"
        data-category="${escapeHtml(category)}" type="text" inputmode="decimal"
        autocomplete="off" placeholder="0.00" value="0.00" aria-label="${escapeHtml(category)}">
    </label>`).join("");
  return `${pageHeading(title, caption)}
    <form class="panel" id="entry-form" data-kind="${kind}">
      <div class="form-grid">${rows}</div>
      <p class="form-error" id="form-error" hidden></p>
      <div class="actions">
        <button class="button" type="submit">Guardar ${isIncome ? "ingresos" : "gastos"}</button>
        <span class="form-total">Total: <span id="entry-total">${money(0)}</span></span>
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
    </div>`;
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
  const pages = {
    inicio: renderHome,
    ingresos: () => renderEntryForm("Ingreso", INCOME_CATEGORIES),
    gastos: () => renderEntryForm("Gasto", EXPENSE_CATEGORIES),
    bolsillos: renderPockets,
    historial: renderHistory,
    reportes: renderReports,
    respaldo: renderBackup,
  };
  view.innerHTML = pages[activeTab]();
}

function switchTab(tab) {
  if (!["inicio", "ingresos", "gastos", "bolsillos", "historial", "reportes", "respaldo"].includes(tab)) {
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
    const kind = form.dataset.kind;
    const isIncome = kind === "Ingreso";
    const entries = [...form.querySelectorAll(".entry-amount")].map((input) => ({
      description: input.dataset.category,
      amount: parseAmount(input.value),
    })).filter((entry) => entry.amount > 0);
    if (!entries.length) throw new Error("Ingresa al menos un monto mayor que cero.");

    const next = {
      ...state,
      movements: [...state.movements, ...entries.map((entry) => ({
        date: localDate(),
        type: kind,
        description: entry.description,
        income: isIncome ? entry.amount : 0,
        expense: isIncome ? 0 : entry.amount,
        origin: null,
        destination: null,
        amount: 0,
      }))],
    };
    commit(next, `${isIncome ? "Ingresos" : "Gastos"} guardados.`);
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
});

view.addEventListener("submit", (event) => {
  event.preventDefault();
  if (event.target.id === "entry-form") handleEntry(event.target);
  if (event.target.id === "salary-form") handleSalary(event.target);
  if (event.target.id === "transfer-form") handleTransfer(event.target);
});

view.addEventListener("input", (event) => {
  if (!event.target.classList.contains("entry-amount")) return;
  const inputs = [...view.querySelectorAll(".entry-amount")];
  try {
    const total = inputs.reduce((sum, input) => sum + parseAmount(input.value), 0);
    view.querySelector("#entry-total").textContent = money(total);
  } catch {
    view.querySelector("#entry-total").textContent = "Revisa los montos";
  }
});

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
render();
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").catch((error) => {
    showNotice(`La aplicación funciona, pero no pudo activar el modo sin conexión: ${error.message}`, true);
  });
}
