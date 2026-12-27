"use client";

import { Plus, Trash, UsersThree } from "@phosphor-icons/react";

import Input from "@/components/ui/Input/Input";
import type { DailyReportLabor, LaborSuggestions } from "@/services/api/daily-reports/daily-reports.types";
import styles from "./DailyReport.module.css";

type LaborRow = Omit<DailyReportLabor, "id">;

interface LaborSectionProps {
  rows: LaborRow[];
  suggestions: LaborSuggestions | undefined;
  editable: boolean;
  onChange: (rows: LaborRow[]) => void;
}

const DEFAULT_ROLES = ["Técnico de instalação I", "Técnico de instalação II", "Líder técnico", "Engenheiro", "Auxiliar técnico", "Eletricista"];

const emptyRow = (): LaborRow => ({ role: "", quantity: 1, userId: null, providerId: null, professionalName: null, companyName: null, notes: null });

/** Nome exibido para quem está na linha (usuário, nome livre, fornecedor). */
export function laborWho(row: LaborRow) {
  return [row.professionalName, row.companyName].filter(Boolean).join(" — ") || "—";
}

/**
 * Mão de obra: reaproveita usuários e provedores já cadastrados (o vínculo é
 * feito quando o nome digitado corresponde a um cadastro) e aceita texto livre
 * para profissionais e fornecedores sem cadastro, como pede a operação.
 */
export default function LaborSection({ rows, suggestions, editable, onChange }: LaborSectionProps) {
  const users = suggestions?.users ?? [];
  const providers = suggestions?.providers ?? [];
  const roles = [...new Set([...(suggestions?.roles ?? []), ...DEFAULT_ROLES])];
  const recent = (suggestions?.recent ?? []).filter(
    (item) => !rows.some((row) => row.role === item.role && row.professionalName === item.professionalName && row.companyName === item.companyName),
  );

  function patch(index: number, changes: Partial<LaborRow>) {
    onChange(rows.map((row, position) => (position === index ? { ...row, ...changes } : row)));
  }

  function setProfessional(index: number, value: string) {
    const user = users.find((item) => item.name.toLocaleLowerCase("pt-BR") === value.trim().toLocaleLowerCase("pt-BR"));
    patch(index, { professionalName: value || null, userId: user?.id ?? null });
  }

  function setCompany(index: number, value: string) {
    const provider = providers.find((item) => item.name.toLocaleLowerCase("pt-BR") === value.trim().toLocaleLowerCase("pt-BR"));
    patch(index, { companyName: value || null, providerId: provider?.id ?? null });
  }

  if (!editable) {
    return rows.length ? (
      <div className={styles.tableScroll}>
        <table className={styles.readTable}>
          <thead>
            <tr>
              <th>Mão de obra</th>
              <th>Profissional/Fornecedor</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={index}>
                <td>
                  {row.quantity} {row.role.toLocaleUpperCase("pt-BR")}
                </td>
                <td>
                  {laborWho(row).toLocaleUpperCase("pt-BR")}
                  {row.notes ? <span className={styles.description}>{row.notes}</span> : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    ) : (
      <p className={styles.muted}>Nenhum profissional registrado.</p>
    );
  }

  return (
    <div className={styles.stack}>
      <datalist id="labor-roles">
        {roles.map((role) => (
          <option key={role} value={role} />
        ))}
      </datalist>
      <datalist id="labor-users">
        {users.map((user) => (
          <option key={user.id} value={user.name} />
        ))}
      </datalist>
      <datalist id="labor-providers">
        {providers.map((provider) => (
          <option key={provider.id} value={provider.name} />
        ))}
      </datalist>

      {rows.map((row, index) => (
        <div className={styles.itemCard} key={index}>
          <div className={styles.itemHeader}>
            <p className={styles.itemTitle}>
              {row.quantity} {row.role || "Nova função"}
            </p>
            <button type="button" className={styles.iconAction} data-danger="true" aria-label="Remover profissional" onClick={() => onChange(rows.filter((_, position) => position !== index))}>
              <Trash size={18} />
            </button>
          </div>
          <div className={styles.grid2}>
            <Input id={`labor-role-${index}`} label="Função" list="labor-roles" required value={row.role} maxLength={120} onChange={(event) => patch(index, { role: event.target.value })} />
            <Input
              id={`labor-quantity-${index}`}
              label="Quantidade"
              type="number"
              inputMode="numeric"
              min={1}
              max={999}
              value={String(row.quantity)}
              onChange={(event) => patch(index, { quantity: Math.min(999, Math.max(1, Number(event.target.value) || 1)) })}
            />
            <Input
              id={`labor-person-${index}`}
              label="Profissional"
              list="labor-users"
              placeholder="Nome do profissional"
              value={row.professionalName ?? ""}
              maxLength={150}
              helperText={row.userId ? "Vinculado ao cadastro de usuários" : undefined}
              onChange={(event) => setProfessional(index, event.target.value)}
            />
            <Input
              id={`labor-company-${index}`}
              label="Empresa ou fornecedor"
              list="labor-providers"
              placeholder="Opcional"
              value={row.companyName ?? ""}
              maxLength={150}
              helperText={row.providerId ? "Vinculado ao cadastro de provedores" : undefined}
              onChange={(event) => setCompany(index, event.target.value)}
            />
          </div>
          <Input id={`labor-notes-${index}`} label="Observações" placeholder="Opcional" value={row.notes ?? ""} maxLength={2000} onChange={(event) => patch(index, { notes: event.target.value || null })} />
        </div>
      ))}

      {recent.length ? (
        <div className={styles.stack}>
          <span className={styles.muted}>Equipe de diários anteriores desta obra — toque para adicionar:</span>
          <div className={styles.chips}>
            {recent.slice(0, 12).map((item, index) => (
              <button key={index} type="button" className={styles.chip} onClick={() => onChange([...rows, { ...emptyRow(), ...item }])}>
                + {item.role}: {item.professionalName ?? item.companyName}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <div className={styles.addButtons}>
        <button type="button" className={styles.dashedButton} onClick={() => onChange([...rows, emptyRow()])}>
          <Plus size={18} /> Adicionar profissional
        </button>
        {recent.length > 1 ? (
          <button type="button" className={styles.dashedButton} onClick={() => onChange([...rows, ...recent.map((item) => ({ ...emptyRow(), ...item }))])}>
            <UsersThree size={18} /> Adicionar toda a equipe recente
          </button>
        ) : null}
      </div>
    </div>
  );
}
