"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "@phosphor-icons/react";

import { PageContainer } from "@/components/layout/PageContainer/PageContainer";
import Button from "@/components/ui/Button/Button";
import Card from "@/components/ui/Card/Card";
import DataTable from "@/components/ui/DataTable/DataTable";
import type { DataTableColumn } from "@/components/ui/DataTable/DataTable.types";
import FilterBar from "@/components/ui/FilterDrawer/FilterBar";
import FilterCards from "@/components/ui/FilterCards/FilterCards";
import FilterDrawer from "@/components/ui/FilterDrawer/FilterDrawer";
import { useFilterDraft } from "@/components/ui/FilterDrawer/useFilterDraft";
import type { ActiveFilter } from "@/components/ui/ActiveFilterTags/ActiveFilterTags";
import Input from "@/components/ui/Input/Input";
import PageHeader from "@/components/ui/PageHeader/PageHeader";
import PageState from "@/components/ui/PageState/PageState";
import Select from "@/components/ui/Select/Select";
import StatusBadge from "@/components/ui/StatusBadge/StatusBadge";
import { PERMISSIONS } from "@/constants/enums/permissions";
import { useAuth } from "@/contexts/AuthContext";
import CategoriesDrawer from "@/features/help/admin/CategoriesDrawer";
import styles from "@/features/help/admin/admin.module.css";
import { KIND_LABEL, STATUS_COLOR, STATUS_LABEL, formatHelpDate } from "@/features/help/help-ui";
import { helpApi } from "@/services/api/help/help.api";
import type { HelpAdminArticleRow, HelpArticleStatus } from "@/services/api/help/help.types";

const ALL = "ALL";
interface Filters {
  categoryId?: string;
  search?: string;
}

export default function HelpAdminPage() {
  const router = useRouter();
  const { hasPermission } = useAuth();
  const canManage = hasPermission(PERMISSIONS.HELP_MANAGE);
  const [status, setStatus] = useState<HelpArticleStatus | undefined>();
  const [filters, setFilters] = useState<Filters>({});
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const drawer = useFilterDraft<Filters>(filters);

  const articles = useQuery({
    queryKey: ["help-admin-articles", filters],
    queryFn: async () => (await helpApi.admin.articles(filters)).data,
    enabled: canManage,
  });
  const categories = useQuery({ queryKey: ["help-admin-categories"], queryFn: async () => (await helpApi.admin.categories()).data, enabled: canManage });

  if (!canManage) {
    return (
      <PageContainer>
        <PageState type="forbidden" title="Sem permissão para gerenciar a documentação" description="Peça a permissão “Gerenciar a Central de Ajuda” ao administrador." />
      </PageContainer>
    );
  }

  const all = articles.data ?? [];
  const rows = status ? all.filter((row) => row.status === status) : all;
  const count = (value: HelpArticleStatus) => (articles.data ? all.filter((row) => row.status === value).length : undefined);
  const categoryName = (id?: string) => categories.data?.find((item) => item.id === id)?.title;
  const activeFilters: ActiveFilter[] = [
    filters.search && { key: "search", label: "Busca", value: filters.search, onRemove: () => setFilters({ ...filters, search: undefined }) },
    filters.categoryId && {
      key: "categoryId",
      label: "Categoria",
      value: categoryName(filters.categoryId) ?? "Categoria selecionada",
      onRemove: () => setFilters({ ...filters, categoryId: undefined }),
    },
  ].filter((item): item is ActiveFilter => Boolean(item));

  const columns: DataTableColumn<HelpAdminArticleRow>[] = [
    {
      key: "title",
      header: "Artigo",
      mobileRole: "title",
      render: (row) => (
        <span className={styles.categoryText}>
          <strong>{row.title}</strong>
          <small>/help/articles/{row.slug}</small>
        </span>
      ),
    },
    { key: "category", header: "Categoria", render: (row) => row.category.title },
    { key: "kind", header: "Tipo", hideOnMobile: true, render: (row) => KIND_LABEL[row.kind] },
    { key: "status", header: "Status", mobileRole: "status", render: (row) => <StatusBadge label={STATUS_LABEL[row.status]} color={STATUS_COLOR[row.status]} /> },
    {
      key: "updatedAt",
      header: "Atualizado",
      hideOnMobile: true,
      render: (row) => `${formatHelpDate(row.updatedAt)}${row.updatedByName ? ` · ${row.updatedByName}` : ""}`,
    },
  ];

  return (
    <PageContainer>
      <Link href="/help" className={styles.back}>
        <ArrowLeft size={16} aria-hidden="true" /> Central de Ajuda
      </Link>
      <PageHeader
        title="Gerenciar documentação"
        description="Crie, edite, publique e organize os artigos da Central de Ajuda. Só artigos publicados aparecem para os usuários."
        action={
          <>
            <Button variant="outline" text="Categorias" onClick={() => setCategoriesOpen(true)} />
            <Button text="Novo artigo" onClick={() => router.push("/help/admin/articles/new")} />
          </>
        }
      />

      <FilterCards
        label="Status dos artigos"
        value={status ?? ALL}
        onChange={(value) => setStatus(value === ALL || value === status ? undefined : (value as HelpArticleStatus))}
        items={[
          { value: ALL, label: "Todos", count: articles.data ? all.length : undefined, tone: "neutral" },
          { value: "PUBLISHED", label: "Publicados", count: count("PUBLISHED"), tone: "primary" },
          { value: "DRAFT", label: "Rascunhos", count: count("DRAFT"), tone: "alert" },
          { value: "ARCHIVED", label: "Arquivados", count: count("ARCHIVED"), tone: "neutral" },
        ]}
      />
      <FilterBar activeFilters={activeFilters} onClearAll={() => setFilters({})} onOpen={drawer.openDrawer} />

      {articles.isError ? (
        <PageState type="error" title="Não foi possível carregar os artigos" action={{ label: "Tentar novamente", onClick: () => void articles.refetch() }} />
      ) : (
        <Card title="Artigos" display="default">
          <DataTable<HelpAdminArticleRow>
            columns={columns}
            data={rows}
            getRowKey={(row) => row.id}
            isLoading={articles.isLoading}
            pagination
            emptyMessage={activeFilters.length || status ? "Nenhum artigo para os filtros aplicados." : "Nenhum artigo criado ainda."}
            onRowClick={(row) => router.push(`/help/admin/articles/${row.id}`)}
          />
        </Card>
      )}

      <FilterDrawer
        open={drawer.open}
        onClose={drawer.close}
        title="Filtrar artigos"
        onClear={() => drawer.setDraft({})}
        onApply={() => {
          setFilters({ ...drawer.draft, search: drawer.draft.search?.trim() || undefined });
          drawer.close();
        }}
      >
        <Input id="help-filter-search" label="Buscar por título ou conteúdo" value={drawer.draft.search ?? ""} onChange={(event) => drawer.patch({ search: event.target.value })} />
        <Select
          id="help-filter-category"
          label="Categoria"
          placeholder={null}
          options={[{ value: "", label: "Todas" }, ...(categories.data ?? []).map((item) => ({ value: item.id, label: item.title }))]}
          value={drawer.draft.categoryId ?? ""}
          onChange={(event) => drawer.patch({ categoryId: event.target.value || undefined })}
        />
      </FilterDrawer>

      <CategoriesDrawer open={categoriesOpen} onClose={() => setCategoriesOpen(false)} />
    </PageContainer>
  );
}
