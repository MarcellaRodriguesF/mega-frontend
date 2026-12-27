import type { Metadata } from "next";

import AuthShell from "@/features/auth/components/AuthShell";
import styles from "@/features/auth/components/AuthShell.module.css";
import LoginForm from "./loginForm";

export const metadata: Metadata = {
  title: {
    absolute: "MEGA | Acesso",
  },
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ [key: string]: string | string[] | undefined }> }) {
  const params = await searchParams;
  const resetDone = params.reset === "1";
  return (
    <AuthShell>
      <h1 className={styles.title}>Bem-vindo à MEGA</h1>
      <p className={styles.subtitle}>Acesse sua plataforma de gestão.</p>
      <LoginForm notice={resetDone ? "Senha redefinida. Entre com a nova senha." : null} />
    </AuthShell>
  );
}
