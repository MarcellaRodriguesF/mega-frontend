"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import classNames from "classnames";
import { CalendarBlank, CaretLeft, CaretRight } from "@phosphor-icons/react";

import FormMessage from "../FormMessage/FormMessage";
import inputStyles from "../Input/Input.module.css";
import {
  addDays,
  addMonths,
  displayToIso,
  isOutOfRange,
  isoToDisplay,
  isValidIso,
  longDateLabel,
  maskDisplay,
  MONTH_NAMES,
  monthGrid,
  parseIso,
  todayIso,
  toIso,
  WEEKDAY_LONG,
  WEEKDAY_SHORT,
} from "./date-utils";
import styles from "./DatePicker.module.css";

export interface DatePickerProps {
  label: string;
  /** "AAAA-MM-DD" ou "" (sem data) — o mesmo contrato do input nativo. */
  value: string;
  onChange: (value: string) => void;
  id?: string;
  name?: string;
  required?: boolean;
  disabled?: boolean;
  error?: string;
  helperText?: string;
  /** Limites inclusivos, "AAAA-MM-DD". */
  min?: string;
  max?: string;
  /** Botão "Limpar"; por padrão só em campos não obrigatórios. */
  clearable?: boolean;
  /** Atalho "Hoje" (oculto quando hoje está fora dos limites). */
  showToday?: boolean;
  placeholder?: string;
  className?: string;
}

const POPOVER_WIDTH = 304;
const POPOVER_HEIGHT = 372;
/** Abaixo desta largura o calendário abre como folha inferior (toque). */
const SHEET_BREAKPOINT = 520;

/**
 * Campo de data da MEGA: digitação com máscara DD/MM/AAAA e calendário
 * acessível por teclado. O calendário fica dentro do campo (não em portal),
 * para continuar dentro de drawers/modais e do controle de foco deles, mas é
 * posicionado com `position: fixed` para não ser cortado por áreas com rolagem.
 */
export default function DatePicker({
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
  clearable = !required,
  showToday = true,
  placeholder = "DD/MM/AAAA",
  className,
}: DatePickerProps) {
  const generatedId = useId();
  const inputId = id ?? name ?? `date-${generatedId}`;
  const dialogLabelId = `${inputId}-calendar-label`;
  const rootRef = useRef<HTMLDivElement>(null);
  const controlRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  const committed = isValidIso(value.slice(0, 10)) ? value.slice(0, 10) : "";
  const [draft, setDraft] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [focusedIso, setFocusedIso] = useState(() => committed || todayIso());
  const [position, setPosition] = useState<CSSProperties>({});
  const [sheet, setSheet] = useState(false);

  const today = todayIso();
  const view = parseIso(focusedIso) ?? parseIso(today)!;
  const cells = monthGrid(view.year, view.monthIndex);
  const todayAllowed = !isOutOfRange(today, min, max);
  const displayText = draft ?? isoToDisplay(committed);
  const shownError = error || localError || "";

  const rangeMessage = useCallback(() => {
    if (min && max) return `Informe uma data entre ${isoToDisplay(min)} e ${isoToDisplay(max)}.`;
    if (min) return `Informe uma data a partir de ${isoToDisplay(min)}.`;
    return `Informe uma data até ${isoToDisplay(max)}.`;
  }, [min, max]);

  const updatePosition = useCallback(() => {
    const control = controlRef.current;
    if (!control) return;
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    if (viewportWidth < SHEET_BREAKPOINT) {
      setSheet(true);
      setPosition({});
      return;
    }
    setSheet(false);
    const rect = control.getBoundingClientRect();
    const spaceBelow = viewportHeight - rect.bottom;
    const top =
      spaceBelow >= POPOVER_HEIGHT + 12 || rect.top < POPOVER_HEIGHT + 12
        ? Math.min(rect.bottom + 6, Math.max(8, viewportHeight - POPOVER_HEIGHT - 8))
        : rect.top - POPOVER_HEIGHT - 6;
    const left = Math.min(Math.max(8, rect.left), viewportWidth - POPOVER_WIDTH - 8);
    setPosition({ top, left });
  }, []);

  function openCalendar() {
    if (disabled) return;
    setFocusedIso(committed || (todayAllowed ? today : min?.slice(0, 10) || today));
    updatePosition();
    setOpen(true);
  }

  function closeCalendar(returnFocus = true) {
    setOpen(false);
    if (returnFocus) inputRef.current?.focus({ preventScroll: true });
  }

  function commit(iso: string) {
    setDraft(null);
    setLocalError(null);
    onChange(iso);
  }

  function select(iso: string) {
    if (isOutOfRange(iso, min, max)) return;
    commit(iso);
    closeCalendar();
  }

  // Posição calculada ao abrir (openCalendar) e recalculada com rolagem/redimensionamento.
  useLayoutEffect(() => {
    if (!open) return;
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [open, updatePosition]);

  // Clique/toque fora fecha (sem devolver o foco, que já foi para outro lugar).
  useEffect(() => {
    if (!open) return;
    function handlePointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [open]);

  // Foco itinerante: o dia em foco recebe o foco do teclado.
  useEffect(() => {
    if (!open) return;
    gridRef.current
      ?.querySelector<HTMLButtonElement>(`[data-iso="${focusedIso}"]`)
      ?.focus({ preventScroll: true });
  }, [open, focusedIso]);

  function handleTextChange(text: string) {
    const masked = maskDisplay(text);
    setDraft(masked);
    setLocalError(null);
    if (masked === "") {
      onChange("");
      return;
    }
    const iso = displayToIso(masked);
    if (iso && !isOutOfRange(iso, min, max)) {
      onChange(iso);
      setFocusedIso(iso);
    }
  }

  // Texto incompleto/inválido não apaga o valor salvo: volta ao último válido.
  function handleBlur() {
    if (draft === null) return;
    const text = draft.trim();
    const iso = displayToIso(text);
    if (text !== "" && !iso) {
      setLocalError("Data inválida. Use o formato DD/MM/AAAA.");
    } else if (iso && isOutOfRange(iso, min, max)) {
      setLocalError(rangeMessage());
    }
    setDraft(null);
  }

  function handleInputKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" && (event.altKey || !open)) {
      event.preventDefault();
      openCalendar();
    } else if (event.key === "Escape" && open) {
      event.stopPropagation();
      closeCalendar();
    }
  }

  function handleGridKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const parsed = parseIso(focusedIso)!;
    const weekday = new Date(Date.UTC(parsed.year, parsed.monthIndex, parsed.day)).getUTCDay();
    const moves: Record<string, () => string> = {
      ArrowLeft: () => addDays(focusedIso, -1),
      ArrowRight: () => addDays(focusedIso, 1),
      ArrowUp: () => addDays(focusedIso, -7),
      ArrowDown: () => addDays(focusedIso, 7),
      Home: () => addDays(focusedIso, -weekday),
      End: () => addDays(focusedIso, 6 - weekday),
      PageUp: () => addMonths(focusedIso, event.shiftKey ? -12 : -1),
      PageDown: () => addMonths(focusedIso, event.shiftKey ? 12 : 1),
    };
    if (moves[event.key]) {
      event.preventDefault();
      setFocusedIso(moves[event.key]());
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      select(focusedIso);
    }
  }

  const currentYear = Number(today.slice(0, 4));
  const firstYear = Math.min(min ? Number(min.slice(0, 4)) : currentYear - 10, view.year);
  const lastYear = Math.max(max ? Number(max.slice(0, 4)) : currentYear + 10, view.year);
  const years = Array.from({ length: lastYear - firstYear + 1 }, (_, index) => firstYear + index);
  const prevDisabled = Boolean(min && toIso(view.year, view.monthIndex, 1) <= min.slice(0, 10));
  const nextDisabled = Boolean(max && addMonths(toIso(view.year, view.monthIndex, 1), 1) > max.slice(0, 10));

  const describedBy =
    [shownError ? `${inputId}-error` : null, helperText ? `${inputId}-helper` : null].filter(Boolean).join(" ") ||
    undefined;

  return (
    <div ref={rootRef} className={classNames(inputStyles.field, styles.root, className)}>
      <label className={inputStyles.label} htmlFor={inputId}>
        {label}
        {required && <span className={inputStyles.required}> *</span>}
      </label>

      <div ref={controlRef} className={inputStyles.inputWrapper}>
        <input
          ref={inputRef}
          id={inputId}
          name={name}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          placeholder={placeholder}
          maxLength={10}
          value={displayText}
          required={required}
          disabled={disabled}
          aria-invalid={Boolean(shownError)}
          aria-describedby={describedBy}
          className={classNames(inputStyles.input, styles.input, { [inputStyles.inputError]: Boolean(shownError) })}
          onChange={(event) => handleTextChange(event.target.value)}
          onBlur={handleBlur}
          onKeyDown={handleInputKeyDown}
        />
        <button
          type="button"
          className={styles.trigger}
          aria-label={open ? "Fechar calendário" : `Abrir calendário: ${label}`}
          aria-haspopup="dialog"
          aria-expanded={open}
          disabled={disabled}
          onClick={() => (open ? closeCalendar() : openCalendar())}
        >
          <CalendarBlank size={18} aria-hidden="true" />
        </button>
      </div>

      {helperText ? (
        <p className={inputStyles.helperText} id={`${inputId}-helper`}>
          {helperText}
        </p>
      ) : null}
      <FormMessage message={shownError} id={shownError ? `${inputId}-error` : undefined} />

      {open ? (
        <>
          {sheet ? <div className={styles.backdrop} aria-hidden="true" onClick={() => closeCalendar()} /> : null}
          <div
            role="dialog"
            aria-modal="false"
            aria-labelledby={dialogLabelId}
            className={classNames(styles.popover, { [styles.sheet]: sheet })}
            style={sheet ? undefined : position}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.stopPropagation();
                closeCalendar();
              }
            }}
          >
            <p id={dialogLabelId} className={styles.srOnly}>
              Escolher data: {label}
            </p>
            <div className={styles.header}>
              <button
                type="button"
                className={styles.navButton}
                aria-label="Mês anterior"
                disabled={prevDisabled}
                onClick={() => setFocusedIso(addMonths(focusedIso, -1))}
              >
                <CaretLeft size={16} aria-hidden="true" />
              </button>
              <div className={styles.selects}>
                <select
                  aria-label="Mês"
                  className={styles.select}
                  value={view.monthIndex}
                  onChange={(event) => setFocusedIso(addMonths(focusedIso, Number(event.target.value) - view.monthIndex))}
                >
                  {MONTH_NAMES.map((month, index) => (
                    <option key={month} value={index}>
                      {month}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Ano"
                  className={styles.select}
                  value={view.year}
                  onChange={(event) => setFocusedIso(addMonths(focusedIso, (Number(event.target.value) - view.year) * 12))}
                >
                  {years.map((year) => (
                    <option key={year} value={year}>
                      {year}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                className={styles.navButton}
                aria-label="Próximo mês"
                disabled={nextDisabled}
                onClick={() => setFocusedIso(addMonths(focusedIso, 1))}
              >
                <CaretRight size={16} aria-hidden="true" />
              </button>
            </div>

            <div ref={gridRef} role="grid" aria-label={`${MONTH_NAMES[view.monthIndex]} de ${view.year}`} className={styles.grid} onKeyDown={handleGridKeyDown}>
              <div role="row" className={styles.weekdays}>
                {WEEKDAY_SHORT.map((day, index) => (
                  <span key={WEEKDAY_LONG[index]} role="columnheader" aria-label={WEEKDAY_LONG[index]} className={styles.weekday}>
                    {day}
                  </span>
                ))}
              </div>
              {Array.from({ length: 6 }, (_, week) => (
                <div role="row" key={week} className={styles.week}>
                  {cells.slice(week * 7, week * 7 + 7).map((cell) => {
                    const unavailable = isOutOfRange(cell.iso, min, max);
                    const selected = cell.iso === committed;
                    return (
                      <span role="gridcell" key={cell.iso} aria-selected={selected}>
                        <button
                          type="button"
                          data-iso={cell.iso}
                          tabIndex={cell.iso === focusedIso ? 0 : -1}
                          disabled={unavailable}
                          aria-label={`${longDateLabel(cell.iso)}${cell.iso === today ? " (hoje)" : ""}`}
                          aria-current={cell.iso === today ? "date" : undefined}
                          className={classNames(styles.day, {
                            [styles.outside]: !cell.inMonth,
                            [styles.selected]: selected,
                            [styles.today]: cell.iso === today,
                          })}
                          onClick={() => select(cell.iso)}
                        >
                          {cell.day}
                        </button>
                      </span>
                    );
                  })}
                </div>
              ))}
            </div>

            {(showToday && todayAllowed) || (clearable && committed) ? (
              <div className={styles.footer}>
                {clearable && committed ? (
                  <button
                    type="button"
                    className={styles.footerButton}
                    onClick={() => {
                      commit("");
                      closeCalendar();
                    }}
                  >
                    Limpar
                  </button>
                ) : (
                  <span />
                )}
                {showToday && todayAllowed ? (
                  <button type="button" className={classNames(styles.footerButton, styles.footerPrimary)} onClick={() => select(today)}>
                    Hoje
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
        </>
      ) : null}
    </div>
  );
}
