"use client";

import type { ReactNode } from "react";
import classNames from "classnames";
import { ArrowRight, ClockCounterClockwise } from "@phosphor-icons/react";

import Button from "../Button/Button";
import PageState from "../PageState/PageState";
import styles from "./HistoryTimeline.module.css";

export type HistoryTone = "neutral" | "primary" | "info" | "warning" | "danger";

export interface HistoryChange {
  label: string;
  /** `null`: o campo não existia antes (ou deixou de existir). */
  before: string | null;
  after: string | null;
}

export interface HistoryTimelineItem {
  id: string;
  title: string;
  /** ISO 8601 do momento do evento. */
  date: string;
  actor?: string | null;
  description?: ReactNode;
  reason?: string | null;
  changes?: HistoryChange[];
  /** Linhas complementares já legíveis (ex.: "Etapa: Planejamento"). */
  details?: string[];
  icon?: ReactNode;
  tone?: HistoryTone;
}

interface HistoryTimelineProps {
  items: HistoryTimelineItem[];
  isLoading?: boolean;
  isError?: boolean;
  onRetry?: () => void;
  /** Total no servidor, quando conhecido (para "N restantes"). */
  total?: number;
  hasMore?: boolean;
  loadingMore?: boolean;
  onLoadMore?: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
  /** Rótulo acessível da lista. */
  label?: string;
}

const dateFormat = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", year: "numeric" });
const timeFormat = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" });

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

/**
 * Histórico em linha do tempo (mais recente primeiro). Só apresentação: cada
 * módulo traduz seus eventos para `HistoryTimelineItem` e decide como
 * carregar páginas anteriores ("Ver mais").
 */
export default function HistoryTimeline({
  items,
  isLoading = false,
  isError = false,
  onRetry,
  total,
  hasMore = false,
  loadingMore = false,
  onLoadMore,
  emptyTitle = "Nenhum evento registrado",
  emptyDescription,
  label = "Histórico",
}: HistoryTimelineProps) {
  if (isLoading) return <PageState type="loading" title="Carregando histórico" />;
  if (isError && items.length === 0) {
    return (
      <PageState
        type="error"
        title="Não foi possível carregar o histórico"
        action={onRetry ? { label: "Tentar novamente", onClick: onRetry } : undefined}
      />
    );
  }
  if (items.length === 0) return <PageState type="empty" title={emptyTitle} description={emptyDescription} />;

  const remaining = total !== undefined ? Math.max(0, total - items.length) : null;

  return (
    <div className={styles.root}>
      <ol className={styles.list} aria-label={label}>
        {items.map((item) => {
          const date = new Date(item.date);
          return (
            <li key={item.id} className={classNames(styles.item, styles[item.tone ?? "neutral"])}>
              <span className={styles.marker} aria-hidden="true">
                {item.icon ?? <ClockCounterClockwise size={14} />}
              </span>
              <article className={styles.event}>
                <header className={styles.header}>
                  <h4 className={styles.title}>{item.title}</h4>
                  <time className={styles.time} dateTime={item.date} title={date.toLocaleString("pt-BR")}>
                    {dateFormat.format(date)} · {timeFormat.format(date)}
                  </time>
                </header>
                {item.actor ? (
                  <p className={styles.actor}>
                    <span className={styles.avatar} aria-hidden="true">
                      {initials(item.actor)}
                    </span>
                    {item.actor}
                  </p>
                ) : null}
                {item.description ? <div className={styles.description}>{item.description}</div> : null}
                {item.changes?.length ? (
                  <dl className={styles.changes}>
                    {item.changes.map((change) => (
                      <div key={change.label} className={styles.change}>
                        <dt>{change.label}</dt>
                        <dd>
                          {change.before !== null && change.after !== null ? (
                            <>
                              <span className={styles.before}>{change.before}</span>
                              <ArrowRight size={12} aria-label="para" />
                              <span className={styles.after}>{change.after}</span>
                            </>
                          ) : (
                            <span className={styles.after}>{change.after ?? change.before}</span>
                          )}
                        </dd>
                      </div>
                    ))}
                  </dl>
                ) : null}
                {item.details?.length ? (
                  <ul className={styles.details}>
                    {item.details.map((detail) => (
                      <li key={detail}>{detail}</li>
                    ))}
                  </ul>
                ) : null}
                {item.reason ? (
                  <p className={styles.reason}>
                    <span>Justificativa</span>
                    {item.reason}
                  </p>
                ) : null}
              </article>
            </li>
          );
        })}
      </ol>

      {hasMore && onLoadMore ? (
        <div className={styles.more}>
          <Button
            variant="outline"
            text={remaining ? `Ver mais (${remaining} ${remaining === 1 ? "evento anterior" : "eventos anteriores"})` : "Ver mais"}
            loading={loadingMore}
            textLoading="Carregando..."
            disabled={loadingMore}
            onClick={onLoadMore}
          />
        </div>
      ) : total !== undefined && total > 0 ? (
        <p className={styles.end}>
          {total === 1 ? "1 evento exibido." : `Todos os ${total} eventos exibidos.`}
        </p>
      ) : null}
      {isError && items.length > 0 ? (
        <p className={styles.end} role="alert">
          Não foi possível carregar mais eventos.{" "}
          {onRetry ? (
            <button type="button" className={styles.retry} onClick={onRetry}>
              Tentar novamente
            </button>
          ) : null}
        </p>
      ) : null}
    </div>
  );
}
