import assert from "node:assert/strict";
import { test } from "node:test";

// Extensão explícita: o teste roda com `node --test` (TypeScript nativo), que não resolve imports sem extensão.
// @ts-expect-error TS5097 — o build do Next não compila arquivos de teste.
import { completeRowsOnly, computeProgress, formatDate, formatPercent } from "./daily-report-rules.ts";

test("evolução espelha a regra do backend", () => {
  assert.equal(computeProgress("IN_PROGRESS", 10, 4.5), 45);
  assert.equal(computeProgress("IN_PROGRESS", 10, 20), 100);
  assert.equal(computeProgress("COMPLETED", 0, 1), 100);
  assert.equal(computeProgress("NOT_EXECUTED", null, null), 0);
  assert.equal(computeProgress("SUSPENDED", null, 3), null);
});

test("só linhas completas vão para o servidor (as incompletas ficam no aparelho)", () => {
  const base = { companyId: null, implementationId: null, workName: null, morningConditionId: null, afternoonConditionId: null, weatherNotes: null, notes: null };
  const activity = (id: string, name: string, parentId: string | null = null) => ({
    id, parentId, activityId: null, name, description: null, status: "IN_PROGRESS" as const,
    plannedQuantity: null, executedQuantity: null, unit: null, progressPercent: null, progressManual: false, notes: null,
  });
  const result = completeRowsOnly({
    ...base,
    labor: [
      { role: "Líder técnico", quantity: 1, userId: null, providerId: null, professionalName: "Paulo", companyName: null, notes: null },
      { role: "", quantity: 1, userId: null, providerId: null, professionalName: "Sem função", companyName: null, notes: null },
      { role: "Técnico", quantity: 1, userId: null, providerId: null, professionalName: null, companyName: null, notes: null },
    ],
    activities: [activity("a", "UFV 1"), activity("b", "PTZ", "a"), activity("c", ""), activity("d", "Filha de vazia", "c")],
  });
  assert.deepEqual(result.labor.map((item) => item.professionalName), ["Paulo"]);
  assert.deepEqual(result.activities.map((item) => item.id), ["a", "b"]);
});

test("formatação", () => {
  assert.equal(formatDate("2026-08-05"), "05/08/2026");
  assert.equal(formatPercent(33.33), "33,3%");
});
