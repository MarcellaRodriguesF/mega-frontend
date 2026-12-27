"use client";

import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ListChecks, Plus, Trash, TreeStructure } from "@phosphor-icons/react";

import Button from "@/components/ui/Button/Button";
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

interface ActivitiesSectionProps {
  rows: ActivityRow[];
  planned: PlannedActivityOption[];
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
export function orderedActivities(rows: ActivityRow[]) {
  const result: (ActivityRow & { code: string })[] = [];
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

function effectiveProgress(row: ActivityRow) {
  const computed = computeProgress(row.status, row.plannedQuantity, row.executedQuantity);
  if (computed === null) return { value: row.progressPercent ?? 0, computed: null };
  return { value: row.progressManual && row.progressPercent !== null ? row.progressPercent : computed, computed };
}

function PlannedPicker({ open, planned, onClose, onPick }: { open: boolean; planned: PlannedActivityOption[]; onClose: () => void; onPick: (items: PlannedActivityOption[]) => void }) {
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const filtered = planned.filter((item) => `${item.name} ${item.stage?.name ?? ""}`.toLocaleLowerCase("pt-BR").includes(search.toLocaleLowerCase("pt-BR")));
  const groups = new Map<string, PlannedActivityOption[]>();
  for (const item of filtered) {
    const key = item.stage?.name ?? "Atividades sem etapa";
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  const close = () => {
    setSelected([]);
    setSearch("");
    onClose();
  };
  return (
    <Drawer
      open={open}
      onClose={close}
      title="Selecionar atividades planejadas"
      description="Registre a execução real das atividades do planejamento da obra. O planejamento não é alterado."
      footer={
        <>
          <Button variant="outline" text="Cancelar" onClick={close} />
          <Button
            text={selected.length ? `Adicionar ${selected.length}` : "Adicionar"}
            disabled={!selected.length}
            onClick={() => {
              onPick(planned.filter((item) => selected.includes(item.id)));
              close();
            }}
          />
        </>
      }
    >
      <div className={styles.stack}>
        <Input id="planned-search" label="Buscar" placeholder="Nome da atividade ou etapa" value={search} onChange={(event) => setSearch(event.target.value)} />
        {!planned.length ? <p className={styles.muted}>Esta obra ainda não tem atividades planejadas. Use “Nova atividade” para registrar livremente.</p> : null}
        {[...groups.entries()].map(([stage, items]) => (
          <div key={stage}>
            <p className={styles.stageLabel}>{stage}</p>
            <ul className={styles.pickerList}>
              {items.map((item) => {
                const isSelected = selected.includes(item.id);
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      className={styles.pickerItem}
                      aria-pressed={isSelected}
                      onClick={() => setSelected((current) => (isSelected ? current.filter((id) => id !== item.id) : [...current, item.id]))}
                    >
                      <strong>{item.name}</strong>
                      <span className={styles.muted}>
                        {item.plannedStartAt && item.plannedEndAt ? `Planejada ${formatDate(item.plannedStartAt)} a ${formatDate(item.plannedEndAt)}` : "Sem datas planejadas"}
                        {item.execution.entries
                          ? ` · ${item.execution.entries} registro(s), realizado acumulado ${formatQuantity(item.execution.executedTotal)}${item.execution.unit ? ` ${item.execution.unit}` : ""}`
                          : ""}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </Drawer>
  );
}

export default function ActivitiesSection({ rows, planned, editable, canAdjustProgress, onChange }: ActivitiesSectionProps) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const ordered = useMemo(() => orderedActivities(rows), [rows]);
  const plannedOptions = planned.map((item) => ({ value: item.id, label: item.stage ? `${item.stage.name} › ${item.name}` : item.name }));

  function patch(id: string, changes: Partial<ActivityRow>) {
    onChange(rows.map((row) => (row.id === id ? { ...row, ...changes } : row)));
  }

  function remove(id: string) {
    onChange(rows.filter((row) => row.id !== id && row.parentId !== id));
  }

  /** Move entre irmãos (mesmo nível), mantendo subatividades junto da principal. */
  function move(id: string, direction: -1 | 1) {
    const row = rows.find((item) => item.id === id);
    if (!row) return;
    const siblings = rows.filter((item) => item.parentId === row.parentId);
    const index = siblings.findIndex((item) => item.id === id);
    const target = siblings[index + direction];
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
  }

  if (!editable) {
    return ordered.length ? (
      <div className={styles.tableScroll}>
        <table className={styles.readTable}>
          <thead>
            <tr>
              <th>Atividade</th>
              <th className={styles.center}>Status</th>
              <th className={styles.center}>Orçada / Realizada</th>
              <th className={styles.center}>Evolução</th>
            </tr>
          </thead>
          <tbody>
            {ordered.map((row) => (
              <tr key={row.id}>
                <td style={{ paddingLeft: row.parentId ? "1.4rem" : undefined }}>
                  <span className={styles.code}>{row.code}</span> {row.name.toLocaleUpperCase("pt-BR")}
                  {row.description ? <span className={styles.description}>{row.description}</span> : null}
                  {row.notes ? <span className={styles.description}>Obs.: {row.notes}</span> : null}
                </td>
                <td className={styles.center}>
                  <StatusBadge label={ACTIVITY_STATUS_LABEL[row.status]} color={ACTIVITY_STATUS_COLOR[row.status]} />
                </td>
                <td className={styles.center}>
                  {row.plannedQuantity === null && row.executedQuantity === null
                    ? "—"
                    : `${formatQuantity(row.plannedQuantity)} / ${formatQuantity(row.executedQuantity)}${row.unit ? ` ${row.unit}` : ""}`}
                </td>
                <td className={styles.center}>{formatPercent(effectiveProgress(row).value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    ) : (
      <p className={styles.muted}>Nenhuma atividade registrada.</p>
    );
  }

  return (
    <div className={styles.stack}>
      {ordered.map((row) => {
        const progress = effectiveProgress(row);
        const isChild = Boolean(row.parentId);
        return (
          <div className={styles.itemCard} data-child={isChild} key={row.id}>
            <div className={styles.itemHeader}>
              <p className={styles.itemTitle}>
                <span className={styles.code}>{row.code}</span> {row.name || (isChild ? "Nova subatividade" : "Nova atividade")}
              </p>
              <div className={styles.itemActions}>
                <button type="button" className={styles.iconAction} aria-label="Mover para cima" onClick={() => move(row.id, -1)}>
                  <ArrowUp size={16} />
                </button>
                <button type="button" className={styles.iconAction} aria-label="Mover para baixo" onClick={() => move(row.id, 1)}>
                  <ArrowDown size={16} />
                </button>
                <button type="button" className={styles.iconAction} data-danger="true" aria-label="Remover atividade" onClick={() => remove(row.id)}>
                  <Trash size={16} />
                </button>
              </div>
            </div>

            <Input id={`activity-name-${row.id}`} label={isChild ? "Subatividade / local" : "Atividade / local"} placeholder="Ex.: UFV PEDRINÓPOLIS 2" required value={row.name} maxLength={255} onChange={(event) => patch(row.id, { name: event.target.value })} />
            <Input id={`activity-description-${row.id}`} label="Descrição do serviço" placeholder="Ex.: Substituição do cabo de rede da PTZ 01" value={row.description ?? ""} maxLength={5000} onChange={(event) => patch(row.id, { description: event.target.value || null })} />

            <div className={styles.grid2}>
              <Select
                id={`activity-status-${row.id}`}
                label="Status"
                placeholder={null}
                options={ACTIVITY_STATUS_OPTIONS}
                value={row.status}
                onChange={(event) => patch(row.id, { status: event.target.value as DailyReportActivityStatus })}
              />
              <Select
                id={`activity-planned-${row.id}`}
                label="Atividade planejada (opcional)"
                placeholder={null}
                options={[{ value: "", label: "Sem vínculo" }, ...plannedOptions]}
                value={row.activityId ?? ""}
                onChange={(event) => patch(row.id, { activityId: event.target.value || null })}
              />
            </div>

            <div className={styles.quantities}>
              <Input id={`activity-planned-qty-${row.id}`} label="Orçada" type="text" inputMode="decimal" value={row.plannedQuantity === null ? "" : String(row.plannedQuantity).replace(".", ",")} onChange={(event) => patch(row.id, { plannedQuantity: parseQuantity(event.target.value) })} />
              <Input id={`activity-executed-qty-${row.id}`} label="Realizada" type="text" inputMode="decimal" value={row.executedQuantity === null ? "" : String(row.executedQuantity).replace(".", ",")} onChange={(event) => patch(row.id, { executedQuantity: parseQuantity(event.target.value) })} />
              <Input id={`activity-unit-${row.id}`} label="Unidade" placeholder="un, m" value={row.unit ?? ""} maxLength={20} onChange={(event) => patch(row.id, { unit: event.target.value || null })} />
            </div>

            <div className={styles.progress}>
              <div className={styles.row} style={{ justifyContent: "space-between" }}>
                <span>
                  Evolução: <strong>{formatPercent(progress.value)}</strong>
                </span>
                <span className={styles.muted}>
                  {progress.computed === null ? "Informe a evolução" : row.progressManual ? `Ajuste manual (calculado: ${formatPercent(progress.computed)})` : "Calculada automaticamente"}
                </span>
              </div>
              <div className={styles.progressBar} aria-hidden="true">
                <span style={{ width: `${progress.value}%` }} />
              </div>
              {progress.computed === null ? (
                <Input
                  id={`activity-progress-${row.id}`}
                  label="Evolução (%)"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={100}
                  value={row.progressPercent === null ? "" : String(row.progressPercent)}
                  onChange={(event) => patch(row.id, { progressPercent: event.target.value === "" ? null : Math.min(100, Math.max(0, Number(event.target.value))), progressManual: false })}
                />
              ) : canAdjustProgress ? (
                <div className={styles.grid2}>
                  <label className={styles.toggle}>
                    <input
                      type="checkbox"
                      checked={row.progressManual}
                      onChange={(event) => patch(row.id, { progressManual: event.target.checked, progressPercent: event.target.checked ? progress.computed : null })}
                    />
                    Ajustar evolução manualmente
                  </label>
                  {row.progressManual ? (
                    <Input
                      id={`activity-progress-${row.id}`}
                      label="Evolução ajustada (%)"
                      type="number"
                      min={0}
                      max={100}
                      value={row.progressPercent === null ? "" : String(row.progressPercent)}
                      onChange={(event) => patch(row.id, { progressPercent: event.target.value === "" ? null : Math.min(100, Math.max(0, Number(event.target.value))) })}
                    />
                  ) : null}
                </div>
              ) : null}
            </div>

            <Textarea id={`activity-notes-${row.id}`} label="Observações" rows={2} value={row.notes ?? ""} maxLength={5000} onChange={(event) => patch(row.id, { notes: event.target.value || null })} />

            {!isChild ? (
              <button type="button" className={styles.dashedButton} onClick={() => onChange([...rows, emptyActivity(row.id)])}>
                <TreeStructure size={18} /> Adicionar subatividade em {row.code}
              </button>
            ) : null}
          </div>
        );
      })}

      <div className={styles.addButtons}>
        <button type="button" className={styles.dashedButton} onClick={() => setPickerOpen(true)}>
          <ListChecks size={18} /> Selecionar atividade planejada
        </button>
        <button type="button" className={styles.dashedButton} onClick={() => onChange([...rows, emptyActivity()])}>
          <Plus size={18} /> Nova atividade
        </button>
      </div>

      <PlannedPicker open={pickerOpen} planned={planned} onClose={() => setPickerOpen(false)} onPick={addPlanned} />
    </div>
  );
}
