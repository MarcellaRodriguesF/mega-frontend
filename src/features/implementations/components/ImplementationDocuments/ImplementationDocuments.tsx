"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Button from "@/components/ui/Button/Button";
import Card from "@/components/ui/Card/Card";
import Input from "@/components/ui/Input/Input";
import Modal from "@/components/ui/Modal/Modal";
import PageState from "@/components/ui/PageState/PageState";
import Select from "@/components/ui/Select/Select";
import styles from "./ImplementationDocuments.module.css";
import DocumentTable, { type DocumentTableItem } from "@/features/documents/components/DocumentTable/DocumentTable";
import { useToast } from "@/contexts/ToastContext";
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

/** `canDelete`: remover documentos (bloqueado em implantação encerrada); anexar/editar seguem `canManage`. */
export default function ImplementationDocuments({ implementationId, canManage, canDelete = canManage }: { implementationId: string; canManage: boolean; canDelete?: boolean }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [category, setCategory] = useState<ImplementationDocumentCategory>("OTHER");
  const [name, setName] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [editing, setEditing] = useState<ImplementationDocument | null>(null);
  const [editName, setEditName] = useState("");
  const [editCategory, setEditCategory] = useState<ImplementationDocumentCategory>("OTHER");
  const [deleting, setDeleting] = useState<ImplementationDocument | null>(null);
  const [busy, setBusy] = useState(false);
  const query = useQuery({ queryKey: ["implementation-documents", implementationId], queryFn: () => implementationsApi.listDocuments(implementationId) });
  const documents = query.data?.data ?? [];

  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: ["implementation-documents", implementationId] });
    await queryClient.invalidateQueries({ queryKey: ["implementation-events", implementationId] });
  }

  async function upload() {
    if (!file) return;
    try {
      setBusy(true);
      await implementationsApi.uploadDocument(implementationId, { category, name, file });
      setFile(null);
      setName("");
      toast.success("Documento anexado à implantação.");
      await refresh();
    } catch {
      toast.error("Não foi possível anexar o documento.");
    } finally { setBusy(false); }
  }

  async function saveEdit() {
    if (!editing || !editName.trim()) return;
    try {
      setBusy(true);
      await implementationsApi.updateDocument(implementationId, editing.id, { name: editName.trim(), category: editCategory });
      setEditing(null);
      toast.success("Documento atualizado.");
      await refresh();
    } catch { toast.error("Não foi possível atualizar o documento."); }
    finally { setBusy(false); }
  }

  async function remove() {
    if (!deleting) return;
    try {
      setBusy(true);
      await implementationsApi.deleteDocument(implementationId, deleting.id);
      setDeleting(null);
      toast.success("Documento removido.");
      await refresh();
    } catch { toast.error("Não foi possível remover o documento."); }
    finally { setBusy(false); }
  }

  const rows: DocumentTableItem[] = documents.map((document) => ({
    id: document.id,
    name: document.name,
    type: categoryLabel(document.category),
    fileName: document.originalName,
    mimeType: document.mimeType,
    createdAt: document.createdAt,
  }));

  return (
    <Card title="Documentos da implantação">
      {canManage ? (
        <div className={styles.upload}>
          <Input label="Nome para exibição" value={name} onChange={(event) => setName(event.target.value)} maxLength={150} />
          <Select label="Categoria" value={category} options={categories} onChange={(event) => setCategory(event.target.value as ImplementationDocumentCategory)} />
          <label>Arquivo<input type="file" onChange={(event) => setFile(event.target.files?.[0] ?? null)} /></label>
          <Button text={busy ? "Enviando…" : "Anexar documento"} loading={busy} disabled={busy || !file} onClick={upload} />
        </div>
      ) : null}
      {query.isLoading ? <PageState type="loading" title="Carregando documentos" /> : query.isError ? <PageState type="error" title="Não foi possível carregar os documentos" /> : (
        <DocumentTable
          documents={rows}
          canManage={canManage}
          onView={(row) => { const document = documents.find((item) => item.id === row.id); if (document) void implementationsApi.previewDocument(implementationId, document).catch(() => toast.error("Não foi possível visualizar o arquivo.")); }}
          onDownload={(row) => { const document = documents.find((item) => item.id === row.id); if (document) void implementationsApi.downloadDocument(implementationId, document).catch(() => toast.error("Não foi possível baixar o arquivo.")); }}
          onEdit={(row) => { const document = documents.find((item) => item.id === row.id); if (document) { setEditing(document); setEditName(document.name); setEditCategory(document.category); } }}
          onDelete={canDelete ? (row) => setDeleting(documents.find((item) => item.id === row.id) ?? null) : undefined}
        />
      )}
      {!documents.length && !query.isLoading && !query.isError ? <p>Nenhum documento anexado a esta implantação.</p> : null}
      {editing ? <div className={styles.editForm}>
        <h3>Editar documento</h3>
        <Input label="Nome" value={editName} onChange={(event) => setEditName(event.target.value)} required maxLength={150} />
        <Select label="Categoria" value={editCategory} options={categories} onChange={(event) => setEditCategory(event.target.value as ImplementationDocumentCategory)} />
        <div className={styles.actions}><Button variant="secondary" text="Cancelar" onClick={() => setEditing(null)} /><Button text="Salvar" loading={busy} disabled={busy || !editName.trim()} onClick={saveEdit} /></div>
      </div> : null}
      <Modal open={Boolean(deleting)} title="Remover documento" description={`Deseja remover “${deleting?.name ?? ""}”? A ação ficará registrada no histórico da implantação.`} confirmText="Remover" variant="danger" isLoading={busy} onClose={() => !busy && setDeleting(null)} onConfirm={remove} />
    </Card>
  );
}
