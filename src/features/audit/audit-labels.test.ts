import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { AuditLogItem } from "@/services/api/audit-logs/audit-logs.types";
import { auditActionLabel, auditChangeRows, auditRecordLabel, formatAuditValue } from "./audit-labels";

const item = (changes: AuditLogItem["changes"]): AuditLogItem => ({
  id: "1",
  action: "USER_DATA_UPDATED",
  entityType: "USER",
  entityId: "0f6b2c1e-0000-4000-8000-000000000000",
  changes,
  ipAddress: null,
  createdAt: "2026-12-28T15:00:00.000Z",
  actor: null,
});

describe("rótulos da auditoria", () => {
  it("traduz ações conhecidas e mantém códigos desconhecidos", () => {
    assert.equal(auditActionLabel("USER_PROFESSIONAL_FUNCTION_CHANGED"), "Função profissional alterada");
    assert.equal(auditActionLabel("NOVA_ACAO"), "NOVA_ACAO");
  });

  it("formata valores: vazio, booleano, status, perfil e objetos", () => {
    assert.equal(formatAuditValue(null), "—");
    assert.equal(formatAuditValue(true), "Sim");
    assert.equal(formatAuditValue("INACTIVE"), "Inativo");
    assert.equal(formatAuditValue("p1", "accessProfileId", { p1: "ADMINISTRADOR" }), "ADMINISTRADOR");
    assert.equal(formatAuditValue({ city: "Uberaba", state: "MG", complement: null }), "Cidade: Uberaba · UF: MG");
  });

  it("gera linhas antes/depois e linhas de detalhe", () => {
    const rows = auditChangeRows({
      name: { from: "Ana", to: "Ana Paula" },
      added: ["USERS_ACCESS"],
      selfService: false,
    });
    assert.deepEqual(rows, [
      { field: "name", label: "Nome", from: "Ana", to: "Ana Paula" },
      { field: "added", label: "Permissões adicionadas", from: null, to: "USERS_ACCESS" },
      { field: "selfService", label: "Alterada pela própria pessoa", from: null, to: "Não" },
    ]);
  });

  it("identifica o registro pelo nome quando disponível; senão pelo início do id", () => {
    assert.equal(auditRecordLabel(item({ tradeName: { from: null, to: "Ventura" } })), "Ventura");
    assert.equal(auditRecordLabel(item({ name: { from: "Excluído", to: null } })), "Excluído");
    assert.equal(auditRecordLabel(item({ status: { from: "ACTIVE", to: "INACTIVE" } })), "#0f6b2c1e");
  });
});
