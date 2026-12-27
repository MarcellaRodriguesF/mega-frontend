"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "@phosphor-icons/react";

import { PageContainer } from "@/components/layout/PageContainer/PageContainer";
import Button from "@/components/ui/Button/Button";
import CheckBoxInput from "@/components/ui/CheckBoxInput/CheckBoxInput";
import FormSection from "@/components/ui/FormSection/FormSection";
import IconButton from "@/components/ui/IconButton/IconButton";
import Input from "@/components/ui/Input/Input";
import Modal from "@/components/ui/Modal/Modal";
import PageHeader from "@/components/ui/PageHeader/PageHeader";
import PageState from "@/components/ui/PageState/PageState";
import Select from "@/components/ui/Select/Select";
import StatusBadge from "@/components/ui/StatusBadge/StatusBadge";
import Tabs from "@/components/ui/Tabs/Tabs";
import Textarea from "@/components/ui/Textarea/Textarea";
import { PERMISSIONS } from "@/constants/enums/permissions";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import BlockEditor, { cleanBlocks } from "@/features/help/admin/BlockEditor";
import styles from "@/features/help/admin/admin.module.css";
import { PERMISSION_OPTIONS } from "@/features/help/admin/permission-options";
import HelpContent from "@/features/help/components/HelpContent";
import { HELP_CONTEXTS, KIND_LABEL, STATUS_COLOR, STATUS_LABEL, formatHelpDate } from "@/features/help/help-ui";
import helpStyles from "@/features/help/help.module.css";
import { helpApi } from "@/services/api/help/help.api";
import type { HelpAdminArticle, HelpArticleInput, HelpArticleKind } from "@/services/api/help/help.types";

const EMPTY: HelpArticleInput = {
  categoryId: "",
  title: "",
  summary: "",
  kind: "TUTORIAL",
  keywords: [],
  contextKeys: [],
  content: [],
  requiredPermission: null,
  sortOrder: 0,
  relatedArticleIds: [],
};

function toInput(article: HelpAdminArticle): HelpArticleInput {
  return {
    categoryId: article.categoryId,
    title: article.title,
    slug: article.slug,
    summary: article.summary,
    kind: article.kind,
    keywords: article.keywords,
    contextKeys: article.contextKeys,
    content: article.content,
    requiredPermission: article.requiredPermission,
    sortOrder: article.sortOrder,
    relatedArticleIds: article.relatedArticleIds,
  };
}

export default function HelpArticleEditorPage() {
  const { id } = useParams<{ id: string }>();
  const isNew = id === "new";
  const { hasPermission } = useAuth();
  const canManage = hasPermission(PERMISSIONS.HELP_MANAGE);
  const query = useQuery({
    queryKey: ["help-admin-article", id],
    queryFn: async () => (await helpApi.admin.article(id)).data,
    enabled: canManage && !isNew,
    retry: false,
  });

  if (!canManage) {
    return (
      <PageContainer>
        <PageState type="forbidden" title="Sem permissão para gerenciar a documentação" />
      </PageContainer>
    );
  }
  if (!isNew && query.isLoading) {
    return (
      <PageContainer>
        <PageState type="loading" title="Carregando artigo" />
      </PageContainer>
    );
  }
  if (!isNew && (query.isError || !query.data)) {
    return (
      <PageContainer>
        <PageState type="not-found" title="Artigo não encontrado" />
      </PageContainer>
    );
  }
  // A chave remonta o editor quando o artigo carregado muda (ex.: depois de criar).
  return <Editor key={query.data?.id ?? "new"} article={query.data ?? null} />;
}

function Editor({ article }: { article: HelpAdminArticle | null }) {
  const router = useRouter();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [form, setForm] = useState<HelpArticleInput>(article ? toInput(article) : EMPTY);
  const [keywordsText, setKeywordsText] = useState((article?.keywords ?? []).join(", "));
  const [mode, setMode] = useState("edit");
  const [relatedToAdd, setRelatedToAdd] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  const categories = useQuery({ queryKey: ["help-admin-categories"], queryFn: async () => (await helpApi.admin.categories()).data });
  const allArticles = useQuery({ queryKey: ["help-admin-articles", {}], queryFn: async () => (await helpApi.admin.articles({})).data });
  const articleTitle = (articleId: string) => allArticles.data?.find((item) => item.id === articleId)?.title ?? "Artigo";

  const payload = (): HelpArticleInput => ({
    ...form,
    keywords: keywordsText.split(",").map((item) => item.trim()).filter(Boolean),
    content: cleanBlocks(form.content),
  });
  const onError = (error: unknown) => toast.error(error instanceof Error ? error.message : "Não foi possível salvar o artigo.");
  const afterChange = (saved: HelpAdminArticle) => {
    queryClient.setQueryData(["help-admin-article", saved.id], saved);
    void queryClient.invalidateQueries({ queryKey: ["help-admin-articles"] });
    void queryClient.invalidateQueries({ queryKey: ["help-home"] });
    void queryClient.invalidateQueries({ queryKey: ["help-article"] });
    void queryClient.invalidateQueries({ queryKey: ["help-context"] });
  };

  const save = useMutation({
    mutationFn: async () => (article ? helpApi.admin.update(article.id, payload()) : helpApi.admin.create(payload())),
    onSuccess: (response) => {
      afterChange(response.data);
      toast.success(article ? "Artigo salvo." : "Artigo criado como rascunho.");
      if (!article) router.replace(`/help/admin/articles/${response.data.id}`);
    },
    onError,
  });
  const status = useMutation({
    mutationFn: async (action: "publish" | "unpublish" | "archive" | "restore") => {
      // Publica o que está na tela: salva antes de mudar o status.
      if (action === "publish") await helpApi.admin.update(article!.id, payload());
      return helpApi.admin.changeStatus(article!.id, action);
    },
    onSuccess: (response, action) => {
      afterChange(response.data);
      toast.success({ publish: "Artigo publicado.", unpublish: "Artigo voltou para rascunho.", archive: "Artigo arquivado.", restore: "Artigo restaurado como rascunho." }[action]);
    },
    onError,
  });
  const remove = useMutation({
    mutationFn: () => helpApi.admin.remove(article!.id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["help-admin-articles"] });
      toast.success("Artigo excluído.");
      router.push("/help/admin");
    },
    onError,
  });

  const busy = save.isPending || status.isPending || remove.isPending;
  const canSave = form.title.trim().length >= 3 && form.summary.trim().length >= 3 && Boolean(form.categoryId);

  return (
    <PageContainer>
      <Link href="/help/admin" className={styles.back}>
        <ArrowLeft size={16} aria-hidden="true" /> Gerenciar documentação
      </Link>
      <PageHeader
        title={article ? "Editar artigo" : "Novo artigo"}
        description={
          article
            ? `${STATUS_LABEL[article.status]} · atualizado em ${formatHelpDate(article.updatedAt)}${article.updatedByName ? ` por ${article.updatedByName}` : ""}`
            : "Comece pelo título, pela descrição e pela categoria. O artigo nasce como rascunho."
        }
        action={
          <>
            {article ? <StatusBadge label={STATUS_LABEL[article.status]} color={STATUS_COLOR[article.status]} /> : null}
            {article?.status === "PUBLISHED" ? <Button variant="outline" text="Ver publicado" onClick={() => router.push(`/help/articles/${article.slug}`)} /> : null}
            <Button variant="outline" text={article ? "Salvar" : "Criar rascunho"} loading={save.isPending} disabled={!canSave || busy} onClick={() => save.mutate()} />
            {article && article.status !== "PUBLISHED" ? <Button text="Publicar" disabled={!canSave || busy} onClick={() => status.mutate("publish")} /> : null}
          </>
        }
      />

      <Tabs
        items={[
          { value: "edit", label: "Editar" },
          { value: "preview", label: "Pré-visualizar" },
        ]}
        value={mode}
        onChange={setMode}
      />

      {mode === "preview" ? (
        <article className={helpStyles.articleMain}>
          <header className={helpStyles.articleHeader}>
            <div className={helpStyles.meta}>
              <StatusBadge label={KIND_LABEL[form.kind]} color="blue" />
            </div>
            <h1 className={helpStyles.articleTitle}>{form.title || "Sem título"}</h1>
            <p className={helpStyles.articleSummary}>{form.summary}</p>
          </header>
          <HelpContent blocks={cleanBlocks(form.content)} />
        </article>
      ) : (
        <div className={styles.stack}>
          <FormSection title="Identificação" description="Título e descrição aparecem na busca e nas listas de artigos.">
            <Input id="article-title" label="Título" required maxLength={200} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="Ex.: Como criar uma implantação" />
            <Textarea id="article-summary" label="Descrição resumida" rows={2} maxLength={400} value={form.summary} onChange={(event) => setForm({ ...form, summary: event.target.value })} />
            <div className={styles.row}>
              <Select
                id="article-category"
                label="Categoria"
                placeholder="Selecione"
                options={(categories.data ?? []).map((item) => ({ value: item.id, label: item.title }))}
                value={form.categoryId}
                onChange={(event) => setForm({ ...form, categoryId: event.target.value })}
              />
              <Select
                id="article-kind"
                label="Formato"
                placeholder={null}
                options={(Object.keys(KIND_LABEL) as HelpArticleKind[]).map((kind) => ({ value: kind, label: KIND_LABEL[kind] }))}
                value={form.kind}
                onChange={(event) => setForm({ ...form, kind: event.target.value as HelpArticleKind })}
              />
            </div>
            <Input
              id="article-slug"
              label="Endereço (opcional)"
              placeholder="gerado a partir do título"
              value={form.slug ?? ""}
              maxLength={110}
              onChange={(event) => setForm({ ...form, slug: event.target.value.toLowerCase() || undefined })}
              helperText="Letras minúsculas, números e hífens. Ex.: como-criar-uma-implantacao"
            />
          </FormSection>

          <FormSection title="Busca e organização" description="Palavras-chave ajudam a busca; telas definem onde o artigo aparece como ajuda contextual.">
            <Input
              id="article-keywords"
              label="Palavras-chave (separadas por vírgula)"
              value={keywordsText}
              onChange={(event) => setKeywordsText(event.target.value)}
              placeholder="Ex.: nova implantação, cadastrar, cronograma"
            />
            <fieldset className={styles.checkList}>
              <legend className={styles.muted}>Mostrar como ajuda nas telas</legend>
              {HELP_CONTEXTS.map((context) => (
                <CheckBoxInput
                  key={context.value}
                  id={`context-${context.value}`}
                  label={context.label}
                  checked={form.contextKeys.includes(context.value)}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      contextKeys: event.target.checked ? [...form.contextKeys, context.value] : form.contextKeys.filter((item) => item !== context.value),
                    })
                  }
                />
              ))}
            </fieldset>
            <div className={styles.row}>
              <Select
                id="article-permission"
                label="Visível para"
                placeholder={null}
                options={PERMISSION_OPTIONS}
                value={form.requiredPermission ?? ""}
                onChange={(event) => setForm({ ...form, requiredPermission: event.target.value || null })}
              />
              <Input
                id="article-order"
                label="Ordem na categoria"
                type="number"
                min={0}
                value={String(form.sortOrder)}
                onChange={(event) => setForm({ ...form, sortOrder: Math.max(0, Number(event.target.value) || 0) })}
              />
            </div>
            <div className={styles.related}>
              <div className={styles.addBlock}>
                <Select
                  id="article-related"
                  label="Links relacionados"
                  placeholder="Escolha um artigo"
                  options={(allArticles.data ?? [])
                    .filter((item) => item.id !== article?.id && !form.relatedArticleIds.includes(item.id))
                    .map((item) => ({ value: item.id, label: `${item.title} (${item.category.title})` }))}
                  value={relatedToAdd}
                  onChange={(event) => setRelatedToAdd(event.target.value)}
                />
                <Button
                  variant="outline"
                  text="Adicionar"
                  disabled={!relatedToAdd}
                  onClick={() => {
                    setForm({ ...form, relatedArticleIds: [...form.relatedArticleIds, relatedToAdd] });
                    setRelatedToAdd("");
                  }}
                />
              </div>
              {form.relatedArticleIds.map((relatedId) => (
                <div key={relatedId} className={styles.relatedItem}>
                  <span>{articleTitle(relatedId)}</span>
                  <IconButton action="delete" label={`Remover ${articleTitle(relatedId)}`} onClick={() => setForm({ ...form, relatedArticleIds: form.relatedArticleIds.filter((item) => item !== relatedId) })} />
                </div>
              ))}
            </div>
          </FormSection>

          <FormSection title="Conteúdo" description="Monte o artigo em blocos: passo a passo com capturas, destaques, listas, fluxos e perguntas frequentes.">
            <BlockEditor blocks={form.content} onChange={(content) => setForm({ ...form, content })} />
          </FormSection>

          {article ? (
            <FormSection title="Publicação" description="Arquivar tira o artigo da Central sem apagá-lo. Só rascunhos nunca publicados podem ser excluídos.">
              <div className={styles.actions}>
                {article.status === "PUBLISHED" ? <Button variant="outline" text="Voltar para rascunho" disabled={busy} onClick={() => status.mutate("unpublish")} /> : null}
                {article.status !== "ARCHIVED" ? <Button variant="outline" text="Arquivar" disabled={busy} onClick={() => status.mutate("archive")} /> : null}
                {article.status === "ARCHIVED" ? <Button variant="outline" text="Restaurar como rascunho" disabled={busy} onClick={() => status.mutate("restore")} /> : null}
                {article.status === "DRAFT" && !article.publishedAt ? <Button variant="secondary" text="Excluir rascunho" disabled={busy} onClick={() => setConfirmDelete(true)} /> : null}
              </div>
            </FormSection>
          ) : null}
        </div>
      )}

      <Modal
        open={confirmDelete}
        variant="danger"
        title="Excluir rascunho?"
        description="O rascunho será excluído definitivamente. Esta ação não pode ser desfeita."
        confirmText="Excluir"
        isLoading={remove.isPending}
        onConfirm={() => remove.mutate()}
        onClose={() => setConfirmDelete(false)}
      />
    </PageContainer>
  );
}
