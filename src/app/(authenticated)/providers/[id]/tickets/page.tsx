"use client";

import Link from "next/link";
import { use } from "react";

import Button from "@/components/ui/Button/Button";
import Card from "@/components/ui/Card/Card";
import PageState from "@/components/ui/PageState/PageState";
import { useAuth } from "@/contexts/AuthContext";
import { PERMISSIONS } from "@/constants/enums/permissions";

import styles from "./ProviderTicketsPage.module.css";

export default function ProviderTicketsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { hasPermission } = useAuth();
  if (!hasPermission(PERMISSIONS.OCCURRENCES))
    return <PageState type="forbidden" title="Acesso não permitido" />;

  return (
    <section className={styles.container}>
      <Card title="Chamados do provedor">
        <p className={styles.description}>
          Chamados associados a este provedor cadastrado. O módulo de chamados
          precisa estar habilitado para que os chamados apareçam aqui.
        </p>

        <Link href={`/tickets?providerId=${encodeURIComponent(id)}`}>
          <Button text="Ver chamados do provedor" />
        </Link>
      </Card>
    </section>
  );
}
