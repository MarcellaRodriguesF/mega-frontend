"use client";

import { useMemo } from "react";
import { useInfiniteQuery, type QueryKey } from "@tanstack/react-query";

export const HISTORY_PAGE_SIZE = 10;

interface HistoryPage<T> {
  items: T[];
  total: number;
  page: number;
  totalPages: number;
}

/**
 * Histórico paginado com "Ver mais": carrega 10 eventos por vez usando a
 * paginação já existente da API (page/pageSize), sem trazer tudo de uma vez.
 * Eventos repetidos entre páginas (ex.: um evento novo deslocou o offset) são
 * descartados pelo `id`, preservando a ordem do servidor (mais recente primeiro).
 */
export function useInfiniteHistory<T extends { id: string }>({
  queryKey,
  fetchPage,
  enabled = true,
  pageSize = HISTORY_PAGE_SIZE,
}: {
  queryKey: QueryKey;
  fetchPage: (page: number, pageSize: number) => Promise<HistoryPage<T>>;
  enabled?: boolean;
  pageSize?: number;
}) {
  const query = useInfiniteQuery({
    queryKey: [...queryKey, "timeline", pageSize],
    queryFn: ({ pageParam }) => fetchPage(pageParam, pageSize),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
    enabled,
  });

  const items = useMemo(() => {
    const seen = new Set<string>();
    const result: T[] = [];
    for (const page of query.data?.pages ?? []) {
      for (const item of page.items) {
        if (seen.has(item.id)) continue;
        seen.add(item.id);
        result.push(item);
      }
    }
    return result;
  }, [query.data]);

  const pages = query.data?.pages;
  return {
    items,
    total: pages?.length ? pages[pages.length - 1].total : undefined,
    hasMore: Boolean(query.hasNextPage),
    loadMore: () => void query.fetchNextPage(),
    loadingMore: query.isFetchingNextPage,
    isLoading: query.isLoading,
    isError: query.isError,
    retry: () => void query.refetch(),
  };
}
