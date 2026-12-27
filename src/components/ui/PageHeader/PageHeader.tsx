import type { ReactNode } from "react";
import styles from "./PageHeader.module.css";

export interface PageHeaderProps {
  title: string;
  description?: string;
  action?: ReactNode;
  /** Atalho de ajuda contextual, ao lado do título. */
  help?: ReactNode;
}

export default function PageHeader({
  title,
  description,
  action,
  help,
}: PageHeaderProps) {
  return (
    <div className={styles.pageHeader}>
      <div>
        {help ? (
          <div className={styles.titleRow}>
            <h1 className={styles.title}>{title}</h1>
            {help}
          </div>
        ) : (
          <h1 className={styles.title}>{title}</h1>
        )}
        {description ? (
          <p className={styles.description}>{description}</p>
        ) : null}
      </div>
      {action ? <div className={styles.action}>{action}</div> : null}
    </div>
  );
}
