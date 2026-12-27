"use client";

import { PageContainer } from "@/components/layout/PageContainer/PageContainer";
import PageHeader from "@/components/ui/PageHeader/PageHeader";
import ContextHelp from "@/features/help/components/ContextHelp";
import PageState from "@/components/ui/PageState/PageState";
import { PERMISSIONS } from "@/constants/enums/permissions";
import { useAuth } from "@/contexts/AuthContext";
import OperationalMap from "@/features/operational-map/components/OperationalMap/OperationalMap";

/**
 * Mapa Operacional. Mesma permissão do endpoint (UNITS_ACCESS); as camadas de
 * implantações e atividades seguem as permissões desses módulos no backend.
 */
export default function OperationalMapPage() {
  const { hasPermission } = useAuth();

  if (!hasPermission(PERMISSIONS.UNITS)) {
    return (
      <PageContainer>
        <PageState
          type="forbidden"
          title="Sem permissão para o mapa"
          description="O mapa operacional é restrito a usuários com acesso ao módulo de unidades."
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <PageHeader
        title="Mapa operacional"
        help={<ContextHelp context="map" />}
        description="Unidades, implantações abertas e atividades pendentes, posicionadas pela unidade vinculada."
      />
      <OperationalMap />
    </PageContainer>
  );
}
