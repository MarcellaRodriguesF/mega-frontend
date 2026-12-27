"use client";

import { useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

import { dailyReportsApi } from "@/services/api/daily-reports/daily-reports.api";

/**
 * Foto protegida: baixada com a sessão (renovação automática do token) e
 * exibida por URL local. O cache do TanStack evita baixar de novo a mesma foto.
 */
export default function AuthedImage({ reportId, photoId, alt, className }: { reportId: string; photoId: string; alt: string; className?: string }) {
  const query = useQuery({
    queryKey: ["daily-report-photo", reportId, photoId],
    queryFn: async () => (await dailyReportsApi.photoBlob(reportId, photoId)).blob,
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
