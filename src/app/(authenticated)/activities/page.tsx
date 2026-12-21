"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { keepPreviousData, useQuery } from "@tanstack/react-query";

import Button from "@/components/ui/Button/Button";
import FilterCards, { type FilterCardTone } from "@/components/ui/FilterCards/FilterCards";
import { PageContainer } from "@/components/layout/PageContainer/PageContainer";
import PageHeader from "@/components/ui/PageHeader/PageHeader";
import PageState from "@/components/ui/PageState/PageState";
import Tabs from "@/components/ui/Tabs/Tabs";
import { useAuth } from "@/contexts/AuthContext";
import { PERMISSIONS } from "@/constants/enums/permissions";
import { ACTIVITY_SITUATION_OPTIONS } from "@/constants/enums/activities/activity-deadline-status.enum";
import { ImplementationWorkStatus } from "@/constants/enums/implementations/implementation-work-status.enum";
import ActivityCentralList from "@/features/activities/components/ActivityCentralList/ActivityCentralList";
import ActivityFilters, {
  type ActivityFilterKey,
} from "@/features/activities/components/ActivityFilters/ActivityFilters";
import { activitiesApi } from "@/services/api/activities/activities.api";
import type {
  ActivityAssigneeView,
  ActivityCentralFilters,
  ActivityScope,
  ActivitySituation,
} from "@/services/api/activities/activities.types";

const PAGE_SIZE = 20;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const SITUATIONS = ACTIVITY_SITUATION_OPTIONS.map((option) => option.value);
const STATUSES = Object.values(ImplementationWorkStatus) as string[];
const ID_KEYS = ["implementationId", "companyId", "unitId", "executorId", "supervisorId"] as const;
const ALL_SITUATIONS = "ANY";
const SITUATION_TONES: Record<ActivitySituation, FilterCardTone> = {
  OVERDUE: "danger",
  TODAY: "info",
  UPCOMING: "primary",
  BLOCKED: "alert",
};

/** Lê e valida os filtros da URL: valores desconhecidos são descartados. */
function readFilters(params: URLSearchParams): ActivityCentralFilters & { page: number } {
  const pick = (key: string, valid: (value: string) => boolean) => {
    const value = params.get(key)?.trim() ?? "";
    return value && valid(value) ? value : undefined;
  };
  const filters: ActivityCentralFilters & { page: number } = {
    assignee: params.get("assignee") === "MINE" ? "MINE" : "ALL",
    situation: pick("situation", (value) => SITUATIONS.includes(value as ActivitySituation)) as ActivitySituation | undefined,
    status: pick("status", (value) => STATUSES.includes(value)) as ImplementationWorkStatus | undefined,
    scope: (pick("scope", (value) => value === "linked" || value === "independent") as ActivityScope | undefined) ?? "all",
    from: pick("from", (value) => ISO_DATE.test(value)),
    to: pick("to", (value) => ISO_DATE.test(value)),
    search: pick("search", (value) => value.length <= 120),
    page: Math.max(1, Number.parseInt(params.get("page") ?? "1", 10) || 1),
  };
  for (const key of ID_KEYS) filters[key] = pick(key, (value) => UUID.test(value));
  if (filters.from && filters.to && filters.from > filters.to) filters.to = undefined;
  return filters;
}

function toSearch(filters: ActivityCentralFilters & { page?: number }) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value === undefined || value === "" || value === null) continue;
    if ((key === "assignee" && value === "ALL") || (key === "scope" && value === "all") || (key === "page" && value === 1)) continue;
    params.set(key, String(value));
  }
  return params.toString();
}

function withCount(label: string, count: number | undefined) {
  return count === undefined ? label : `${label} (${count})`;
}

function ActivitiesCentral() {
  const { hasPermission } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const canAccess = hasPermission(PERMISSIONS.ACTIVITIES);

  const current = useMemo(() => readFilters(new URLSearchParams(searchParams.toString())), [searchParams]);
  const { page, ...filters } = current;
  const [searchDraft, setSearchDraft] = useState(current.search ?? "");

  function navigate(next: ActivityCentralFilters & { page?: number }) {
    const query = toSearch(next);
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  function update(changes: Partial<ActivityCentralFilters>) {
    // Qualquer mudança de filtro volta para a primeira página.
    navigate({ ...filters, ...changes, page: 1 });
  }

  // Busca aplicada após uma pausa na digitação.
  useEffect(() => {
    const value = searchDraft.trim();
    if (value === (filters.search ?? "")) return;
    const timer = window.setTimeout(() => {
      navigate({ ...filters, search: value || undefined, page: 1 });
    }, 400);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reage somente ao texto digitado
  }, [searchDraft]);

  const catalogQuery = useQuery({
    queryKey: ["activities-catalog"],
    queryFn: () => activitiesApi.centralCatalog(),
    enabled: canAccess,
  });
  const summaryQuery = useQuery({
    queryKey: ["activities-summary", filters],
    queryFn: () => activitiesApi.summary(filters),
    enabled: canAccess,
    placeholderData: keepPreviousData,
  });
  const listQuery = useQuery({
    queryKey: ["activities", "central", { ...filters, page }],
    queryFn: () => activitiesApi.findAll({ ...filters, page, pageSize: PAGE_SIZE }),
    enabled: canAccess,
    placeholderData: keepPreviousData,
  });

  // Página além do fim (ex.: depois de concluir a última atividade de um filtro).
  const totalPages = listQuery.data?.data.totalPages;
  useEffect(() => {
    if (totalPages !== undefined && totalPages > 0 && page > totalPages) {
      navigate({ ...filters, page: totalPages });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- corrige apenas a página
  }, [totalPages, page]);

  if (!canAccess) {
    return (
      <PageContainer>
        <PageState
          type="forbidden"
          title="Sem permissão para atividades"
          description="Esta área é restrita a usuários com acesso ao módulo de atividades."
        />
      </PageContainer>
    );
  }

  const summary = summaryQuery.data?.data;
  const pageData = listQuery.data?.data;
  const hasActiveFilters = Boolean(
    filters.implementationId || filters.companyId || filters.unitId || filters.executorId ||
      filters.supervisorId || filters.status || filters.from || filters.to || filters.search ||
      filters.scope !== "all" || filters.situation || filters.assignee === "MINE",
  );
  const returnQuery = toSearch({ ...filters, page });

  function changeFilter(key: ActivityFilterKey, value: string) {
    const changes: Partial<ActivityCentralFilters> = { [key]: value || undefined };
    // Unidade e implantação dependem do cliente; implantação depende da unidade.
    if (key === "companyId") Object.assign(changes, { unitId: undefined, implementationId: undefined });
    if (key === "unitId") changes.implementationId = undefined;
    if (key === "scope") changes.scope = (value || "all") as ActivityScope;
    update(changes);
  }

  function clearFilters() {
    setSearchDraft("");
    navigate({ assignee: "ALL", scope: "all" });
  }

  return (
    <PageContainer>
      <PageHeader
        title="Central de Atividades"
        description="Atividades de todas as implantações e independentes, com prazos, responsáveis e bloqueios."
        action={
          <div style={{ display: "flex", gap: ".5rem" }}>
            <Button
              variant="outline"
              text="Atualizar"
              loading={listQuery.isFetching || summaryQuery.isFetching}
              textLoading="Atualizando..."
              onClick={() => {
                void listQuery.refetch();
                void summaryQuery.refetch();
              }}
            />
            {hasPermission(PERMISSIONS.ACTIVITIES_CREATE) ? (
              <Button text="Nova atividade" onClick={() => router.push("/activities/new")} />
            ) : null}
          </div>
        }
      />

      <Tabs
        value={filters.assignee ?? "ALL"}
        onChange={(value) => update({ assignee: value as ActivityAssigneeView })}
        items={[
          { value: "ALL", label: withCount("Todas as atividades", summary?.assignee.ALL) },
          { value: "MINE", label: withCount("Minhas atividades", summary?.assignee.MINE) },
        ]}
      />

      {/*
        Situação como cards totalizadores. As contagens vêm do mesmo /summary
        (facetado: todos os filtros, exceto a própria situação), então o número
        de cada card é o total que a listagem devolve ao selecioná-lo. As
        situações não são exclusivas: "Todas" não é a soma dos demais.
      */}
      <FilterCards
        label="Situação das atividades"
        value={filters.situation ?? ALL_SITUATIONS}
        onChange={(value) =>
          // Clicar no card ativo volta para todas as situações.
          update({
            situation:
              value === ALL_SITUATIONS || value === filters.situation
                ? undefined
                : (value as ActivitySituation),
          })
        }
        items={[
          { value: ALL_SITUATIONS, label: "Todas", count: summary?.situation.ALL, tone: "neutral" },
          ...ACTIVITY_SITUATION_OPTIONS.map((option) => ({
            value: option.value,
            label: option.label,
            count: summary?.situation[option.value],
            tone: SITUATION_TONES[option.value],
          })),
        ]}
      />

      <ActivityFilters
        filters={filters}
        searchDraft={searchDraft}
        catalog={catalogQuery.data?.data}
        summary={summary}
        hasActiveFilters={hasActiveFilters}
        onChange={changeFilter}
        onSearchDraftChange={setSearchDraft}
        onClear={clearFilters}
      />

      {listQuery.isError ? (
        <PageState
          type="error"
          title="Não foi possível carregar as atividades"
          description="Os filtros foram mantidos. Tente novamente."
          action={{ label: "Tentar novamente", onClick: () => listQuery.refetch() }}
        />
      ) : (
        <ActivityCentralList
          items={pageData?.items ?? []}
          isLoading={listQuery.isLoading}
          isFetching={listQuery.isFetching && !listQuery.isLoading}
          page={pageData?.page ?? page}
          total={pageData?.total ?? 0}
          totalPages={pageData?.totalPages ?? 0}
          emptyMessage={
            hasActiveFilters
              ? "Nenhuma atividade encontrada para esses filtros."
              : "Nenhuma atividade cadastrada."
          }
          returnQuery={returnQuery}
          onPageChange={(nextPage) => navigate({ ...filters, page: nextPage })}
          onOpen={(item) =>
            router.push(
              returnQuery
                ? `/activities/${item.id}?back=${encodeURIComponent(returnQuery)}`
                : `/activities/${item.id}`,
            )
          }
        />
      )}
    </PageContainer>
  );
}

export default function ActivitiesPage() {
  // useSearchParams exige um limite de Suspense para o build de produção.
  return (
    <Suspense
      fallback={
        <PageContainer>
          <PageState type="loading" title="Carregando atividades" />
        </PageContainer>
      }
    >
      <ActivitiesCentral />
    </Suspense>
  );
}
