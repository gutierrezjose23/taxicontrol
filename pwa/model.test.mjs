import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateExpenses,
  calculateIncome,
  createInitialState,
  monthlyTotals,
  parseAmount,
  parseLegacyText,
  pocketBalance,
  salaryAssignable,
  validateState,
} from "./model.mjs";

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
