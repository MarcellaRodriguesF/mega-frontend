"use client";

import { useId, useState, type KeyboardEvent } from "react";
import classNames from "classnames";
import { Clock } from "@phosphor-icons/react";

import DatePicker from "../DatePicker/DatePicker";
import {
  addMinutesToTime,
  dateTimeToDisplay,
  isValidTime,
  joinDateTime,
  maskTime,
  splitDateTime,
} from "../DatePicker/date-utils";
import FormMessage from "../FormMessage/FormMessage";
import inputStyles from "../Input/Input.module.css";
import styles from "./DateTimePicker.module.css";

export interface DateTimePickerProps {
  label: string;
  /**
   * "AAAA-MM-DDTHH:mm" em horário local, ou "" — o mesmo contrato do
   * `<input type="datetime-local">`: só há valor com data e hora completas.
   */
  value: string;
  onChange: (value: string) => void;
  id?: string;
  name?: string;
  required?: boolean;
  disabled?: boolean;
  error?: string;
  helperText?: string;
  /** Limites inclusivos, "AAAA-MM-DDTHH:mm". */
  min?: string;
  max?: string;
  className?: string;
}

/**
 * Campo de data e hora da MEGA: o calendário do DatePicker (DD/MM/AAAA) e
 * uma hora digitada com máscara HH:mm (setas ↑/↓ ajustam 1 minuto; com Shift,
 * 1 hora). Nenhuma conversão de fuso acontece aqui: quem chama converte o
 * horário local para ISO como já fazia com o campo nativo.
 */
export default function DateTimePicker({
  label,
  value,
  onChange,
  id,
  name,
  required = false,
  disabled = false,
  error,
  helperText,
  min,
  max,
  className,
}: DateTimePickerProps) {
  const generatedId = useId();
  const baseId = id ?? name ?? `datetime-${generatedId}`;
  const labelId = `${baseId}-label`;
  const timeId = `${baseId}-time`;

  // Partes editadas localmente: enquanto falta data ou hora o valor emitido é
  // "", mas o que já foi digitado continua no campo (como no input nativo).
  const [parts, setParts] = useState(() => splitDateTime(value));
  const [lastValue, setLastValue] = useState(value);
  const [localError, setLocalError] = useState<string | null>(null);
  if (value !== lastValue) {
    // Valor trocado por fora (carregar registro, "agora", limpar formulário).
    setLastValue(value);
    setParts(splitDateTime(value));
  }

  function emit(next: { date: string; time: string }) {
    const joined = joinDateTime(next.date, next.time);
    setParts(next);
    setLastValue(joined);
    if (joined) setLocalError(rangeError(joined));
    onChange(joined);
  }

  function rangeError(joined: string) {
    if (min && joined < min) return `Informe um horário a partir de ${dateTimeToDisplay(min)}.`;
    if (max && joined > max) return `Informe um horário até ${dateTimeToDisplay(max)}.`;
    return null;
  }

  function handleTimeKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    event.preventDefault();
    const step = (event.shiftKey ? 60 : 1) * (event.key === "ArrowUp" ? 1 : -1);
    emit({ ...parts, time: addMinutesToTime(parts.time, step) });
  }

  function handleTimeBlur() {
    if (parts.time && !isValidTime(parts.time)) {
      setLocalError("Hora inválida. Use o formato HH:mm (00:00 a 23:59).");
    } else if (parts.time && !parts.date) {
      setLocalError("Informe também a data.");
    } else if (parts.date && !parts.time && required) {
      setLocalError("Informe também a hora.");
    }
  }

  const shownError = error || localError || "";
  const describedBy =
    [shownError ? `${baseId}-error` : null, helperText ? `${baseId}-helper` : null]
      .filter(Boolean)
      .join(" ") || undefined;

  return (
    <div className={classNames(inputStyles.field, className)}>
      <span className={inputStyles.label} id={labelId}>
        {label}
        {required && <span className={inputStyles.required}> *</span>}
      </span>
      <div role="group" aria-labelledby={labelId} className={styles.row}>
        <DatePicker
          id={baseId}
          name={name}
          label={`${label}: data`}
          labelHidden
          value={parts.date}
          required={required}
          disabled={disabled}
          invalid={Boolean(shownError)}
          min={min?.slice(0, 10)}
          max={max?.slice(0, 10)}
          clearable={!required}
          onChange={(date) => {
            setLocalError(null);
            emit({ ...parts, date });
          }}
        />
        <div className={styles.time}>
          <label className="visually-hidden" htmlFor={timeId}>
            {label}: hora
          </label>
          <div className={inputStyles.inputWrapper}>
            <input
              id={timeId}
              type="text"
              inputMode="numeric"
              autoComplete="off"
              placeholder="HH:mm"
              maxLength={5}
              value={parts.time}
              required={required}
              disabled={disabled}
              aria-invalid={Boolean(shownError)}
              aria-describedby={describedBy}
              className={classNames(inputStyles.input, styles.timeInput, {
                [inputStyles.inputError]: Boolean(shownError),
              })}
              onChange={(event) => {
                setLocalError(null);
                emit({ ...parts, time: maskTime(event.target.value) });
              }}
              onKeyDown={handleTimeKeyDown}
              onBlur={handleTimeBlur}
            />
            <Clock className={styles.clock} size={18} aria-hidden="true" />
          </div>
        </div>
      </div>
      {helperText ? (
        <p className={inputStyles.helperText} id={`${baseId}-helper`}>
          {helperText}
        </p>
      ) : null}
      <FormMessage message={shownError} id={shownError ? `${baseId}-error` : undefined} />
    </div>
  );
}
