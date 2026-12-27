"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "@phosphor-icons/react";

import { PageContainer } from "@/components/layout/PageContainer/PageContainer";
import Button from "@/components/ui/Button/Button";
import Card from "@/components/ui/Card/Card";
import PageState from "@/components/ui/PageState/PageState";
import StatusBadge from "@/components/ui/StatusBadge/StatusBadge";
import ArticleList from "@/features/help/components/ArticleList";
import HelpContent, { headingId } from "@/features/help/components/HelpContent";
import { KIND_LABEL, STATUS_COLOR, STATUS_LABEL, formatHelpDate } from "@/features/help/help-ui";
import styles from "@/features/help/help.module.css";
import { helpApi } from "@/services/api/help/help.api";

export default function HelpArticlePage() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const query = useQuery({ queryKey: ["help-article", slug], queryFn: async () => (await helpApi.article(slug)).data, retry: false });
  const article = query.data;

  if (query.isLoading) {
    return (
      <PageContainer>
        <PageState type="loading" title="Carregando artigo" />
      </PageContainer>
    );
  }
  if (query.isError || !article) {
    return (
      <PageContainer>
        <PageState
          type="not-found"
          title="Artigo não encontrado"
          description="Ele pode ter sido arquivado ou não estar disponível para o seu perfil."
          action={{ label: "Voltar à Central de Ajuda", onClick: () => router.push("/help") }}
        />
      </PageContainer>
    );
  }

  const headings = article.content
    .map((block, index) => (block.type === "heading" ? { id: headingId(block.text, index), text: block.text, level: block.level } : null))
    .filter((item): item is { id: string; text: string; level: 2 | 3 } => Boolean(item));

  return (
    <PageContainer>
      <button
        type="button"
        className={styles.backLink}
        onClick={() => (window.history.length > 1 ? router.back() : router.push(`/help/categories/${article.category.slug}`))}
      >
        <ArrowLeft size={16} aria-hidden="true" /> Voltar
      </button>
      <nav aria-label="Navegação da ajuda">
        <ol className={styles.breadcrumb}>
          <li>
            <Link href="/help">Central de Ajuda</Link>
          </li>
          <li aria-hidden="true">/</li>
          <li>
            <Link href={`/help/categories/${article.category.slug}`}>{article.category.title}</Link>
          </li>
        </ol>
      </nav>

      <div className={styles.articleLayout}>
        <article className={styles.articleMain}>
          <header className={styles.articleHeader}>
            <div className={styles.meta}>
              <StatusBadge label={KIND_LABEL[article.kind]} color="blue" />
              {article.status !== "PUBLISHED" ? <StatusBadge label={STATUS_LABEL[article.status]} color={STATUS_COLOR[article.status]} /> : null}
              <span>Atualizado em {formatHelpDate(article.updatedAt)}</span>
            </div>
            <h1 className={styles.articleTitle}>{article.title}</h1>
            <p className={styles.articleSummary}>{article.summary}</p>
            {article.canManage ? (
              <div>
                <Button variant="outline" text="Editar artigo" onClick={() => router.push(`/help/admin/articles/${article.id}`)} />
              </div>
            ) : null}
          </header>
          <HelpContent blocks={article.content} />
        </article>

        <aside className={styles.aside}>
          {headings.length > 1 ? (
            <nav className={styles.toc} aria-label="Neste artigo">
              <strong>Neste artigo</strong>
              <ol>
                {headings.map((heading) => (
                  <li key={heading.id} className={heading.level === 3 ? styles.tocSub : undefined}>
                    <a href={`#${heading.id}`}>{heading.text}</a>
                  </li>
                ))}
              </ol>
            </nav>
          ) : null}
          {article.related.length ? (
            <Card title="Links relacionados" display="default">
              <ArticleList articles={article.related} showCategory />
            </Card>
          ) : null}
          {article.recommended.length ? (
            <Card title="Artigos recomendados" display="default">
              <ArticleList articles={article.recommended} />
            </Card>
          ) : null}
        </aside>
      </div>
    </PageContainer>
  );
}
