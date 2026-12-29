"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { PageContainer } from "@/components/layout/PageContainer/PageContainer";
import { formatPeriod, type ActiveFilter } from "@/components/ui/ActiveFilterTags/ActiveFilterTags";
import Button from "@/components/ui/Button/Button";
import Card from "@/components/ui/Card/Card";
import DataTable from "@/components/ui/DataTable/DataTable";
import type { DataTableColumn } from "@/components/ui/DataTable/DataTable.types";
import DatePicker from "@/components/ui/DatePicker/DatePicker";
import FilterBar from "@/components/ui/FilterDrawer/FilterBar";
import FilterDrawer, { FilterDrawerGroup } from "@/components/ui/FilterDrawer/FilterDrawer";
import { useFilterDraft } from "@/components/ui/FilterDrawer/useFilterDraft";
import PageHeader from "@/components/ui/PageHeader/PageHeader";
import PageState from "@/components/ui/PageState/PageState";
import Select from "@/components/ui/Select/Select";
import { PERMISSIONS } from "@/constants/enums/permissions";
import { useAuth } from "@/contexts/AuthContext";
import AuditLogDetailDrawer from "@/features/audit/components/AuditLogDetailDrawer";
import styles from "@/features/audit/components/AuditLog.module.css";
import {
  AUDIT_ACTIONS_BY_ENTITY,
  AUDIT_ENTITY_LABEL,
  auditActionLabel,
  auditRecordLabel,
  formatAuditDateTime,
} from "@/features/audit/audit-labels";
import { ApiError } from "@/services/api/api-client";
import { accessProfilesApi } from "@/services/api/access-profiles/access-profiles.api";
import { auditLogsApi, auditLogsKeys } from "@/services/api/audit-logs/audit-logs.api";
import type { AuditEntityType, AuditLogItem, AuditLogQuery } from "@/services/api/audit-logs/audit-logs.types";
import { usersApi } from "@/services/api/users/users.api";

const PAGE_SIZE = 25;
type Filters = Pick<AuditLogQuery, "entityType" | "action" | "actorUserId" | "from" | "to">;
const ENTITY_TYPES = Object.keys(AUDIT_ENTITY_LABEL) as AuditEntityType[];

/** Trilha de auditoria administrativa (somente leitura, exige AUDIT_LOGS_ACCESS). */
export default function AuditLogsPage() {
  const { hasPermission } = useAuth();
  if (!hasPermission(PERMISSIONS.SETTINGS) || !hasPermission(PERMISSIONS.AUDIT_LOGS)) {
    return (
      <PageContainer>
        <PageState type="forbidden" title="Acesso não permitido" description="A consulta da auditoria é restrita a quem tem a permissão de auditoria." />
      </PageContainer>
    );
  }
  return <AuditLogsContent />;
}

function AuditLogsContent() {
  const { hasPermission } = useAuth();
  const canListUsers = hasPermission(PERMISSIONS.USERS);
  const canListProfiles = hasPermission(PERMISSIONS.ACCESS_PROFILES);
  const [filters, setFilters] = useState<Filters>({});
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<AuditLogItem | null>(null);
  const drawer = useFilterDraft<Filters>(filters);

  const query = useMemo<AuditLogQuery>(() => ({ ...filters, page, pageSize: PAGE_SIZE }), [filters, page]);
  const listQuery = useQuery({
    queryKey: auditLogsKeys.list(query),
    queryFn: async () => (await auditLogsApi.list(query)).data,
    placeholderData: (previous) => previous,
  });
  const usersQuery = useQuery({
    queryKey: ["audit-logs", "users"],
    queryFn: async () => (await usersApi.findAll()).data,
    enabled: canListUsers,
  });
  const profilesQuery = useQuery({
    queryKey: ["audit-logs", "access-profiles"],
    queryFn: async () => (await accessProfilesApi.findAll()).data,
    enabled: canListProfiles,
  });

  const profileNames = useMemo(
    () => Object.fromEntries((profilesQuery.data ?? []).map((profile) => [profile.id, profile.name])),
    [profilesQuery.data],
  );
  const userName = (id?: string) => {
    const user = usersQuery.data?.find((item) => item.id === id);
    return user ? user.name || user.email : undefined;
  };
  const draftActions = drawer.draft.entityType ? AUDIT_ACTIONS_BY_ENTITY[drawer.draft.entityType] : {};
  const invertedPeriod = Boolean(drawer.draft.from && drawer.draft.to && drawer.draft.from > drawer.draft.to);

  function apply(next: Filters) {
    setFilters(next);
    setPage(1);
  }

  const activeFilters: ActiveFilter[] = [
    filters.entityType && {
      key: "entityType",
      label: "Módulo",
      value: AUDIT_ENTITY_LABEL[filters.entityType],
      // A ação depende do módulo: remover o módulo remove a ação.
      onRemove: () => apply({ ...filters, entityType: undefined, action: undefined }),
    },
    filters.action && { key: "action", label: "Ação", value: auditActionLabel(filters.action), onRemove: () => apply({ ...filters, action: undefined }) },
    filters.actorUserId && {
      key: "actorUserId",
      label: "Usuário",
      value: userName(filters.actorUserId) ?? "Usuário selecionado",
      onRemove: () => apply({ ...filters, actorUserId: undefined }),
    },
    (filters.from || filters.to) && {
      key: "period",
      label: "Período",
      value: formatPeriod(filters.from, filters.to),
      onRemove: () => apply({ ...filters, from: undefined, to: undefined }),
    },
  ].filter((item): item is ActiveFilter => Boolean(item));

  if (listQuery.error instanceof ApiError && listQuery.error.status === 403) {
    return (
      <PageContainer>
        <PageState type="forbidden" title="Acesso não permitido" description="Você não possui a permissão de auditoria." />
      </PageContainer>
    );
  }

  const data = listQuery.data;
  const columns: DataTableColumn<AuditLogItem>[] = [
    { key: "createdAt", header: "Data e hora", mobileRole: "title", render: (item) => formatAuditDateTime(item.createdAt) },
    {
      key: "actor",
      header: "Usuário",
      render: (item) =>
        item.actor ? (
          <span>
            {item.actor.name?.trim() || item.actor.email}
            <span className={styles.secondary}>{item.actor.email}</span>
          </span>
        ) : (
          "Usuário removido ou sistema"
        ),
    },
    { key: "entityType", header: "Módulo", render: (item) => AUDIT_ENTITY_LABEL[item.entityType] ?? item.entityType },
    { key: "action", header: "Ação", mobileRole: "status", render: (item) => auditActionLabel(item.action) },
    { key: "record", header: "Registro", hideOnMobile: true, render: (item) => auditRecordLabel(item) },
  ];

  return (
    <PageContainer>
      <PageHeader
        title="Auditoria"
        description="Histórico das ações administrativas: usuários, perfis e permissões, cadastros e funções profissionais. Os registros não podem ser alterados."
      />

      <FilterBar activeFilters={activeFilters} onClearAll={() => apply({})} onOpen={drawer.openDrawer} />

      {listQuery.isError ? (
        <PageState
          type="error"
          title="Não foi possível carregar a auditoria"
          action={{ label: "Tentar novamente", onClick: () => void listQuery.refetch() }}
        />
      ) : (
        <Card title="Registros" display="default">
          <DataTable<AuditLogItem>
            columns={columns}
            data={data?.items ?? []}
            getRowKey={(item) => item.id}
            isLoading={listQuery.isLoading}
            pagination={false}
            emptyMessage={activeFilters.length ? "Nenhum registro encontrado para os filtros aplicados." : "Nenhuma ação administrativa registrada ainda."}
            onRowClick={(item) => setSelected(item)}
          />
          <div className={styles.pager}>
            <span>
              Página {data?.page ?? page} de {Math.max(data?.totalPages ?? 1, 1)} · {data?.total ?? 0} registros
            </span>
            <div className={styles.pagerActions}>
              <Button variant="outline" text="Anterior" disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))} />
              <Button variant="outline" text="Próxima" disabled={page >= (data?.totalPages ?? 0)} onClick={() => setPage((value) => value + 1)} />
            </div>
          </div>
        </Card>
      )}

      <FilterDrawer
        open={drawer.open}
        onClose={drawer.close}
        title="Filtrar auditoria"
        applyDisabled={invertedPeriod}
        applyDisabledReason="Corrija o período: a data inicial deve ser anterior à final."
        onClear={() => drawer.setDraft({})}
        onApply={() => {
          apply(drawer.draft);
          drawer.close();
        }}
      >
        <Select
          id="audit-filter-entity"
          label="Módulo"
          placeholder={null}
          options={[{ value: "", label: "Todos" }, ...ENTITY_TYPES.map((key) => ({ value: key, label: AUDIT_ENTITY_LABEL[key] }))]}
          value={drawer.draft.entityType ?? ""}
          onChange={(event) => drawer.patch({ entityType: (event.target.value || undefined) as AuditEntityType | undefined, action: undefined })}
        />
        <Select
          id="audit-filter-action"
          label="Ação"
          placeholder={null}
          disabled={!drawer.draft.entityType}
          options={[
            { value: "", label: drawer.draft.entityType ? "Todas" : "Selecione um módulo primeiro" },
            ...Object.entries(draftActions).map(([value, label]) => ({ value, label })),
          ]}
          value={drawer.draft.action ?? ""}
          onChange={(event) => drawer.patch({ action: event.target.value || undefined })}
        />
        {canListUsers ? (
          <Select
            id="audit-filter-user"
            label="Realizado por"
            placeholder={null}
            options={[
              { value: "", label: "Todos" },
              ...(usersQuery.data ?? []).map((user) => ({ value: user.id, label: user.name ? `${user.name} (${user.email})` : user.email })),
            ]}
            value={drawer.draft.actorUserId ?? ""}
            onChange={(event) => drawer.patch({ actorUserId: event.target.value || undefined })}
          />
        ) : null}
        <FilterDrawerGroup legend="Período">
          <DatePicker
            label="De"
            value={drawer.draft.from ?? ""}
            error={invertedPeriod ? "Data inicial posterior à final." : undefined}
            onChange={(value) => drawer.patch({ from: value || undefined })}
          />
          <DatePicker
            label="Até"
            value={drawer.draft.to ?? ""}
            error={invertedPeriod ? "Data final anterior à inicial." : undefined}
            onChange={(value) => drawer.patch({ to: value || undefined })}
          />
        </FilterDrawerGroup>
      </FilterDrawer>

      <AuditLogDetailDrawer item={selected} onClose={() => setSelected(null)} profileNames={profileNames} />
    </PageContainer>
  );
}
