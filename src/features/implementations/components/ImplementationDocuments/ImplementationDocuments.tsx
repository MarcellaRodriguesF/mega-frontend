"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "@phosphor-icons/react";

import Button from "@/components/ui/Button/Button";
import Card from "@/components/ui/Card/Card";
import Modal from "@/components/ui/Modal/Modal";
import PageState from "@/components/ui/PageState/PageState";
import DocumentTable, { type DocumentTableItem } from "@/features/documents/components/DocumentTable/DocumentTable";
import ProviderDocumentDrawer from "@/features/providers/components/ProviderDocumentDrawer/ProviderDocumentDrawer";
import type { ProviderDocumentFormData } from "@/features/providers/schemas/provider-document.schema";
import { useToast } from "@/contexts/ToastContext";
import { ApiError } from "@/services/api/api-client";
import { getApiErrorMessage } from "@/services/api/error-messages";
import { implementationsApi } from "@/services/api/implementations/implementations.api";
import type { ImplementationDocument, ImplementationDocumentCategory } from "@/services/api/implementations/implementations.types";

const categories: { value: ImplementationDocumentCategory; label: string }[] = [
  { value: "PROPOSAL", label: "Proposta" },
  { value: "CONTRACT", label: "Contrato" },
  { value: "REFERENCE_SCHEDULE", label: "Cronograma de referência" },
  { value: "OTHER", label: "Outro" },
];

function categoryLabel(value: string | null) {
  return categories.find((item) => item.value === value)?.label ?? value ?? "—";
}

function apiMessage(error: unknown, fallback: string) {
  return error instanceof ApiError ? getApiErrorMessage(error.code, error.message) : fallback;
}

type DrawerState = { mode: "create" } | { mode: "edit"; document: ImplementationDocument } | null;

/**
 * Documentos da implantação: lista + drawer de documento compartilhado
 * (o mesmo de empresas, unidades e provedores), aberto só ao adicionar/editar.
 * `canUpload`/`canDelete` seguem o ciclo de vida calculado pelo backend; a API
 * valida de novo (permissão, estado, tipo e tamanho do arquivo).
 */
export default function ImplementationDocuments({
  implementationId,
  canManage,
  canUpload = canManage,
  canDelete = canManage,
}: {
  implementationId: string;
  canManage: boolean;
  canUpload?: boolean;
  canDelete?: boolean;
}) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [drawer, setDrawer] = useState<DrawerState>(null);
  const [deleting, setDeleting] = useState<ImplementationDocument | null>(null);
  const [busy, setBusy] = useState(false);
  const query = useQuery({
    queryKey: ["implementation-documents", implementationId],
    queryFn: () => implementationsApi.listDocuments(implementationId),
  });
  const documents = query.data?.data ?? [];

  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: ["implementation-documents", implementationId] });
    await queryClient.invalidateQueries({ queryKey: ["implementation-events", implementationId] });
  }

  async function submit(data: ProviderDocumentFormData) {
    const category = (data.type ?? "OTHER") as ImplementationDocumentCategory;
    try {
      if (drawer?.mode === "edit") {
        await implementationsApi.updateDocument(implementationId, drawer.document.id, {
          category,
          ...(data.name ? { name: data.name } : {}),
        });
        toast.success("Documento atualizado.");
      } else {
        if (!data.file) return;
        await implementationsApi.uploadDocument(implementationId, { category, name: data.name, file: data.file });
        toast.success("Documento anexado à implantação.");
      }
      setDrawer(null);
      await refresh();
    } catch (error) {
      toast.error(
        apiMessage(error, drawer?.mode === "edit" ? "Não foi possível atualizar o documento." : "Não foi possível anexar o documento."),
      );
      throw error;
    }
  }

  async function remove() {
    if (!deleting) return;
    try {
      setBusy(true);
      await implementationsApi.deleteDocument(implementationId, deleting.id);
      setDeleting(null);
      toast.success("Documento removido.");
      await refresh();
    } catch (error) {
      toast.error(apiMessage(error, "Não foi possível remover o documento."));
    } finally {
      setBusy(false);
    }
  }

  const find = (row: DocumentTableItem) => documents.find((item) => item.id === row.id);
  const rows: DocumentTableItem[] = documents.map((document) => ({
    id: document.id,
    name: document.name,
    type: categoryLabel(document.category),
    fileName: document.originalName,
    mimeType: document.mimeType,
    createdAt: document.createdAt,
  }));
  const editing = drawer?.mode === "edit" ? drawer.document : null;

  return (
    <Card
      title="Documentos da implantação"
      description="Proposta, contrato, cronograma de referência e outros arquivos do processo."
      display="default"
      actions={
        canUpload ? (
          <Button
            text={
              <>
                <Plus size={16} aria-hidden="true" /> Adicionar documento
              </>
            }
            onClick={() => setDrawer({ mode: "create" })}
          />
        ) : undefined
      }
    >
      {query.isError ? (
        <PageState
          type="error"
          title="Não foi possível carregar os documentos"
          action={{ label: "Tentar novamente", onClick: () => void query.refetch() }}
        />
      ) : (
        <DocumentTable
          documents={rows}
          isLoading={query.isLoading}
          canManage={canManage}
          showUnit={false}
          typeLabel="Categoria"
          onView={(row) => {
            const document = find(row);
            if (document) void implementationsApi.previewDocument(implementationId, document).catch(() => toast.error("Não foi possível visualizar o arquivo."));
          }}
          onDownload={(row) => {
            const document = find(row);
            if (document) void implementationsApi.downloadDocument(implementationId, document).catch(() => toast.error("Não foi possível baixar o arquivo."));
          }}
          onEdit={(row) => {
            const document = find(row);
            if (document) setDrawer({ mode: "edit", document });
          }}
          onDelete={canDelete ? (row) => setDeleting(find(row) ?? null) : undefined}
        />
      )}

      <ProviderDocumentDrawer
        key={editing?.id ?? drawer?.mode ?? "closed"}
        open={drawer !== null}
        mode={drawer?.mode ?? "create"}
        entityLabel="implantação"
        categoryOptions={categories}
        showObservations={false}
        nameRequired={false}
        fileReplaceable={false}
        document={
          editing
            ? {
                id: editing.id,
                name: editing.name,
                type: editing.category,
                fileName: editing.originalName,
                observations: null,
              }
            : undefined
        }
        onClose={() => setDrawer(null)}
        onSubmit={submit}
      />

      <Modal
        open={Boolean(deleting)}
        title="Remover documento"
        description={`Deseja remover “${deleting?.name ?? ""}”? O arquivo deixa de aparecer na implantação e a remoção fica registrada no histórico.`}
        confirmText="Remover"
        variant="danger"
        isLoading={busy}
        onClose={() => !busy && setDeleting(null)}
        onConfirm={remove}
      />
    </Card>
  );
}
