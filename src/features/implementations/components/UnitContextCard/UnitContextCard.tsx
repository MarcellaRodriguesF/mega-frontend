import { Buildings, Info, WifiHigh } from "@phosphor-icons/react";

import Card from "@/components/ui/Card/Card";
import { getUnitTypeLabel } from "@/constants/enums/units/unit-type.enum";

import type {
  ActiveConnectivity,
  ImplementationAddress,
  ImplementationUnitContext,
} from "@/services/api/implementations/implementations.types";

import styles from "./UnitContextCard.module.css";

function formatAddress(address: ImplementationAddress | null) {
  if (!address) return null;

  const line = [
    address.street,
    address.number,
    address.complement,
    address.neighborhood,
    address.city && address.state
      ? `${address.city}/${address.state}`
      : address.city || address.state,
  ]
    .filter(Boolean)
    .join(", ");

  return line || null;
}

function formatOptional(value: string | number | boolean | null | undefined) {
  if (typeof value === "boolean") return value ? "Sim" : "Não";
  if (value === null || value === undefined || value === "") return null;
  return String(value);
}

function Fact({ label, value, wide = false }: { label: string; value: string | null | undefined; wide?: boolean }) {
  return (
    <div className={wide ? styles.factWide : styles.fact}>
      <dt>{label}</dt>
      <dd className={value ? undefined : styles.empty}>{value || "Não informado"}</dd>
    </div>
  );
}

interface UnitContextCardProps {
  unit: ImplementationUnitContext | null;
  initialProviderName?: string | null;
  capturedName?: string | null;
  /** Sem a moldura de card, para uso dentro de outro card (ex.: criação). */
  bare?: boolean;
}

/**
 * Contexto da unidade (somente leitura): cadastro e conectividade em blocos
 * lado a lado, que se reorganizam conforme a largura disponível. Usado na
 * criação da implantação e na visão geral do detalhe.
 */
export default function UnitContextCard({
  unit,
  initialProviderName,
  capturedName,
  bare = false,
}: UnitContextCardProps) {
  const connectivity: ActiveConnectivity | null = unit?.activeConnectivity ?? null;
  const currentProvider = connectivity?.provider ?? null;
  const technical = connectivity
    ? [
        ["Tecnologia", connectivity.technology],
        ["Provedor", currentProvider?.name ?? null],
        ["Download (Mbps)", formatOptional(connectivity.downloadCapacityMbps)],
        ["Upload (Mbps)", formatOptional(connectivity.uploadCapacityMbps)],
        ["IP público", connectivity.publicIp],
        ["IP WAN", connectivity.wanIp],
        ["Gateway", connectivity.gatewayIp],
        ["IP local", connectivity.localIp],
        ["Nome da rede", connectivity.networkName],
      ].filter(([, value]) => Boolean(value)) as [string, string][]
    : [];

  const blocks = (
      <div className={styles.blocks}>
        <section className={styles.block} aria-labelledby="unit-context-registry">
          <h3 id="unit-context-registry" className={styles.blockTitle}>
            <Buildings size={16} aria-hidden="true" /> Cadastro
          </h3>
          <dl className={styles.facts}>
            <Fact label="Cliente" value={unit?.company.tradeName} />
            <Fact label="Unidade" value={unit?.name ?? capturedName} />
            <Fact label="Tipo" value={unit?.type ? getUnitTypeLabel(unit.type) : null} />
            <Fact label="Endereço" value={formatAddress(unit?.address ?? null)} wide />
          </dl>
        </section>

        <section className={styles.block} aria-labelledby="unit-context-connectivity">
          <h3 id="unit-context-connectivity" className={styles.blockTitle}>
            <WifiHigh size={16} aria-hidden="true" /> Conectividade
          </h3>
          {connectivity ? (
            <dl className={styles.facts}>
              {technical.map(([label, value]) => (
                <Fact key={label} label={label} value={value} />
              ))}
            </dl>
          ) : null}
          {!connectivity ? (
            <p className={styles.notice} role="status">
              <Info size={16} aria-hidden="true" />
              Sem conectividade ativa. A implantação pode ser iniciada mesmo assim.
            </p>
          ) : !currentProvider ? (
            <p className={styles.notice} role="status">
              <Info size={16} aria-hidden="true" />
              Sem provedor vinculado. Não é preciso cadastrar um agora: quem estiver autorizado a concluir a
              atividade poderá informar um provedor já cadastrado.
            </p>
          ) : null}
          {initialProviderName && initialProviderName !== currentProvider?.name ? (
            <dl className={styles.facts}>
              <Fact label="Provedor identificado no início" value={initialProviderName} />
            </dl>
          ) : null}
        </section>
      </div>
  );

  if (bare) return blocks;

  return (
    <Card
      title="Unidade e conectividade"
      description="Dados atuais do cadastro, somente leitura. A conectividade permanente não é alterada aqui."
      display="default"
    >
      {blocks}
    </Card>
  );
}
