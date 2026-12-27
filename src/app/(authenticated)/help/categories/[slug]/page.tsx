"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";

import { PageContainer } from "@/components/layout/PageContainer/PageContainer";
import Card from "@/components/ui/Card/Card";
import PageHeader from "@/components/ui/PageHeader/PageHeader";
import PageState from "@/components/ui/PageState/PageState";
import ArticleList from "@/features/help/components/ArticleList";
import HelpSearch from "@/features/help/components/HelpSearch";
import HelpIcon from "@/features/help/components/HelpIcon";
import { KIND_LABEL, KIND_ORDER } from "@/features/help/help-ui";
import styles from "@/features/help/help.module.css";
import { helpApi } from "@/services/api/help/help.api";

export default function HelpCategoryPage() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const query = useQuery({ queryKey: ["help-category", slug], queryFn: async () => (await helpApi.category(slug)).data, retry: false });
  const data = query.data;

  if (query.isLoading) {
    return (
      <PageContainer>
        <PageState type="loading" title="Carregando categoria" />
      </PageContainer>
    );
  }
  if (query.isError || !data) {
    return (
      <PageContainer>
        <PageState
          type="not-found"
          title="Categoria não encontrada"
          description="Ela pode ter sido removida ou não estar disponível para o seu perfil."
          action={{ label: "Voltar à Central de Ajuda", onClick: () => router.push("/help") }}
        />
      </PageContainer>
    );
  }

  const groups = KIND_ORDER.map((kind) => ({ kind, articles: data.articles.filter((article) => article.kind === kind) })).filter((group) => group.articles.length);

  return (
    <PageContainer>
      <nav aria-label="Navegação da ajuda">
        <ol className={styles.breadcrumb}>
          <li>
            <Link href="/help">Central de Ajuda</Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page">{data.title}</li>
        </ol>
      </nav>
      <PageHeader title={data.title} description={data.description ?? undefined} action={<HelpIcon name={data.icon} size={28} color="var(--color-primary)" />} />
      <HelpSearch />
      {groups.length ? (
        groups.map((group) => (
          <Card key={group.kind} title={KIND_LABEL[group.kind]} display="default">
            <ArticleList articles={group.articles} />
          </Card>
        ))
      ) : (
        <PageState type="empty" title="Nenhum artigo publicado nesta categoria" description="Volte em breve ou pesquise outro assunto." />
      )}
    </PageContainer>
  );
}
