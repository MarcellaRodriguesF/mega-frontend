"use client";

import Drawer from "@/components/layout/Drawer/Drawer";
import Button from "@/components/ui/Button/Button";
import InfoField from "@/components/ui/InfoField/InfoField";
import type { AuditLogItem } from "@/services/api/audit-logs/audit-logs.types";
import {
  AUDIT_ENTITY_LABEL,
  auditActionLabel,
  auditChangeRows,
  auditRecordLabel,
  formatAuditDateTime,
} from "@/features/audit/audit-labels";
import styles from "./AuditLog.module.css";

interface AuditLogDetailDrawerProps {
  item: AuditLogItem | null;
  onClose: () => void;
  /** id do perfil → nome, para exibir mudanças de perfil de acesso. */
  profileNames: Record<string, string>;
}

/** Detalhe de um registro de auditoria (somente leitura; a trilha não pode ser alterada). */
export default function AuditLogDetailDrawer({ item, onClose, profileNames }: AuditLogDetailDrawerProps) {
  const rows = item ? auditChangeRows(item.changes, profileNames) : [];
  const hasFromTo = rows.some((row) => row.from !== null);

  return (
    <Drawer
      open={Boolean(item)}
      onClose={onClose}
      title={item ? auditActionLabel(item.action) : "Registro de auditoria"}
      description="Registro somente leitura. Senhas, tokens e outros segredos nunca são gravados."
      footer={<Button variant="secondary" text="Fechar" onClick={onClose} />}
    >
      {item ? (
        <div className={styles.details}>
          <div className={styles.fields}>
            <InfoField label="Data e hora" value={formatAuditDateTime(item.createdAt)} />
            <InfoField
              label="Realizado por"
              value={item.actor ? `${item.actor.name?.trim() || item.actor.email} (${item.actor.email})` : "Usuário removido ou sistema"}
            />
            <InfoField label="Módulo" value={AUDIT_ENTITY_LABEL[item.entityType] ?? item.entityType} />
            <InfoField label="Registro" value={auditRecordLabel(item)} />
            <InfoField label="Identificador do registro" value={item.entityId} />
            <InfoField label="Endereço IP" value={item.ipAddress} />
          </div>

          {rows.length ? (
            <table className={styles.changes}>
              <thead>
                <tr>
                  <th scope="col">Campo</th>
                  {hasFromTo ? <th scope="col">Antes</th> : null}
                  <th scope="col">{hasFromTo ? "Depois" : "Valor"}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.field}>
                    <td>
                      <strong>{row.label}</strong>
                    </td>
                    {hasFromTo ? <td className={row.from !== null ? styles.from : undefined}>{row.from ?? ""}</td> : null}
                    <td>{row.to}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className={styles.note}>Esta ação não tem detalhes de campos alterados.</p>
          )}
        </div>
      ) : null}
    </Drawer>
  );
}
