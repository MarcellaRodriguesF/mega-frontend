"use client";

import Link from "next/link";
import {
  ArrowRight,
  ClockCounterClockwise,
  Headset,
  IdentificationBadge,
  Info,
  ListChecks,
  ShieldCheck,
  Textbox,
  Users,
} from "@phosphor-icons/react";

import { PageContainer } from "@/components/layout/PageContainer/PageContainer";
import PageHeader from "@/components/ui/PageHeader/PageHeader";
import ContextHelp from "@/features/help/components/ContextHelp";
import PageState from "@/components/ui/PageState/PageState";
import { useAuth } from "@/contexts/AuthContext";
import {
  canAccessSettings,
  getVisibleSettingsDestinations,
  type SettingsDestination,
} from "./settings-access";
import styles from "./page.module.css";

const cards = {
  "/templates": {
    title: "Modelos de implantação",
    description:
      "Gerencie modelos, etapas, atividades e requisitos utilizados nas implantações.",
    Icon: ListChecks,
  },
  "/form-templates": {
    title: "Formulários",
    description:
      "Configure formulários, campos e opções utilizados nas atividades operacionais.",
    Icon: Textbox,
  },
  "/settings/ticket-reasons": {
    title: "Motivos de chamados",
    description:
      "Cadastre e gerencie as categorias utilizadas na abertura de chamados.",
    Icon: Headset,
  },
  "/users": {
    title: "Usuários",
    description: "Gerencie os usuários e seus acessos à plataforma.",
    Icon: Users,
  },
  "/access-profiles": {
    title: "Perfis e permissões",
    description:
      "Gerencie perfis de acesso e configure as permissões de cada grupo de usuários.",
    Icon: ShieldCheck,
  },
  "/settings/professional-functions": {
    title: "Funções profissionais",
    description:
      "Cadastre a atuação dos colaboradores (Engenheiro, Técnico...). Não altera permissões.",
    Icon: IdentificationBadge,
  },
  "/settings/audit-logs": {
    title: "Auditoria",
    description:
      "Consulte quem alterou usuários, perfis, permissões e cadastros, e quando.",
    Icon: ClockCounterClockwise,
  },
} satisfies Record<
  SettingsDestination,
  { title: string; description: string; Icon: typeof Users }
>;

export default function SettingsPage() {
  const { hasPermission } = useAuth();

  if (!canAccessSettings(hasPermission)) {
    return (
      <PageContainer>
        <PageState
          type="forbidden"
          title="Sem permissão para configurações"
          description="Você não possui permissão para acessar a central de configurações."
        />
      </PageContainer>
    );
  }

  const destinations = getVisibleSettingsDestinations(hasPermission);

  return (
    <PageContainer>
      <PageHeader
        title="Configurações"
        help={<ContextHelp context="settings" />}
        description="Gerencie os parâmetros e informações da plataforma."
      />

        <section aria-labelledby="settings-resources-title">
          <div className={styles.grid}>
            {destinations.map((href) => {
              const { title, description, Icon } = cards[href];

              return (
                <Link className={styles.card} href={href} key={href}>
                  <span className={styles.cardIcon}>
                    <Icon size={24} weight="duotone" aria-hidden="true" />
                  </span>
                  <span className={styles.cardBody}>
                    <span className={styles.cardTitle}>{title}</span>
                    <span className={styles.cardDescription}>
                      {description}
                    </span>
                    <span className={styles.cardAction}>
                      Acessar <ArrowRight size={16} aria-hidden="true" />
                    </span>
                  </span>
                </Link>
              );
            })}
          </div>
        </section>

        <aside className={styles.info} aria-labelledby="settings-info-title">
          <Info size={22} weight="duotone" aria-hidden="true" />
          <div>
            <h2 id="settings-info-title">Sobre esta central</h2>
            <p>
              As áreas exibidas dependem das permissões do seu perfil. Para
              solicitar acesso a outros recursos, entre em contato com o
              administrador da plataforma.
            </p>
          </div>
        </aside>
    </PageContainer>
  );
}
