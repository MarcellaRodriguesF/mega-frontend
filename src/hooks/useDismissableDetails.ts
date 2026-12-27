"use client";

import { useCallback, useRef } from "react";

/**
 * Menus de ações feitos com <details>: fecha ao clicar fora, ao pressionar Esc
 * (devolvendo o foco ao botão) e ao escolher um item. Sem isso o menu fica
 * aberto até um novo clique no próprio botão.
 *
 * Devolve um callback ref: funciona mesmo quando o menu só aparece depois do
 * primeiro render.
 */
export function useDismissableDetails() {
  const cleanupRef = useRef<(() => void) | null>(null);

  return useCallback((details: HTMLDetailsElement | null) => {
    cleanupRef.current?.();
    cleanupRef.current = null;
    if (!details) return;

    function close(focusSummary = false) {
      if (!details?.open) return;
      details.open = false;
      if (focusSummary) details.querySelector("summary")?.focus();
    }

    function onPointerDown(event: PointerEvent) {
      if (details && !details.contains(event.target as Node)) close();
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && details?.open) {
        event.preventDefault();
        close(true);
      }
    }

    function onClick(event: MouseEvent) {
      const target = event.target as HTMLElement;
      if (target.closest("summary")) return;
      if (target.closest("a, button")) close();
    }

    document.addEventListener("pointerdown", onPointerDown);
    details.addEventListener("keydown", onKeyDown);
    details.addEventListener("click", onClick);
    cleanupRef.current = () => {
      document.removeEventListener("pointerdown", onPointerDown);
      details.removeEventListener("keydown", onKeyDown);
      details.removeEventListener("click", onClick);
    };
  }, []);
}
