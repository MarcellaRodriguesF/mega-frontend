"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CloudRain, Sun } from "@phosphor-icons/react";

import Button from "@/components/ui/Button/Button";
import Input from "@/components/ui/Input/Input";
import Drawer from "@/components/layout/Drawer/Drawer";
import { useToast } from "@/contexts/ToastContext";
import { dailyReportsApi } from "@/services/api/daily-reports/daily-reports.api";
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
        <ul className={styles.pickerList}>
          {(query.data ?? []).map((item) => (
            <li key={item.id} className={styles.itemCard} style={{ gridTemplateColumns: "1fr auto", alignItems: "center", opacity: item.isActive ? 1 : 0.6 }}>
              <span className={styles.row}>
                {item.workable ? <Sun size={18} color="#eab308" weight="fill" /> : <CloudRain size={18} color="#3b82f6" />}
                {item.name}
              </span>
              <Button variant="outline" text={item.isActive ? "Desativar" : "Reativar"} loading={toggle.isPending && toggle.variables?.id === item.id} onClick={() => toggle.mutate({ id: item.id, isActive: !item.isActive })} />
            </li>
          ))}
        </ul>
        <div className={styles.itemCard}>
          <Input id="weather-new-name" label="Nova condição" placeholder="Ex.: Neblina / Praticável" maxLength={80} value={name} onChange={(event) => setName(event.target.value)} />
          <label className={styles.toggle}>
            <input type="checkbox" checked={workable} onChange={(event) => setWorkable(event.target.checked)} />
            Praticável (permite trabalho)
          </label>
          <Button text="Adicionar" loading={create.isPending} disabled={name.trim().length < 2} onClick={() => create.mutate()} />
        </div>
      </div>
    </Drawer>
  );
}
