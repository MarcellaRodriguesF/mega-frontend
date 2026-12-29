import assert from "node:assert/strict";
import { test } from "node:test";

import { normalizeAccessBundle } from "./access-bundle";

const BUNDLE = ["USERS_ACCESS", "ACCESS_PROFILES_ACCESS", "AUDIT_LOGS_ACCESS"];

test("marcar uma permissão de gestão de acessos marca as três", () => {
  const next = normalizeAccessBundle(["DASHBOARD_ACCESS"], ["DASHBOARD_ACCESS", "USERS_ACCESS"]);
  assert.deepEqual([...next].sort(), ["DASHBOARD_ACCESS", ...BUNDLE].sort());
});

test("desmarcar uma retira as três", () => {
  const next = normalizeAccessBundle(["DASHBOARD_ACCESS", ...BUNDLE], ["DASHBOARD_ACCESS", "USERS_ACCESS", "AUDIT_LOGS_ACCESS"]);
  assert.deepEqual(next, ["DASHBOARD_ACCESS"]);
});

test("seleções sem o pacote ou com o pacote completo não mudam", () => {
  assert.deepEqual(normalizeAccessBundle([], ["DAILY_REPORTS_ACCESS"]), ["DAILY_REPORTS_ACCESS"]);
  assert.deepEqual([...normalizeAccessBundle([], BUNDLE)].sort(), [...BUNDLE].sort());
});
