"use client";

import { useMemo, useRef, useState, type CSSProperties } from "react";
import { ArrowLeft, ArrowRight, CaretDown, CaretRight, ChartBar } from "@phosphor-icons/react";

import Button from "@/components/ui/Button/Button";
import Card from "@/components/ui/Card/Card";
import PageState from "@/components/ui/PageState/PageState";
import Select from "@/components/ui/Select/Select";
import type { ImplementationActivity, ImplementationStage } from "@/services/api/implementations/implementations.types";
import { dayNumber, isActivityLate, localToday, shortDate } from "../../utils/activity-schedule";
import styles from "./ImplementationSchedule.module.css";

type TimelineScale = "day" | "week" | "month";
type TimelineTick = { day: number; label: string };

const LABEL_WIDTH = 240;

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

/**
 * Gantt das etapas e atividades planejadas. Rolagem horizontal fica restrita
 * ao próprio gráfico (a página não transborda); escala, navegação, marcador
 * de hoje, recolhimento por etapa e barras de atraso foram preservados.
 */
export default function ImplementationSchedule({
  activities,
  stages,
}: {
  activities: ImplementationActivity[];
  stages: ImplementationStage[];
}) {
  const [collapsedStages, setCollapsedStages] = useState<Set<string>>(() => new Set());
  const [scale, setScale] = useState<TimelineScale>("week");
  const timelineRef = useRef<HTMLDivElement>(null);
  const planned = activities.filter((activity) => activity.plannedStartAt && activity.plannedEndAt);
  const plannedStages = stages.filter((stage) => stage.plannedStartAt && stage.plannedEndAt);
  const today = localToday();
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
  // Limites resolvidos antes das funções: o React Compiler lê as propriedades
  // usadas em closures ao memoizar, então `range!.min` quebrava sem datas.
  const rangeMin = range?.min ?? 0;
  const rangeSpan = range?.span ?? 1;
  const todayInRange = range ? dayNumber(today) >= rangeMin && dayNumber(today) < rangeMin + rangeSpan : false;
  const position = (day: number) => `${((day - rangeMin) / rangeSpan) * 100}%`;
  const unplanned = activities.length - planned.length;

  function moveTimeline(direction: -1 | 1) {
    const viewport = timelineRef.current;
    if (viewport) viewport.scrollBy({ left: direction * viewport.clientWidth * 0.8, behavior: "smooth" });
  }

  function goToToday() {
    const viewport = timelineRef.current;
    if (!viewport || !range) return;
    const percent = Math.max(0, Math.min(1, (dayNumber(today) - rangeMin) / rangeSpan));
    viewport.scrollTo({ left: LABEL_WIDTH + percent * timelineWidth - viewport.clientWidth / 2, behavior: "smooth" });
  }

  function toggleStage(stageId: string) {
    setCollapsedStages((current) => {
      const next = new Set(current);
      if (next.has(stageId)) next.delete(stageId);
      else next.add(stageId);
      return next;
    });
  }

  return (
    <Card
      title="Cronograma"
      icon={<ChartBar size={20} />}
      description="Datas planejadas em dias corridos, incluindo início e término."
      display="default"
      actions={
        range ? (
          <div className={styles.controls}>
            <Select
              label="Escala"
              value={scale}
              options={[
                { value: "day", label: "Dia" },
                { value: "week", label: "Semana" },
                { value: "month", label: "Mês" },
              ]}
              onChange={(event) => setScale(event.target.value as TimelineScale)}
            />
            <div className={styles.navigation}>
              <Button variant="outline" text={<ArrowLeft size={18} />} aria-label="Período anterior" onClick={() => moveTimeline(-1)} />
              <Button variant="outline" text="Hoje" onClick={goToToday} />
              <Button variant="outline" text={<ArrowRight size={18} />} aria-label="Próximo período" onClick={() => moveTimeline(1)} />
            </div>
          </div>
        ) : undefined
      }
    >
      {!range ? (
        <PageState
          type="empty"
          title="Nenhuma data planejada"
          description="Use “Planejar” em uma atividade ou importe um cronograma para preencher o Gantt."
        />
      ) : (
        <>
          <div className={styles.legend} aria-hidden="true">
            <span><i className={styles.legendStage} /> Etapa</span>
            <span><i className={styles.legendBar} /> Atividade</span>
            <span><i className={styles.legendLate} /> Atrasada</span>
            <span><i className={styles.legendToday} /> Hoje</span>
            {unplanned > 0 ? <span className={styles.unplanned}>{unplanned} {unplanned === 1 ? "atividade sem datas" : "atividades sem datas"}</span> : null}
          </div>
          <div className={styles.timelineViewport} ref={timelineRef} tabIndex={0} aria-label="Cronograma: role horizontalmente para navegar no período">
            <div className={styles.gantt} style={{ "--timeline-width": `${timelineWidth}px` } as CSSProperties} aria-label="Gráfico de Gantt das atividades">
              <div className={`${styles.row} ${styles.axisRow}`}>
                <div className={styles.rowLabel}>
                  <strong>Etapas e atividades</strong>
                </div>
                <div className={styles.axis}>
                  {ticks.map((tick) => (
                    <span className={styles.axisTick} key={tick.day} style={{ left: position(tick.day) }}>
                      {tick.label}
                    </span>
                  ))}
                  {todayInRange ? <i className={styles.todayMarker} style={{ left: position(dayNumber(today)) }} aria-label="Hoje" /> : null}
                </div>
              </div>
              {plannedStages.map((stage) => {
                const startDay = dayNumber(stage.plannedStartAt!.slice(0, 10));
                const length = dayNumber(stage.plannedEndAt!.slice(0, 10)) - startDay + 1;
                const hasPlannedActivities = stage.activities.some((activity) => activity.plannedStartAt && activity.plannedEndAt);
                const collapsed = collapsedStages.has(stage.id);
                return (
                  <div className={`${styles.row} ${styles.stageRow}`} key={`stage-${stage.id}`}>
                    <div className={styles.rowLabel}>
                      {hasPlannedActivities ? (
                        <button
                          type="button"
                          className={styles.stageToggle}
                          aria-expanded={!collapsed}
                          aria-label={`${collapsed ? "Expandir" : "Recolher"} etapa ${stage.name}`}
                          onClick={() => toggleStage(stage.id)}
                        >
                          {collapsed ? <CaretRight size={15} /> : <CaretDown size={15} />}
                        </button>
                      ) : null}
                      <strong>{stage.name}</strong>
                      <small>
                        Etapa · {shortDate(stage.plannedStartAt)} – {shortDate(stage.plannedEndAt)}
                      </small>
                    </div>
                    <div className={styles.track}>
                      <span
                        className={styles.stageBar}
                        style={{ left: position(startDay), width: `${(length / rangeSpan) * 100}%` }}
                        title={`${stage.activities.filter((activity) => activity.status === "COMPLETED").length}/${stage.activities.length} atividades concluídas`}
                      />
                      {todayInRange ? <i className={styles.todayMarker} style={{ left: position(dayNumber(today)) }} /> : null}
                    </div>
                  </div>
                );
              })}
              {planned
                .filter((activity) => !activity.stageId || !collapsedStages.has(activity.stageId))
                .map((activity) => {
                  const startDay = dayNumber(activity.plannedStartAt!.slice(0, 10));
                  const length = dayNumber(activity.plannedEndAt!.slice(0, 10)) - startDay + 1;
                  return (
                    <div className={styles.row} key={activity.id}>
                      <div className={styles.rowLabel}>
                        <strong>{activity.name}</strong>
                        <small>
                          {shortDate(activity.plannedStartAt)} – {shortDate(activity.plannedEndAt)}
                        </small>
                      </div>
                      <div className={styles.track}>
                        <span
                          className={isActivityLate(activity, today) ? styles.lateBar : styles.bar}
                          style={{ left: position(startDay), width: `${(length / rangeSpan) * 100}%` }}
                          title={`${activity.plannedDurationDays ?? length} dias`}
                        />
                        {todayInRange ? <i className={styles.todayMarker} style={{ left: position(dayNumber(today)) }} /> : null}
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        </>
      )}
    </Card>
  );
}
