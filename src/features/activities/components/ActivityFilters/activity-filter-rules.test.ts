import assert from "node:assert/strict";
import { test } from "node:test";

import { activityDraftChange } from "./activity-filter-rules";

test("trocar o cliente limpa unidade e implantação", () => {
  assert.deepEqual(activityDraftChange("companyId", "c1"), {
    companyId: "c1",
    unitId: undefined,
    implementationId: undefined,
  });
});

test("trocar a unidade limpa só a implantação", () => {
  assert.deepEqual(activityDraftChange("unitId", "u1"), { unitId: "u1", implementationId: undefined });
});

test("'all' remove o filtro; Vínculo volta para 'all'", () => {
  assert.deepEqual(activityDraftChange("status", "all"), { status: undefined });
  assert.deepEqual(activityDraftChange("scope", "all"), { scope: "all" });
  assert.deepEqual(activityDraftChange("scope", "linked"), { scope: "linked" });
});

test("demais campos não afetam outros", () => {
  assert.deepEqual(activityDraftChange("executorId", "e1"), { executorId: "e1" });
});
