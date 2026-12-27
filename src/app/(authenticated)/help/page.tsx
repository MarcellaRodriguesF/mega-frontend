"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";

import { PageContainer } from "@/components/layout/PageContainer/PageContainer";
import Button from "@/components/ui/Button/Button";
import Card from "@/components/ui/Card/Card";
import PageState from "@/components/ui/PageState/PageState";
import ArticleList from "@/features/help/components/ArticleList";
import HelpSearch from "@/features/help/components/HelpSearch";
import HelpIcon from "@/features/help/components/HelpIcon";
import styles from "@/features/help/help.module.css";
import { helpApi } from "@/services/api/help/help.api";

const SUGGESTIONS = [
  "Como cadastrar uma implantação?",
  "Como abrir um chamado?",
  "Como registrar uma atividade?",
  "Como aprovar um diário de obra?",
  "Como cadastrar uma unidade?",
  "Como gerar um relatório?",
  "Como adicionar um cliente?",
];

function HelpHome() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("q") ?? "";
  const query = useQuery({ queryKey: ["help-home"], queryFn: async () => (await helpApi.home()).data });
  const data = query.data;

  return (
    <PageContainer>
      <section className={styles.hero} aria-labelledby="help-title">
        <h1 id="help-title" className={styles.heroTitle}>
          Como podemos ajudar?
        </h1>
        <p className={styles.heroSubtitle}>Encontre orientações, tutoriais e respostas para utilizar a MEGA.</p>
        <HelpSearch key={initialQuery} initialQuery={initialQuery} autoFocus={Boolean(initialQuery)} />
        <div className={styles.suggestions} aria-label="Perguntas comuns">
          {SUGGESTIONS.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              className={styles.suggestion}
              onClick={() => router.replace(`/help?q=${encodeURIComponent(suggestion)}`, { scroll: false })}
            >
              {suggestion}
            </button>
          ))}
        </div>
        {data?.canManage ? <Button variant="outline" text="Gerenciar documentação" onClick={() => router.push("/help/admin")} /> : null}
      </section>

      {query.isLoading ? (
        <PageState type="loading" title="Carregando a Central de Ajuda" />
      ) : query.isError || !data ? (
        <PageState type="error" title="Não foi possível carregar a Central de Ajuda" action={{ label: "Tentar novamente", onClick: () => void query.refetch() }} />
      ) : data.categories.length === 0 ? (
        <PageState
          type="empty"
          title="Ainda não há documentação publicada"
          description={data.canManage ? "Crie categorias e artigos em Gerenciar documentação." : "Os artigos aparecerão aqui assim que forem publicados."}
        />
      ) : (
        <>
          <section aria-labelledby="help-categories">
            <h2 id="help-categories" className={styles.sectionTitle}>
              Categorias
            </h2>
            <div className={styles.categoryGrid}>
              {data.categories.map((category) => {
                return (
                  <Link key={category.slug} href={`/help/categories/${category.slug}`} className={styles.categoryCard}>
                    <span className={styles.categoryIcon} aria-hidden="true">
                      <HelpIcon name={category.icon} />
                    </span>
                    <strong>{category.title}</strong>
                    <p>{category.description}</p>
                    <small>
                      {category.articleCount} {category.articleCount === 1 ? "artigo" : "artigos"}
                    </small>
                  </Link>
                );
              })}
            </div>
          </section>

          <div className={styles.twoColumns}>
            {data.quickStart.length ? (
              <Card title="Comece por aqui" description="Guias rápidos para quem está começando a usar a MEGA." display="default">
                <ArticleList articles={data.quickStart} showCategory />
              </Card>
            ) : null}
            {data.flows.length || data.faqs.length ? (
              <Card title="Como tudo se conecta" description="Fluxos operacionais e perguntas frequentes." display="default">
                <ArticleList articles={[...data.flows, ...data.faqs]} showCategory />
              </Card>
            ) : null}
          </div>
        </>
      )}
    </PageContainer>
  );
}

export default function HelpPage() {
  // useSearchParams exige um limite de Suspense para o build de produção.
  return (
    <Suspense fallback={<PageState type="loading" title="Carregando a Central de Ajuda" />}>
      <HelpHome />
    </Suspense>
  );
}
