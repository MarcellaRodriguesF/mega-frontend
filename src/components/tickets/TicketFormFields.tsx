"use client";

import Input from "@/components/ui/Input/Input";
import Select from "@/components/ui/Select/Select";
import Textarea from "@/components/ui/Textarea/Textarea";
import type {
  TicketCatalogs,
  TicketReason,
  TicketStatus,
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
  units: { id: string; name: string; companyId: string }[];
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
        }}
      />
      <Select
        label="Unidade (opcional)"
        value={values.unitId}
        disabled={!values.companyId || unitsLoading}
        placeholder={
          values.companyId ? "Nenhuma unidade" : "Selecione o cliente primeiro"
        }
        options={units.map((unit) => ({ value: unit.id, label: unit.name }))}
        onChange={(event) => onChange("unitId", event.target.value)}
      />
      <Select
        label="Provedor"
        required
        value={values.providerId}
        options={catalogs.providers.map((provider) => ({
          value: provider.id,
          label: provider.name,
        }))}
        onChange={(event) => onChange("providerId", event.target.value)}
      />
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
        <Input
          label="Abertura"
          type="datetime-local"
          required
          value={values.openedAt}
          onChange={(event) => onChange("openedAt", event.target.value)}
        />
        {values.status === "CLOSED" ? (
          <div className={styles.dateField}>
            <Input
              label="Conclusão"
              type="datetime-local"
              value={values.closedAt}
              error={dateError}
              disabled={!canEditClosedAt}
              onChange={(event) => onChange("closedAt", event.target.value)}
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
