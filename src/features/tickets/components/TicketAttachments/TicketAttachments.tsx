"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import Button from "@/components/ui/Button/Button";
import Card from "@/components/ui/Card/Card";
import FileUpload from "@/components/ui/FileUpload/FileUpload.tsx";
import Modal from "@/components/ui/Modal/Modal";
import PageState from "@/components/ui/PageState/PageState";
import { useToast } from "@/contexts/ToastContext";
import DocumentTable, { type DocumentTableItem } from "@/features/documents/components/DocumentTable/DocumentTable";
import { describeApiError } from "@/services/api/error-messages";
import { ticketsApi } from "@/services/api/tickets/tickets.api";
import type { TicketAttachment } from "@/services/api/tickets/tickets.types";
import styles from "./TicketAttachments.module.css";

/** Tipos aceitos pela API (a validação real é pela assinatura do arquivo). */
const ACCEPT = ".pdf,.png,.jpg,.jpeg,.webp,.gif,.txt,.doc,.docx,.xls,.xlsx,.ppt,.pptx";
const MAX_SIZE_MB = 10;

function kindLabel(mimeType: string) {
  if (mimeType.startsWith("image/")) return "Foto / imagem";
  if (mimeType === "application/pdf") return "PDF";
  return "Documento";
}

/**
 * Anexos do chamado (fotos e documentos como evidência). Reaproveita o
 * FileUpload e a DocumentTable dos demais módulos; a API confere permissão,
 * tipo, tamanho e quem pode remover cada anexo.
 */
export default function TicketAttachments({ ticketId, canUpload }: { ticketId: string; canUpload: boolean }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [deleting, setDeleting] = useState<TicketAttachment | null>(null);
  const queryKey = ["ticket-attachments", ticketId];

  const query = useQuery({ queryKey, queryFn: async () => (await ticketsApi.attachments(ticketId)).data });
  const attachments = query.data ?? [];

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey }),
      queryClient.invalidateQueries({ queryKey: ["ticket-events", ticketId] }),
    ]);

  const upload = useMutation({
    mutationFn: (selected: File) => ticketsApi.uploadAttachment(ticketId, selected),
    onSuccess: () => {
      setFile(null);
      toast.success("Anexo adicionado ao chamado.");
      // Recarrega em paralelo: o campo volta a aceitar o próximo arquivo na hora.
      void refresh();
    },
    onError: (error) => toast.error(describeApiError(error, "Não foi possível anexar o arquivo."), { title: "Anexo não enviado" }),
  });

  const remove = useMutation({
    mutationFn: (attachment: TicketAttachment) => ticketsApi.deleteAttachment(ticketId, attachment.id),
    onSuccess: async () => {
      setDeleting(null);
      toast.success("Anexo removido.");
      await refresh();
    },
    onError: (error) => {
      setDeleting(null);
      toast.error(describeApiError(error, "Não foi possível remover o anexo."));
    },
  });

  const find = (row: DocumentTableItem) => attachments.find((item) => item.id === row.id);
  const rows: DocumentTableItem[] = attachments.map((item) => ({
    id: item.id,
    name: item.fileName,
    type: kindLabel(item.mimeType),
    fileName: `${item.uploadedByName} · ${(item.sizeBytes / 1024).toFixed(0)} KB`,
    mimeType: item.mimeType,
    createdAt: item.createdAt,
  }));

  return (
    <Card
      title="Anexos"
      description={`Fotos e documentos do atendimento (PDF, imagens, TXT e Office, até ${MAX_SIZE_MB} MB cada).`}
      display="default"
    >
      {canUpload ? (
        <div className={styles.upload}>
          <FileUpload file={file} onChange={setFile} label="Novo anexo" accept={ACCEPT} maxSizeMB={MAX_SIZE_MB} disabled={upload.isPending} />
          <div>
            <Button text="Anexar" disabled={!file} loading={upload.isPending} textLoading="Enviando..." onClick={() => file && upload.mutate(file)} />
          </div>
        </div>
      ) : null}

      {query.isError ? (
        <PageState type="error" title="Não foi possível carregar os anexos" action={{ label: "Tentar novamente", onClick: () => void query.refetch() }} />
      ) : (
        <DocumentTable
          documents={rows}
          isLoading={query.isLoading}
          showUnit={false}
          typeLabel="Tipo"
          canManage={attachments.some((item) => item.canDelete)}
          canDeleteRow={(row) => Boolean(find(row)?.canDelete)}
          onView={(row) => {
            const item = find(row);
            if (item) void ticketsApi.previewAttachment(ticketId, item).catch(() => toast.error("Não foi possível visualizar o arquivo."));
          }}
          onDownload={(row) => {
            const item = find(row);
            if (item) void ticketsApi.downloadAttachment(ticketId, item).catch(() => toast.error("Não foi possível baixar o arquivo."));
          }}
          onDelete={(row) => setDeleting(find(row) ?? null)}
        />
      )}

      <Modal
        open={Boolean(deleting)}
        title="Remover anexo"
        description={`Deseja remover “${deleting?.fileName ?? ""}”? A remoção fica registrada no histórico do chamado.`}
        confirmText="Remover"
        variant="danger"
        isLoading={remove.isPending}
        onClose={() => !remove.isPending && setDeleting(null)}
        onConfirm={() => deleting && remove.mutate(deleting)}
      />
    </Card>
  );
}
