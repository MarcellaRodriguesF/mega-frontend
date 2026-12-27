"use client";

import { useId, useState } from "react";

import styles from "./ReportChart.module.css";

export type ChartFormat = "text" | "number" | "percent" | "date" | "datetime" | "hours" | "days";

export interface ReportChartData {
  /** bar: barras horizontais por categoria; column: colunas por período. */
  type: "bar" | "column";
  title: string;
  format: ChartFormat;
  series: { key: string; label: string }[];
  points: { label: string; values: Record<string, number> }[];
}

const numberFormat = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });

export function formatChartValue(value: number, format: ChartFormat) {
  const text = numberFormat.format(value);
  if (format === "percent") return `${text}%`;
  if (format === "hours") return `${text} h`;
  if (format === "days") return `${text} ${value === 1 ? "dia" : "dias"}`;
  return text;
}

interface Hover {
  label: string;
  series: string;
  value: string;
}

/**
 * Gráfico simples e acessível (barras ou colunas), com as cores de série da
 * MEGA validadas para daltonismo nos temas claro e escuro. Legenda para 2+
 * séries, tooltip por marca (mouse e teclado) e tabela equivalente fica a cargo
 * de quem usa (o relatório sempre mostra a tabela de dados).
 */
export default function ReportChart({ chart }: { chart: ReportChartData }) {
  const titleId = useId();
  const [hover, setHover] = useState<Hover | null>(null);
  const max = Math.max(1, ...chart.points.flatMap((point) => Object.values(point.values)));
  const multi = chart.series.length > 1;

  const markProps = (point: ReportChartData["points"][number], seriesIndex: number) => {
    const series = chart.series[seriesIndex]!;
    const value = point.values[series.key] ?? 0;
    const info = { label: point.label, series: series.label, value: formatChartValue(value, chart.format) };
    return {
      value,
      tabIndex: 0,
      role: "img" as const,
      "aria-label": `${point.label}${multi ? `, ${series.label}` : ""}: ${info.value}`,
      onMouseEnter: () => setHover(info),
      onMouseLeave: () => setHover(null),
      onFocus: () => setHover(info),
      onBlur: () => setHover(null),
      "data-series": String(seriesIndex),
    };
  };

  return (
    <figure className={styles.chart} aria-labelledby={titleId}>
      <figcaption id={titleId} className={styles.title}>
        {chart.title}
      </figcaption>

      {multi ? (
        <ul className={styles.legend}>
          {chart.series.map((series, index) => (
            <li key={series.key}>
              <span className={styles.swatch} data-series={index} aria-hidden="true" />
              {series.label}
            </li>
          ))}
        </ul>
      ) : null}

      <div className={styles.tooltip} aria-live="polite" data-visible={hover ? "true" : "false"}>
        {hover ? (
          <>
            <strong>{hover.label}</strong>
            <span>
              {multi ? `${hover.series}: ` : ""}
              {hover.value}
            </span>
          </>
        ) : null}
      </div>

      {chart.type === "bar" ? (
        <div className={styles.bars}>
          {chart.points.map((point) => (
            <div key={point.label} className={styles.barRow}>
              <span className={styles.barLabel} title={point.label}>
                {point.label}
              </span>
              <div className={styles.barTrack}>
                {chart.series.map((series, index) => {
                  const { value, ...props } = markProps(point, index);
                  return (
                    <div key={series.key} className={styles.barLine}>
                      <span
                        {...props}
                        className={styles.bar}
                        style={{ width: value > 0 ? `max(3px, ${(value / max) * 100}%)` : 0 }}
                      />
                      <span className={styles.barValue}>{formatChartValue(value, chart.format)}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className={styles.columns} style={{ gridTemplateColumns: `repeat(${chart.points.length}, minmax(0, 1fr))` }}>
          {chart.points.map((point) => (
            <div key={point.label} className={styles.columnSlot}>
              <div className={styles.columnGroup}>
                {chart.series.map((series, index) => {
                  const { value, ...props } = markProps(point, index);
                  return (
                    <span
                      key={series.key}
                      {...props}
                      className={styles.column}
                      style={{ height: value > 0 ? `max(3px, ${(value / max) * 100}%)` : 0 }}
                    />
                  );
                })}
              </div>
              <span className={styles.columnLabel}>{point.label}</span>
            </div>
          ))}
        </div>
      )}
    </figure>
  );
}
