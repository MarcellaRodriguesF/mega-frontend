"use client";

import { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, UploadSimple, X } from "@phosphor-icons/react";
import Button from "@/components/ui/Button/Button";
import Card from "@/components/ui/Card/Card";
import DataTable from "@/components/ui/DataTable/DataTable";
import Input from "@/components/ui/Input/Input";
import PageHeader from "@/components/ui/PageHeader/PageHeader";
import PageState from "@/components/ui/PageState/PageState";
import Select from "@/components/ui/Select/Select";
import StatusBadge from "@/components/ui/StatusBadge/StatusBadge";
import { PageContainer } from "@/components/layout/PageContainer/PageContainer";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { PERMISSIONS } from "@/constants/enums/permissions";
import { ticketsApi } from "@/services/api/tickets/tickets.api";
import type {
  Ticket,
  TicketQuery,
  TicketStatus,
} from "@/services/api/tickets/tickets.types";
import styles from "./page.module.css";

const statusOptions = [
  { value: "OPEN", label: "Aberto" },
  { value: "IN_PROGRESS", label: "Em andamento" },
  { value: "CLOSED", label: "Concluído" },
];
const statusLabel: Record<TicketStatus, string> = {
  OPEN: "Aberto",
  IN_PROGRESS: "Em andamento",
  CLOSED: "Concluído",
};
const statusColor: Record<TicketStatus, "blue" | "yellow" | "green"> = {
  OPEN: "blue",
  IN_PROGRESS: "yellow",
  CLOSED: "green",
};
const importMapFields = [
  ["name", "Nome"],
  ["description", "Descrição"],
  ["company", "Cliente"],
  ["unit", "Unidade"],
  ["provider", "Provedor"],
  ["reason", "Motivo"],
  ["status", "Status"],
  ["openedAt", "Data de abertura"],
  ["closedAt", "Data de conclusão"],
] as const;

function formatDate(value: string | null) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeZone: "UTC",
  }).format(new Date(value));
}

function downloadIssues(
  issues: { line: number; field: string; message: string }[],
) {
  const escape = (value: string) => {
    const safe = /^[\s]*[=+@\-\t\r]/.test(value) ? `'${value}` : value;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const csv = [
    ["Linha", "Campo", "Erro"],
    ...issues.map((issue) => [String(issue.line), issue.field, issue.message]),
  ]
    .map((row) => row.map(escape).join(","))
    .join("\r\n");
  const url = URL.createObjectURL(
    new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" }),
  );
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "erros-importacao-chamados.csv";
  anchor.click();
  URL.revokeObjectURL(url);
}

export default function TicketsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const canAccess = hasPermission(PERMISSIONS.OCCURRENCES);
  const canCreate = hasPermission(PERMISSIONS.TICKETS_CREATE);
  const canImport = hasPermission(PERMISSIONS.TICKETS_IMPORT);
  const canExport = hasPermission(PERMISSIONS.TICKETS_EXPORT);
  const canManageReasons = hasPermission(PERMISSIONS.TICKETS_MANAGE_REASONS);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<TicketQuery>(() => ({
    companyId: searchParams.get("companyId") || undefined,
    providerId: searchParams.get("providerId") || undefined,
  }));
  const [importOpen, setImportOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<
    Awaited<ReturnType<typeof ticketsApi.previewImport>>["data"] | null
  >(null);
  const [importResult, setImportResult] = useState<{
    imported: number;
    ignored: number;
    invalid: number;
    possibleDuplicates: number;
    issues: { line: number; field: string; message: string }[];
  } | null>(null);
  const [mapping, setMapping] = useState<Record<string, string | undefined>>(
    {},
  );
  const [validRowsOnly, setValidRowsOnly] = useState(false);
  const [reasonName, setReasonName] = useState("");
  const [reasonDescription, setReasonDescription] = useState("");
  const [reasonOpen, setReasonOpen] = useState(false);

  const queryParams = useMemo(
    () => ({ ...filters, search: search || undefined, page, pageSize: 20 }),
    [filters, page, search],
  );
  const ticketsQuery = useQuery({
    queryKey: ["tickets", queryParams],
    queryFn: () => ticketsApi.list(queryParams),
    enabled: canAccess,
  });
  const statsQuery = useQuery({
    queryKey: ["tickets-stats", filters, search],
    queryFn: () =>
      ticketsApi.stats({ ...filters, search: search || undefined }),
    enabled: canAccess,
  });
  const catalogsQuery = useQuery({
    queryKey: ["tickets-catalogs"],
    queryFn: () => ticketsApi.catalogs(),
    enabled: canAccess,
  });
  const reasonsQuery = useQuery({
    queryKey: ["ticket-reasons", canManageReasons],
    queryFn: () => ticketsApi.reasons(canManageReasons),
    enabled: canAccess,
  });
  const companies = catalogsQuery.data?.data.companies ?? [];
  const providers = catalogsQuery.data?.data.providers ?? [];
  const reasons = reasonsQuery.data?.data ?? [];
  const unitsQuery = useQuery({
    queryKey: ["ticket-units", filters.companyId],
    queryFn: () => ticketsApi.units(filters.companyId!),
    enabled: canAccess && Boolean(filters.companyId),
  });
  const units = unitsQuery.data?.data ?? [];

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ["tickets"] });
    await queryClient.invalidateQueries({ queryKey: ["tickets-stats"] });
    await queryClient.invalidateQueries({ queryKey: ["ticket-reasons"] });
  };

  const previewMutation = useMutation({
    mutationFn: () => ticketsApi.previewImport(importFile!, mapping),
    onSuccess: (response) => {
      setPreview(response.data);
      setMapping(response.data.mapping ?? {});
    },
    onError: (error) =>
      toast.error(
        error instanceof Error
          ? error.message
          : "Não foi possível validar o arquivo.",
      ),
  });
  const importMutation = useMutation({
    mutationFn: () =>
      ticketsApi.importFile(importFile!, {
        mapping,
        importValidRowsOnly: validRowsOnly,
      }),
    onSuccess: async (response) => {
      setImportResult(response.data);
      toast.success(
        `${response.data.imported} chamado(s) importado(s); ${response.data.ignored} ignorado(s).`,
      );
      setImportFile(null);
      setPreview(null);
      setValidRowsOnly(false);
      await refresh();
      if (response.data.ignored === 0) setImportOpen(false);
    },
    onError: (error) =>
      toast.error(
        error instanceof Error
          ? error.message
          : "Não foi possível importar os chamados.",
      ),
  });
  const createReasonMutation = useMutation({
    mutationFn: () =>
      ticketsApi.createReason({
        name: reasonName,
        description: reasonDescription || null,
      }),
    onSuccess: async () => {
      toast.success("Motivo cadastrado.");
      setReasonName("");
      setReasonDescription("");
      setReasonOpen(false);
      await refresh();
    },
    onError: (error) =>
      toast.error(
        error instanceof Error
          ? error.message
          : "Não foi possível criar o motivo.",
      ),
  });

  if (!canAccess)
    return (
      <PageContainer>
        <PageState
          type="forbidden"
          title="Acesso não permitido"
          description="Você não possui permissão para acessar chamados."
        />
      </PageContainer>
    );

  const items = ticketsQuery.data?.data.items ?? [];
  const totals = statsQuery.data?.data.byStatus;
  const tableColumns = [
    {
      key: "name",
      header: "Nome",
      sortable: true,
      mobileRole: "title" as const,
      render: (ticket: Ticket) => <strong>{ticket.name}</strong>,
    },
    {
      key: "company",
      header: "Cliente",
      sortable: true,
      render: (ticket: Ticket) => ticket.company.tradeName,
    },
    {
      key: "unit",
      header: "Unidade",
      sortable: true,
      render: (ticket: Ticket) => ticket.unit?.name ?? "—",
    },
    {
      key: "provider",
      header: "Provedor",
      sortable: true,
      render: (ticket: Ticket) => ticket.provider.name,
    },
    {
      key: "reason",
      header: "Motivo",
      sortable: true,
      render: (ticket: Ticket) => ticket.reason.name,
    },
    {
      key: "status",
      header: "Status",
      sortable: true,
      mobileRole: "status" as const,
      render: (ticket: Ticket) => (
        <StatusBadge
          label={statusLabel[ticket.status]}
          color={statusColor[ticket.status]}
        />
      ),
    },
    {
      key: "openedAt",
      header: "Abertura",
      sortable: true,
      render: (ticket: Ticket) => formatDate(ticket.openedAt),
    },
    {
      key: "closedAt",
      header: "Conclusão",
      sortable: true,
      render: (ticket: Ticket) => formatDate(ticket.closedAt),
    },
    {
      key: "durationLabel",
      header: "Duração",
      render: (ticket: Ticket) => ticket.durationLabel,
    },
  ];

  return (
    <PageContainer>
      <PageHeader
        title="Chamados"
        description="Registre ocorrências, acompanhe o andamento e consulte o histórico."
        action={
          <div className={styles.actions}>
            {canManageReasons ? (
              <Button
                variant="outline"
                text="Motivos"
                onClick={() => setReasonOpen(true)}
              />
            ) : null}
            {canImport ? (
              <Button
                variant="outline"
                text={
                  <>
                    <UploadSimple size={17} /> Importar
                  </>
                }
                onClick={() => {
                  setImportOpen(true);
                  setImportFile(null);
                  setPreview(null);
                  setImportResult(null);
                }}
              />
            ) : null}
            {canExport ? (
              <>
                <Button
                  variant="outline"
                  text="Exportar CSV"
                  onClick={() =>
                    void ticketsApi
                      .export(queryParams, "csv")
                      .catch(() =>
                        toast.error("Não foi possível exportar CSV."),
                      )
                  }
                />
                <Button
                  variant="outline"
                  text="Exportar XLSX"
                  onClick={() =>
                    void ticketsApi
                      .export(queryParams, "xlsx")
                      .catch(() =>
                        toast.error("Não foi possível exportar XLSX."),
                      )
                  }
                />
              </>
            ) : null}
            {canCreate ? (
              <Button
                text={
                  <>
                    <Plus size={17} /> Novo chamado
                  </>
                }
                onClick={() => router.push("/tickets/new")}
              />
            ) : null}
          </div>
        }
      />

      <section className={styles.metrics} aria-label="Indicadores de chamados">
        <Card title="Total" display="default">
          <strong>{statsQuery.data?.data.total ?? "—"}</strong>
        </Card>
        <Card title="Abertos" display="default">
          <strong>{totals?.OPEN ?? "—"}</strong>
        </Card>
        <Card title="Em andamento" display="default">
          <strong>{totals?.IN_PROGRESS ?? "—"}</strong>
        </Card>
        <Card title="Concluídos" display="default">
          <strong>{totals?.CLOSED ?? "—"}</strong>
        </Card>
      </section>
      {statsQuery.isError ? (
        <PageState
          type="error"
          title="Não foi possível calcular os indicadores"
          action={{
            label: "Tentar novamente",
            onClick: () => void statsQuery.refetch(),
          }}
        />
      ) : null}
      {catalogsQuery.isError || reasonsQuery.isError ? (
        <PageState
          type="error"
          title="Não foi possível carregar todos os filtros"
          action={{
            label: "Tentar novamente",
            onClick: () => {
              void catalogsQuery.refetch();
              void reasonsQuery.refetch();
            },
          }}
        />
      ) : null}
      <section
        className={styles.breakdowns}
        aria-label="Distribuição dos chamados"
      >
        <Card title="Por provedor" display="default">
          {(statsQuery.data?.data.byProvider ?? []).slice(0, 5).map((item) => (
            <div className={styles.breakdownRow} key={item.id}>
              <span>{item.name}</span>
              <strong>{item.count}</strong>
            </div>
          ))}
        </Card>
        <Card title="Por cliente" display="default">
          {(statsQuery.data?.data.byCompany ?? []).slice(0, 5).map((item) => (
            <div className={styles.breakdownRow} key={item.id}>
              <span>{item.name}</span>
              <strong>{item.count}</strong>
            </div>
          ))}
        </Card>
        <Card title="Por motivo" display="default">
          {(statsQuery.data?.data.byReason ?? []).slice(0, 5).map((item) => (
            <div className={styles.breakdownRow} key={item.id}>
              <span>{item.name}</span>
              <strong>{item.count}</strong>
            </div>
          ))}
        </Card>
      </section>

      <Card title="Filtros" display="default">
        <div className={styles.filters}>
          <Input
            label="Buscar"
            value={search}
            onChange={(event) => {
              setPage(1);
              setSearch(event.target.value);
            }}
            placeholder="Nome, descrição, cliente ou provedor"
          />
          <Select
            label="Cliente"
            value={filters.companyId ?? ""}
            options={companies.map((item) => ({
              value: item.id,
              label: item.tradeName,
            }))}
            placeholder="Todos"
            onChange={(event) => {
              setPage(1);
              setFilters((current) => ({
                ...current,
                companyId: event.target.value || undefined,
                unitId: undefined,
              }));
            }}
          />
          <Select
            label="Unidade"
            value={filters.unitId ?? ""}
            options={units.map((item) => ({
              value: item.id,
              label: item.name,
            }))}
            placeholder={filters.companyId ? "Todas" : "Selecione cliente"}
            disabled={!filters.companyId}
            onChange={(event) => {
              setPage(1);
              setFilters((current) => ({
                ...current,
                unitId: event.target.value || undefined,
              }));
            }}
          />
          <Select
            label="Provedor"
            value={filters.providerId ?? ""}
            options={providers.map((item) => ({
              value: item.id,
              label: item.name,
            }))}
            placeholder="Todos"
            onChange={(event) => {
              setPage(1);
              setFilters((current) => ({
                ...current,
                providerId: event.target.value || undefined,
              }));
            }}
          />
          <Select
            label="Motivo"
            value={filters.reasonId ?? ""}
            options={reasons
              .filter((item) => item.isActive)
              .map((item) => ({ value: item.id, label: item.name }))}
            placeholder="Todos"
            onChange={(event) => {
              setPage(1);
              setFilters((current) => ({
                ...current,
                reasonId: event.target.value || undefined,
              }));
            }}
          />
          <Select
            label="Status"
            value={filters.status ?? ""}
            options={statusOptions}
            placeholder="Todos"
            onChange={(event) => {
              setPage(1);
              setFilters((current) => ({
                ...current,
                status: (event.target.value || undefined) as
                  | TicketStatus
                  | undefined,
              }));
            }}
          />
          <Select
            label="Ordenar por"
            value={filters.sortBy ?? "openedAt"}
            options={[
              { value: "openedAt", label: "Data de abertura" },
              { value: "closedAt", label: "Data de conclusão" },
              { value: "name", label: "Nome" },
              { value: "status", label: "Status" },
              { value: "createdAt", label: "Criação" },
            ]}
            onChange={(event) => {
              setPage(1);
              setFilters((current) => ({
                ...current,
                sortBy: event.target.value as TicketQuery["sortBy"],
              }));
            }}
          />
          <Select
            label="Direção"
            value={filters.sortDirection ?? "desc"}
            options={[
              { value: "desc", label: "Decrescente" },
              { value: "asc", label: "Crescente" },
            ]}
            onChange={(event) => {
              setPage(1);
              setFilters((current) => ({
                ...current,
                sortDirection: event.target.value as "asc" | "desc",
              }));
            }}
          />
          <Input
            label="Abertura desde"
            type="date"
            value={filters.openedFrom ?? ""}
            onChange={(event) => {
              setPage(1);
              setFilters((current) => ({
                ...current,
                openedFrom: event.target.value || undefined,
              }));
            }}
          />
          <Input
            label="Abertura até"
            type="date"
            value={filters.openedTo ?? ""}
            onChange={(event) => {
              setPage(1);
              setFilters((current) => ({
                ...current,
                openedTo: event.target.value || undefined,
              }));
            }}
          />
          <Input
            label="Conclusão desde"
            type="date"
            value={filters.closedFrom ?? ""}
            onChange={(event) => {
              setPage(1);
              setFilters((current) => ({
                ...current,
                closedFrom: event.target.value || undefined,
              }));
            }}
          />
          <Input
            label="Conclusão até"
            type="date"
            value={filters.closedTo ?? ""}
            onChange={(event) => {
              setPage(1);
              setFilters((current) => ({
                ...current,
                closedTo: event.target.value || undefined,
              }));
            }}
          />
          <Button
            variant="outline"
            text="Limpar filtros"
            onClick={() => {
              setFilters({});
              setSearch("");
              setPage(1);
            }}
          />
        </div>
      </Card>

      {ticketsQuery.isError ? (
        <PageState
          type="error"
          title="Não foi possível carregar chamados"
          action={{
            label: "Tentar novamente",
            onClick: () => void ticketsQuery.refetch(),
          }}
        />
      ) : (
        <Card title="Chamados" display="default">
          <DataTable<Ticket>
            columns={tableColumns}
            data={items}
            getRowKey={(ticket) => ticket.id}
            isLoading={ticketsQuery.isLoading}
            pagination={false}
            emptyMessage="Nenhum chamado encontrado para os filtros aplicados."
            onRowClick={(ticket) => router.push(`/tickets/${ticket.id}`)}
            sortKey={filters.sortBy ?? "openedAt"}
            sortDirection={filters.sortDirection ?? "desc"}
            onSortChange={(key, direction) => {
              if (
                [
                  "openedAt",
                  "closedAt",
                  "name",
                  "status",
                  "createdAt",
                  "company",
                  "unit",
                  "provider",
                  "reason",
                ].includes(key)
              ) {
                setPage(1);
                setFilters((current) => ({
                  ...current,
                  sortBy: key as TicketQuery["sortBy"],
                  sortDirection: direction,
                }));
              }
            }}
          />
          <div className={styles.pager}>
            <span>
              Página {page} de {ticketsQuery.data?.data.totalPages ?? 0} ·{" "}
              {ticketsQuery.data?.data.total ?? 0} chamados
            </span>
            <div>
              <Button
                variant="outline"
                text="Anterior"
                disabled={page <= 1}
                onClick={() => setPage((value) => Math.max(1, value - 1))}
              />
              <Button
                variant="outline"
                text="Próxima"
                disabled={page >= (ticketsQuery.data?.data.totalPages ?? 0)}
                onClick={() => setPage((value) => value + 1)}
              />
            </div>
          </div>
        </Card>
      )}

      {importOpen ? (
        <div className={styles.overlay} role="presentation">
          <section
            className={styles.dialog}
            role="dialog"
            aria-modal="true"
            aria-labelledby="import-title"
          >
            <div className={styles.dialogHeader}>
              <div>
                <h2 id="import-title">Importar chamados</h2>
                <p>
                  CSV/XLSX, máximo 5 MB e 500 linhas. Não criamos cadastros
                  relacionados automaticamente.
                </p>
              </div>
              <button
                type="button"
                aria-label="Fechar importação"
                onClick={() => setImportOpen(false)}
              >
                <X size={20} />
              </button>
            </div>
            <div className={styles.importTools}>
              <Button
                variant="outline"
                text="Modelo CSV"
                onClick={() =>
                  void ticketsApi
                    .downloadTemplate("csv")
                    .catch(() =>
                      toast.error("Não foi possível baixar o modelo CSV."),
                    )
                }
              />
              <Button
                variant="outline"
                text="Modelo XLSX"
                onClick={() =>
                  void ticketsApi
                    .downloadTemplate("xlsx")
                    .catch(() =>
                      toast.error("Não foi possível baixar o modelo XLSX."),
                    )
                }
              />
            </div>
            <label className={styles.fileLabel}>
              Arquivo CSV ou XLSX
              <input
                type="file"
                accept=".csv,.xlsx"
                onChange={(event) => {
                  setImportFile(event.target.files?.[0] ?? null);
                  setPreview(null);
                  setImportResult(null);
                }}
              />
            </label>
            {importResult && importResult.issues.length ? (
              <>
                <div className={styles.previewSummary}>
                  <span>{importResult.imported} importados</span>
                  <span>{importResult.ignored} ignorados</span>
                  <Button
                    variant="outline"
                    text="Baixar inconsistências CSV"
                    onClick={() => downloadIssues(importResult.issues)}
                  />
                </div>
                <div className={styles.invalidLine}>
                  {importResult.issues.slice(0, 20).map((issue, index) => (
                    <small key={`${issue.line}-${issue.field}-${index}`}>
                      Linha {issue.line} · {issue.field}: {issue.message}
                    </small>
                  ))}
                </div>
              </>
            ) : null}
            {preview ? (
              <>
                <div className={styles.previewSummary}>
                  <span>{preview.totalRows} linhas</span>
                  <span>{preview.validRows} válidas</span>
                  <span>{preview.invalidRows} inválidas</span>
                  <span>{preview.possibleDuplicates} possíveis duplicadas</span>
                  <Button
                    variant="outline"
                    text="Revalidar prévia"
                    disabled={previewMutation.isPending}
                    onClick={() => previewMutation.mutate()}
                  />
                </div>
                <div className={styles.mappingGrid}>
                  {importMapFields.map(([key, label]) => (
                    <Select
                      key={key}
                      label={`Coluna: ${label}`}
                      value={mapping[key] ?? ""}
                      options={preview.headers.map((header) => ({
                        value: header,
                        label: header,
                      }))}
                      placeholder="Não mapeada"
                      onChange={(event) =>
                        setMapping((current) => ({
                          ...current,
                          [key]: event.target.value || undefined,
                        }))
                      }
                    />
                  ))}
                </div>
                {preview.rows.slice(0, 10).map((row) => (
                  <div
                    key={row.line}
                    className={
                      row.valid && !row.possibleDuplicate
                        ? styles.validLine
                        : styles.invalidLine
                    }
                  >
                    <strong>Linha {row.line}</strong> ·{" "}
                    {row.values.name ?? "(sem nome)"}
                    {row.possibleDuplicate ? " · Possível duplicidade" : ""}
                    {row.errors.map((error) => (
                      <small key={`${error.field}-${error.message}`}>
                        {error.field}: {error.message}
                      </small>
                    ))}
                  </div>
                ))}
                {preview.invalidRows > 0 ? (
                  <label className={styles.confirmValid}>
                    <input
                      type="checkbox"
                      checked={validRowsOnly}
                      onChange={(event) =>
                        setValidRowsOnly(event.target.checked)
                      }
                    />{" "}
                    Importar somente linhas válidas e ignorar inválidas
                  </label>
                ) : null}
              </>
            ) : null}
            <div className={styles.dialogActions}>
              <Button
                variant="outline"
                text="Fechar"
                onClick={() => setImportOpen(false)}
              />
              {preview ? (
                <Button
                  text={
                    importMutation.isPending
                      ? "Importando..."
                      : "Confirmar importação"
                  }
                  disabled={
                    importMutation.isPending ||
                    preview.validRows === 0 ||
                    preview.possibleDuplicates > 0 ||
                    (preview.invalidRows > 0 && !validRowsOnly)
                  }
                  onClick={() => importMutation.mutate()}
                />
              ) : (
                <Button
                  text={
                    previewMutation.isPending
                      ? "Validando..."
                      : "Validar prévia"
                  }
                  disabled={!importFile || previewMutation.isPending}
                  onClick={() => previewMutation.mutate()}
                />
              )}
            </div>
          </section>
        </div>
      ) : null}

      {reasonOpen ? (
        <div className={styles.overlay} role="presentation">
          <section
            className={styles.dialog}
            role="dialog"
            aria-modal="true"
            aria-labelledby="reasons-title"
          >
            <div className={styles.dialogHeader}>
              <div>
                <h2 id="reasons-title">Motivos configuráveis</h2>
                <p>
                  Cadastre somente motivos aprovados pela operação. Não há lista
                  pré-definida.
                </p>
              </div>
              <button
                type="button"
                aria-label="Fechar motivos"
                onClick={() => setReasonOpen(false)}
              >
                <X size={20} />
              </button>
            </div>
            <div className={styles.reasonForm}>
              <Input
                label="Nome do motivo"
                required
                value={reasonName}
                onChange={(event) => setReasonName(event.target.value)}
                maxLength={120}
              />
              <Input
                label="Descrição (opcional)"
                value={reasonDescription}
                onChange={(event) => setReasonDescription(event.target.value)}
                maxLength={500}
              />
              <Button
                text="Cadastrar motivo"
                disabled={!reasonName.trim() || createReasonMutation.isPending}
                onClick={() => createReasonMutation.mutate()}
              />
            </div>
            <div className={styles.reasonList}>
              {reasons.map((reason) => (
                <div key={reason.id}>
                  <span>
                    {reason.name}
                    {reason.isActive ? "" : " (inativo)"}
                  </span>
                  {reason.isActive ? (
                    <Button
                      variant="outline"
                      text="Desativar"
                      onClick={async () => {
                        try {
                          await ticketsApi.updateReason(reason.id, {
                            isActive: false,
                          });
                          toast.success("Motivo desativado.");
                          await refresh();
                        } catch (error) {
                          toast.error(
                            error instanceof Error
                              ? error.message
                              : "Não foi possível desativar o motivo.",
                          );
                        }
                      }}
                    />
                  ) : null}
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : null}
    </PageContainer>
  );
}
