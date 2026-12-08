import {
  calculateExpenses,
  calculateIncome,
  createInitialState,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  isValidIsoDate,
  MAINTENANCE_SERVICES,
  monthlyTotals,
  parseAmount,
  parseLegacyText,
  POCKETS,
  pocketBalance,
  salaryAssignable,
  SERVICE_REMINDER_DEFINITIONS,
  STORAGE_KEY,
  suggestedMaintenanceReminders,
  validateState,
} from "./model.mjs";
import { createMaintenanceCalendar } from "./calendar.mjs";

const view = document.querySelector("#view");
const notice = document.querySelector("#notice");
const tabs = [...document.querySelectorAll(".tabs [data-tab]")];
const quickActions = document.querySelector("#quick-actions");
const fabMenu = document.querySelector("#fab-menu");
const fabToggle = document.querySelector("#fab-toggle");
const MODE_STORAGE_KEY = "taxicontrol.mode.v1";
let activeTab = "inicio";
let state;
let mode = "taxi";
let loadError = "";
let fabMenuOpen = false;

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
    const loaded = stored ? validateState(JSON.parse(stored)) : createInitialState();
    if (!loaded.maintenanceRemindersConfigured) {
      loaded.maintenanceReminders = suggestedMaintenanceReminders();
    }
    return loaded;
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
    const validated = validateState(nextState);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(validated));
    state = validated;
    render();
    showNotice(message);
    return true;
  } catch (error) {
    showNotice(`No se guardaron los cambios: ${error.message}`, true);
    return false;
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

function metricCard(label, value, accent) {
  return `<article class="card summary-card" style="--accent:${accent}">
    <span class="summary-label">${label}</span>
    <strong class="summary-value">${value}</strong>
  </article>`;
}

function formatOdometer(value) {
  return Number(value).toLocaleString("es-PE");
}

function currentOdometer() {
  let latest = state.vehicle?.initialOdometer ?? null;
  state.maintenance.forEach((record) => {
    if (latest === null || record.odometer > latest) latest = record.odometer;
  });
  return latest;
}

function mileageHistory() {
  const baseline = {
    id: "vehicle-start",
    date: state.vehicle.registeredAt,
    service: "Inicio",
    odometer: state.vehicle.initialOdometer,
    notes: "",
  };
  return [...state.maintenance, baseline];
}

function vehicleFormFields(vehicle = null) {
  return `<div class="form-grid">
    <label class="field">Marca del vehículo
      <input name="brand" type="text" maxlength="60" autocomplete="organization"
        placeholder="Ejemplo: Toyota" value="${escapeHtml(vehicle?.brand || "")}" required>
    </label>
    <label class="field">Kilometraje inicial (km)
      <input name="initialOdometer" type="text" inputmode="numeric" pattern="[0-9]*"
        placeholder="Ejemplo: 45200" value="${vehicle?.initialOdometer ?? ""}" required>
    </label>
  </div>`;
}

function renderVehicleSetup() {
  const vehicle = state.vehicle;
  return `<div class="setup-shell">
    <section class="setup-card">
      <div class="setup-brand"><span class="brand-mark">J</span><strong>JAGE</strong></div>
      <span class="setup-kicker">${vehicle?.brand ? "ACTUALIZACIÓN DEL VEHÍCULO" : "CONFIGURACIÓN INICIAL"}</span>
      <h1>${vehicle?.brand ? "Corrige tu kilometraje" : "Empecemos con tu vehículo"}</h1>
      <p class="setup-copy">Registra la marca y el kilometraje que muestra hoy tu tablero. Desde ahí llevaremos el control de tus servicios.</p>
      <form id="vehicle-setup-form">
        ${vehicleFormFields(vehicle)}
        <p class="form-error" id="vehicle-setup-error" hidden></p>
        <button class="button setup-submit" type="submit">Guardar y entrar a JAGE</button>
      </form>
      <p class="setup-footnote">Tu información queda en este teléfono. Tus movimientos y mantenimientos anteriores se conservan.</p>
    </section>
  </div>`;
}

function renderDataProtection() {
  return `${pageHeading("Datos protegidos", "JAGE no pudo validar la información guardada y bloqueó los cambios para proteger tu historial.")}
    <section class="panel">
      <p class="backup-note">${escapeHtml(loadError)}</p>
      <p class="subtitle">No elimines los datos del navegador si no tienes un respaldo. Si guardaste una copia, conserva este mensaje y recupera el archivo en un dispositivo donde JAGE pueda abrirlo.</p>
    </section>`;
}

function renderVehicleProfile() {
  const vehicle = state.vehicle;
  return `<section class="vehicle-profile">
    <div class="vehicle-profile-heading">
      <div>
        <span class="section-eyebrow">TU VEHÍCULO</span>
        <h2>${escapeHtml(vehicle.brand)}</h2>
        <p>Inicio: ${formatOdometer(vehicle.initialOdometer)} km · ${displayDate(vehicle.registeredAt)}</p>
      </div>
      <span class="vehicle-status">ACTIVO</span>
    </div>
    <details class="vehicle-edit">
      <summary>Editar marca o kilometraje inicial</summary>
      <form id="vehicle-edit-form">
        ${vehicleFormFields(vehicle)}
        <p class="form-error" id="vehicle-edit-error" hidden></p>
        <div class="actions"><button class="button secondary" type="submit">Guardar cambios</button></div>
      </form>
    </details>
    <div class="vehicle-delete-row">
      <button class="text-button danger-text" type="button" id="delete-initial-odometer">Borrar kilometraje inicial</button>
      <span>El historial de servicios no se borra.</span>
    </div>
  </section>`;
}

function renderHome() {
  const today = localDate();
  const income = calculateIncome(state.movements, today);
  const expenses = calculateExpenses(state.movements, today);
  const profit = income - expenses;
  const assigned = pocketBalance(state.movements, "Sueldo personal");
  const maintenance = pocketBalance(state.movements, "Mantenimiento");
  const operational = pocketBalance(state.movements, "Dinero operativo");
  const odometer = currentOdometer();
  return `${pageHeading(`Resumen de ${modeName()}`, "Todo el control de tu vehículo, claro y en un solo lugar.")}
    <section class="vehicle-hero">
      <div class="hero-vehicle-copy">
        <span class="hero-eyebrow">MI VEHÍCULO</span>
        <h2>${escapeHtml(state.vehicle.brand)}</h2>
        <p>JAGE cuida cada kilómetro contigo.</p>
      </div>
      <div class="hero-odometer">
        <span>KILOMETRAJE ACTUAL</span>
        <strong>${formatOdometer(odometer)}<small>km</small></strong>
        <span>Inicio ${formatOdometer(state.vehicle.initialOdometer)} km
          <b>·</b> +${formatOdometer(odometer - state.vehicle.initialOdometer)} km registrados</span>
      </div>
      <span class="hero-orbit" aria-hidden="true"></span>
    </section>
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
      <p class="subtitle">Tus accesos rápidos están siempre a mano en el botón flotante.</p>
      <div class="actions">
        <button class="button" type="button" data-tab="taxi">Registrar movimientos</button>
        <button class="button secondary" type="button" data-tab="mantenimiento">Anotar mantenimiento</button>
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
  return `<form class="panel" id="entry-form">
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

function renderTaxi() {
  return `${pageHeading("Taxi", "Registra tus ingresos y gastos. Elige Taxi o Colectivo; ambos usan el mismo historial.")}
    <section class="service-mode-panel" aria-label="Modalidad del servicio">
      <span class="service-mode-label">Modalidad</span>
      <div class="mode-toggle" role="group" aria-label="Modalidad dentro de Taxi">
        <button class="mode-option ${mode === "taxi" ? "active" : ""}" type="button"
          data-mode="taxi" aria-pressed="${mode === "taxi"}">Taxi</button>
        <button class="mode-option ${mode === "colectivo" ? "active" : ""}" type="button"
          data-mode="colectivo" aria-pressed="${mode === "colectivo"}">Colectivo</button>
      </div>
    </section>
    ${renderEntryForm()}`;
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
      <p class="subtitle">Esto elimina solo los movimientos y saldos de Taxi y Colectivo. El historial de mantenimiento y tu sueldo objetivo se conservarán.</p>
      <button class="button danger" type="button" id="clear-history"
        ${state.movements.length ? "" : "disabled"}>Eliminar todo el historial</button>
    </section>`;
}

function mileageChart(records) {
  if (!records.length) {
    return `<p class="empty-state">Registra un mantenimiento con kilometraje para comenzar el gráfico.</p>`;
  }
  const ordered = [...records].sort((a, b) => a.date.localeCompare(b.date)
    || a.odometer - b.odometer);
  const width = 720;
  const height = 270;
  const left = 64;
  const right = 20;
  const top = 24;
  const bottom = 54;
  const minimum = Math.min(...ordered.map((record) => record.odometer));
  const maximum = Math.max(...ordered.map((record) => record.odometer));
  const range = maximum - minimum || 1;
  const points = ordered.map((record, index) => {
    const x = ordered.length === 1
      ? (left + width - right) / 2
      : left + ((width - left - right) * index) / (ordered.length - 1);
    const y = top + ((maximum - record.odometer) / range) * (height - top - bottom);
    return { x, y, record };
  });
  const polyline = points.map((point) => `${point.x},${point.y}`).join(" ");
  const circles = points.map(({ x, y, record }) => `
    <circle cx="${x}" cy="${y}" r="5" class="chart-point">
      <title>${record.odometer.toLocaleString("es-PE")} km, ${displayDate(record.date)}</title>
    </circle>`).join("");
  const labels = points.map(({ x, record }) => `
    <text x="${x}" y="${height - 20}" text-anchor="middle">${displayDate(record.date).slice(0, 5)}</text>`)
    .join("");
  return `<div class="chart-scroll">
    <svg class="mileage-chart" viewBox="0 0 ${width} ${height}" role="img"
      aria-label="Gráfico del kilometraje inicial y de los servicios registrados">
      <line x1="${left}" y1="${top}" x2="${left}" y2="${height - bottom}" class="chart-axis"></line>
      <line x1="${left}" y1="${height - bottom}" x2="${width - right}" y2="${height - bottom}" class="chart-axis"></line>
      <text x="${left - 8}" y="${top + 5}" text-anchor="end">${maximum.toLocaleString("es-PE")}</text>
      <text x="${left - 8}" y="${height - bottom}" text-anchor="end">${minimum.toLocaleString("es-PE")}</text>
      ${points.length > 1 ? `<polyline points="${polyline}" class="chart-line"></polyline>` : ""}
      ${circles}${labels}
      <text x="15" y="${height / 2}" class="chart-unit">km</text>
    </svg>
  </div>`;
}

function renderMaintenanceRecords(records) {
  if (!records.length) {
    return `<p class="empty-state">Todavía no hay mantenimientos registrados.</p>`;
  }
  return [...records].sort((a, b) => b.date.localeCompare(a.date)).map((record) => `
    <article class="maintenance-record">
      <div class="maintenance-record-heading">
        <div><h3>${escapeHtml(record.service)}</h3><span>${displayDate(record.date)}</span></div>
        <strong>${record.odometer.toLocaleString("es-PE")} km</strong>
      </div>
      ${record.notes ? `<p>${escapeHtml(record.notes)}</p>` : ""}
    </article>`).join("");
}

function renderMaintenance() {
  const odometer = currentOdometer();
  const mileageEntries = mileageHistory();
  const reminders = state.maintenanceRemindersConfigured
    ? state.maintenanceReminders
    : suggestedMaintenanceReminders();
  const reminderFields = SERVICE_REMINDER_DEFINITIONS.map((definition) => {
    const saved = reminders.find((item) => item.id === definition.id);
    return `<label class="field">${escapeHtml(definition.label)}
      <input type="date" name="reminder-${definition.id}" value="${escapeHtml(saved?.dueDate || "")}">
    </label>`;
  }).join("");
  const serviceOptions = MAINTENANCE_SERVICES.map((service) => (
    `<option value="${escapeHtml(service)}">${escapeHtml(service)}</option>`
  )).join("");
  return `${pageHeading("Mantenimiento", "Guarda kilometraje, servicios y notas del mecánico en este dispositivo.")}
    ${renderVehicleProfile()}
    <div class="grid summary-grid">
      ${metricCard("Kilometraje actual", `${formatOdometer(odometer)} km`, "#3c74b6")}
      ${metricCard("Desde el inicio", `+${formatOdometer(odometer - state.vehicle.initialOdometer)} km`, "#765ca2")}
      ${metricCard("Servicios registrados", String(state.maintenance.length), "#27835e")}
      ${metricCard("Próximo aviso", reminders
        .filter((reminder) => reminder.dueDate && reminder.dueDate >= localDate())
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
        .map((reminder) => `${escapeHtml(reminder.label)} · ${displayDate(reminder.dueDate)}`)[0] || "Sin fecha", "#c28b31")}
    </div>
    <section class="panel">
      <h2>Registrar mantenimiento</h2>
      <form id="maintenance-form">
        <div class="form-grid">
          <label class="field">Fecha
            <input name="date" type="date" value="${localDate()}" required>
          </label>
          <label class="field">Servicio
            <select name="service">${serviceOptions}</select>
          </label>
          <label class="field">Kilometraje (km)
            <input name="odometer" type="text" inputmode="numeric" pattern="[0-9]*"
              placeholder="Ejemplo: 45200" autocomplete="off" required>
          </label>
        </div>
        <label class="field maintenance-notes">Apuntes u observación del mecánico
          <textarea name="notes" rows="3" maxlength="2000"
            placeholder="Qué revisó, qué recomienda o qué queda pendiente"></textarea>
        </label>
        <p class="form-error" id="maintenance-error" hidden></p>
        <div class="actions"><button class="button" type="submit">Guardar mantenimiento</button></div>
      </form>
    </section>
    <section class="panel">
      <h2>Avisos de mantenimiento</h2>
      <p class="subtitle">Fechas sugeridas: aceite en 18 días, bujías en 2 meses y mantenimiento mayor en 45 días. Puedes cambiarlas.</p>
      <form id="reminder-form">
        <div class="form-grid reminder-grid">${reminderFields}</div>
        <p class="helper-text">Guarda las fechas antes de salir. En iPhone, abre el archivo descargado desde Archivos y confirma “Añadir todo”. En Android, impórtalo con una app de calendario compatible con .ics. El sonido depende de los ajustes de alertas de esa app.</p>
        <div class="actions">
          <button class="button secondary" type="button" id="save-reminders">Guardar fechas</button>
          <button class="button" type="button" id="export-calendar">Guardar y descargar avisos</button>
        </div>
      </form>
    </section>
    <section class="panel">
      <h2>Gráfico de kilometraje</h2>
      ${mileageChart(mileageEntries)}
    </section>
    <section class="panel">
      <h2>Historial de mantenimiento</h2>
      <div class="maintenance-list">${renderMaintenanceRecords(state.maintenance)}</div>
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
  const setupRequired = !state.vehicle || state.vehicle.initialOdometer === null;
  const locked = Boolean(loadError && setupRequired);
  document.querySelector(".tabs").hidden = setupRequired || locked;
  tabs.forEach((tab) => {
    tab.hidden = setupRequired || locked;
    tab.classList.toggle("active", tab.dataset.tab === activeTab);
  });
  document.querySelector(".footer").hidden = setupRequired || locked;
  quickActions.hidden = setupRequired || locked;
  if (setupRequired || locked) {
    setFabMenu(false);
    document.title = `JAGE | ${locked ? "Datos protegidos" : "Tu vehículo"}`;
    view.innerHTML = locked ? renderDataProtection() : renderVehicleSetup();
    return;
  }
  document.title = `JAGE | ${activeTab === "mantenimiento" ? "Mantenimiento" : modeName()}`;
  const pages = {
    inicio: renderHome,
    taxi: renderTaxi,
    mantenimiento: renderMaintenance,
    bolsillos: renderPockets,
    historial: renderHistory,
    reportes: renderReports,
    respaldo: renderBackup,
  };
  view.innerHTML = pages[activeTab]();
}

function switchTab(tab) {
  if (!state.vehicle || state.vehicle.initialOdometer === null) return;
  if (!["inicio", "taxi", "mantenimiento", "bolsillos", "historial", "reportes", "respaldo"].includes(tab)) {
    return;
  }
  setFabMenu(false);
  activeTab = tab;
  render();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function setFabMenu(open) {
  fabMenuOpen = open;
  fabMenu.hidden = !open;
  fabToggle.setAttribute("aria-expanded", String(open));
  fabToggle.setAttribute("aria-label", open ? "Cerrar accesos rápidos" : "Abrir accesos rápidos");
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

function readVehicleForm(form, previousVehicle = null) {
  const data = new FormData(form);
  const brand = String(data.get("brand") || "").trim();
  const odometerText = String(data.get("initialOdometer") || "").trim();
  if (!brand || brand.length > 60) {
    throw new Error("Escribe la marca del vehículo (máximo 60 caracteres).");
  }
  if (!/^\d+$/.test(odometerText)) {
    throw new Error("Escribe el kilometraje inicial usando números enteros.");
  }
  const initialOdometer = Number(odometerText);
  if (!Number.isSafeInteger(initialOdometer) || initialOdometer < 0) {
    throw new Error("El kilometraje inicial debe ser un número entero válido.");
  }
  return {
    brand,
    initialOdometer,
    registeredAt: previousVehicle?.registeredAt || localDate(),
  };
}

function handleVehicleSetup(form) {
  try {
    const vehicle = readVehicleForm(form, state.vehicle);
    activeTab = "inicio";
    commit({ ...state, vehicle }, "Vehículo registrado. ¡Bienvenido a JAGE!");
  } catch (error) {
    const formError = view.querySelector("#vehicle-setup-error");
    formError.textContent = error.message;
    formError.hidden = false;
  }
}

function handleVehicleEdit(form) {
  try {
    const vehicle = readVehicleForm(form, state.vehicle);
    commit({ ...state, vehicle }, "Datos del vehículo actualizados.");
  } catch (error) {
    const formError = view.querySelector("#vehicle-edit-error");
    formError.textContent = error.message;
    formError.hidden = false;
  }
}

function handleDeleteInitialOdometer() {
  if (!state.vehicle || state.vehicle.initialOdometer === null) {
    showNotice("No hay un kilometraje inicial para borrar.", true);
    return;
  }
  const confirmed = window.confirm(
    "Se borrará únicamente el kilometraje inicial. Luego podrás ingresarlo de nuevo. La marca, los servicios y tus finanzas se conservarán. ¿Continuar?",
  );
  if (!confirmed) return;
  commit({
    ...state,
    vehicle: { ...state.vehicle, initialOdometer: null, registeredAt: null },
  }, "Kilometraje inicial borrado. Vuelve a ingresarlo para continuar.");
}

function handleMaintenance(form) {
  try {
    const data = new FormData(form);
    const date = data.get("date");
    const service = data.get("service");
    const odometerText = String(data.get("odometer") || "").trim();
    const notes = String(data.get("notes") || "").trim();
    if (!isValidIsoDate(date)) throw new Error("Selecciona una fecha válida.");
    if (!MAINTENANCE_SERVICES.includes(service)) throw new Error("Selecciona un servicio válido.");
    if (!/^\d+$/.test(odometerText)) throw new Error("Escribe el kilometraje usando números enteros.");
    const odometer = Number(odometerText);
    if (!Number.isSafeInteger(odometer) || odometer < 0) {
      throw new Error("El kilometraje debe ser un número entero válido.");
    }
    if (notes.length > 2000) throw new Error("La observación no puede superar 2000 caracteres.");
    const record = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      date,
      service,
      odometer,
      notes,
    };
    commit(
      { ...state, maintenance: [...state.maintenance, record] },
      "Mantenimiento guardado con su kilometraje y observaciones.",
    );
  } catch (error) {
    const formError = view.querySelector("#maintenance-error");
    formError.textContent = error.message;
    formError.hidden = false;
  }
}

function saveReminders(download = false) {
  try {
    const form = view.querySelector("#reminder-form");
    const data = new FormData(form);
    const reminders = SERVICE_REMINDER_DEFINITIONS.map((definition) => {
      const dueDate = String(data.get(`reminder-${definition.id}`) || "");
      if (dueDate && !isValidIsoDate(dueDate)) {
        throw new Error(`Selecciona una fecha válida para ${definition.label}.`);
      }
      return { id: definition.id, label: definition.label, dueDate };
    });
    const saved = commit(
      {
        ...state,
        maintenanceReminders: reminders,
        maintenanceRemindersConfigured: true,
      },
      "Fechas de mantenimiento guardadas.",
    );
    if (saved && download) downloadMaintenanceCalendar(reminders);
  } catch (error) {
    showNotice(error.message, true);
  }
}

function downloadMaintenanceCalendar(reminders) {
  try {
    const upcoming = reminders.filter((reminder) => reminder.dueDate
      && reminder.dueDate >= localDate());
    if (!upcoming.length) {
      showNotice("No hay avisos con fecha de hoy o futura para descargar.", true);
      return;
    }
    const file = new Blob([createMaintenanceCalendar(upcoming)], {
      type: "text/calendar;charset=utf-8",
    });
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = `jage-mantenimiento-${localDate()}.ics`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    showNotice("Archivo descargado. Ábrelo y confirma los avisos en Calendario.");
  } catch (error) {
    showNotice(`No se pudo crear el archivo de calendario: ${error.message}`, true);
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
    "Se eliminaron los movimientos financieros. Se conservaron mantenimiento y sueldo objetivo.",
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
    if (!window.confirm(`Se reemplazará la información actual por ${imported.movements.length} movimientos y ${imported.maintenance.length} mantenimientos. ¿Continuar?`)) {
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
  const modeButton = event.target.closest("[data-mode]");
  if (modeButton && modeButton.dataset.mode !== mode) {
    try {
      if (loadError) throw new Error(loadError);
      localStorage.setItem(MODE_STORAGE_KEY, modeButton.dataset.mode);
      mode = modeButton.dataset.mode;
      render();
      showNotice(`Modo ${modeName()} activado. El historial y los saldos se comparten.`);
    } catch (error) {
      showNotice(`No se pudo cambiar de modalidad: ${error.message}`, true);
    }
    return;
  }
  if (event.target.closest("#assign-salary")) handleAssignSalary();
  if (event.target.closest("#export-backup")) exportBackup();
  if (event.target.closest("#clear-history")) handleClearHistory();
  if (event.target.closest("#delete-initial-odometer")) handleDeleteInitialOdometer();
  if (event.target.closest("#save-reminders")) saveReminders();
  if (event.target.closest("#export-calendar")) saveReminders(true);
});

quickActions.addEventListener("click", (event) => {
  if (event.target.closest("#fab-toggle")) {
    setFabMenu(!fabMenuOpen);
    return;
  }
  const quickButton = event.target.closest("[data-quick-tab]");
  if (quickButton) switchTab(quickButton.dataset.quickTab);
});

document.addEventListener("click", (event) => {
  if (!quickActions.contains(event.target) && fabMenuOpen) setFabMenu(false);
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && fabMenuOpen) setFabMenu(false);
});

view.addEventListener("submit", (event) => {
  event.preventDefault();
  if (event.target.id === "vehicle-setup-form") handleVehicleSetup(event.target);
  if (event.target.id === "vehicle-edit-form") handleVehicleEdit(event.target);
  if (event.target.id === "entry-form") handleEntry(event.target);
  if (event.target.id === "maintenance-form") handleMaintenance(event.target);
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
