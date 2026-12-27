import { PERMISSIONS } from "@/constants/enums/permissions";

/** Restrição de leitura opcional por módulo (vazio = todos os autenticados). */
export const PERMISSION_OPTIONS = [
  { value: "", label: "Todos os usuários" },
  { value: PERMISSIONS.DASHBOARD, label: "Quem acessa o Dashboard" },
  { value: PERMISSIONS.CLIENTS, label: "Quem acessa Empresas" },
  { value: PERMISSIONS.UNITS, label: "Quem acessa Usinas / mapa" },
  { value: PERMISSIONS.IMPLEMENTATIONS, label: "Quem acessa Implantações" },
  { value: PERMISSIONS.ACTIVITIES, label: "Quem acessa Atividades" },
  { value: PERMISSIONS.DAILY_REPORTS, label: "Quem acessa o Diário de Obra" },
  { value: PERMISSIONS.OCCURRENCES, label: "Quem acessa Chamados" },
  { value: PERMISSIONS.REPORTS, label: "Quem acessa Relatórios" },
  { value: PERMISSIONS.SETTINGS, label: "Quem acessa Configurações" },
  { value: PERMISSIONS.USERS, label: "Quem gerencia usuários" },
  { value: PERMISSIONS.HELP_MANAGE, label: "Só quem gerencia a ajuda" },
];
