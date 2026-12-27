import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChartLineUp, ClipboardText, MapTrifold } from "@phosphor-icons/react/dist/ssr";

import styles from "./AuthShell.module.css";

const HIGHLIGHTS = [
  { Icon: ClipboardText, text: "Implantações, atividades e prazos sob controle" },
  { Icon: MapTrifold, text: "Equipes de campo e operação conectadas" },
  { Icon: ChartLineUp, text: "Relatórios prontos para o cliente" },
];

/**
 * Estrutura das páginas públicas de acesso (login, recuperação e redefinição):
 * área institucional com a logo oficial e área do formulário. No celular, a
 * área institucional vira um cabeçalho compacto e o formulário vem primeiro.
 */
export default function AuthShell({ children }: { children: ReactNode }) {
  return (
    <main className={styles.page}>
      <aside className={styles.brand} aria-label="MEGA Soluções Telecom">
        <Link href="/login" className={styles.logoLink} aria-label="MEGA — página de acesso">
          <Image src="/images/logomega.png" alt="MEGA Soluções Telecom" width={180} height={56} priority className={styles.logo} />
        </Link>

        <div className={styles.brandBody}>
          <p className={styles.kicker}>Plataforma de gestão operacional</p>
          <h2 className={styles.headline}>Da implantação ao relatório, toda a operação em um só lugar.</h2>
          <ul className={styles.highlights}>
            {HIGHLIGHTS.map(({ Icon, text }) => (
              <li key={text}>
                <span className={styles.highlightIcon} aria-hidden="true">
                  <Icon size={18} weight="bold" />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>

        {/* Rede de sinal e rota entre pontos de operação (retoma os arcos da logo). */}
        <svg className={styles.art} viewBox="0 0 560 300" aria-hidden="true" focusable="false">
          <defs>
            <linearGradient id="auth-route" x1="0" x2="1" y1="0" y2="0">
              <stop offset="0" stopColor="#4fc676" stopOpacity="0.15" />
              <stop offset="1" stopColor="#046939" stopOpacity="0.75" />
            </linearGradient>
          </defs>
          <g fill="none" stroke="#046939" strokeLinecap="round">
            <path d="M420 92a46 46 0 0 1 46 46" strokeWidth="7" opacity="0.55" />
            <path d="M420 58a80 80 0 0 1 80 80" strokeWidth="7" opacity="0.3" />
            <path d="M420 24a114 114 0 0 1 114 114" strokeWidth="7" opacity="0.14" />
          </g>
          <path d="M30 250 C 120 250, 140 170, 220 175 S 330 230, 410 150" fill="none" stroke="url(#auth-route)" strokeWidth="4" strokeDasharray="2 12" strokeLinecap="round" />
          <g>
            <circle cx="30" cy="250" r="9" fill="#ffffff" stroke="#4fc676" strokeWidth="4" />
            <circle cx="220" cy="175" r="11" fill="#ffffff" stroke="#046939" strokeWidth="4" />
            <circle cx="410" cy="150" r="15" fill="#046939" />
            <circle cx="410" cy="150" r="27" fill="none" stroke="#046939" strokeWidth="2" opacity="0.25" />
          </g>
        </svg>

        <p className={styles.footnote}>MEGA Soluções Telecom</p>
      </aside>

      <section className={styles.panel}>
        <div className={styles.card}>{children}</div>
      </section>
    </main>
  );
}
