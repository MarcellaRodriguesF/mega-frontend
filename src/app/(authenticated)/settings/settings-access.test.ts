import assert from "node:assert/strict";
import { test } from "node:test";
import { PERMISSIONS } from "../../../constants/enums/permissions";
import {
  canAccessSettings,
  getVisibleSettingsDestinations,
} from "./settings-access";

const has =
  (...permissions: string[]) =>
  (permission: string) =>
    permissions.includes(permission);

test("SETTINGS é obrigatório para acessar a central e seus cartões", () => {
  const check = has(
    PERMISSIONS.USERS,
    PERMISSIONS.ACCESS_PROFILES,
    PERMISSIONS.OCCURRENCES,
    PERMISSIONS.TICKETS_MANAGE_REASONS,
  );
  assert.equal(canAccessSettings(check), false);
  assert.deepEqual(getVisibleSettingsDestinations(check), []);
});

test("SETTINGS sozinho mostra apenas templates e formulários", () => {
  const check = has(PERMISSIONS.SETTINGS);
  assert.equal(canAccessSettings(check), true);
  assert.deepEqual(getVisibleSettingsDestinations(check), [
    "/templates",
    "/form-templates",
  ]);
});

test("motivos exige ambas as permissões de chamados", () => {
  for (const permission of [
    PERMISSIONS.OCCURRENCES,
    PERMISSIONS.TICKETS_MANAGE_REASONS,
  ]) {
    assert.equal(
      getVisibleSettingsDestinations(
        has(PERMISSIONS.SETTINGS, permission),
      ).includes("/settings/ticket-reasons"),
      false,
    );
  }
  assert.equal(
    getVisibleSettingsDestinations(
      has(
        PERMISSIONS.SETTINGS,
        PERMISSIONS.OCCURRENCES,
        PERMISSIONS.TICKETS_MANAGE_REASONS,
      ),
    ).includes("/settings/ticket-reasons"),
    true,
  );
});

test("usuários e perfis de acesso dependem de permissões independentes", () => {
  const users = getVisibleSettingsDestinations(
    has(PERMISSIONS.SETTINGS, PERMISSIONS.USERS),
  );
  assert.equal(users.includes("/users"), true);
  assert.equal(users.includes("/access-profiles"), false);

  const profiles = getVisibleSettingsDestinations(
    has(PERMISSIONS.SETTINGS, PERMISSIONS.ACCESS_PROFILES),
  );
  assert.equal(profiles.includes("/access-profiles"), true);
  assert.equal(profiles.includes("/users"), false);
});

test("todas as permissões mostram os sete destinos", () => {
  assert.deepEqual(
    getVisibleSettingsDestinations(
      has(
        PERMISSIONS.SETTINGS,
        PERMISSIONS.OCCURRENCES,
        PERMISSIONS.TICKETS_MANAGE_REASONS,
        PERMISSIONS.USERS,
        PERMISSIONS.ACCESS_PROFILES,
        PERMISSIONS.AUDIT_LOGS,
      ),
    ),
    [
      "/templates",
      "/form-templates",
      "/settings/ticket-reasons",
      "/users",
      "/access-profiles",
      "/settings/professional-functions",
      "/settings/audit-logs",
    ],
  );
});

test("funções profissionais acompanham a gestão de usuários; auditoria exige permissão própria", () => {
  const users = getVisibleSettingsDestinations(has(PERMISSIONS.SETTINGS, PERMISSIONS.USERS));
  assert.equal(users.includes("/settings/professional-functions"), true);
  assert.equal(users.includes("/settings/audit-logs"), false);

  const auditOnly = getVisibleSettingsDestinations(has(PERMISSIONS.SETTINGS, PERMISSIONS.AUDIT_LOGS));
  assert.deepEqual(auditOnly.filter((href) => href.startsWith("/settings/")), ["/settings/audit-logs"]);
});
