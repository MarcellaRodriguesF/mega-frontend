import type { RefObject } from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { PERMISSIONS } from "@/constants/enums/permissions";
import { SETTINGS_DESTINATIONS } from "@/app/(authenticated)/settings/settings-access";
import { notificationsApi } from "@/services/api/notifications/notifications.api";
import { UNREAD_COUNT_REFRESH_MS, unreadBadgeLabel } from "@/features/notifications/notification-links";
import {
  ChartBar,
  Clipboard,
  ClipboardText,
  Headset,
  House,
  GearSix,
  SolarPanel,
  Users,
  WifiHigh,
  X,
  List,
  Bell,
  MapTrifold,
  Notebook,
  type Icon,
  Question,
} from "@phosphor-icons/react";
import styles from "./Sidebar.module.css";

interface SidebarProps {
  collapsed: boolean;
  mobileMenuOpen: boolean;
  onClose: () => void;
  onToggleCollapse: () => void;
  sidebarRef: RefObject<HTMLElement | null>;
}

export default function Sidebar({
  collapsed,
  mobileMenuOpen,
  onClose,
  onToggleCollapse,
  sidebarRef,
}: SidebarProps) {
  const pathname = usePathname();
  const { hasPermission } = useAuth();
  // Chamados também notificam (Entrega 5).
  const canAccessNotifications =
    hasPermission(PERMISSIONS.IMPLEMENTATIONS) ||
    hasPermission(PERMISSIONS.ACTIVITIES) ||
    hasPermission(PERMISSIONS.OCCURRENCES) ||
    hasPermission(PERMISSIONS.DAILY_REPORTS);
  // Uma única consulta compartilhada (mesma chave na página de notificações).
  // Atualiza a cada 60 s só com a aba visível e ao voltar para a aba.
  const notificationsCountQuery = useQuery({
    queryKey: ["notifications", "unread-count"],
    queryFn: () => notificationsApi.unreadCount(),
    enabled: canAccessNotifications,
    refetchInterval: UNREAD_COUNT_REFRESH_MS,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    staleTime: 15_000,
  });
  const unreadNotifications = notificationsCountQuery.data?.data.count ?? 0;

  // Menu agrupado por finalidade. Visibilidade segue as permissões existentes.
  const navigationGroups: {
    label: string;
    items: { label: string; href: string; Icon: Icon; visible: boolean; soon?: boolean }[];
  }[] = [
    {
      label: "Visão geral",
      items: [{ label: "Dashboard", href: "/dashboard", Icon: House, visible: hasPermission(PERMISSIONS.DASHBOARD) }],
    },
    {
      label: "Operação",
      items: [
        { label: "Implantações", href: "/implementations", Icon: Clipboard, visible: hasPermission(PERMISSIONS.IMPLEMENTATIONS) },
        { label: "Atividades", href: "/activities", Icon: ClipboardText, visible: hasPermission(PERMISSIONS.ACTIVITIES) },
        { label: "Diário de Obra", href: "/daily-reports", Icon: Notebook, visible: hasPermission(PERMISSIONS.DAILY_REPORTS) },
        { label: "Chamados", href: "/tickets", Icon: Headset, visible: hasPermission(PERMISSIONS.OCCURRENCES) },
        // Mesma permissão do endpoint /operational-map.
        { label: "Mapa operacional", href: "/map", Icon: MapTrifold, visible: hasPermission(PERMISSIONS.UNITS) },
        // Quem recebe notificações (implantações, atividades ou chamados) vê o item.
        { label: "Notificações", href: "/notifications", Icon: Bell, visible: canAccessNotifications },
      ],
    },
    {
      label: "Cadastros",
      items: [
        { label: "Empresas", href: "/companies", Icon: Users, visible: hasPermission(PERMISSIONS.CLIENTS) },
        { label: "Usinas", href: "/units", Icon: SolarPanel, visible: hasPermission(PERMISSIONS.UNITS) },
        { label: "Provedores", href: "/providers", Icon: WifiHigh, visible: hasPermission(PERMISSIONS.PROVIDERS) },
      ],
    },
    {
      label: "Administração",
      items: [
        { label: "Relatórios", href: "/reports", Icon: ChartBar, visible: hasPermission(PERMISSIONS.REPORTS) },
        { label: "Configurações", href: "/settings", Icon: GearSix, visible: hasPermission(PERMISSIONS.SETTINGS) },
      ],
    },
    {
      label: "Suporte",
      // Central de Ajuda: todos os usuários autenticados (o conteúdo respeita as permissões).
      items: [{ label: "Ajuda", href: "/help", Icon: Question, visible: true }],
    },
  ];

  return (
    <>
      {/* Fundo escurecido no mobile */}
      <button
        type="button"
        className={`${styles.backdrop} ${
          mobileMenuOpen ? styles.backdropVisible : ""
        }`}
        aria-label="Fechar menu de navegação"
        tabIndex={mobileMenuOpen ? 0 : -1}
        onClick={onClose}
      />

      <aside
        className={[
          styles.sidebar,
          collapsed ? styles.collapsed : "",
          mobileMenuOpen ? styles.mobileOpen : "",
        ].join(" ")}
        id="mega-sidebar"
        ref={sidebarRef}
        aria-label="Barra lateral"
      >
        {/* Cabeçalho */}
        <div className={styles.sidebarTop}>
          <button
            className={styles.topToggleButton}
            type="button"
            aria-label={
              collapsed ? "Expandir menu lateral" : "Recolher menu lateral"
            }
            aria-pressed={collapsed}
            onClick={onToggleCollapse}
            title={collapsed ? "Expandir menu" : "Recolher menu"}
          >
            <List size={22} weight="regular" aria-hidden="true" />
          </button>

          <button
            className={styles.closeButton}
            type="button"
            aria-label="Fechar menu de navegação"
            onClick={onClose}
          >
            <X size={21} weight="regular" aria-hidden="true" />
          </button>
        </div>

        {/* Navegação */}
        <nav className={styles.navigation} aria-label="Navegação principal">
          {navigationGroups.map((group) => {
            const items = group.items.filter((item) => item.visible);
            if (!items.length) return null;
            return (
              <div className={styles.navGroup} key={group.label} role="group" aria-label={group.label}>
                <span className={styles.groupLabel} data-group-label aria-hidden="true">
                  {group.label}
                </span>
                {items.map(({ label, href, Icon: ItemIcon, soon }) => {
                  if (soon) {
                    return (
                      <span
                        className={`${styles.navLink} ${styles.navLinkDisabled}`}
                        key={href}
                        aria-disabled="true"
                        title={collapsed ? `${label} (em breve)` : undefined}
                      >
                        <ItemIcon size={20} weight="regular" aria-hidden="true" />
                        <span className={styles.navText}>{label}</span>
                        <span className={styles.soonBadge}>em breve</span>
                      </span>
                    );
                  }
                  const active =
                    pathname === href ||
                    pathname.startsWith(`${href}/`) ||
                    (href === "/settings" &&
                      SETTINGS_DESTINATIONS.some(
                        (destination) =>
                          pathname === destination.href ||
                          pathname.startsWith(`${destination.href}/`),
                      ));

                  return (
                    <Link
                      className={`${styles.navLink} ${active ? styles.activeLink : ""}`}
                      href={href}
                      key={href}
                      aria-label={label}
                      aria-current={active ? "page" : undefined}
                      title={collapsed ? label : undefined}
                      onClick={onClose}
                    >
                      <ItemIcon size={20} weight={active ? "fill" : "regular"} aria-hidden="true" />

                      <span className={styles.navText}>{label}</span>
                      {href === "/notifications" && unreadNotifications > 0 ? (
                        <span
                          className={styles.notificationBadge}
                          aria-label={`${unreadNotifications} não lidas`}
                        >
                          {unreadBadgeLabel(unreadNotifications)}
                        </span>
                      ) : null}
                    </Link>
                  );
                })}
              </div>
            );
          })}
        </nav>
      </aside>
    </>
  );
}
