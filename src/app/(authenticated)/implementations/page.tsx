"use client";

import { Suspense, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { keepPreviousData, useQuery } from "@tanstack/react-query";

import Button from "@/components/ui/Button/Button";
import { PageContainer } from "@/components/layout/PageContainer/PageContainer";
import PageHeader from "@/components/ui/PageHeader/PageHeader";
import ContextHelp from "@/features/help/components/ContextHelp";
import PageState from "@/components/ui/PageState/PageState";
import Tabs from "@/components/ui/Tabs/Tabs";
import { useAuth } from "@/contexts/AuthContext";
import { PERMISSIONS } from "@/constants/enums/permissions";
import ImplementationDashboard from "@/features/implementations/components/ImplementationDashboard/ImplementationDashboard";
import ImplementationFilters, {
  EMPTY_IMPLEMENTATION_FILTERS,
  type ImplementationListFilters,
} from "@/features/implementations/components/ImplementationFilters/ImplementationFilters";
import ImplementationList from "@/features/implementations/components/ImplementationList/ImplementationList";
import { implementationsApi } from "@/services/api/implementations/implementations.api";

import styles from "./page.module.css";

const VIEW_TABS = [
  { value: "lista", label: "Lista" },
  { value: "painel", label: "Painel" },
];

export default function ImplementationsPage() {
  // useSearchParams (aba na URL) exige limite de Suspense no build de produção.
  return (
    <Suspense
      fallback={
        <PageContainer>
          <PageState type="loading" title="Carregando implantações" />
        </PageContainer>
      }
    >
      <ImplementationsView />
    </Suspense>
  );
}

function ImplementationsView() {
  const { hasPermission } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  // Lista e Painel na mesma página (padrão da Central de Chamados); a aba
  // fica na URL para links diretos e para o botão Voltar.
  const view = searchParams.get("tab") === "painel" ? "painel" : "lista";
  function changeView(next: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (next === "painel") params.set("tab", "painel");
    else params.delete("tab");
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }
  const [page, setPage] = useState(1);
  // ?deadline= abre a lista já filtrada (links do Dashboard e dos Relatórios).
  const [filters, setFilters] = useState<ImplementationListFilters>(() => {
    const deadline = searchParams.get("deadline");
    const valid = ["OVERDUE", "ON_TIME", "NO_FORECAST", "COMPLETED"].includes(deadline ?? "");
    return valid
      ? { ...EMPTY_IMPLEMENTATION_FILTERS, deadline: deadline as ImplementationListFilters["deadline"] }
      : EMPTY_IMPLEMENTATION_FILTERS;
  });
  const { companyId, unitId, status, responsibleId, deadline } = filters;
  const canAccess = hasPermission(PERMISSIONS.IMPLEMENTATIONS);

  const unitsQuery = useQuery({
    queryKey: ["implementation-units"],
    queryFn: () => implementationsApi.listUnits(),
    enabled: canAccess && view === "lista",
  });

  const responsiblesQuery = useQuery({
    queryKey: ["implementation-responsibles"],
    queryFn: () => implementationsApi.listResponsibles(),
    enabled: canAccess && view === "lista",
  });

  const implementationsQuery = useQuery({
    queryKey: ["implementations", { page, companyId, unitId, status, responsibleId, deadline }],
    queryFn: () =>
      implementationsApi.findAll({
        page,
        pageSize: 20,
        companyId: companyId || undefined,
        unitId: unitId || undefined,
        status: status || undefined,
        responsibleId: responsibleId || undefined,
        deadline: deadline || undefined,
        // As atividades da página vêm na mesma resposta: expandir uma linha não gera nova requisição.
        includeActivities: true,
      }),
    enabled: canAccess && view === "lista",
    placeholderData: keepPreviousData,
  });

  const responsibles = (responsiblesQuery.data?.data ?? []).map((responsible) => ({
    id: responsible.id,
    label: responsible.name,
  }));

  const units = useMemo(
    () => unitsQuery.data?.data ?? [],
    [unitsQuery.data?.data],
  );
  const companies = useMemo(() => {
    const byId = new Map<string, string>();

    for (const unit of units) {
      byId.set(unit.company.id, unit.company.tradeName);
    }

    return [...byId.entries()]
      .map(([id, label]) => ({ id, label }))
      .sort((left, right) => left.label.localeCompare(right.label, "pt-BR"));
  }, [units]);

  const unitOptions = units.map((unit) => ({
    id: unit.id,
    name: unit.name,
    companyId: unit.company.id,
    companyName: unit.company.tradeName,
  }));

  if (!canAccess) {
    return (
      <PageContainer>
        <PageState
          type="forbidden"
          title="Sem permissão para implantações"
          description="Esta área é restrita a usuários com acesso ao módulo de implantações."
        />
      </PageContainer>
    );
  }

  const pageData = implementationsQuery.data?.data;

  return (
    <PageContainer>
      <PageHeader
        title="Implantações"
        help={<ContextHelp context="implementations" />}
        description="Processos de implantação. Template, cliente e unidade são opcionais."
        action={
          hasPermission(PERMISSIONS.IMPLEMENTATIONS_CREATE) ? (
            <Button text="Nova implantação" onClick={() => router.push("/implementations/new")} />
          ) : undefined
        }
      />

      <Tabs items={VIEW_TABS} value={view} onChange={changeView} />

      {view === "painel" ? (
        <div role="tabpanel" id="panel-painel" aria-labelledby="tab-painel">
          <ImplementationDashboard />
        </div>
      ) : (
        <div role="tabpanel" id="panel-lista" aria-labelledby="tab-lista" className={styles.panel}>
          <ImplementationFilters
            filters={filters}
            companies={companies}
            units={unitOptions}
            responsibles={responsibles}
            onApply={(next) => {
              setFilters(next);
              setPage(1);
            }}
          />
    
          {implementationsQuery.isError ? (
            <PageState
              type="error"
              title="Não foi possível carregar as implantações"
              action={{
                label: "Tentar novamente",
                onClick: () => implementationsQuery.refetch(),
              }}
            />
          ) : (
            <ImplementationList
              items={pageData?.items ?? []}
              isLoading={implementationsQuery.isLoading}
              page={pageData?.page ?? page}
              total={pageData?.total ?? 0}
              totalPages={pageData?.totalPages ?? 0}
              onPageChange={setPage}
            />
          )}
        </div>
      )}
    </PageContainer>
  );
}
