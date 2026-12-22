"use client";

import DateTimePicker from "@/components/ui/DateTimePicker/DateTimePicker";
import Input from "@/components/ui/Input/Input";
import Select from "@/components/ui/Select/Select";
import Textarea from "@/components/ui/Textarea/Textarea";
import { Info, LinkSimple } from "@phosphor-icons/react";

import type {
  TicketCatalogs,
  TicketReason,
  TicketStatus,
  TicketUnitOption,
} from "@/services/api/tickets/tickets.types";
import styles from "./TicketFormFields.module.css";

export interface TicketFormValues {
  name: string;
  description: string;
  companyId: string;
  unitId: string;
  providerId: string;
  reasonId: string;
  assignedToId: string;
  status: TicketStatus;
  openedAt: string;
  closedAt: string;
}

interface TicketFormFieldsProps {
  values: TicketFormValues;
  onChange: <K extends keyof TicketFormValues>(
    field: K,
    value: TicketFormValues[K],
  ) => void;
  catalogs: TicketCatalogs;
  reasons: TicketReason[];
  units: TicketUnitOption[];
  unitsLoading?: boolean;
  showStatus?: boolean;
  statusOptions?: { value: string; label: string }[];
  dateError?: string;
  canEditClosedAt?: boolean;
}

export function localDateTimeValue(value?: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

export function localDateTimeToIso(value: string) {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

/**
 * Campos do chamado. O provedor segue a unidade: com unidade vinculada a um
 * provedor (conectividade ativa), ele é preenchido e exibido somente leitura;
 * sem esse vínculo (ou sem unidade), é escolhido manualmente. Trocar cliente
 * ou unidade nunca mantém o provedor anterior. O backend aplica a mesma regra.
 */
export default function TicketFormFields({
  values,
  onChange,
  catalogs,
  reasons,
  units,
  unitsLoading = false,
  showStatus = false,
  statusOptions = [],
  dateError,
  canEditClosedAt = true,
}: TicketFormFieldsProps) {
  const selectedUnit = units.find((unit) => unit.id === values.unitId) ?? null;
  const unitProvider = selectedUnit?.provider ?? null;
  // Chamado antigo cujo provedor difere do vínculo atual da unidade (edição).
  const historicalProvider =
    unitProvider && values.providerId && values.providerId !== unitProvider.id
      ? catalogs.providers.find((provider) => provider.id === values.providerId) ?? null
      : null;

  function selectUnit(unitId: string) {
    const unit = units.find((item) => item.id === unitId) ?? null;
    onChange("unitId", unitId);
    onChange("providerId", unit?.provider?.id ?? "");
  }

  return (
    <div className={styles.fields}>
      <Input
        label="Nome (opcional)"
        value={values.name}
        maxLength={255}
        placeholder="Será gerado automaticamente se ficar em branco"
        onChange={(event) => onChange("name", event.target.value)}
      />
      <Select
        label="Cliente"
        required
        value={values.companyId}
        options={catalogs.companies.map((company) => ({
          value: company.id,
          label: company.tradeName,
        }))}
        onChange={(event) => {
          onChange("companyId", event.target.value);
          onChange("unitId", "");
          // O provedor vinha da unidade anterior: não pode ficar para o novo cliente.
          if (unitProvider) onChange("providerId", "");
        }}
      />
      <Select
        label="Unidade (opcional)"
        value={values.unitId}
        disabled={!values.companyId || unitsLoading}
        placeholder={
          values.companyId ? "Nenhuma unidade" : "Selecione o cliente primeiro"
        }
        options={[
          { value: "", label: "Sem unidade" },
          ...units.map((unit) => ({ value: unit.id, label: unit.name })),
        ]}
        onChange={(event) => selectUnit(event.target.value)}
      />
      {unitProvider ? (
        <div className={styles.providerField}>
          <Input
            label="Provedor"
            value={historicalProvider?.name ?? unitProvider.name}
            readOnly
            aria-describedby="ticket-provider-source"
          />
          <p id="ticket-provider-source" className={styles.providerHint}>
            <LinkSimple size={14} aria-hidden="true" />
            {historicalProvider
              ? `Provedor registrado neste chamado. A unidade hoje está vinculada a ${unitProvider.name}.`
              : "Definido automaticamente pela unidade selecionada."}
          </p>
        </div>
      ) : (
        <div className={styles.providerField}>
          <Select
            label="Provedor"
            required
            value={values.providerId}
            placeholder="Selecione o provedor"
            options={catalogs.providers.map((provider) => ({
              value: provider.id,
              label: provider.name,
            }))}
            onChange={(event) => onChange("providerId", event.target.value)}
          />
          {selectedUnit ? (
            <p className={styles.providerNotice} role="status">
              <Info size={14} aria-hidden="true" />
              Esta unidade não tem provedor vinculado. Selecione o provedor do chamado.
            </p>
          ) : null}
        </div>
      )}
      <Select
        label="Motivo"
        required
        value={values.reasonId}
        options={reasons
          .filter((reason) => reason.isActive || reason.id === values.reasonId)
          .map((reason) => ({
            value: reason.id,
            label: reason.isActive ? reason.name : `${reason.name} (inativo)`,
          }))}
        onChange={(event) => onChange("reasonId", event.target.value)}
      />
      <Select
        label="Responsável (opcional)"
        value={values.assignedToId}
        placeholder="Sem responsável"
        options={catalogs.users.map((user) => ({
          value: user.id,
          label: user.name?.trim() || user.email,
        }))}
        onChange={(event) => onChange("assignedToId", event.target.value)}
      />
      {showStatus ? (
        <Select
          label="Status inicial"
          value={values.status}
          options={statusOptions}
          onChange={(event) =>
            onChange("status", event.target.value as TicketStatus)
          }
        />
      ) : null}
      <div className={styles.fullWidth}>
        <Textarea
          label="Descrição (opcional)"
          value={values.description}
          maxLength={10000}
          rows={4}
          onChange={(event) => onChange("description", event.target.value)}
        />
      </div>
      <fieldset className={styles.dateRange}>
        <legend>Período do chamado</legend>
        <DateTimePicker
          label="Abertura"
          required
          value={values.openedAt}
          onChange={(value) => onChange("openedAt", value)}
        />
        {values.status === "CLOSED" ? (
          <div className={styles.dateField}>
            <DateTimePicker
              label="Conclusão"
              value={values.closedAt}
              error={dateError}
              disabled={!canEditClosedAt}
              onChange={(value) => onChange("closedAt", value)}
            />
            {values.status === "CLOSED" && !values.closedAt ? (
              <small>Se ficar vazia, será usada a data e hora atuais.</small>
            ) : null}
          </div>
        ) : null}
      </fieldset>
      {dateError ? <p className={styles.dateError}>{dateError}</p> : null}
    </div>
  );
}
