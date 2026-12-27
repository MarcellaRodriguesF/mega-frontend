"use client";

import InfoCardGrid from "@/components/ui/InfoCardGrid/InfoCardGrid";
import InfoField from "@/components/ui/InfoField/InfoField";
import StatusBadge, { type StatusBadgeColor } from "@/components/ui/StatusBadge/StatusBadge";
import type { CnpjLookupResult } from "@/services/api/companies/companies.types";
import styles from "./CnpjSummary.module.css";

function statusColor(status: string | null): StatusBadgeColor {
  const value = (status ?? "").toUpperCase();
  if (value === "ATIVA") return "green";
  if (value === "BAIXADA" || value === "NULA" || value === "INAPTA") return "red";
  return "yellow";
}

function day(value: string | null) {
  return value ? `${value.slice(8, 10)}/${value.slice(5, 7)}/${value.slice(0, 4)}` : null;
}

/**
 * Dados cadastrais retornados pela consulta, para conferência. Situação,
 * abertura, natureza, porte, CNAEs, telefone e e-mail não são gravados no
 * cliente (decisão de 27/12/2026): só nome, razão social, CNPJ e endereço.
 */
export default function CnpjSummary({ result }: { result: CnpjLookupResult }) {
  const { data } = result;
  const active = (data.registrationStatus ?? "").toUpperCase() === "ATIVA";
  const secondary = data.secondaryActivities;
  return (
    <section className={styles.summary} aria-label="Dados cadastrais consultados">
      <div className={styles.header}>
        <span className={styles.title}>Situação cadastral</span>
        <StatusBadge label={data.registrationStatus ?? "Não informada"} color={statusColor(data.registrationStatus)} />
        {data.registrationStatusDate ? <small className={styles.muted}>desde {day(data.registrationStatusDate)}</small> : null}
      </div>
      {!active ? (
        <p className={styles.warning} role="note">
          A situação cadastral não é &quot;Ativa&quot;. O cadastro não é bloqueado, mas avalie antes de concluir.
        </p>
      ) : null}
      <InfoCardGrid quantity={2}>
        <InfoField label="Data de abertura" value={day(data.openingDate)} fallback="Não informada" />
        <InfoField label="Porte" value={data.companySize} fallback="Não informado" />
        <InfoField label="Natureza jurídica" value={data.legalNature} fallback="Não informada" />
        <InfoField
          label="CNAE principal"
          value={data.mainActivity ? `${data.mainActivity.code} · ${data.mainActivity.description}` : null}
          fallback="Não informado"
        />
        <InfoField label="Telefone" value={data.phone} fallback="Não informado" />
        <InfoField label="E-mail" value={data.email} fallback="Não informado" />
      </InfoCardGrid>
      {secondary.length ? (
        <details className={styles.secondary}>
          <summary>CNAEs secundários ({secondary.length})</summary>
          <ul>
            {secondary.map((item) => (
              <li key={item.code}>
                <strong>{item.code}</strong> {item.description}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
      <small className={styles.muted}>
        Fonte: {result.provider}. Consultado em{" "}
        {new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(new Date(result.fetchedAt))}. Estas informações
        são para conferência e não ficam gravadas no cadastro.
      </small>
    </section>
  );
}
