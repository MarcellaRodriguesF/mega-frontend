"use client";

import { useState } from "react";

import Button from "@/components/ui/Button/Button";
import DataTable from "@/components/ui/DataTable/DataTable";
import IconButton from "@/components/ui/IconButton/IconButton";
import Input from "@/components/ui/Input/Input";
import Select from "@/components/ui/Select/Select";
import Drawer from "@/components/layout/Drawer/Drawer";
import type { DailyReportLabor, LaborSuggestions } from "@/services/api/daily-reports/daily-reports.types";
import styles from "./DailyReport.module.css";

type LaborRow = Omit<DailyReportLabor, "id">;
type IndexedRow = LaborRow & { index: number };

interface LaborSectionProps {
  rows: LaborRow[];
  suggestions: LaborSuggestions | undefined;
  editable: boolean;
  onChange: (rows: LaborRow[]) => void;
}

const DEFAULT_ROLES = ["Técnico de instalação I", "Técnico de instalação II", "Líder técnico", "Engenheiro", "Auxiliar técnico", "Eletricista"];

const emptyRow = (): LaborRow => ({ role: "", quantity: 1, userId: null, providerId: null, professionalName: null, companyName: null, notes: null });

const sameRow = (a: Pick<LaborRow, "role" | "professionalName" | "companyName">, b: Pick<LaborRow, "role" | "professionalName" | "companyName">) =>
  a.role === b.role && a.professionalName === b.professionalName && a.companyName === b.companyName;

/** Nome exibido para quem está na linha (profissional e/ou fornecedor). */
export function laborWho(row: LaborRow) {
  return [row.professionalName, row.companyName].filter(Boolean).join(" — ") || "—";
}

function LaborDrawer({
  open,
  initial,
  suggestions,
  onClose,
  onSave,
}: {
  open: boolean;
  initial: LaborRow;
  suggestions: LaborSuggestions | undefined;
  onClose: () => void;
  onSave: (row: LaborRow) => void;
}) {
  const [row, setRow] = useState<LaborRow>(initial);
  const users = suggestions?.users ?? [];
  const providers = suggestions?.providers ?? [];
  const recent = suggestions?.recent ?? [];
  const roles = [...new Set([...(suggestions?.roles ?? []), ...DEFAULT_ROLES])];
  const patch = (changes: Partial<LaborRow>) => setRow((current) => ({ ...current, ...changes }));
  const match = (list: { id: string; name: string }[], value: string) =>
    list.find((item) => item.name.toLocaleLowerCase("pt-BR") === value.trim().toLocaleLowerCase("pt-BR"));
  const valid = Boolean(row.role.trim() && (row.professionalName?.trim() || row.companyName?.trim()));

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={initial.role ? "Editar profissional" : "Adicionar profissional"}
      description="Reaproveita usuários e provedores cadastrados; nomes sem cadastro também são aceitos."
      footer={
        <>
          <Button variant="outline" text="Cancelar" onClick={onClose} />
          <Button text="Salvar" disabled={!valid} onClick={() => onSave({ ...row, role: row.role.trim() })} />
        </>
      }
    >
      <div className={styles.stack}>
        {recent.length && !initial.role ? (
          <Select
            id="labor-recent"
            label="Preencher com a equipe de diários anteriores"
            placeholder={null}
            options={[{ value: "", label: "Selecione (opcional)" }, ...recent.map((item, index) => ({ value: String(index), label: `${item.role}: ${item.professionalName ?? item.companyName}` }))]}
            value=""
            onChange={(event) => {
              const item = recent[Number(event.target.value)];
              if (item) patch(item);
            }}
          />
        ) : null}
        <datalist id="labor-roles">
          {roles.map((role) => (
            <option key={role} value={role} />
          ))}
        </datalist>
        <datalist id="labor-users">
          {users.map((user) => (
            <option key={user.id} value={user.name} label={user.professionalFunction ?? undefined} />
          ))}
        </datalist>
        <datalist id="labor-providers">
          {providers.map((provider) => (
            <option key={provider.id} value={provider.name} />
          ))}
        </datalist>
        <Input id="labor-role" label="Função" list="labor-roles" required placeholder="Ex.: Técnico de instalação I" value={row.role} maxLength={120} onChange={(event) => patch({ role: event.target.value })} />
        <Input
          id="labor-quantity"
          label="Quantidade"
          type="number"
          inputMode="numeric"
          min={1}
          max={999}
          value={String(row.quantity)}
          onChange={(event) => patch({ quantity: Math.min(999, Math.max(1, Number(event.target.value) || 1)) })}
        />
        <Input
          id="labor-person"
          label="Profissional"
          list="labor-users"
          placeholder="Nome do profissional"
          value={row.professionalName ?? ""}
          maxLength={150}
          helperText={row.userId ? "Vinculado ao cadastro de usuários" : undefined}
          onChange={(event) => {
            const user = users.find((item) => item.id === match(users, event.target.value)?.id);
            // Usuário com função profissional cadastrada: sugere a função se o campo estiver vazio (continua editável).
            patch({
              professionalName: event.target.value || null,
              userId: user?.id ?? null,
              ...(user?.professionalFunction && !row.role.trim() ? { role: user.professionalFunction } : {}),
            });
          }}
        />
        <Input
          id="labor-company"
          label="Empresa ou fornecedor"
          list="labor-providers"
          value={row.companyName ?? ""}
          maxLength={150}
          helperText={row.providerId ? "Vinculado ao cadastro de provedores" : "Informe o profissional, o fornecedor ou ambos."}
          onChange={(event) => patch({ companyName: event.target.value || null, providerId: match(providers, event.target.value)?.id ?? null })}
        />
        <Input id="labor-notes" label="Observações" value={row.notes ?? ""} maxLength={2000} onChange={(event) => patch({ notes: event.target.value || null })} />
      </div>
    </Drawer>
  );
}

/**
 * Mão de obra no padrão das listagens da MEGA: tabela (cartões no celular) e
 * inclusão/edição em Drawer. Segue a estrutura "Profissional/Função ·
 * Profissional/Fornecedor" do relatório de referência.
 */
export default function LaborSection({ rows, suggestions, editable, onChange }: LaborSectionProps) {
  const [editing, setEditing] = useState<{ index: number | null; row: LaborRow } | null>(null);
  const recent = (suggestions?.recent ?? []).filter((item) => !rows.some((row) => sameRow(row, item)));
  const data: IndexedRow[] = rows.map((row, index) => ({ ...row, index }));

  function save(row: LaborRow) {
    if (!editing) return;
    onChange(editing.index === null ? [...rows, row] : rows.map((current, position) => (position === editing.index ? row : current)));
    setEditing(null);
  }

  return (
    <div className={styles.stack}>
      <DataTable<IndexedRow>
        columns={[
          { key: "role", header: "Profissional/Função", mobileRole: "title", render: (row) => `${row.quantity} ${row.role}` },
          {
            key: "who",
            header: "Profissional/Fornecedor",
            render: (row) => (
              <span>
                {laborWho(row)}
                {row.notes ? <span className={styles.description}>{row.notes}</span> : null}
              </span>
            ),
          },
        ]}
        data={data}
        getRowKey={(row) => String(row.index)}
        pagination={false}
        emptyMessage="Nenhum profissional registrado."
        onRowClick={editable ? (row) => setEditing({ index: row.index, row }) : undefined}
        actions={
          editable
            ? (row) => (
                <>
                  <IconButton action="edit" size="sm" label="Editar profissional" onClick={() => setEditing({ index: row.index, row })} />
                  <IconButton action="delete" size="sm" label="Remover profissional" onClick={() => onChange(rows.filter((_, position) => position !== row.index))} />
                </>
              )
            : undefined
        }
      />

      {editable ? (
        <div className={styles.row}>
          <Button variant="outline" text="Adicionar profissional" onClick={() => setEditing({ index: null, row: emptyRow() })} />
          {recent.length ? (
            <Button
              variant="outline"
              text={`Adicionar equipe recente (${recent.length})`}
              onClick={() => onChange([...rows, ...recent.map((item) => ({ ...emptyRow(), ...item }))])}
            />
          ) : null}
        </div>
      ) : null}

      {editing ? (
        <LaborDrawer open initial={editing.row} suggestions={suggestions} onClose={() => setEditing(null)} onSave={save} />
      ) : null}
    </div>
  );
}
