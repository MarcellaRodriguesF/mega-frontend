"use client";

import { useQuery } from "@tanstack/react-query";

import Select from "@/components/ui/Select/Select";
import { dailyReportsApi } from "@/services/api/daily-reports/daily-reports.api";
import type { DailyReportImplementationOption } from "@/services/api/daily-reports/daily-reports.types";

export interface LinkValue {
  companyId: string | null;
  implementationId: string | null;
}

interface LinkFieldsProps {
  value: LinkValue;
  onChange: (value: LinkValue, implementation: DailyReportImplementationOption | null) => void;
  enabled?: boolean;
  /** Implantação já vinculada: continua na lista mesmo que hoje não aceite novos diários. */
  currentImplementationId?: string | null;
  idPrefix: string;
}

/** Catálogos usados nos formulários e filtros do módulo (cadastros existentes). */
export function useDailyReportCatalogs(enabled: boolean) {
  const companies = useQuery({
    queryKey: ["daily-report-companies"],
    queryFn: async () => (await dailyReportsApi.catalogCompanies()).data,
    enabled,
    staleTime: 5 * 60 * 1000,
  });
  const implementations = useQuery({
    queryKey: ["daily-report-implementations"],
    queryFn: async () => (await dailyReportsApi.catalogImplementations()).data,
    enabled,
    staleTime: 60 * 1000,
  });
  return { companies, implementations };
}

/**
 * Cliente e implantação do diário, ambos opcionais. A implantação é filtrada
 * pelo cliente escolhido; escolher uma implantação preenche o cliente dela.
 */
export default function LinkFields({ value, onChange, enabled = true, currentImplementationId, idPrefix }: LinkFieldsProps) {
  const { companies, implementations } = useDailyReportCatalogs(enabled);
  const allImplementations = implementations.data ?? [];
  const available = allImplementations.filter(
    (item) => (item.canOpenDailyReport || item.id === currentImplementationId) && (!value.companyId || item.companyId === value.companyId),
  );

  return (
    <>
      <Select
        id={`${idPrefix}-company`}
        label="Cliente"
        placeholder={null}
        options={[
          { value: "", label: companies.isLoading ? "Carregando clientes..." : "Sem cliente" },
          ...(companies.data ?? []).map((item) => ({ value: item.id, label: item.tradeName })),
        ]}
        value={value.companyId ?? ""}
        onChange={(event) => {
          const companyId = event.target.value || null;
          const current = allImplementations.find((item) => item.id === value.implementationId) ?? null;
          // Troca de cliente desfaz a implantação de outro cliente.
          const keep = current && (!companyId || current.companyId === companyId) ? current : null;
          onChange({ companyId, implementationId: keep?.id ?? null }, keep);
        }}
      />
      <Select
        id={`${idPrefix}-implementation`}
        label="Implantação"
        placeholder={null}
        options={[
          {
            value: "",
            label: implementations.isLoading
              ? "Carregando implantações..."
              : value.companyId && !available.length
                ? "Nenhuma implantação em andamento deste cliente"
                : "Sem implantação",
          },
          ...available.map((item) => ({
            value: item.id,
            label: !value.companyId && item.companyName ? `${item.name} — ${item.companyName}` : item.name,
          })),
        ]}
        value={value.implementationId ?? ""}
        onChange={(event) => {
          const implementation = allImplementations.find((item) => item.id === event.target.value) ?? null;
          onChange({ companyId: implementation?.companyId ?? value.companyId, implementationId: implementation?.id ?? null }, implementation);
        }}
      />
    </>
  );
}
