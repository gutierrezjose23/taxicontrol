import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateExpenses,
  calculateIncome,
  createInitialState,
  isValidIsoDate,
  MAINTENANCE_SERVICES,
  monthlyTotals,
  parseAmount,
  parseLegacyText,
  pocketBalance,
  salaryAssignable,
  suggestedMaintenanceReminders,
  validateState,
} from "./model.mjs";
import { createMaintenanceCalendar } from "./calendar.mjs";

test("parses local currency input exactly to cents", () => {
  assert.equal(parseAmount("12,5"), 1250);
  assert.equal(parseAmount(".08"), 8);
  assert.throws(() => parseAmount("-1"));
  assert.throws(() => parseAmount("1.234"));
  assert.throws(() => parseAmount("0", { allowZero: false }));
});

test("monthly totals include only income and expenses in the selected month", () => {
  const movements = [
    { date: "2026-03-01", type: "Ingreso", income: 12000, expense: 0 },
    { date: "2026-03-02", type: "Gasto", income: 0, expense: 3500 },
    { date: "2026-04-01", type: "Ingreso", income: 5000, expense: 0 },
    { date: "2026-03-03", type: "Transferencia", income: 0, expense: 0, amount: 2000 },
  ];
  assert.deepEqual(monthlyTotals(movements, "2026-03"), {
    income: 12000,
    expenses: 3500,
    profit: 8500,
  });
  assert.equal(calculateIncome(movements), 17000);
  assert.equal(calculateExpenses(movements), 3500);
});

test("pocket balances and daily salary assignment respect available gain", () => {
  const state = createInitialState();
  state.salaryTarget = 10000;
  state.movements = [
    { date: "2026-03-04", type: "Ingreso", income: 8000, expense: 0 },
    { date: "2026-03-04", type: "Gasto", income: 0, expense: 1500 },
  ];
  assert.equal(pocketBalance(state.movements, "Dinero operativo"), 6500);
  assert.equal(salaryAssignable(state, "2026-03-04"), 6500);
});

test("salary assignment avoids assigning more than the remaining daily target", () => {
  const state = createInitialState();
  state.salaryTarget = 10000;
  state.movements = [
    { date: "2026-03-04", type: "Ingreso", income: 20000, expense: 0 },
    {
      date: "2026-03-04",
      type: "Transferencia",
      origin: "Dinero operativo",
      destination: "Sueldo personal",
      amount: 4000,
      income: 0,
      expense: 0,
    },
  ];
  assert.equal(salaryAssignable(state, "2026-03-04"), 6000);
});

test("validates and imports the desktop text format", () => {
  const text = [
    "CONFIG\t100.00",
    "2026-03-04\tIngreso\tQXBsaWNhY2lvbmVz\t12.50\t0\t\t\t0",
  ].join("\n");
  const imported = parseLegacyText(text);
  assert.equal(imported.salaryTarget, 10000);
  assert.equal(imported.movements[0].description, "Aplicaciones");
  assert.equal(imported.movements[0].income, 1250);
  assert.equal(validateState(imported).movements.length, 1);
});

test("suggests editable maintenance dates and clamps calendar months", () => {
  const reminders = suggestedMaintenanceReminders(new Date(2026, 0, 31));
  assert.deepEqual(reminders.map(({ id, dueDate }) => [id, dueDate]), [
    ["oil", "2026-02-18"],
    ["spark-plugs", "2026-03-31"],
    ["major", "2026-03-17"],
  ]);
  assert.equal(isValidIsoDate("2026-02-28"), true);
  assert.equal(isValidIsoDate("2026-02-30"), false);
});

test("migrates older backups and validates maintenance data", () => {
  const state = validateState({ salaryTarget: 10000, movements: [] });
  assert.deepEqual(state.maintenance, []);
  assert.equal(state.maintenanceReminders.length, 3);
  assert.equal(state.maintenanceRemindersConfigured, false);
  assert.equal(state.vehicle, null);

  const record = {
    id: "service-1",
    date: "2026-03-04",
    service: MAINTENANCE_SERVICES[0],
    odometer: 45200,
    notes: "Revisar filtro",
  };
  assert.deepEqual(validateState({
    salaryTarget: 10000,
    movements: [],
    maintenance: [record],
  }).maintenance, [record]);
  assert.equal(validateState({
    salaryTarget: 10000,
    movements: [],
    maintenanceReminders: [{ id: "oil", dueDate: "2026-03-22" }],
  }).maintenanceRemindersConfigured, true);
  assert.throws(() => validateState({
    salaryTarget: 10000,
    movements: [],
    maintenance: [{ ...record, odometer: -1 }],
  }), /mantenimiento inválido/);
  assert.deepEqual(validateState({
    salaryTarget: 10000,
    movements: [],
    vehicle: { brand: "Toyota", initialOdometer: 45200, registeredAt: "2026-03-04" },
  }).vehicle, {
    brand: "Toyota",
    initialOdometer: 45200,
    registeredAt: "2026-03-04",
  });
  assert.throws(() => validateState({
    salaryTarget: 10000,
    movements: [],
    vehicle: { brand: "Toyota", initialOdometer: -1, registeredAt: "2026-03-04" },
  }), /vehículo no son válidos/);
});

test("creates calendar alerts for maintenance reminders", () => {
  const calendar = createMaintenanceCalendar([
    { id: "oil", label: "Cambio de aceite", dueDate: "2026-03-22" },
  ], new Date("2026-03-01T10:00:00Z"));
  assert.match(calendar, /BEGIN:VEVENT/);
  assert.match(calendar, /SUMMARY:JAGE - Cambio de aceite/);
  assert.match(calendar, /DTSTART:20260322T090000/);
  assert.match(calendar, /BEGIN:VALARM/);
  assert.match(calendar, /END:VCALENDAR/);
});
