"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { keepPreviousData, useQuery } from "@tanstack/react-query";

import Button from "@/components/ui/Button/Button";
import { PageContainer } from "@/components/layout/PageContainer/PageContainer";
import PageHeader from "@/components/ui/PageHeader/PageHeader";
import PageState from "@/components/ui/PageState/PageState";
import { useAuth } from "@/contexts/AuthContext";
import { PERMISSIONS } from "@/constants/enums/permissions";
import ImplementationFilters from "@/features/implementations/components/ImplementationFilters/ImplementationFilters";
import ImplementationList from "@/features/implementations/components/ImplementationList/ImplementationList";
import { ImplementationStatus } from "@/constants/enums/implementations/implementation-status.enum";
import { implementationsApi } from "@/services/api/implementations/implementations.api";
import type { ImplementationDeadlineFilter } from "@/services/api/implementations/implementations.types";

export default function ImplementationsPage() {
  const { hasPermission } = useAuth();
  const router = useRouter();
  const [page, setPage] = useState(1);
  const [companyId, setCompanyId] = useState("");
  const [unitId, setUnitId] = useState("");
  const [status, setStatus] = useState<"" | ImplementationStatus>("");
  const [responsibleId, setResponsibleId] = useState("");
  const [deadline, setDeadline] = useState<"" | ImplementationDeadlineFilter>("");
  const canAccess = hasPermission(PERMISSIONS.IMPLEMENTATIONS);

  const unitsQuery = useQuery({
    queryKey: ["implementation-units"],
    queryFn: () => implementationsApi.listUnits(),
    enabled: canAccess,
  });

  const responsiblesQuery = useQuery({
    queryKey: ["implementation-responsibles"],
    queryFn: () => implementationsApi.listResponsibles(),
    enabled: canAccess,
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
    enabled: canAccess,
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

  const visibleUnits = units
    .filter((unit) => !companyId || unit.company.id === companyId)
    .map((unit) => ({
      id: unit.id,
      label: companyId ? unit.name : `${unit.company.tradeName} · ${unit.name}`,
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

  function changeCompany(nextCompanyId: string) {
    setCompanyId(nextCompanyId);
    setUnitId("");
    setPage(1);
  }

  const pageData = implementationsQuery.data?.data;

  return (
    <PageContainer>
      <PageHeader
        title="Implantações"
        description="Processos de implantação. Template, cliente e unidade são opcionais."
        action={<div style={{ display: "flex", gap: ".5rem" }}><Button variant="outline" text="Painel" onClick={() => router.push("/implementations/dashboard")} />{hasPermission(PERMISSIONS.IMPLEMENTATIONS_CREATE) ? <Button text="Nova implantação" onClick={() => router.push("/implementations/new")} /> : null}</div>}
      />

      <ImplementationFilters
        companyId={companyId}
        unitId={unitId}
        status={status}
        responsibleId={responsibleId}
        deadline={deadline}
        companies={companies}
        units={visibleUnits}
        responsibles={responsibles}
        onCompanyChange={changeCompany}
        onUnitChange={(value) => {
          setUnitId(value);
          setPage(1);
        }}
        onStatusChange={(value) => {
          setStatus(value as "" | ImplementationStatus);
          setPage(1);
        }}
        onResponsibleChange={(value) => {
          setResponsibleId(value);
          setPage(1);
        }}
        onDeadlineChange={(value) => {
          setDeadline(value as "" | ImplementationDeadlineFilter);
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
    </PageContainer>
  );
}
