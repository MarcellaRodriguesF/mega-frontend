import Link from "next/link";
import { CaretRight } from "@phosphor-icons/react";

import type { HelpArticleSummary } from "@/services/api/help/help.types";
import { KIND_LABEL } from "../help-ui";
import styles from "../help.module.css";

export default function ArticleList({ articles, showCategory = false }: { articles: HelpArticleSummary[]; showCategory?: boolean }) {
  return (
    <ul className={styles.articleList}>
      {articles.map((article) => (
        <li key={article.id}>
          <Link href={`/help/articles/${article.slug}`} className={styles.articleRow}>
            <span className={styles.articleRowText}>
              <strong>{article.title}</strong>
              <small>
                {showCategory ? `${article.category.title} · ` : ""}
                {KIND_LABEL[article.kind]} — {article.summary}
              </small>
            </span>
            <CaretRight size={16} aria-hidden="true" className={styles.chevron} />
          </Link>
        </li>
      ))}
    </ul>
  );
}
