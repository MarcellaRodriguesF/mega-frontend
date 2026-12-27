"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { ApiError } from "@/services/api/api-client";
import { companiesApi } from "@/services/api/companies/companies.api";
import type { CnpjLookupResult } from "@/services/api/companies/companies.types";
import { hasCnpjShape, isValidCnpj, unformatCnpj } from "@/utils/format-cnpj";

export type CnpjLookupStatus = "idle" | "invalid" | "loading" | "found" | "not_found" | "error" | "rate_limited";

export const CNPJ_LOOKUP_DEBOUNCE_MS = 600;

interface UseCnpjLookupOptions {
  value: string | null | undefined;
  /** CNPJ já gravado: não é consultado de novo ao abrir a edição. */
  skipCnpj?: string | null;
  disabled?: boolean;
  onFound: (result: CnpjLookupResult) => void;
}

/**
 * Consulta automática do CNPJ: espera a digitação terminar (debounce), só
 * consulta CNPJ completo e válido, não repete o mesmo CNPJ e cancela a
 * consulta anterior se o valor mudar. A consulta nunca grava o cliente.
 */
export function useCnpjLookup({ value, skipCnpj, disabled = false, onFound }: UseCnpjLookupOptions) {
  const [status, setStatus] = useState<CnpjLookupStatus>("idle");
  const [result, setResult] = useState<CnpjLookupResult | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const lastQueried = useRef(unformatCnpj(skipCnpj));
  const controller = useRef<AbortController | null>(null);
  const onFoundRef = useRef(onFound);
  const clean = unformatCnpj(value);

  useEffect(() => {
    onFoundRef.current = onFound;
  });

  const run = useCallback(async (cnpj: string) => {
    controller.current?.abort();
    const current = new AbortController();
    controller.current = current;
    lastQueried.current = cnpj;
    setStatus("loading");
    setMessage(null);
    try {
      const response = await companiesApi.lookupCnpj(cnpj, current.signal);
      if (current.signal.aborted) return;
      setResult(response.data);
      setStatus("found");
      onFoundRef.current(response.data);
    } catch (error) {
      if (current.signal.aborted || (error instanceof DOMException && error.name === "AbortError")) return;
      setResult(null);
      if (error instanceof ApiError && error.status === 404) setStatus("not_found");
      else if (error instanceof ApiError && error.status === 429) {
        setStatus("rate_limited");
        setMessage(error.message);
      } else if (error instanceof ApiError && error.status === 422) setStatus("invalid");
      else setStatus("error");
    }
  }, []);

  useEffect(() => {
    if (disabled) return;
    // Incompleto ou apagado: volta ao estado inicial e cancela o que estiver em curso.
    if (!hasCnpjShape(clean)) {
      controller.current?.abort();
      const reset = setTimeout(() => {
        setStatus("idle");
        setResult(null);
        // Ao completar de novo, consulta outra vez (o backend responde do cache).
        lastQueried.current = "";
      }, 0);
      return () => clearTimeout(reset);
    }
    if (!isValidCnpj(clean)) {
      const invalid = setTimeout(() => setStatus("invalid"), 0);
      return () => clearTimeout(invalid);
    }
    if (clean === lastQueried.current) return;
    const timer = setTimeout(() => void run(clean), CNPJ_LOOKUP_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [clean, disabled, run]);

  useEffect(() => () => controller.current?.abort(), []);

  const retry = useCallback(() => {
    if (isValidCnpj(clean)) void run(clean);
  }, [clean, run]);

  return { status, result, message, retry };
}

/** Texto discreto sob o campo de CNPJ para cada estado. */
export function cnpjLookupHelper(status: CnpjLookupStatus, message: string | null): { text?: string; type: "info" | "error" | "success" } {
  switch (status) {
    case "loading":
      return { text: "Consultando dados do CNPJ...", type: "info" };
    case "found":
      return { text: "Dados da empresa encontrados. Revise as informações antes de salvar.", type: "success" };
    case "not_found":
      return { text: "Não encontramos dados para este CNPJ. Você pode continuar o cadastro manualmente.", type: "info" };
    case "error":
      return { text: "Não foi possível consultar o CNPJ neste momento. Tente novamente ou preencha os dados manualmente.", type: "error" };
    case "rate_limited":
      return { text: message ?? "Muitas consultas em pouco tempo. Aguarde e tente novamente.", type: "error" };
    case "invalid":
      return { text: "CNPJ inválido. Confira os dígitos verificadores.", type: "error" };
    default:
      return { text: "Informe o CNPJ para buscar os dados da empresa automaticamente.", type: "info" };
  }
}
