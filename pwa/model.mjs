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

export function createInitialState() {
  return { salaryTarget: 10000, movements: [] };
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
  return { salaryTarget, movements };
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
