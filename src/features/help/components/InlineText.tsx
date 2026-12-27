import Link from "next/link";
import type { ReactNode } from "react";

import styles from "../help.module.css";

const TOKEN = /(\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/g;
const SAFE_URL = /^(\/(?!\/)[^\s]*|https:\/\/[^\s]+)$/;

/**
 * Marcação mínima dos artigos: **negrito** e [rótulo](url). Gera elementos
 * React (nada de HTML injetado). Links internos usam a navegação do Next;
 * externos abrem em nova aba. URLs fora do padrão viram texto.
 */
export default function InlineText({ text }: { text: string }) {
  const parts = text.split(TOKEN).filter(Boolean);
  return (
    <>
      {parts.map((part, index): ReactNode => {
        if (part.startsWith("**") && part.endsWith("**")) return <strong key={index}>{part.slice(2, -2)}</strong>;
        const link = part.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
        if (link) {
          const [, label, url] = link;
          if (!url || !SAFE_URL.test(url)) return label;
          return url.startsWith("/") ? (
            <Link key={index} href={url} className={styles.inlineLink}>
              {label}
            </Link>
          ) : (
            <a key={index} href={url} target="_blank" rel="noreferrer noopener" className={styles.inlineLink}>
              {label}
            </a>
          );
        }
        return part;
      })}
    </>
  );
}
