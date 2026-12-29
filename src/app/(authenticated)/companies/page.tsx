"use client";

import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import Button from "@/components/ui/Button/Button";
import { PageContainer } from "@/components/layout/PageContainer/PageContainer";
import PageHeader from "@/components/ui/PageHeader/PageHeader";
import ContextHelp from "@/features/help/components/ContextHelp";

import CompanyDrawer from "@/features/companies/components/CompanyDrawer/CompanyDrawer";
import CompanyList from "@/features/companies/components/CompanyList/CompanyList";

import { useToast } from "@/contexts/ToastContext";
import { useDrawer } from "@/hooks/useDrawer";

import { companiesApi } from "@/services/api/companies/companies.api";
import { ApiError } from "@/services/api/api-client";
import { describeApiError } from "@/services/api/error-messages";

import type { CompanyFormData } from "@/features/companies/schemas/company-form.schema";

const COMPANIES_QUERY_KEY = ["companies"] as const;

export default function CompaniesPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { openDrawer, closeDrawer } = useDrawer();

  const companiesQuery = useQuery({
    queryKey: COMPANIES_QUERY_KEY,
    queryFn: async () => (await companiesApi.findAll()).data,
  });
  const loadError = companiesQuery.error;

  useEffect(() => {
    if (!loadError) return;
    const message =
      loadError instanceof ApiError
        ? describeApiError(loadError)
        : "Não foi possível carregar as empresas.";

    toast.error(message, {
      title: "Erro ao carregar empresas",
    });
  }, [loadError, toast]);

  async function handleCreateCompany(data: CompanyFormData) {
    try {
      await companiesApi.create(data);

      closeDrawer();

      toast.success("A empresa foi cadastrada com sucesso.", {
        title: "Empresa cadastrada!",
      });

      await queryClient.invalidateQueries({ queryKey: COMPANIES_QUERY_KEY });
    } catch (err) {
      const message =
        err instanceof ApiError
          ? describeApiError(err)
          : "Não foi possível cadastrar a empresa. Tente novamente.";

      toast.error(message, {
        title: "Erro ao cadastrar empresa",
      });

      throw err;
    }
  }

  function handleOpenCreateDrawer() {
    openDrawer(
      <CompanyDrawer
        open
        onClose={closeDrawer}
        onSubmit={handleCreateCompany}
        mode="create"
      />,
    );
  }

  return (
    <PageContainer>
      <PageHeader
        title="Empresas"
        help={<ContextHelp context="companies" />}
        description="Gerencie as empresas e seus relacionamentos comerciais."
        action={<Button text="Nova empresa" onClick={handleOpenCreateDrawer} />}
      />

      <CompanyList companies={companiesQuery.data ?? []} isLoading={companiesQuery.isPending} />
    </PageContainer>
  );
}
