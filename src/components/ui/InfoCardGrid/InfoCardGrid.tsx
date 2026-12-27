import type { ReactNode } from "react";

import styles from "./InfoCardGrid.module.css";

interface InfoCardGridProps {
  children: ReactNode;
  className?: string;
  quantity?: number;
}

export default function InfoCardGrid({
  children,
  className,
  quantity=3,
}: InfoCardGridProps) {
  const classes = [styles.grid, className].filter(Boolean).join(" ");

  return (
    <div className={classes} style={{ "--quantity": quantity } as React.CSSProperties}>
      {children}
    </div>
  );
}
