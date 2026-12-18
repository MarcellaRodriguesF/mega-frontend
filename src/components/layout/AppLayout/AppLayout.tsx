"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import Header from "../Header/Header";
import Sidebar from "../Sidebar/Sidebar";
import styles from "./AppLayout.module.css";

const SIDEBAR_STORAGE_KEY = "mega-sidebar";

interface AppLayoutProps {
  children: ReactNode;
}

export default function AppLayout({ children }: AppLayoutProps) {
  // Expandido por padrão em telas largas (rótulos visíveis); a escolha do
  // usuário fica salva. Este layout só renderiza no cliente (após a sessão).
  const [isCollapsed, setIsCollapsed] = useState(() => {
    if (typeof window === "undefined") return false;
    const saved = window.localStorage.getItem(SIDEBAR_STORAGE_KEY);
    if (saved === "collapsed") return true;
    if (saved === "expanded") return false;
    return window.innerWidth < 1280;
  });
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  const sidebarRef = useRef<HTMLElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  const toggleSidebar = useCallback(() => {
    setIsCollapsed((previous) => {
      const next = !previous;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? "collapsed" : "expanded");
      } catch {
        // armazenamento indisponível: só não lembra a preferência
      }
      return next;
    });
  }, []);

  const closeMobileMenu = useCallback(() => {
    setIsMobileOpen(false);
  }, []);

  const openMobileMenu = useCallback(() => {
    setIsMobileOpen(true);
  }, []);

  useEffect(() => {
    if (!isMobileOpen) return;

    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = "hidden";

    const focusTimeout = window.setTimeout(() => {
      sidebarRef.current
        ?.querySelector<HTMLButtonElement>("[data-mobile-close]")
        ?.focus();
    }, 0);

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsMobileOpen(false);
        return;
      }

      if (event.key !== "Tab" || !sidebarRef.current) return;

      const elements = sidebarRef.current.querySelectorAll<HTMLElement>(
        "a[href], button:not(:disabled)"
      );

      const first = elements[0];
      const last = elements[elements.length - 1];

      if (!first || !last) return;

      if (!sidebarRef.current.contains(document.activeElement)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.clearTimeout(focusTimeout);
      window.removeEventListener("keydown", handleKeyDown);
      menuButtonRef.current?.focus();
    };
  }, [isMobileOpen]);

  return (
    <div className={styles.appShell}>
      <a href="#conteudo-principal" className={styles.skipLink}>
        Pular para o conteúdo
      </a>

      <Sidebar
        collapsed={isCollapsed}
        mobileMenuOpen={isMobileOpen}
        onClose={closeMobileMenu}
        onToggleCollapse={toggleSidebar}
        sidebarRef={sidebarRef}
      />

      <div
        className={`${styles.workspace} ${
          isCollapsed ? styles.workspaceCollapsed : ""
        }`}
      >
        <Header
          onMenuClick={openMobileMenu}
          menuButtonRef={menuButtonRef}
          mobileMenuOpen={isMobileOpen}
          sidebarCollapsed={isCollapsed}
        />

        <div id="conteudo-principal" className={styles.main} tabIndex={-1}>
          {children}
        </div>
      </div>
    </div>
  );
}
