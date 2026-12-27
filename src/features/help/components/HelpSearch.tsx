"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";

import Input from "@/components/ui/Input/Input";
import { helpApi } from "@/services/api/help/help.api";
import { KIND_LABEL } from "../help-ui";
import styles from "../help.module.css";

const DEBOUNCE_MS = 250;

/**
 * Busca da Central de Ajuda: resultados enquanto digita (título, descrição,
 * conteúdo e palavras-chave, ranqueados no servidor). Setas + Enter navegam.
 */
export default function HelpSearch({ initialQuery = "", autoFocus = false }: { initialQuery?: string; autoFocus?: boolean }) {
  const router = useRouter();
  const listId = useId();
  const [value, setValue] = useState(initialQuery);
  const [query, setQuery] = useState(initialQuery.trim());
  const [open, setOpen] = useState(Boolean(initialQuery));
  const [active, setActive] = useState(-1);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(value.trim());
      setActive(-1);
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [value]);

  useEffect(() => {
    function onPointerDown(event: PointerEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, []);

  const search = useQuery({
    queryKey: ["help-search", query],
    queryFn: async ({ signal }) => (await helpApi.search(query, signal)).data.results,
    enabled: query.length >= 2,
    staleTime: 60_000,
  });
  const results = search.data ?? [];
  const showPanel = open && query.length >= 2;

  return (
    <div className={styles.search} ref={wrapperRef}>
      <Input
        label="Pesquisar na Central de Ajuda"
        type="search"
        placeholder="Ex.: Como abrir um chamado?"
        value={value}
        autoFocus={autoFocus}
        autoComplete="off"
        role="combobox"
        aria-expanded={showPanel}
        aria-controls={listId}
        aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
        onFocus={() => setOpen(true)}
        onChange={(event) => {
          setValue(event.target.value);
          setOpen(true);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") setOpen(false);
          if (!results.length) return;
          if (event.key === "ArrowDown") {
            event.preventDefault();
            setActive((current) => (current + 1) % results.length);
          } else if (event.key === "ArrowUp") {
            event.preventDefault();
            setActive((current) => (current <= 0 ? results.length - 1 : current - 1));
          } else if (event.key === "Enter") {
            event.preventDefault();
            const target = results[Math.max(active, 0)];
            if (target) router.push(`/help/articles/${target.slug}`);
          }
        }}
        helperText={search.isFetching && query.length >= 2 ? "Buscando…" : undefined}
      />
      {showPanel ? (
        <ul id={listId} className={styles.searchResults} role="listbox" aria-label="Resultados da busca">
          {search.isError ? (
            <li className={styles.searchEmpty}>Não foi possível buscar agora. Tente novamente.</li>
          ) : !search.isFetching && !results.length ? (
            <li className={styles.searchEmpty}>
              Nenhum artigo encontrado para “{query}”. Tente outras palavras, como o nome do módulo.
            </li>
          ) : (
            results.map((result, index) => (
              <li key={result.id} id={`${listId}-${index}`} role="option" aria-selected={index === active}>
                <Link
                  href={`/help/articles/${result.slug}`}
                  className={`${styles.resultLink} ${index === active ? styles.resultActive : ""}`}
                  onClick={() => setOpen(false)}
                >
                  <strong>{result.title}</strong>
                  <small>
                    {result.category.title} · {KIND_LABEL[result.kind]} — {result.summary}
                  </small>
                </Link>
              </li>
            ))
          )}
        </ul>
      ) : null}
    </div>
  );
}
