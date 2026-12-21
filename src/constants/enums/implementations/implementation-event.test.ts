import assert from "node:assert/strict";
import { test } from "node:test";

import { eventChanges, implementationEventCategory, implementationEventLabel } from "./implementation-event";

test("traduz tipos conhecidos e humaniza os desconhecidos", () => {
  assert.equal(implementationEventLabel("IMPLEMENTATION_FORECAST_UPDATED"), "Previsão revisada");
  assert.equal(implementationEventLabel("ALGO_NOVO"), "Algo novo");
});

test("alterações legíveis: antes -> depois, sem ids nem JSON", () => {
  const changes = eventChanges(
    { currentExpectedCompletionAt: "2027-01-26", responsibleUserId: "x" },
    { currentExpectedCompletionAt: "2027-02-10", responsibleUserId: "y" },
  );
  assert.deepEqual(changes, [{ label: "Previsão atual", before: "26/01/2027", after: "10/02/2027" }]);
});

test("campos só no valor novo, categorias traduzidas e chaves técnicas ocultas", () => {
  const changes = eventChanges(null, { name: "Contrato.pdf", category: "CONTRACT", userId: "u", nested: { a: 1 }, foo: "bar" });
  assert.deepEqual(changes, [
    { label: "Nome", before: null, after: "Contrato.pdf" },
    { label: "Categoria", before: null, after: "Contrato" },
  ]);
});

test("campos iguais antes e depois não aparecem", () => {
  assert.deepEqual(eventChanges({ status: "IN_PROGRESS" }, { status: "IN_PROGRESS" }), []);
  assert.deepEqual(eventChanges({ status: "WAITING_RECEIPT" }, { status: "IN_PROGRESS" }), [
    { label: "Status", before: "Aguardando recebimento", after: "Em andamento" },
  ]);
});

test("categoria visual por tipo de evento", () => {
  assert.equal(implementationEventCategory("RESPONSIBLE_REASSIGNED"), "assignment");
  assert.equal(implementationEventCategory("IMPLEMENTATION_CANCELLED"), "cancel");
  assert.equal(implementationEventCategory("ACTIVITY_COMPLETED"), "complete");
  assert.equal(implementationEventCategory("DOCUMENT_DELETED"), "document");
  assert.equal(implementationEventCategory("SCHEDULE_IMPORTED"), "import");
  assert.equal(implementationEventCategory("STAGES_REORDERED"), "structure");
});
