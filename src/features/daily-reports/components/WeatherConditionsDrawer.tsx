"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import Button from "@/components/ui/Button/Button";
import CheckBoxInput from "@/components/ui/CheckBoxInput/CheckBoxInput";
import DataTable from "@/components/ui/DataTable/DataTable";
import FormSection from "@/components/ui/FormSection/FormSection";
import Input from "@/components/ui/Input/Input";
import StatusBadge from "@/components/ui/StatusBadge/StatusBadge";
import Drawer from "@/components/layout/Drawer/Drawer";
import { useToast } from "@/contexts/ToastContext";
import { dailyReportsApi } from "@/services/api/daily-reports/daily-reports.api";
import type { WeatherCondition } from "@/services/api/daily-reports/daily-reports.types";
import { dailyReportErrorMessage } from "../daily-report-rules";
import styles from "./DailyReport.module.css";

/** Configuração das condições climáticas oferecidas no diário (DAILY_REPORTS_MANAGE). */
export default function WeatherConditionsDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [workable, setWorkable] = useState(true);
  const query = useQuery({
    queryKey: ["daily-report-weather", "all"],
    queryFn: async () => (await dailyReportsApi.weatherConditions(true)).data,
    enabled: open,
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["daily-report-weather"] });

  const create = useMutation({
    mutationFn: () => dailyReportsApi.createWeatherCondition({ name: name.trim(), workable, sortOrder: ((query.data?.length ?? 0) + 1) * 10 }),
    onSuccess: () => {
      setName("");
      setWorkable(true);
      toast.success("Condição adicionada.");
      void refresh();
    },
    onError: (error) => toast.error(dailyReportErrorMessage(error)),
  });
  const toggle = useMutation({
    mutationFn: (input: { id: string; isActive: boolean }) => dailyReportsApi.updateWeatherCondition(input.id, { isActive: input.isActive }),
    onSuccess: () => void refresh(),
    onError: (error) => toast.error(dailyReportErrorMessage(error)),
  });

  return (
    <Drawer open={open} onClose={onClose} title="Condições climáticas" description="Opções exibidas para manhã e tarde. Diários já registrados mantêm o texto da época.">
      <div className={styles.stack}>
        <DataTable<WeatherCondition>
          columns={[
            { key: "name", header: "Condição", mobileRole: "title" },
            {
              key: "workable",
              header: "Trabalho",
              render: (item) => <StatusBadge label={item.workable ? "Praticável" : "Não praticável"} color={item.workable ? "green" : "gray"} />,
            },
            {
              key: "isActive",
              header: "Situação",
              mobileRole: "status",
              render: (item) => <StatusBadge label={item.isActive ? "Ativa" : "Inativa"} color={item.isActive ? "blue" : "gray"} />,
            },
          ]}
          data={query.data ?? []}
          getRowKey={(item) => item.id}
          isLoading={query.isLoading}
          pagination={false}
          emptyMessage="Nenhuma condição cadastrada."
          actions={(item) => (
            <Button
              variant="outline"
              text={item.isActive ? "Desativar" : "Reativar"}
              loading={toggle.isPending && toggle.variables?.id === item.id}
              onClick={() => toggle.mutate({ id: item.id, isActive: !item.isActive })}
            />
          )}
        />
        <FormSection title="Nova condição">
          <Input id="weather-new-name" label="Nome" placeholder="Ex.: Neblina / Praticável" maxLength={80} value={name} onChange={(event) => setName(event.target.value)} />
          <CheckBoxInput id="weather-new-workable" label="Praticável (permite trabalho)" checked={workable} onChange={(event) => setWorkable(event.target.checked)} />
          <div>
            <Button text="Adicionar" loading={create.isPending} disabled={name.trim().length < 2} onClick={() => create.mutate()} />
          </div>
        </FormSection>
      </div>
    </Drawer>
  );
}
