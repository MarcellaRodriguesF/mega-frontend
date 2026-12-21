import { redirect } from "next/navigation";

/**
 * O painel virou a aba "Painel" da listagem de implantações. A rota antiga
 * redireciona para lá, preservando links e favoritos existentes.
 */
export default function ImplementationDashboardRedirect() {
  redirect("/implementations?tab=painel");
}
