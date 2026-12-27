"use client";

import { useMemo, useState } from "react";

import Button from "@/components/ui/Button/Button";
import CheckBoxInput from "@/components/ui/CheckBoxInput/CheckBoxInput";
import DataTable from "@/components/ui/DataTable/DataTable";
import { FilterDrawerGroup } from "@/components/ui/FilterDrawer/FilterDrawer";
import IconButton from "@/components/ui/IconButton/IconButton";
import Input from "@/components/ui/Input/Input";
import Select from "@/components/ui/Select/Select";
import StatusBadge from "@/components/ui/StatusBadge/StatusBadge";
import Textarea from "@/components/ui/Textarea/Textarea";
import Drawer from "@/components/layout/Drawer/Drawer";
import type { DailyReportActivityStatus, PlannedActivityOption } from "@/services/api/daily-reports/daily-reports.types";
import {
  ACTIVITY_STATUS_COLOR,
  ACTIVITY_STATUS_LABEL,
  ACTIVITY_STATUS_OPTIONS,
  computeProgress,
  formatDate,
  formatPercent,
  formatQuantity,
  newId,
} from "../daily-report-rules";
import type { DraftContent } from "../offline-store";
import styles from "./DailyReport.module.css";

type ActivityRow = DraftContent["activities"][number];
type OrderedRow = ActivityRow & { code: string };

interface ActivitiesSectionProps {
  rows: ActivityRow[];
  planned: PlannedActivityOption[];
  /** Sem implantação vinculada não há planejamento para relacionar. */
  hasImplementation: boolean;
  editable: boolean;
  canAdjustProgress: boolean;
  onChange: (rows: ActivityRow[]) => void;
}

const emptyActivity = (parentId: string | null = null): ActivityRow => ({
  id: newId(),
  parentId,
  activityId: null,
  name: "",
  description: null,
  status: "IN_PROGRESS",
  plannedQuantity: null,
  executedQuantity: null,
  unit: null,
  progressPercent: null,
  progressManual: false,
  notes: null,
});

/** Ordena principal → subatividades e calcula a numeração 1, 1.1, 1.2 (igual ao backend e ao PDF). */
export function orderedActivities(rows: ActivityRow[]): OrderedRow[] {
  const result: OrderedRow[] = [];
  rows
    .filter((row) => !row.parentId)
    .forEach((root, rootIndex) => {
      result.push({ ...root, code: String(rootIndex + 1) });
      rows.filter((row) => row.parentId === root.id).forEach((child, childIndex) => result.push({ ...child, code: `${rootIndex + 1}.${childIndex + 1}` }));
    });
  return result;
}

function parseQuantity(value: string): number | null {
  if (value.trim() === "") return null;
  const parsed = Number(value.replace(",", "."));
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

const quantityText = (value: number | null) => (value === null ? "" : String(value).replace(".", ","));
const clampPercent = (value: string) => (value === "" ? null : Math.min(100, Math.max(0, Number(value))));

function effectiveProgress(row: ActivityRow) {
  const computed = computeProgress(row.status, row.plannedQuantity, row.executedQuantity);
  if (computed === null) return { value: row.progressPercent ?? 0, computed: null };
  return { value: row.progressManual && row.progressPercent !== null ? row.progressPercent : computed, computed };
}

function PlannedPicker({ planned, onClose, onPick }: { planned: PlannedActivityOption[]; onClose: () => void; onPick: (items: PlannedActivityOption[]) => void }) {
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const term = search.toLocaleLowerCase("pt-BR");
  const filtered = planned.filter((item) => `${item.name} ${item.stage?.name ?? ""}`.toLocaleLowerCase("pt-BR").includes(term));
  const groups = new Map<string, PlannedActivityOption[]>();
  for (const item of filtered) {
    const key = item.stage?.name ?? "Atividades sem etapa";
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return (
    <Drawer
      open
      onClose={onClose}
      title="Selecionar atividades planejadas"
      description="Registre a execução real das atividades do planejamento da implantação. O planejamento não é alterado."
      footer={
        <>
          <Button variant="outline" text="Cancelar" onClick={onClose} />
          <Button
            text={selected.length ? `Adicionar ${selected.length}` : "Adicionar"}
            disabled={!selected.length}
            onClick={() => onPick(planned.filter((item) => selected.includes(item.id)))}
          />
        </>
      }
    >
      <div className={styles.stack}>
        <Input id="planned-search" label="Buscar" placeholder="Nome da atividade ou etapa" value={search} onChange={(event) => setSearch(event.target.value)} />
        {!planned.length ? <p className={styles.muted}>Esta implantação ainda não tem atividades planejadas. Use “Nova atividade” para registrar livremente.</p> : null}
        {[...groups.entries()].map(([stage, items]) => (
          <FilterDrawerGroup key={stage} legend={stage}>
            {items.map((item) => (
              <CheckBoxInput
                key={item.id}
                id={`planned-${item.id}`}
                label={item.name}
                helperText={[
                  item.plannedStartAt && item.plannedEndAt ? `Planejada de ${formatDate(item.plannedStartAt)} a ${formatDate(item.plannedEndAt)}` : "Sem datas planejadas",
                  item.execution.entries
                    ? `${item.execution.entries} registro(s), realizado acumulado ${formatQuantity(item.execution.executedTotal)}${item.execution.unit ? ` ${item.execution.unit}` : ""}`
                    : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
                checked={selected.includes(item.id)}
                onChange={(event) => setSelected((current) => (event.target.checked ? [...current, item.id] : current.filter((id) => id !== item.id)))}
              />
            ))}
          </FilterDrawerGroup>
        ))}
      </div>
    </Drawer>
  );
}

function ActivityDrawer({
  initial,
  isNew,
  parentCode,
  planned,
  hasImplementation,
  canAdjustProgress,
  onClose,
  onSave,
}: {
  initial: ActivityRow;
  isNew: boolean;
  parentCode: string | null;
  planned: PlannedActivityOption[];
  hasImplementation: boolean;
  canAdjustProgress: boolean;
  onClose: () => void;
  onSave: (row: ActivityRow) => void;
}) {
  const [row, setRow] = useState<ActivityRow>(initial);
  const patch = (changes: Partial<ActivityRow>) => setRow((current) => ({ ...current, ...changes }));
  const progress = effectiveProgress(row);
  const isChild = Boolean(row.parentId);
  const kind = isChild ? "subatividade" : "atividade";

  return (
    <Drawer
      open
      onClose={onClose}
      title={isNew ? `Nova ${kind}${parentCode ? ` em ${parentCode}` : ""}` : `Editar ${kind}`}
      description="Registre o que foi executado no dia: local, serviço, status, quantidades e evolução."
      footer={
        <>
          <Button variant="outline" text="Cancelar" onClick={onClose} />
          <Button text="Salvar" disabled={!row.name.trim()} onClick={() => onSave({ ...row, name: row.name.trim() })} />
        </>
      }
    >
      <div className={styles.stack}>
        <Input
          id="activity-name"
          label={isChild ? "Subatividade / local" : "Atividade / local"}
          placeholder={isChild ? "Ex.: PTZ 01" : "Ex.: UFV PEDRINÓPOLIS 2"}
          required
          value={row.name}
          maxLength={255}
          onChange={(event) => patch({ name: event.target.value })}
        />
        <Textarea
          id="activity-description"
          label="Descrição do serviço"
          placeholder="Ex.: Substituição do cabo de rede da PTZ 01"
          rows={2}
          value={row.description ?? ""}
          maxLength={5000}
          onChange={(event) => patch({ description: event.target.value || null })}
        />
        <Select
          id="activity-status"
          label="Status"
          placeholder={null}
          options={ACTIVITY_STATUS_OPTIONS}
          value={row.status}
          onChange={(event) => patch({ status: event.target.value as DailyReportActivityStatus })}
        />
        {hasImplementation ? (
          <Select
            id="activity-planned"
            label="Atividade planejada"
            placeholder={null}
            options={[{ value: "", label: "Sem vínculo" }, ...planned.map((item) => ({ value: item.id, label: item.stage ? `${item.stage.name} › ${item.name}` : item.name }))]}
            value={row.activityId ?? ""}
            onChange={(event) => patch({ activityId: event.target.value || null })}
          />
        ) : null}
        <FilterDrawerGroup legend="Quantidades">
          <Input id="activity-planned-qty" label="Orçada" inputMode="decimal" value={quantityText(row.plannedQuantity)} onChange={(event) => patch({ plannedQuantity: parseQuantity(event.target.value) })} />
          <Input id="activity-executed-qty" label="Realizada" inputMode="decimal" value={quantityText(row.executedQuantity)} onChange={(event) => patch({ executedQuantity: parseQuantity(event.target.value) })} />
          <Input id="activity-unit" label="Unidade" placeholder="un, m, pç" value={row.unit ?? ""} maxLength={20} onChange={(event) => patch({ unit: event.target.value || null })} />
        </FilterDrawerGroup>
        <FilterDrawerGroup legend={`Evolução: ${formatPercent(progress.value)}`}>
          {progress.computed === null ? (
            <Input
              id="activity-progress"
              label="Evolução (%)"
              type="number"
              inputMode="decimal"
              min={0}
              max={100}
              helperText="Sem quantidades: informe a evolução."
              value={row.progressPercent === null ? "" : String(row.progressPercent)}
              onChange={(event) => patch({ progressPercent: clampPercent(event.target.value), progressManual: false })}
            />
          ) : (
            <>
              <p className={styles.muted}>Calculada pelas quantidades ou pelo status: {formatPercent(progress.computed)}.</p>
              {canAdjustProgress ? (
                <CheckBoxInput
                  id="activity-progress-manual"
                  label="Ajustar evolução manualmente"
                  checked={row.progressManual}
                  onChange={(event) => patch({ progressManual: event.target.checked, progressPercent: event.target.checked ? progress.computed : null })}
                />
              ) : null}
              {row.progressManual ? (
                <Input
                  id="activity-progress"
                  label="Evolução ajustada (%)"
                  type="number"
                  min={0}
                  max={100}
                  disabled={!canAdjustProgress}
                  value={row.progressPercent === null ? "" : String(row.progressPercent)}
                  onChange={(event) => patch({ progressPercent: clampPercent(event.target.value) })}
                />
              ) : null}
            </>
          )}
        </FilterDrawerGroup>
        <Textarea id="activity-notes" label="Observações" rows={2} value={row.notes ?? ""} maxLength={5000} onChange={(event) => patch({ notes: event.target.value || null })} />
      </div>
    </Drawer>
  );
}

/**
 * Atividades executadas no padrão das listagens da MEGA: tabela hierárquica
 * (1, 1.1, 1.2) e inclusão/edição em Drawer.
 */
export default function ActivitiesSection({ rows, planned, hasImplementation, editable, canAdjustProgress, onChange }: ActivitiesSectionProps) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [editing, setEditing] = useState<{ row: ActivityRow; isNew: boolean } | null>(null);
  const ordered = useMemo(() => orderedActivities(rows), [rows]);
  const codeOf = (id: string | null) => ordered.find((item) => item.id === id)?.code ?? null;

  function save(row: ActivityRow) {
    onChange(rows.some((item) => item.id === row.id) ? rows.map((item) => (item.id === row.id ? row : item)) : [...rows, row]);
    setEditing(null);
  }

  function remove(id: string) {
    onChange(rows.filter((row) => row.id !== id && row.parentId !== id));
  }

  /** Move entre irmãos (mesmo nível), mantendo subatividades junto da principal. */
  function move(id: string, direction: -1 | 1) {
    const row = rows.find((item) => item.id === id);
    if (!row) return;
    const siblings = rows.filter((item) => item.parentId === row.parentId);
    const target = siblings[siblings.findIndex((item) => item.id === id) + direction];
    if (!target) return;
    const next = [...rows];
    const a = next.findIndex((item) => item.id === id);
    const b = next.findIndex((item) => item.id === target.id);
    [next[a], next[b]] = [next[b]!, next[a]!];
    onChange(next);
  }

  function addPlanned(items: PlannedActivityOption[]) {
    onChange([
      ...rows,
      ...items.map((item) => ({
        ...emptyActivity(),
        activityId: item.id,
        name: item.name,
        description: item.description,
        plannedQuantity: item.execution.lastPlannedQuantity,
        unit: item.execution.unit,
      })),
    ]);
    setPickerOpen(false);
  }

  return (
    <div className={styles.stack}>
      <DataTable<OrderedRow>
        columns={[
          {
            key: "name",
            header: "Atividade",
            mobileRole: "title",
            render: (row) => (
              <span className={row.parentId ? styles.childActivity : undefined}>
                <span className={styles.code}>{row.code}</span> {row.name}
                {row.description ? <span className={styles.description}>{row.description}</span> : null}
                {row.notes ? <span className={styles.description}>Obs.: {row.notes}</span> : null}
              </span>
            ),
          },
          { key: "status", header: "Status", mobileRole: "status", render: (row) => <StatusBadge label={ACTIVITY_STATUS_LABEL[row.status]} color={ACTIVITY_STATUS_COLOR[row.status]} /> },
          {
            key: "quantities",
            header: "Orçada / Realizada",
            align: "center",
            render: (row) =>
              row.plannedQuantity === null && row.executedQuantity === null
                ? "—"
                : `${formatQuantity(row.plannedQuantity)} / ${formatQuantity(row.executedQuantity)}${row.unit ? ` ${row.unit}` : ""}`,
          },
          {
            key: "progress",
            header: "Evolução",
            align: "center",
            render: (row) => {
              const progress = effectiveProgress(row);
              return progress.computed !== null && row.progressManual ? `${formatPercent(progress.value)} (ajustada)` : formatPercent(progress.value);
            },
          },
        ]}
        data={ordered}
        getRowKey={(row) => row.id}
        pagination={false}
        emptyMessage="Nenhuma atividade registrada."
        onRowClick={editable ? (row) => setEditing({ row, isNew: false }) : undefined}
        actions={
          editable
            ? (row) => (
                <>
                  {!row.parentId ? <IconButton action="add" size="sm" label={`Adicionar subatividade em ${row.code}`} onClick={() => setEditing({ row: emptyActivity(row.id), isNew: true })} /> : null}
                  <IconButton action="moveUp" size="sm" onClick={() => move(row.id, -1)} />
                  <IconButton action="moveDown" size="sm" onClick={() => move(row.id, 1)} />
                  <IconButton action="edit" size="sm" label="Editar atividade" onClick={() => setEditing({ row, isNew: false })} />
                  <IconButton action="delete" size="sm" label="Remover atividade" onClick={() => remove(row.id)} />
                </>
              )
            : undefined
        }
      />

      {editable ? (
        <div className={styles.row}>
          {hasImplementation ? <Button variant="outline" text="Selecionar atividade planejada" onClick={() => setPickerOpen(true)} /> : null}
          <Button variant="outline" text="Nova atividade" onClick={() => setEditing({ row: emptyActivity(), isNew: true })} />
        </div>
      ) : null}
      {editable && !hasImplementation ? (
        <p className={styles.muted}>Para relacionar atividades do planejamento, vincule uma implantação na identificação do diário.</p>
      ) : null}

      {pickerOpen ? <PlannedPicker planned={planned} onClose={() => setPickerOpen(false)} onPick={addPlanned} /> : null}
      {editing ? (
        <ActivityDrawer
          initial={editing.row}
          isNew={editing.isNew}
          parentCode={codeOf(editing.row.parentId)}
          planned={planned}
          hasImplementation={hasImplementation}
          canAdjustProgress={canAdjustProgress}
          onClose={() => setEditing(null)}
          onSave={save}
        />
      ) : null}
    </div>
  );
}
