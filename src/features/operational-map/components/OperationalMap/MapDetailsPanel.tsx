"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { ArrowRight, Warning, X } from "@phosphor-icons/react";

import StatusBadge from "@/components/ui/StatusBadge/StatusBadge";
import {
  ActivityDeadlineColor,
  ActivityDeadlineLabel,
} from "@/constants/enums/activities/activity-deadline-status.enum";
import {
  ImplementationDeadlineColor,
  ImplementationDeadlineLabel,
} from "@/constants/enums/implementations/implementation-deadline-status.enum";
import {
  ImplementationStatusColor,
  ImplementationStatusLabel,
} from "@/constants/enums/implementations/implementation-status.enum";
import {
  ImplementationWorkStatusColor,
  ImplementationWorkStatusLabel,
} from "@/constants/enums/implementations/implementation-work-status.enum";
import type {
  MapActivity,
  MapImplementation,
  MapLocationIssue,
} from "@/services/api/operational-map/operational-map.types";
import { ACTIVITY_ICON, IMPLEMENTATION_ICON, UNIT_ICON } from "./map-icons";
import { hasAlerts, type LocationGroup } from "./map-model";
import styles from "./OperationalMap.module.css";

export type PanelContent =
  | { kind: "location"; group: LocationGroup }
  | { kind: "locations"; title: string; groups: LocationGroup[] }
  | { kind: "unlocated"; implementations: MapImplementation[]; activities: MapActivity[] };

interface MapDetailsPanelProps {
  content: PanelContent;
  onClose: () => void;
  onPickLocation: (key: string) => void;
}

const ISSUE_LABEL: Record<MapLocationIssue, string> = {
  NO_UNIT: "Sem unidade vinculada",
  UNIT_WITHOUT_COORDINATES: "Unidade sem coordenadas",
};

function Icon({ svg, className }: { svg: string; className: string }) {
  // SVG estático definido no código (map-icons.ts).
  return <span className={className} dangerouslySetInnerHTML={{ __html: svg }} />;
}

function formatDate(value: string | null) {
  if (!value) return "Não informada";
  const [year, month, day] = value.split("-");
  return `${day}/${month}/${year}`;
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className={styles.field}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function ImplementationItem({ item, showUnit = false }: { item: MapImplementation; showUnit?: boolean }) {
  return (
    <li className={styles.record}>
      <div className={styles.recordHead}>
        <Icon svg={IMPLEMENTATION_ICON} className={`${styles.recordIcon} ${styles.toneImplementation}`} />
        <Link href={`/implementations/${item.id}`} className={styles.recordTitle}>
          {item.name}
        </Link>
      </div>
      <div className={styles.badges}>
        <StatusBadge label={ImplementationStatusLabel(item.status)} color={ImplementationStatusColor(item.status)} />
        {item.deadlineStatus !== "AWAITING_HANDOFF" ? (
          <StatusBadge
            label={ImplementationDeadlineLabel(item.deadlineStatus, item.daysOverdue)}
            color={ImplementationDeadlineColor(item.deadlineStatus)}
          />
        ) : null}
      </div>
      <dl className={styles.fields}>
        <Field label="Cliente" value={item.companyName ?? "Não informado"} />
        {showUnit ? <Field label="Unidade" value={item.unitName ?? "Não vinculada"} /> : null}
        <Field label="Responsável" value={item.responsible?.name ?? "Não atribuído"} />
        <Field label="Previsão atual" value={formatDate(item.currentExpectedCompletionAt)} />
        <Field label="Atividades pendentes" value={String(item.pendingActivities)} />
        <Field label="Atividades atrasadas" value={String(item.overdueActivities)} />
      </dl>
      {item.location.issue ? <p className={styles.issue}>{ISSUE_LABEL[item.location.issue]}</p> : null}
    </li>
  );
}

function ActivityItem({ item, showUnit = false }: { item: MapActivity; showUnit?: boolean }) {
  return (
    <li className={styles.record}>
      <div className={styles.recordHead}>
        <Icon svg={ACTIVITY_ICON} className={`${styles.recordIcon} ${styles.toneActivity}`} />
        <Link href={`/activities/${item.id}`} className={styles.recordTitle}>
          {item.name}
        </Link>
      </div>
      <div className={styles.badges}>
        <StatusBadge label={ImplementationWorkStatusLabel(item.status)} color={ImplementationWorkStatusColor(item.status)} />
        <StatusBadge label={ActivityDeadlineLabel(item.deadlineStatus, item.daysOverdue)} color={ActivityDeadlineColor(item.deadlineStatus)} />
        {item.blocked ? <StatusBadge label="Bloqueada" color="red" /> : null}
      </div>
      <dl className={styles.fields}>
        <Field label="Implantação" value={item.implementation?.name ?? "Atividade independente"} />
        {showUnit ? <Field label="Unidade" value={item.unitName ?? "Não vinculada"} /> : null}
        <Field label="Executor" value={item.executors.length ? item.executors.join(", ") : "Não atribuído"} />
        <Field label="Supervisor" value={item.supervisor ?? "Não atribuído"} />
        <Field label="Prazo planejado" value={formatDate(item.plannedEndAt)} />
      </dl>
      {item.blocked ? (
        <p className={styles.blocked}>
          <Warning size={14} aria-hidden="true" /> Aguarda: {item.pendingPredecessors.join(", ")}
        </p>
      ) : null}
      {item.location.issue ? <p className={styles.issue}>{ISSUE_LABEL[item.location.issue]}</p> : null}
    </li>
  );
}

function LocationDetails({ group }: { group: LocationGroup }) {
  const unit = group.unit;
  return (
    <>
      <section className={styles.section} aria-label="Unidade">
        <dl className={styles.fields}>
          <Field label="Cliente" value={group.companyName ?? "Não informado"} />
          {unit?.address ? <Field label="Endereço" value={unit.address} /> : null}
          {unit?.openImplementations != null ? (
            <Field label="Implantações abertas na unidade" value={String(unit.openImplementations)} />
          ) : null}
          {unit?.pendingActivities != null ? (
            <Field label="Atividades pendentes na unidade" value={String(unit.pendingActivities)} />
          ) : null}
        </dl>
        <Link href={`/units/${group.key}/general`} className={styles.linkButton}>
          Abrir unidade <ArrowRight size={14} aria-hidden="true" />
        </Link>
      </section>
      {group.implementations.length ? (
        <section className={styles.section}>
          <h3 className={styles.sectionTitle}>Implantações ({group.implementations.length})</h3>
          <ul className={styles.records}>
            {group.implementations.map((item) => <ImplementationItem key={item.id} item={item} />)}
          </ul>
        </section>
      ) : null}
      {group.activities.length ? (
        <section className={styles.section}>
          <h3 className={styles.sectionTitle}>Atividades ({group.activities.length})</h3>
          <ul className={styles.records}>
            {group.activities.map((item) => <ActivityItem key={item.id} item={item} />)}
          </ul>
        </section>
      ) : null}
    </>
  );
}

function LocationList({ groups, onPick }: { groups: LocationGroup[]; onPick: (key: string) => void }) {
  if (groups.length === 0) return <p className={styles.muted}>Nenhum local para os filtros e camadas atuais.</p>;
  return (
    <ul className={styles.locationList}>
      {groups.map((group) => (
        <li key={group.key}>
          <button type="button" className={styles.locationButton} onClick={() => onPick(group.key)}>
            <span className={styles.locationName}>
              {group.unit ? <Icon svg={UNIT_ICON} className={`${styles.recordIcon} ${styles.toneUnit}`} /> : null}
              {group.name}
              {hasAlerts(group) ? <Warning size={14} className={styles.alertIcon} aria-label="Com alerta" /> : null}
            </span>
            <span className={styles.locationMeta}>
              {[
                group.companyName,
                group.implementations.length ? `${group.implementations.length} impl.` : null,
                group.activities.length ? `${group.activities.length} ativ.` : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/**
 * Painel de detalhes: lateral sobre o mapa em telas largas e folha inferior
 * no celular. Abre por clique/toque/teclado (sem depender de hover).
 */
export default function MapDetailsPanel({ content, onClose, onPickLocation }: MapDetailsPanelProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const contentKey =
    content.kind === "location" ? content.group.key : content.kind === "locations" ? content.title : "unlocated";

  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true });
  }, [contentKey]);

  let title: string;
  let subtitle: string | null = null;
  if (content.kind === "location") {
    title = content.group.name;
    subtitle = content.group.unit ? "Unidade" : "Local dos registros";
  } else if (content.kind === "locations") {
    title = content.title;
    subtitle = `${content.groups.length} ${content.groups.length === 1 ? "local" : "locais"}`;
  } else {
    title = "Registros sem localização";
    subtitle = "Não aparecem no mapa porque não têm unidade com coordenadas.";
  }

  return (
    <aside
      className={styles.panel}
      aria-label={title}
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
      }}
    >
      <header className={styles.panelHeader}>
        <div className={styles.panelHeading}>
          <h2 className={styles.panelTitle}>{title}</h2>
          {subtitle ? <p className={styles.panelSubtitle}>{subtitle}</p> : null}
        </div>
        <button ref={closeRef} type="button" className={styles.iconButton} aria-label="Fechar painel" onClick={onClose}>
          <X size={18} aria-hidden="true" />
        </button>
      </header>
      <div className={styles.panelBody}>
        {content.kind === "location" ? <LocationDetails group={content.group} /> : null}
        {content.kind === "locations" ? <LocationList groups={content.groups} onPick={onPickLocation} /> : null}
        {content.kind === "unlocated" ? (
          <>
            {content.implementations.length ? (
              <section className={styles.section}>
                <h3 className={styles.sectionTitle}>Implantações ({content.implementations.length})</h3>
                <ul className={styles.records}>
                  {content.implementations.map((item) => <ImplementationItem key={item.id} item={item} showUnit />)}
                </ul>
              </section>
            ) : null}
            {content.activities.length ? (
              <section className={styles.section}>
                <h3 className={styles.sectionTitle}>Atividades ({content.activities.length})</h3>
                <ul className={styles.records}>
                  {content.activities.map((item) => <ActivityItem key={item.id} item={item} showUnit />)}
                </ul>
              </section>
            ) : null}
            {!content.implementations.length && !content.activities.length ? (
              <p className={styles.muted}>Todos os registros das camadas visíveis estão no mapa.</p>
            ) : null}
          </>
        ) : null}
      </div>
    </aside>
  );
}
