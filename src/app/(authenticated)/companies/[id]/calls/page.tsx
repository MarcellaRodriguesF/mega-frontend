"use client";

import Link from "next/link";
import { use } from "react";
import Button from "@/components/ui/Button/Button";
import Card from "@/components/ui/Card/Card";
import PageState from "@/components/ui/PageState/PageState";
import { useAuth } from "@/contexts/AuthContext";
import { PERMISSIONS } from "@/constants/enums/permissions";

export default function CompanyCallsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { hasPermission } = useAuth();
  if (!hasPermission(PERMISSIONS.OCCURRENCES))
    return <PageState type="forbidden" title="Acesso não permitido" />;
  return (
    <Card title="Chamados da empresa">
      <p>Chamados vinculados a este cliente.</p>
      <Link href={`/tickets?companyId=${encodeURIComponent(id)}`}>
        <Button text="Ver chamados da empresa" />
      </Link>
    </Card>
  );
}
