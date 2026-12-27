"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { CaretRight, ChartBar, ClipboardText, Headset, Kanban, MapPin, Notebook } from "@phosphor-icons/react";

import { PageContainer } from "@/components/layout/PageContainer/PageContainer";
import Card from "@/components/ui/Card/Card";
import PageHeader from "@/components/ui/PageHeader/PageHeader";
import ContextHelp from "@/features/help/components/ContextHelp";
import PageState from "@/components/ui/PageState/PageState";
import { PERMISSIONS } from "@/constants/enums/permissions";
import { useAuth } from "@/contexts/AuthContext";
import { reportsApi } from "@/services/api/reports/reports.api";
import type { ReportCategory, ReportSummary } from "@/services/api/reports/reports.types";
import styles from "./reports.module.css";

const CATEGORY_ORDER: ReportCategory[] = ["implementations", "activities", "tickets", "daily-reports", "units"];
const CATEGORY_ICON: Record<ReportCategory, React.ReactNode> = {
  implementations: <Kanban size={20} />,
  activities: <ClipboardText size={20} />,
  tickets: <Headset size={20} />,
  "daily-reports": <Notebook size={20} />,
  units: <MapPin size={20} />,
};
const CATEGORY_DESCRIPTION: Record<ReportCategory, string> = {
  implementations: "Carteira, status, atrasos, evolução e previsões.",
  activities: "Execução, prazos, responsáveis e planejamento.",
  tickets: "Volume, motivos, responsáveis e tempos de atendimento.",
  "daily-reports": "Registros, aprovações, atividades executadas e equipe.",
  units: "Cadastro, clientes, localização e implantações por unidade.",
};

/**
 * Página inicial dos Relatórios: só aparecem os relatórios cujos módulos de
 * origem o perfil pode acessar (o backend filtra o catálogo).
 */
export default function ReportsPage() {
  const { hasPermission } = useAuth();
  const canAccess = hasPermission(PERMISSIONS.REPORTS);
  const query = useQuery({
    queryKey: ["reports-catalog"],
    queryFn: async () => (await reportsApi.catalog()).data,
    enabled: canAccess,
  });

  if (!canAccess) {
    return (
      <PageContainer>
        <PageState type="forbidden" title="Sem permissão para Relatórios" description="Peça acesso ao módulo de Relatórios ao administrador." />
      </PageContainer>
    );
  }

  const groups = CATEGORY_ORDER.map((category) => ({
    category,
    reports: (query.data ?? []).filter((report) => report.category === category),
  })).filter((group) => group.reports.length);

  return (
    <PageContainer>
      <PageHeader
        title="Relatórios"
        help={<ContextHelp context="reports" />}
        description="Relatórios gerenciais e operacionais com dados reais da plataforma, filtros combináveis e exportação em PDF e Excel."
      />
      {query.isLoading ? (
        <PageState type="loading" title="Carregando relatórios" />
      ) : query.isError ? (
        <PageState type="error" title="Não foi possível carregar os relatórios" action={{ label: "Tentar novamente", onClick: () => void query.refetch() }} />
      ) : groups.length === 0 ? (
        <PageState
          type="empty"
          icon={<ChartBar size={28} />}
          title="Nenhum relatório disponível"
          description="Os relatórios dependem do acesso aos módulos de origem (implantações, atividades, chamados, diário de obra e unidades)."
        />
      ) : (
        <div className={styles.categories}>
          {groups.map((group) => (
            <Card
              key={group.category}
              icon={CATEGORY_ICON[group.category]}
              title={group.reports[0]!.categoryLabel}
              description={CATEGORY_DESCRIPTION[group.category]}
              display="default"
            >
              <ul className={styles.reportList}>
                {group.reports.map((report: ReportSummary) => (
                  <li key={report.key}>
                    <Link href={`/reports/${report.key}`} className={styles.reportLink}>
                      <span className={styles.reportText}>
                        <strong>{report.title}</strong>
                        <small>{report.description}</small>
                      </span>
                      <CaretRight size={16} aria-hidden="true" className={styles.chevron} />
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      )}
    </PageContainer>
  );
}
