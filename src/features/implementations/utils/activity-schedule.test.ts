import assert from "node:assert/strict";
import { test } from "node:test";

import { ImplementationWorkStatus as S } from "../../../constants/enums/implementations/implementation-work-status.enum";
import { inclusiveDays, isActivityLate, localToday, pendingPredecessors, progressOf } from "./activity-schedule";

const predecessor = (status: string) => ({ dependencyId: "d", id: "p", name: "P", status });

test("duração inclui início e término", () => {
  assert.equal(inclusiveDays("2026-12-22", "2026-12-24"), "3");
  assert.equal(inclusiveDays("2026-12-22", "2026-12-22"), "1");
  assert.equal(inclusiveDays("2026-12-24", "2026-12-22"), "");
  assert.equal(inclusiveDays("", "2026-12-22"), "");
});

test("atraso: não concluída com término antes de hoje", () => {
  assert.equal(isActivityLate({ status: S.NOT_STARTED, plannedEndAt: "2026-12-20" }, "2026-12-21"), true);
  assert.equal(isActivityLate({ status: S.NOT_STARTED, plannedEndAt: "2026-12-21T00:00:00.000Z" }, "2026-12-21"), false);
  assert.equal(isActivityLate({ status: S.COMPLETED, plannedEndAt: "2026-12-01" }, "2026-12-21"), false);
  assert.equal(isActivityLate({ status: S.IN_PROGRESS, plannedEndAt: null }, "2026-12-21"), false);
});

test("bloqueio: predecessoras pendentes de atividade não concluída", () => {
  assert.equal(pendingPredecessors({ status: S.NOT_STARTED, predecessors: [predecessor("IN_PROGRESS"), predecessor("COMPLETED")] }).length, 1);
  assert.equal(pendingPredecessors({ status: S.COMPLETED, predecessors: [predecessor("IN_PROGRESS")] }).length, 0);
});

test("progresso arredondado", () => {
  assert.equal(progressOf([]), 0);
  assert.equal(progressOf([{ status: S.COMPLETED }, { status: S.NOT_STARTED }, { status: S.IN_PROGRESS }]), 33);
});

test("hoje local no formato AAAA-MM-DD", () => {
  assert.equal(localToday(new Date(2026, 0, 5)), "2026-01-05");
});
