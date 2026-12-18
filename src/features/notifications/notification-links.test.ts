import assert from "node:assert/strict";
import { test } from "node:test";

import {
  clampPage,
  notificationActionLabel,
  notificationHref,
  parseReadFilter,
  unreadBadgeLabel,
} from "./notification-links";

const id = "3f2b1c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d";

test("navega para implantação, atividade e chamado", () => {
  assert.equal(notificationHref("IMPLEMENTATION", id), `/implementations/${id}`);
  assert.equal(notificationHref("ACTIVITY", id), `/activities/${id}`);
  assert.equal(notificationHref("TICKET", id), `/tickets/${id}`);
  assert.equal(notificationActionLabel("TICKET"), "Abrir chamado");
});

test("tipo desconhecido ou id inválido não navega", () => {
  assert.equal(notificationHref("IMPLEMENTATION_RESPONSIBLE", id), null);
  assert.equal(notificationHref("ACTIVITY", "../../admin"), null);
  assert.equal(notificationActionLabel("OUTRO"), "Marcar como lida");
});

test("badge do contador", () => {
  assert.equal(unreadBadgeLabel(0), null);
  assert.equal(unreadBadgeLabel(7), "7");
  assert.equal(unreadBadgeLabel(150), "99+");
});

test("filtro e página vindos da URL", () => {
  assert.equal(parseReadFilter("unread"), "unread");
  assert.equal(parseReadFilter("qualquer"), "all");
  assert.equal(clampPage(5, 3), 3);
  assert.equal(clampPage(0, 3), 1);
  assert.equal(clampPage(2, 0), 1);
});
