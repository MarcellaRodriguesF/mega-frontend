"use client";

import { useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

interface AuthedImageProps {
  /** Chave de cache (TanStack Query) que identifica a imagem. */
  cacheKey: readonly unknown[];
  /** Baixa a imagem com a sessão (renovação automática do token). */
  load: () => Promise<{ blob: Blob }>;
  alt: string;
  className?: string;
}

/**
 * Imagem protegida por sessão: baixada pela API e exibida por URL local.
 * O cache evita baixar de novo a mesma imagem. Usada nas fotos do Diário de
 * Obra e nas capturas da Central de Ajuda.
 */
export default function AuthedImage({ cacheKey, load, alt, className }: AuthedImageProps) {
  const query = useQuery({
    queryKey: ["authed-image", ...cacheKey],
    queryFn: async () => (await load()).blob,
    staleTime: Infinity,
    gcTime: 10 * 60 * 1000,
  });
  const url = useMemo(() => (query.data ? URL.createObjectURL(query.data) : null), [query.data]);
  useEffect(() => () => {
    if (url) URL.revokeObjectURL(url);
  }, [url]);

  if (query.isError) return <span role="img" aria-label="Imagem indisponível">Imagem indisponível</span>;
  if (!url) return <span aria-busy="true" />;
  // eslint-disable-next-line @next/next/no-img-element -- imagem local (blob) protegida por sessão
  return <img src={url} alt={alt} className={className} loading="lazy" decoding="async" />;
}
