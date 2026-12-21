import assert from "node:assert/strict";
import { test } from "node:test";

import type { OperationalMapData } from "../../../../services/api/operational-map/operational-map.types";
import { buildLocationGroups, clusterPoints, hasAlerts, unlocatedRecords } from "./map-model";

const ALL = { units: true, implementations: true, activities: true };

function data(): OperationalMapData {
  const at = (unitId: string) => ({ unitId, latitude: -10, longitude: -50, issue: null });
  return {
    referenceDate: "2026-12-21",
    layers: ALL,
    truncated: { implementations: false, activities: false },
    units: [
      { id: "u1", name: "Sede", status: "ACTIVE", companyName: "Cliente A", address: null, latitude: -10, longitude: -50, openImplementations: 1, pendingActivities: 2 },
      { id: "u2", name: "Filial", status: "ACTIVE", companyName: "Cliente A", address: null, latitude: -11, longitude: -51, openImplementations: 0, pendingActivities: 0 },
    ],
    implementations: [
      { id: "i1", name: "Impl 1", status: "IN_PROGRESS", deadlineStatus: "OVERDUE", daysOverdue: 3, companyName: "Cliente A", unitName: "Sede", responsible: null, originalExpectedCompletionAt: null, currentExpectedCompletionAt: null, pendingActivities: 2, overdueActivities: 1, location: at("u1") },
      { id: "i2", name: "Impl 2", status: "WAITING_RECEIPT", deadlineStatus: "AWAITING_HANDOFF", daysOverdue: null, companyName: "Cliente B", unitName: null, responsible: null, originalExpectedCompletionAt: null, currentExpectedCompletionAt: null, pendingActivities: 0, overdueActivities: 0, location: { unitId: null, latitude: null, longitude: null, issue: "NO_UNIT" } },
    ],
    activities: [
      { id: "a1", name: "Ativ 1", status: "NOT_STARTED", deadlineStatus: "OVERDUE", daysOverdue: 2, plannedStartAt: null, plannedEndAt: null, implementation: { id: "i1", name: "Impl 1" }, companyName: "Cliente A", unitName: "Sede", executors: [], supervisor: null, blocked: true, pendingPredecessors: ["X"], location: at("u1") },
      { id: "a2", name: "Ativ 2", status: "IN_PROGRESS", deadlineStatus: "ON_TIME", daysOverdue: null, plannedStartAt: null, plannedEndAt: null, implementation: null, companyName: null, unitName: null, executors: [], supervisor: null, blocked: false, pendingPredecessors: [], location: { unitId: "u9", latitude: null, longitude: null, issue: "UNIT_WITHOUT_COORDINATES" } },
    ],
    options: { companies: [], units: [], responsibles: [], executors: [] },
  };
}

test("agrupa unidade, implantações e atividades no mesmo ponto", () => {
  const groups = buildLocationGroups(data(), ALL);
  assert.deepEqual(groups.map((group) => group.key), ["u2", "u1"]);
  const sede = groups.find((group) => group.key === "u1")!;
  assert.equal(sede.implementations.length, 1);
  assert.equal(sede.activities.length, 1);
  assert.equal(sede.overdueImplementations, 1);
  assert.equal(sede.blockedActivities, 1);
  assert.equal(hasAlerts(sede), true);
});

test("camadas desligadas somem e pontos vazios não são criados", () => {
  const onlyActivities = buildLocationGroups(data(), { units: false, implementations: false, activities: true });
  assert.deepEqual(onlyActivities.map((group) => group.key), ["u1"]);
  assert.equal(onlyActivities[0].unit, null);
  assert.equal(onlyActivities[0].name, "Sede");
  assert.deepEqual(buildLocationGroups(data(), { units: false, implementations: false, activities: false }), []);
});

test("registros sem localização ficam fora do mapa e são contados", () => {
  const off = unlocatedRecords(data(), ALL);
  assert.deepEqual(off.implementations.map((item) => item.id), ["i2"]);
  assert.deepEqual(off.activities.map((item) => item.id), ["a2"]);
  assert.equal(off.total, 2);
  assert.equal(unlocatedRecords(data(), { units: true, implementations: false, activities: false }).total, 0);
});

test("clustering junta pontos próximos e mantém distantes separados", () => {
  const clusters = clusterPoints([{ x: 0, y: 0 }, { x: 10, y: 10 }, { x: 200, y: 200 }], 40);
  assert.equal(clusters.length, 2);
  assert.equal(clusters[0].members.length, 2);
  assert.deepEqual([clusters[0].x, clusters[0].y], [5, 5]);
  assert.equal(clusterPoints([], 40).length, 0);
});
