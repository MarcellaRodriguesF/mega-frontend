import {
  BellSimple,
  BookOpen,
  ChartBar,
  Clipboard,
  ClipboardText,
  GearSix,
  Headset,
  House,
  MapTrifold,
  Notebook,
  RocketLaunch,
  SolarPanel,
  Users,
  type Icon,
} from "@phosphor-icons/react";

import type { StatusBadgeColor } from "@/components/ui/StatusBadge/StatusBadge";
import type { HelpArticleKind, HelpArticleStatus } from "@/services/api/help/help.types";

/** Ícones disponíveis para as categorias (a chave fica gravada no banco). */
export const HELP_ICONS: Record<string, { label: string; Icon: Icon }> = {
  rocket: { label: "Primeiros passos", Icon: RocketLaunch },
  dashboard: { label: "Dashboard", Icon: House },
  companies: { label: "Clientes", Icon: Users },
  units: { label: "Unidades", Icon: SolarPanel },
  implementations: { label: "Implantações", Icon: Clipboard },
  activities: { label: "Atividades", Icon: ClipboardText },
  "daily-reports": { label: "Diário de Obra", Icon: Notebook },
  tickets: { label: "Chamados", Icon: Headset },
  map: { label: "Mapa", Icon: MapTrifold },
  reports: { label: "Relatórios", Icon: ChartBar },
  notifications: { label: "Notificações", Icon: BellSimple },
  settings: { label: "Configurações", Icon: GearSix },
  book: { label: "Documentação", Icon: BookOpen },
};

export const KIND_LABEL: Record<HelpArticleKind, string> = {
  GUIDE: "Guia rápido",
  TUTORIAL: "Passo a passo",
  FAQ: "Perguntas frequentes",
  CONCEPT: "Conceito",
  FLOW: "Fluxo operacional",
};

export const KIND_ORDER: HelpArticleKind[] = ["GUIDE", "TUTORIAL", "FLOW", "CONCEPT", "FAQ"];

export const STATUS_LABEL: Record<HelpArticleStatus, string> = {
  DRAFT: "Rascunho",
  PUBLISHED: "Publicado",
  ARCHIVED: "Arquivado",
};

export const STATUS_COLOR: Record<HelpArticleStatus, StatusBadgeColor> = {
  DRAFT: "yellow",
  PUBLISHED: "green",
  ARCHIVED: "gray",
};

/** Telas com ajuda contextual (chave usada no artigo e no PageHeader). */
export const HELP_CONTEXTS: { value: string; label: string }[] = [
  { value: "dashboard", label: "Dashboard" },
  { value: "companies", label: "Empresas" },
  { value: "units", label: "Usinas / unidades" },
  { value: "implementations", label: "Implantações" },
  { value: "activities", label: "Central de Atividades" },
  { value: "daily-reports", label: "Diário de Obra" },
  { value: "tickets", label: "Chamados" },
  { value: "map", label: "Mapa operacional" },
  { value: "reports", label: "Relatórios" },
  { value: "notifications", label: "Notificações" },
  { value: "settings", label: "Configurações" },
];

export function formatHelpDate(iso: string) {
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "long" }).format(new Date(iso));
}
