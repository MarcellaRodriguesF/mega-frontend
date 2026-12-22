import assert from "node:assert/strict";
import { test } from "node:test";

import { changedFilterGroups, emptyTableDraft, isInvalidPeriod } from "./filter-draft";

const groups = [
  { id: "status", value: "ACTIVE" },
  { id: "type", value: "" },
];

test("aplicar o rascunho só altera os grupos que mudaram", () => {
  assert.deepEqual(
    changedFilterGroups(groups, { status: "ACTIVE", type: "PDF" }).map(({ group, value }) => [group.id, value]),
    [["type", "PDF"]],
  );
});

test("rascunho igual ao aplicado (cancelar/reabrir) não altera nada", () => {
  assert.deepEqual(changedFilterGroups(groups, { status: "ACTIVE", type: "" }), []);
});

test("grupo ausente no rascunho volta para Todos", () => {
  assert.deepEqual(
    changedFilterGroups(groups, {}).map(({ group, value }) => [group.id, value]),
    [["status", ""]],
  );
});

test("limpar filtros zera busca e todos os grupos", () => {
  assert.deepEqual(emptyTableDraft(groups), { search: "", values: { status: "", type: "" } });
});

test("período inválido só com as duas datas e início depois do fim", () => {
  assert.equal(isInvalidPeriod("2026-12-10", "2026-12-01"), true);
  assert.equal(isInvalidPeriod("2026-12-01", "2026-12-01"), false);
  assert.equal(isInvalidPeriod("2026-12-10", undefined), false);
  assert.equal(isInvalidPeriod(undefined, "2026-12-01"), false);
});
