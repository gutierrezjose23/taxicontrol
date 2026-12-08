export const POCKETS = [
  "Sueldo personal",
  "Combustible",
  "Mantenimiento",
  "Ahorros",
  "Dinero operativo",
];

export const INCOME_CATEGORIES = [
  "Aplicaciones",
  "Carreras particulares",
  "Otros ingresos",
];

export const EXPENSE_CATEGORIES = [
  "GLP",
  "Gasolina",
  "Peajes",
  "Alimentación",
  "Lavado",
  "Mantenimiento",
  "Reparaciones",
  "Otros gastos",
];

export const STORAGE_KEY = "taxicontrol.local.v1";

export const MAINTENANCE_SERVICES = [
  "Cambio de aceite",
  "Cambio de bujías",
  "Mantenimiento mayor",
  "Otro",
];

export const SERVICE_REMINDER_DEFINITIONS = [
  { id: "oil", label: "Cambio de aceite", daysFromToday: 18 },
  { id: "spark-plugs", label: "Cambio de bujías", monthsFromToday: 2 },
  { id: "major", label: "Mantenimiento mayor", daysFromToday: 45 },
];

function localIsoDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function addDays(isoDate, days) {
  const [year, month, day] = isoDate.split("-").map(Number);
  return localIsoDate(new Date(year, month - 1, day + days));
}

function addMonths(isoDate, months) {
  const [year, month, day] = isoDate.split("-").map(Number);
  const lastDay = new Date(year, month - 1 + months + 1, 0).getDate();
  return localIsoDate(new Date(year, month - 1 + months, Math.min(day, lastDay)));
}

export function isValidIsoDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day;
}

export function suggestedMaintenanceReminders(referenceDate = new Date()) {
  const today = localIsoDate(referenceDate);
  return SERVICE_REMINDER_DEFINITIONS.map((definition) => ({
    id: definition.id,
    label: definition.label,
    dueDate: definition.monthsFromToday
      ? addMonths(today, definition.monthsFromToday)
      : addDays(today, definition.daysFromToday),
  }));
}

export function createInitialState() {
  return {
    salaryTarget: 10000,
    movements: [],
    maintenance: [],
    maintenanceReminders: suggestedMaintenanceReminders(),
    maintenanceRemindersConfigured: false,
    vehicle: null,
  };
}

export function parseAmount(value, { allowZero = true } = {}) {
  const text = String(value).trim().replace(",", ".");
  if (!/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(text)) {
    throw new Error("Ingresa un monto válido con máximo dos decimales.");
  }

  const [whole = "0", fraction = ""] = text.split(".");
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  if (!Number.isSafeInteger(cents) || (!allowZero && cents <= 0)) {
    throw new Error(allowZero
      ? "El monto debe ser cero o mayor."
      : "El monto debe ser mayor que cero.");
  }
  return cents;
}

export function amountToCents(value) {
  if (typeof value === "number" && Number.isSafeInteger(value) && value >= 0) {
    return value;
  }
  if (typeof value === "string") {
    return parseAmount(value);
  }
  throw new Error("Monto guardado inválido.");
}

export function validateState(value) {
  if (!value || typeof value !== "object" || !Array.isArray(value.movements)) {
    throw new Error("El archivo no contiene un respaldo válido de TaxiControl.");
  }
  const salaryTarget = amountToCents(value.salaryTarget);
  let vehicle = null;
  if (value.vehicle !== undefined && value.vehicle !== null) {
    if (typeof value.vehicle !== "object" || Array.isArray(value.vehicle)) {
      throw new Error("Los datos del vehículo no son válidos.");
    }
    const brand = typeof value.vehicle.brand === "string" ? value.vehicle.brand.trim() : "";
    const initialOdometer = value.vehicle.initialOdometer ?? null;
    const registeredAt = value.vehicle.registeredAt ?? null;
    if (!brand || brand.length > 60
      || (initialOdometer !== null
        && (!Number.isSafeInteger(initialOdometer) || initialOdometer < 0))
      || (registeredAt !== null && !isValidIsoDate(registeredAt))
      || (initialOdometer !== null && registeredAt === null)) {
      throw new Error("Los datos del vehículo no son válidos.");
    }
    vehicle = { brand, initialOdometer, registeredAt };
  }
  const movements = value.movements.map((movement) => {
    if (!movement || typeof movement !== "object"
      || !/^\d{4}-\d{2}-\d{2}$/.test(movement.date)
      || !["Ingreso", "Gasto", "Transferencia"].includes(movement.type)
      || typeof movement.description !== "string") {
      throw new Error("El respaldo contiene un movimiento inválido.");
    }

    const income = amountToCents(movement.income);
    const expense = amountToCents(movement.expense);
    const amount = amountToCents(movement.amount);
    if (movement.type === "Ingreso" && income <= 0) {
      throw new Error("El respaldo contiene un ingreso sin monto.");
    }
    if (movement.type === "Gasto" && expense <= 0) {
      throw new Error("El respaldo contiene un gasto sin monto.");
    }
    if (movement.type === "Transferencia"
      && (!POCKETS.includes(movement.origin)
        || !POCKETS.includes(movement.destination)
        || movement.origin === movement.destination
        || amount <= 0)) {
      throw new Error("El respaldo contiene una transferencia inválida.");
    }
    return {
      date: movement.date,
      type: movement.type,
      description: movement.description,
      income,
      expense,
      origin: movement.origin || null,
      destination: movement.destination || null,
      amount,
    };
  });

  if (value.maintenance !== undefined && !Array.isArray(value.maintenance)) {
    throw new Error("El respaldo contiene un historial de mantenimiento inválido.");
  }
  const maintenance = (value.maintenance || []).map((record) => {
    if (!record || typeof record !== "object"
      || typeof record.id !== "string" || !record.id
      || !isValidIsoDate(record.date)
      || !MAINTENANCE_SERVICES.includes(record.service)
      || !Number.isSafeInteger(record.odometer) || record.odometer < 0
      || typeof record.notes !== "string") {
      throw new Error("El respaldo contiene un registro de mantenimiento inválido.");
    }
    return {
      id: record.id,
      date: record.date,
      service: record.service,
      odometer: record.odometer,
      notes: record.notes,
    };
  });

  if (value.maintenanceReminders !== undefined
    && !Array.isArray(value.maintenanceReminders)) {
    throw new Error("El respaldo contiene fechas de mantenimiento inválidas.");
  }
  const reminderDefaults = suggestedMaintenanceReminders();
  const reminderSource = value.maintenanceReminders || [];
  if (value.maintenanceRemindersConfigured !== undefined
    && typeof value.maintenanceRemindersConfigured !== "boolean") {
    throw new Error("La configuración de avisos de mantenimiento no es válida.");
  }
  const maintenanceReminders = SERVICE_REMINDER_DEFINITIONS.map((definition, index) => {
    const saved = reminderSource.find((reminder) => reminder?.id === definition.id);
    const dueDate = saved ? saved.dueDate : reminderDefaults[index].dueDate;
    if (typeof dueDate !== "string" || (dueDate !== "" && !isValidIsoDate(dueDate))) {
      throw new Error(`La fecha para ${definition.label} no es válida.`);
    }
    return { id: definition.id, label: definition.label, dueDate };
  });
  const maintenanceRemindersConfigured = value.maintenanceRemindersConfigured
    ?? reminderSource.some((reminder) => typeof reminder?.dueDate === "string" && reminder.dueDate);
  return {
    salaryTarget,
    movements,
    maintenance,
    maintenanceReminders,
    maintenanceRemindersConfigured,
    vehicle,
  };
}

export function calculateIncome(movements, date = null) {
  return movements.reduce((total, movement) => (
    movement.type === "Ingreso" && (!date || movement.date === date)
      ? total + movement.income
      : total
  ), 0);
}

export function calculateExpenses(movements, date = null) {
  return movements.reduce((total, movement) => (
    movement.type === "Gasto" && (!date || movement.date === date)
      ? total + movement.expense
      : total
  ), 0);
}

export function monthlyTotals(movements, month) {
  const inMonth = movements.filter((movement) => movement.date.startsWith(month));
  const income = calculateIncome(inMonth);
  const expenses = calculateExpenses(inMonth);
  return { income, expenses, profit: income - expenses };
}

export function pocketBalance(movements, pocket) {
  return movements.reduce((balance, movement) => {
    if (movement.type === "Ingreso" && pocket === "Dinero operativo") {
      return balance + movement.income;
    }
    if (movement.type === "Gasto" && pocket === "Dinero operativo") {
      return balance - movement.expense;
    }
    if (movement.type === "Transferencia" && movement.origin === pocket) {
      return balance - movement.amount;
    }
    if (movement.type === "Transferencia" && movement.destination === pocket) {
      return balance + movement.amount;
    }
    return balance;
  }, 0);
}

export function salaryAssignable(state, date) {
  const gain = Math.max(
    0,
    calculateIncome(state.movements, date) - calculateExpenses(state.movements, date),
  );
  const operationalBalance = Math.max(
    0,
    pocketBalance(state.movements, "Dinero operativo"),
  );
  const alreadyAssigned = state.movements.reduce((total, movement) => (
    movement.date === date
      && movement.type === "Transferencia"
      && movement.destination === "Sueldo personal"
      ? total + movement.amount
      : total
  ), 0);
  return Math.min(
    Math.max(0, state.salaryTarget - alreadyAssigned),
    Math.max(0, gain - alreadyAssigned),
    operationalBalance,
  );
}

function decodeBase64(text) {
  const binary = atob(text);
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function parseLegacyText(text) {
  let state = createInitialState();
  for (const [index, line] of text.split(/\r?\n/).entries()) {
    if (!line.trim()) continue;
    const parts = line.split("\t");
    try {
      if (parts[0] === "CONFIG") {
        state.salaryTarget = parseAmount(parts[1]);
        continue;
      }
      if (parts.length !== 8) throw new Error("Formato de movimiento inválido.");
      const [date, type, description, income, expense, origin, destination, amount] = parts;
      state.movements.push({
        date,
        type,
        description: decodeBase64(description),
        income: parseAmount(income),
        expense: parseAmount(expense),
        origin: origin || null,
        destination: destination || null,
        amount: parseAmount(amount),
      });
    } catch (error) {
      throw new Error(`No se pudo importar la línea ${index + 1}: ${error.message}`);
    }
  }
  return validateState(state);
}
