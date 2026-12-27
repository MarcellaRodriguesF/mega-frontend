"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import Drawer from "@/components/layout/Drawer/Drawer";
import Button from "@/components/ui/Button/Button";
import CheckBoxInput from "@/components/ui/CheckBoxInput/CheckBoxInput";
import FormSection from "@/components/ui/FormSection/FormSection";
import IconButton from "@/components/ui/IconButton/IconButton";
import Input from "@/components/ui/Input/Input";
import Modal from "@/components/ui/Modal/Modal";
import PageState from "@/components/ui/PageState/PageState";
import Select from "@/components/ui/Select/Select";
import StatusBadge from "@/components/ui/StatusBadge/StatusBadge";
import Textarea from "@/components/ui/Textarea/Textarea";
import { useToast } from "@/contexts/ToastContext";
import { helpApi } from "@/services/api/help/help.api";
import type { HelpAdminCategory, HelpCategoryInput } from "@/services/api/help/help.types";
import { HELP_ICONS } from "../help-ui";
import { PERMISSION_OPTIONS } from "./permission-options";
import styles from "./admin.module.css";

const EMPTY: HelpCategoryInput = { title: "", description: null, icon: "book", requiredPermission: null, isActive: true };

/** Categorias da documentação: criar, editar, reordenar, ativar/desativar e excluir (só vazias). */
export default function CategoriesDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ["help-admin-categories"], queryFn: async () => (await helpApi.admin.categories()).data, enabled: open });
  const [editing, setEditing] = useState<HelpAdminCategory | null>(null);
  const [form, setForm] = useState<HelpCategoryInput>(EMPTY);
  const [deleting, setDeleting] = useState<HelpAdminCategory | null>(null);
  const categories = query.data ?? [];

  const refresh = (data: HelpAdminCategory[]) => {
    queryClient.setQueryData(["help-admin-categories"], data);
    void queryClient.invalidateQueries({ queryKey: ["help-home"] });
  };
  const onError = (error: unknown) => toast.error(error instanceof Error ? error.message : "Não foi possível salvar.");

  const save = useMutation({
    mutationFn: async () => (editing ? helpApi.admin.updateCategory(editing.id, form) : helpApi.admin.createCategory(form)),
    onSuccess: (response) => {
      refresh(response.data);
      toast.success(editing ? "Categoria salva." : "Categoria criada.");
      setEditing(null);
      setForm(EMPTY);
    },
    onError,
  });
  const reorder = useMutation({ mutationFn: (ids: string[]) => helpApi.admin.reorderCategories(ids), onSuccess: (response) => refresh(response.data), onError });
  const remove = useMutation({
    mutationFn: (id: string) => helpApi.admin.removeCategory(id),
    onSuccess: (response) => {
      refresh(response.data);
      setDeleting(null);
      toast.success("Categoria excluída.");
    },
    onError,
  });

  function move(index: number, delta: number) {
    const ids = categories.map((item) => item.id);
    const [id] = ids.splice(index, 1);
    ids.splice(index + delta, 0, id!);
    reorder.mutate(ids);
  }

  return (
    <>
      <Drawer open={open} onClose={onClose} title="Categorias da documentação" description="A ordem aqui é a ordem dos cards na Central de Ajuda.">
        <div className={styles.stack}>
          {query.isLoading ? (
            <PageState type="loading" title="Carregando categorias" />
          ) : (
            <div className={styles.related}>
              {categories.map((category, index) => (
                <div key={category.id} className={styles.categoryRow}>
                  <span className={styles.categoryText}>
                    <strong>
                      {category.title} {!category.isActive ? <StatusBadge label="Inativa" color="gray" /> : null}
                    </strong>
                    <small>
                      {category.published} publicados · {category.drafts} rascunhos · {category.archived} arquivados
                    </small>
                  </span>
                  <span className={styles.blockActions}>
                    <IconButton action="moveUp" label={`Mover ${category.title} para cima`} disabled={index === 0 || reorder.isPending} onClick={() => move(index, -1)} />
                    <IconButton action="moveDown" label={`Mover ${category.title} para baixo`} disabled={index === categories.length - 1 || reorder.isPending} onClick={() => move(index, 1)} />
                    <IconButton
                      action="edit"
                      label={`Editar ${category.title}`}
                      onClick={() => {
                        setEditing(category);
                        setForm({ title: category.title, slug: category.slug, description: category.description, icon: category.icon, requiredPermission: category.requiredPermission, isActive: category.isActive });
                      }}
                    />
                    <IconButton
                      action="delete"
                      label={`Excluir ${category.title}`}
                      disabled={category.published + category.drafts + category.archived > 0}
                      title={category.published + category.drafts + category.archived > 0 ? "Só categorias sem artigos podem ser excluídas" : undefined}
                      onClick={() => setDeleting(category)}
                    />
                  </span>
                </div>
              ))}
            </div>
          )}

          <FormSection title={editing ? `Editar: ${editing.title}` : "Nova categoria"} description="Ícone e permissão definem como a categoria aparece para cada perfil.">
            <Input id="category-title" label="Nome" required maxLength={120} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} />
            <Textarea
              id="category-description"
              label="Descrição"
              rows={2}
              maxLength={300}
              value={form.description ?? ""}
              onChange={(event) => setForm({ ...form, description: event.target.value || null })}
            />
            <Select
              id="category-icon"
              label="Ícone"
              placeholder={null}
              options={Object.entries(HELP_ICONS).map(([value, item]) => ({ value, label: item.label }))}
              value={form.icon}
              onChange={(event) => setForm({ ...form, icon: event.target.value })}
            />
            <Select
              id="category-permission"
              label="Visível para"
              placeholder={null}
              options={PERMISSION_OPTIONS}
              value={form.requiredPermission ?? ""}
              onChange={(event) => setForm({ ...form, requiredPermission: event.target.value || null })}
            />
            <CheckBoxInput id="category-active" label="Categoria ativa" checked={form.isActive} onChange={(event) => setForm({ ...form, isActive: event.target.checked })} />
            <div className={styles.actions}>
              {editing ? (
                <Button
                  variant="outline"
                  text="Cancelar edição"
                  onClick={() => {
                    setEditing(null);
                    setForm(EMPTY);
                  }}
                />
              ) : null}
              <Button text={editing ? "Salvar categoria" : "Criar categoria"} loading={save.isPending} disabled={form.title.trim().length < 2} onClick={() => save.mutate()} />
            </div>
          </FormSection>
        </div>
      </Drawer>
      <Modal
        open={Boolean(deleting)}
        variant="danger"
        title="Excluir categoria?"
        description={`A categoria "${deleting?.title ?? ""}" será removida. Ela não tem artigos.`}
        confirmText="Excluir"
        isLoading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
        onClose={() => setDeleting(null)}
      />
    </>
  );
}
