"use client";

import { CloudRain, Sun } from "@phosphor-icons/react";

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

function Period({
  label,
  value,
  saved,
  conditions,
  editable,
  onSelect,
}: {
  label: string;
  value: string | null;
  saved: WeatherPeriod | null;
  conditions: WeatherCondition[];
  editable: boolean;
  onSelect: (id: string | null) => void;
}) {
  const options = [...conditions];
  if (saved && !options.some((item) => item.id === saved.conditionId)) {
    options.push({ id: saved.conditionId, name: saved.name, workable: saved.workable, isActive: false, sortOrder: 9999 });
  }
  return (
    <fieldset style={{ border: 0, margin: 0, padding: 0 }}>
      <legend className={styles.periodLabel}>{label}</legend>
      <div className={styles.weatherChoices} role="group" aria-label={`Condição climática — ${label}`}>
        {options.map((condition) => (
          <button
            key={condition.id}
            type="button"
            className={styles.choice}
            aria-pressed={value === condition.id}
            disabled={!editable}
            onClick={() => onSelect(value === condition.id ? null : condition.id)}
          >
            {condition.workable ? <Sun size={20} color="#eab308" weight="fill" /> : <CloudRain size={20} color="#3b82f6" />}
            {condition.name}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export default function WeatherSection({ conditions, morningId, afternoonId, notes, saved, editable, onChange }: WeatherSectionProps) {
  return (
    <div className={styles.stack}>
      <div className={styles.grid2}>
        <Period label="Manhã" value={morningId} saved={saved.morning} conditions={conditions} editable={editable} onSelect={(id) => onChange({ morningConditionId: id })} />
        <Period label="Tarde" value={afternoonId} saved={saved.afternoon} conditions={conditions} editable={editable} onSelect={(id) => onChange({ afternoonConditionId: id })} />
      </div>
      <Textarea
        id="weather-notes"
        label="Observações sobre o clima"
        placeholder="Ex.: chuva forte a partir das 15h interrompeu o lançamento de cabos."
        rows={2}
        value={notes ?? ""}
        disabled={!editable}
        maxLength={2000}
        onChange={(event) => onChange({ weatherNotes: event.target.value || null })}
      />
    </div>
  );
}
