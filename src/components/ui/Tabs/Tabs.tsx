"use client";

import type { KeyboardEvent } from "react";

import styles from "./Tabs.module.css";

export interface TabItem {
  value: string;
  label: string;
  disabled?: boolean;
}

interface TabsProps {
  items: TabItem[];
  value: string;
  onChange: (value: string) => void;
  className?: string;
}

export default function Tabs({ items, value, onChange, className }: TabsProps) {
  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const enabled = items.filter((item) => !item.disabled);
    if (enabled.length === 0) return;

    const currentIndex = enabled.findIndex((item) => item.value === value);
    let nextIndex: number | null = null;

    if (event.key === "ArrowRight") {
      nextIndex = (currentIndex + 1) % enabled.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (currentIndex - 1 + enabled.length) % enabled.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = enabled.length - 1;
    }

    if (nextIndex === null) return;

    event.preventDefault();
    const next = enabled[nextIndex];
    onChange(next.value);
    event.currentTarget
      .querySelector<HTMLButtonElement>(`[data-tab-value="${CSS.escape(next.value)}"]`)
      ?.focus();
  }

  const hasActive = items.some((item) => item.value === value && !item.disabled);
  const fallbackValue = items.find((item) => !item.disabled)?.value;

  return (
    <div
      className={[styles.tabs, className].filter(Boolean).join(" ")}
      role="tablist"
      onKeyDown={handleKeyDown}
    >
      {items.map((item) => {
        const isActive = value === item.value;

        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            id={`tab-${item.value}`}
            aria-selected={isActive}
            tabIndex={
              isActive || (!hasActive && item.value === fallbackValue) ? 0 : -1
            }
            data-tab-value={item.value}
            aria-controls={`panel-${item.value}`}
            disabled={item.disabled}
            className={`${styles.tab} ${isActive ? styles.active : ""}`}
            onClick={() => onChange(item.value)}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
