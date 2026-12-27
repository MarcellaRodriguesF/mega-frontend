"use client";

import InfoCardGrid from "@/components/ui/InfoCardGrid/InfoCardGrid";
import InfoField from "@/components/ui/InfoField/InfoField";
import Select from "@/components/ui/Select/Select";
import Textarea from "@/components/ui/Textarea/Textarea";
import type { WeatherCondition, WeatherPeriod } from "@/services/api/daily-reports/daily-reports.types";
import styles from "./DailyReport.module.css";

interface WeatherSectionProps {
  conditions: WeatherCondition[];
  morningId: string | null;
  afternoonId: string | null;
  notes: string | null;
  /** Condições gravadas (podem estar inativas no catálogo hoje). */
  saved: { morning: WeatherPeriod | null; afternoon: WeatherPeriod | null };
  editable: boolean;
  onChange: (changes: { morningConditionId?: string | null; afternoonConditionId?: string | null; weatherNotes?: string | null }) => void;
}

function optionsFor(conditions: WeatherCondition[], saved: WeatherPeriod | null) {
  const options = conditions.map((item) => ({ value: item.id, label: item.name }));
  if (saved && !options.some((item) => item.value === saved.conditionId)) options.push({ value: saved.conditionId, label: `${saved.name} (inativa)` });
  return [{ value: "", label: "Não informado" }, ...options];
}

/** Condições climáticas de manhã e tarde, como no relatório de referência. */
export default function WeatherSection({ conditions, morningId, afternoonId, notes, saved, editable, onChange }: WeatherSectionProps) {
  if (!editable) {
    return (
      <div className={styles.stack}>
        <InfoCardGrid quantity={2}>
          <InfoField label="Manhã" value={saved.morning?.name} fallback="Não informado" />
          <InfoField label="Tarde" value={saved.afternoon?.name} fallback="Não informado" />
        </InfoCardGrid>
        {notes ? <p className={styles.muted}>{notes}</p> : null}
      </div>
    );
  }

  return (
    <div className={styles.stack}>
      <div className={styles.grid2}>
        <Select
          id="weather-morning"
          label="Manhã"
          placeholder={null}
          options={optionsFor(conditions, saved.morning)}
          value={morningId ?? ""}
          onChange={(event) => onChange({ morningConditionId: event.target.value || null })}
        />
        <Select
          id="weather-afternoon"
          label="Tarde"
          placeholder={null}
          options={optionsFor(conditions, saved.afternoon)}
          value={afternoonId ?? ""}
          onChange={(event) => onChange({ afternoonConditionId: event.target.value || null })}
        />
      </div>
      <Textarea
        id="weather-notes"
        label="Observações sobre o clima"
        placeholder="Ex.: chuva forte a partir das 15h interrompeu o lançamento de cabos."
        rows={2}
        value={notes ?? ""}
        maxLength={2000}
        onChange={(event) => onChange({ weatherNotes: event.target.value || null })}
      />
    </div>
  );
}
