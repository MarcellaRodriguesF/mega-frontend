"use client";

import { useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, CaretDown, CaretRight } from "@phosphor-icons/react";
import Button from "@/components/ui/Button/Button";
import Input from "@/components/ui/Input/Input";
import Select from "@/components/ui/Select/Select";
import Textarea from "@/components/ui/Textarea/Textarea";
import Card from "@/components/ui/Card/Card";
import { useToast } from "@/contexts/ToastContext";
import { activitiesApi } from "@/services/api/activities/activities.api";
import type { ImplementationActivity, ImplementationStage } from "@/services/api/implementations/implementations.types";
import type { CSSProperties } from "react";
import ScheduleImport from "@/features/implementations/components/ScheduleImport/ScheduleImport";
import styles from "./ImplementationSchedule.module.css";

function dayNumber(value: string) {
  return Date.parse(`${value}T00:00:00.000Z`) / 86_400_000;
}

function inclusiveDays(start: string, end: string) {
  if (!start || !end || end < start) return "";
  return String(dayNumber(end) - dayNumber(start) + 1);
}

function dateLabel(value: string | null) {
  return value ? new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "UTC" }).format(new Date(`${value.slice(0, 10)}T00:00:00.000Z`)) : "Sem data";
}

type TimelineScale = "day" | "week" | "month";
type TimelineTick = { day: number; label: string };

function timelineTicks(min: number, max: number, scale: TimelineScale): TimelineTick[] {
  if (scale === "month") {
    const first = new Date(min * 86_400_000);
    const ticks: TimelineTick[] = [];
    let cursor = Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), 1) / 86_400_000;
    while (cursor <= max) {
      const date = new Date(cursor * 86_400_000);
      ticks.push({ day: cursor, label: new Intl.DateTimeFormat("pt-BR", { month: "short", year: "2-digit", timeZone: "UTC" }).format(date) });
      cursor = Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1) / 86_400_000;
    }
    return ticks;
  }
  const interval = scale === "week" ? 7 : 1;
  const ticks: TimelineTick[] = [];
  for (let day = min; day <= max; day += interval) {
    const date = new Date(day * 86_400_000);
    ticks.push({ day, label: new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "UTC" }).format(date) });
  }
  return ticks;
}

export default function ImplementationSchedule({ implementationId, activities, stages, canManage }: { implementationId: string; activities: ImplementationActivity[]; stages: ImplementationStage[]; canManage: boolean }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<ImplementationActivity | null>(null);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [notes, setNotes] = useState("");
  const [reason, setReason] = useState("");
  const [predecessorId, setPredecessorId] = useState("");
  const [busy, setBusy] = useState(false);
  const [collapsedStages, setCollapsedStages] = useState<Set<string>>(() => new Set());
  const [scale, setScale] = useState<TimelineScale>("week");
  const timelineRef = useRef<HTMLDivElement>(null);
  const planned = activities.filter((activity) => activity.plannedStartAt && activity.plannedEndAt);
  const plannedStages = stages.filter((stage) => stage.plannedStartAt && stage.plannedEndAt);
  const currentDate = new Date();
  const today = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, "0")}-${String(currentDate.getDate()).padStart(2, "0")}`;
  const range = useMemo(() => {
    if (!planned.length && !plannedStages.length) return null;
    const starts = [...planned.map((activity) => dayNumber(activity.plannedStartAt!.slice(0, 10))), ...plannedStages.map((stage) => dayNumber(stage.plannedStartAt!.slice(0, 10)))];
    const ends = [...planned.map((activity) => dayNumber(activity.plannedEndAt!.slice(0, 10))), ...plannedStages.map((stage) => dayNumber(stage.plannedEndAt!.slice(0, 10)))];
    const min = Math.min(...starts);
    const max = Math.max(...ends);
    return { min, span: Math.max(1, max - min + 1) };
  }, [planned, plannedStages]);
  const ticks = range ? timelineTicks(range.min, range.min + range.span - 1, scale) : [];
  const scaleConfig = { day: { days: 1, pixels: 38 }, week: { days: 7, pixels: 120 }, month: { days: 30, pixels: 100 } }[scale];
  const timelineWidth = range ? Math.max(500, Math.ceil(range.span / scaleConfig.days) * scaleConfig.pixels) : 500;

  function moveTimeline(direction: -1 | 1) {
    const viewport = timelineRef.current;
    if (viewport) viewport.scrollBy({ left: direction * viewport.clientWidth * 0.8, behavior: "smooth" });
  }

  function goToToday() {
    const viewport = timelineRef.current;
    if (!viewport || !range) return;
    const percent = Math.max(0, Math.min(1, (dayNumber(today) - range.min) / range.span));
    viewport.scrollTo({ left: 240 + percent * timelineWidth - viewport.clientWidth / 2, behavior: "smooth" });
  }

  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: ["implementation", implementationId] });
    await queryClient.invalidateQueries({ queryKey: ["implementation-events", implementationId] });
  }

  function edit(activity: ImplementationActivity) {
    setSelected(activity);
    setStart(activity.plannedStartAt?.slice(0, 10) ?? "");
    setEnd(activity.plannedEndAt?.slice(0, 10) ?? "");
    setNotes(activity.planningNotes ?? "");
    setReason("");
    setPredecessorId("");
  }

  async function savePlanning() {
    if (!selected) return;
    try {
      setBusy(true);
      await activitiesApi.updatePlanning(selected.id, {
        plannedStartAt: start || null,
        plannedEndAt: end || null,
        plannedDurationDays: start && end ? Number(inclusiveDays(start, end)) : null,
        planningNotes: notes.trim() || null,
        reason: reason.trim() || null,
      });
      setSelected(null);
      toast.success("Planejamento da atividade atualizado.");
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível atualizar o planejamento.");
    } finally { setBusy(false); }
  }

  async function addDependency() {
    if (!selected || !predecessorId) return;
    try {
      setBusy(true);
      await activitiesApi.addDependency(selected.id, predecessorId);
      toast.success("Dependência adicionada.");
      setSelected(null);
      await refresh();
      setPredecessorId("");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível adicionar a dependência.");
    } finally { setBusy(false); }
  }

  async function removeDependency(dependencyId: string) {
    if (!selected) return;
    try {
      setBusy(true);
      await activitiesApi.removeDependency(selected.id, dependencyId);
      toast.success("Dependência removida.");
      setSelected(null);
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível remover a dependência.");
    } finally { setBusy(false); }
  }

  const predecessorOptions = activities
    .filter((activity) => activity.id !== selected?.id && !selected?.predecessors.some((item) => item.id === activity.id))
    .map((activity) => ({ value: activity.id, label: activity.name }));

  return (
    <Card title="Cronograma planejado" description="As durações são contadas em dias corridos, incluindo as datas inicial e final." display="default">
      <ScheduleImport implementationId={implementationId} canManage={canManage} />
      {!planned.length && !plannedStages.length ? <p className={styles.empty}>As atividades ainda não têm intervalo planejado.</p> : (
        <>
        <div className={styles.ganttControls}>
          <Select label="Escala do cronograma" value={scale} options={[{ value: "day", label: "Dia" }, { value: "week", label: "Semana" }, { value: "month", label: "Mês" }]} onChange={(event) => setScale(event.target.value as TimelineScale)} />
          <div className={styles.navigation}>
            <Button variant="outline" text={<ArrowLeft size={18} />} aria-label="Período anterior" onClick={() => moveTimeline(-1)} />
            <Button variant="outline" text="Hoje" onClick={goToToday} />
            <Button variant="outline" text={<ArrowRight size={18} />} aria-label="Próximo período" onClick={() => moveTimeline(1)} />
          </div>
        </div>
        <div className={styles.timelineViewport} ref={timelineRef}>
        <div className={styles.gantt} style={{ "--timeline-width": `${timelineWidth}px` } as CSSProperties} aria-label="Gráfico de Gantt das atividades">
          <div className={`${styles.row} ${styles.axisRow}`}>
            <div className={styles.rowLabel}><strong>Etapas e atividades</strong></div>
            <div className={styles.axis}>
              {ticks.map((tick) => <span className={styles.axisTick} key={tick.day} style={{ left: `${(tick.day - range!.min) / range!.span * 100}%` }}>{tick.label}</span>)}
              {dayNumber(today) >= range!.min && dayNumber(today) < range!.min + range!.span ? <i className={styles.todayMarker} style={{ left: `${(dayNumber(today) - range!.min) / range!.span * 100}%` }} aria-label="Hoje" /> : null}
            </div>
          </div>
          {plannedStages.map((stage) => {
            const offset = dayNumber(stage.plannedStartAt!.slice(0, 10)) - range!.min;
            const length = dayNumber(stage.plannedEndAt!.slice(0, 10)) - dayNumber(stage.plannedStartAt!.slice(0, 10)) + 1;
            const hasPlannedActivities = stage.activities.some((activity) => activity.plannedStartAt && activity.plannedEndAt);
            const collapsed = collapsedStages.has(stage.id);
            return <div className={`${styles.row} ${styles.stageRow}`} key={`stage-${stage.id}`}>
              <div className={styles.rowLabel}>{hasPlannedActivities ? <button type="button" className={styles.stageToggle} aria-expanded={!collapsed} aria-label={`${collapsed ? "Expandir" : "Recolher"} etapa ${stage.name}`} onClick={() => setCollapsedStages((current) => { const next = new Set(current); if (next.has(stage.id)) next.delete(stage.id); else next.add(stage.id); return next; })}>{collapsed ? <CaretRight size={15} /> : <CaretDown size={15} />}</button> : null}<strong>{stage.name}</strong><small>Etapa · {dateLabel(stage.plannedStartAt)} – {dateLabel(stage.plannedEndAt)}</small></div>
              <div className={styles.track}><span className={styles.stageBar} style={{ left: `${offset / range!.span * 100}%`, width: `${length / range!.span * 100}%` }} title={`${stage.activities.filter((activity) => activity.status === "COMPLETED").length}/${stage.activities.length} atividades concluídas`} />{dayNumber(today) >= range!.min && dayNumber(today) < range!.min + range!.span ? <i className={styles.todayMarker} style={{ left: `${(dayNumber(today) - range!.min) / range!.span * 100}%` }} /> : null}</div>
            </div>;
          })}
          {planned.filter((activity) => !activity.stageId || !collapsedStages.has(activity.stageId)).map((activity) => {
            const offset = dayNumber(activity.plannedStartAt!.slice(0, 10)) - range!.min;
            const length = dayNumber(activity.plannedEndAt!.slice(0, 10)) - dayNumber(activity.plannedStartAt!.slice(0, 10)) + 1;
            return <div className={styles.row} key={activity.id}>
              <div className={styles.rowLabel}><strong>{activity.name}</strong><small>{dateLabel(activity.plannedStartAt)} – {dateLabel(activity.plannedEndAt)}</small></div>
              <div className={styles.track}><span className={activity.status !== "COMPLETED" && activity.plannedEndAt!.slice(0, 10) < today ? styles.lateBar : styles.bar} style={{ left: `${offset / range!.span * 100}%`, width: `${length / range!.span * 100}%` }} title={`${activity.plannedDurationDays ?? length} dias`} />{dayNumber(today) >= range!.min && dayNumber(today) < range!.min + range!.span ? <i className={styles.todayMarker} style={{ left: `${(dayNumber(today) - range!.min) / range!.span * 100}%` }} /> : null}</div>
            </div>;
          })}
        </div>
        </div>
        </>
      )}
      <div className={styles.activityList}>
        {activities.map((activity) => <div className={styles.activity} key={activity.id}>
          <div><strong>{activity.name}</strong><p>{dateLabel(activity.plannedStartAt)} – {dateLabel(activity.plannedEndAt)}{activity.plannedDurationDays ? ` · ${activity.plannedDurationDays} dias` : ""}</p>
            {activity.predecessors.length ? <small>Predecessoras: {activity.predecessors.map((item) => `${item.name}${item.status === "COMPLETED" ? " (concluída)" : " (bloqueia)"}`).join(", ")}</small> : null}
          </div>
          {canManage ? <Button variant="outline" text="Planejar" onClick={() => edit(activity)} /> : null}
        </div>)}
      </div>
      {selected && canManage ? <section className={styles.editor} aria-label={`Editar planejamento de ${selected.name}`}>
        <h3>{selected.name}</h3>
        <div className={styles.fields}>
          <Input label="Início previsto" type="date" value={start} onChange={(event) => { setStart(event.target.value); if (end && event.target.value > end) setEnd(""); }} />
          <Input label="Término previsto" type="date" value={end} min={start || undefined} onChange={(event) => setEnd(event.target.value)} />
          <Input label="Duração (dias corridos)" value={inclusiveDays(start, end)} readOnly />
        </div>
        <Textarea label="Observações de planejamento" value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={5000} />
        <Textarea label="Justificativa da alteração de datas" value={reason} onChange={(event) => setReason(event.target.value)} maxLength={2000} />
        <div className={styles.dependencies}>
          <h4>Predecessoras</h4>
          {selected.predecessors.map((item) => <div className={styles.dependency} key={item.dependencyId}><span>{item.name} · {item.status === "COMPLETED" ? "concluída" : "bloqueia início"}</span><Button variant="outline" text="Remover" disabled={busy} onClick={() => void removeDependency(item.dependencyId)} /></div>)}
          {predecessorOptions.length ? <div className={styles.fields}><Select label="Atividade predecessora" value={predecessorId} options={predecessorOptions} onChange={(event) => setPredecessorId(event.target.value)} /><Button variant="outline" text="Adicionar dependência" disabled={busy || !predecessorId} onClick={() => void addDependency()} /></div> : null}
        </div>
        <div className={styles.actions}><Button variant="secondary" text="Fechar" onClick={() => setSelected(null)} /><Button text="Salvar planejamento" loading={busy} disabled={busy || Boolean(start) !== Boolean(end)} onClick={() => void savePlanning()} /></div>
      </section> : null}
    </Card>
  );
}
