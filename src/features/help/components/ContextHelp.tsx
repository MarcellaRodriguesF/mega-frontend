"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Question } from "@phosphor-icons/react";

import Drawer from "@/components/layout/Drawer/Drawer";
import Button from "@/components/ui/Button/Button";
import PageState from "@/components/ui/PageState/PageState";
import { helpApi } from "@/services/api/help/help.api";
import styles from "../help.module.css";
import ArticleList from "./ArticleList";
import HelpContent from "./HelpContent";

/**
 * Ajuda contextual (ao lado do título das páginas): abre o artigo da tela num
 * Drawer, sem tirar o usuário do que estava fazendo. Some quando não há
 * artigo publicado para a tela.
 */
export default function ContextHelp({ context, label = "Ajuda" }: { context: string; label?: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const query = useQuery({
    queryKey: ["help-context", context],
    queryFn: async () => (await helpApi.context(context)).data,
    staleTime: 5 * 60_000,
  });
  const primary = query.data?.primary;
  if (!query.isLoading && !primary) return null;

  return (
    <>
      <button
        type="button"
        className={styles.contextButton}
        onClick={() => setOpen(true)}
        aria-label={primary ? `Ajuda: ${primary.title}` : "Ajuda desta tela"}
        title={primary?.title ?? "Ajuda desta tela"}
      >
        <Question size={18} aria-hidden="true" />
        {label}
      </button>
      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        title={primary?.title ?? "Ajuda"}
        description={primary?.summary}
        footer={
          primary ? (
            <>
              <Button variant="outline" text="Fechar" onClick={() => setOpen(false)} />
              <Button text="Abrir na Central de Ajuda" onClick={() => router.push(`/help/articles/${primary.slug}`)} />
            </>
          ) : undefined
        }
      >
        {query.isError ? (
          <PageState type="error" title="Não foi possível carregar a ajuda" action={{ label: "Tentar novamente", onClick: () => void query.refetch() }} />
        ) : primary ? (
          <div className={styles.drawerStack}>
            <HelpContent blocks={primary.content} />
            {query.data?.others.length ? (
              <section>
                <h3 className={styles.h3}>Outros artigos desta tela</h3>
                <ArticleList articles={query.data.others} />
              </section>
            ) : null}
          </div>
        ) : (
          <PageState type="loading" title="Carregando ajuda" />
        )}
      </Drawer>
    </>
  );
}
