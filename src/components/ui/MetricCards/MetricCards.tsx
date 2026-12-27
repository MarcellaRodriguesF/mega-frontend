import Link from "next/link";
import classNames from "classnames";

import styles from "./MetricCards.module.css";

export type MetricTone = "neutral" | "danger" | "primary" | "alert" | "info";

export interface MetricItem {
  label: string;
  value: string | number;
  tone?: MetricTone;
  /** Linha de apoio (ex.: comparação com o período anterior). */
  hint?: string;
  /** Torna o card um atalho para a listagem correspondente. */
  href?: string;
}

interface MetricCardsProps {
  items: MetricItem[];
  /** Nome acessível do grupo de indicadores. */
  label: string;
  /** Colunas no desktop (padrão 6). */
  columns?: 3 | 4 | 5 | 6;
  className?: string;
}

/**
 * Cards de indicadores (somente leitura) do painel de implantações, agora
 * compartilhados com o Dashboard e os Relatórios. Para cards que filtram a
 * própria listagem, use FilterCards.
 */
export default function MetricCards({ items, label, columns = 6, className }: MetricCardsProps) {
  return (
    <div className={classNames(styles.metrics, styles[`columns${columns}`], className)} aria-label={label} role="group">
      {items.map((item) => {
        const content = (
          <>
            <span className={styles.metricLabel}>{item.label}</span>
            <strong className={styles.metricValue}>{item.value}</strong>
            {item.hint ? <small className={styles.metricHint}>{item.hint}</small> : null}
          </>
        );
        const className = classNames(styles.metric, styles[item.tone ?? "neutral"], item.href && styles.link);
        return item.href ? (
          <Link key={item.label} href={item.href} className={className}>
            {content}
          </Link>
        ) : (
          <div key={item.label} className={className}>
            {content}
          </div>
        );
      })}
    </div>
  );
}
