"use client";

import { Factory } from "@phosphor-icons/react";

import { useUnit } from "@/contexts/UnitContext";

import Card from "@/components/ui/Card/Card";
import Button from "@/components/ui/Button/Button";
import InfoCardGrid from "@/components/ui/InfoCardGrid/InfoCardGrid";
import InfoField from "@/components/ui/InfoField/InfoField";
import StatusBadge from "@/components/ui/StatusBadge/StatusBadge";
import { UnitTypeLabel } from "@/constants/enums/units/unit-type.enum";
import {
  UnitStatusLabel,
  UnitStatusColor,
} from "@/constants/enums/units/unit-status.enum";
import AddressCard from "@/components/ui/AddressCard/AddressCard";
import UnitDrawer, {
  type UnitDrawerScope,
} from "@/features/units/components/UnitDrawer/UnitDrawer";
import UnitConnectivityCard from "@/features/units/components/UnitConnectivityCard/UnitConnectivityCard";
import UnitConnectivityDrawer from "@/features/units/components/UnitConnectivityDrawer/UnitConnectivityDrawer";
import { UnitConnectivity } from "@/services/api/unit-connectivities/unit-connectivities.types";
import { unitConnectivitiesApi } from "@/services/api/unit-connectivities/unit-connectivities.api";
import { UnitConnectivityFormData } from "@/features/units/schemas/unit-connectivity-form.schema";
import {
  getUnitConnectivityErrorMessage,
  toUnitConnectivityPayload,
} from "@/features/units/unit-connectivity";
import { useQueryClient } from "@tanstack/react-query";
import { useDrawer } from "@/hooks/useDrawer";
import { useToast } from "@/contexts/ToastContext";
import { unitsApi } from "@/services/api/units/units.api";
import { ApiError } from "@/services/api/api-client";
import { getApiErrorMessage } from "@/services/api/error-messages";
import type { UnitFormData } from "@/features/units/schemas/unit-form.schema";

export default function UnitGeneralPage() {
  const { unit, updateUnit } = useUnit();

  const address = unit.address;
  const queryClient = useQueryClient();
  const { openDrawer, closeDrawer } = useDrawer();
  const toast = useToast();

  function handleEditUnit(scope: UnitDrawerScope = "all") {
    openDrawer(
      <UnitDrawer
        open
        mode="edit"
        scope={scope}
        initialData={unit}
        onClose={closeDrawer}
        onSubmit={async (data: UnitFormData) => {
          try {
            const payload =
              scope === "location" ? { address: data.address } : data;
            const response = await unitsApi.update(unit.id, payload);
            updateUnit(response.data);
            closeDrawer();
            toast.success(
              scope === "location"
                ? "A localização foi atualizada com sucesso."
                : "A unidade foi atualizada com sucesso.",
              {
                title:
                  scope === "location"
                    ? "Localização atualizada!"
                    : "Unidade atualizada!",
              },
            );
          } catch (error) {
            const message =
              error instanceof ApiError
                ? getApiErrorMessage(error.code, error.message)
                : "Não foi possível atualizar a unidade. Tente novamente.";

            toast.error(message, {
              title:
                scope === "location"
                  ? "Erro ao atualizar localização"
                  : "Erro ao atualizar unidade",
            });
          }
        }}
      />,
    );
  }

  async function refreshConnectivities() {
    await queryClient.invalidateQueries({
      queryKey: ["unit-connectivities", unit.id],
    });
  }

  function handleCreateConnectivity() {
    openDrawer(
      <UnitConnectivityDrawer
        open
        mode="create"
        onClose={closeDrawer}
        onSubmit={async (data) => {
          await unitConnectivitiesApi.create({
            unitId: unit.id,
            ...toUnitConnectivityPayload(data),
          });

          await refreshConnectivities();
          closeDrawer();
          toast.success("A conexão foi cadastrada com sucesso.", {
            title: "Conexão cadastrada!",
          });
        }}
      />
    );
  }

  function handleEditConnectivity(connectivity: UnitConnectivity) {
    openDrawer(
      <UnitConnectivityDrawer
        open
        mode="edit"
        connectivity={connectivity}
        onClose={closeDrawer}
        onSubmit={async (data: UnitConnectivityFormData) => {
          await unitConnectivitiesApi.update(
            connectivity.id,
            toUnitConnectivityPayload(data)
          );

          await refreshConnectivities();
          closeDrawer();
          toast.success("A conexão foi atualizada com sucesso.", {
            title: "Conexão atualizada!",
          });
        }}
      />
    );
  }

  async function handleInactivateConnectivity(connectivity: UnitConnectivity) {
    try {
      await unitConnectivitiesApi.delete(connectivity.id);
      await refreshConnectivities();
      toast.success("A conectividade foi excluída desta unidade.", {
        title: "Conectividade excluída!",
      });
    } catch (error) {
      toast.error(getUnitConnectivityErrorMessage(error), {
        title: "Erro ao excluir conectividade",
      });
      throw error;
    }
  }

  return (
    <InfoCardGrid>
      <Card
        title="Informações da unidade"
        icon={<Factory size={20} />}
        actions={
          <Button
            variant="outline"
            text="Editar unidade"
            onClick={() => handleEditUnit()}
          />
        }
      >
        <InfoField label="Nome" value={unit.name} />
        <InfoField label="Empresa" value={unit.company.tradeName} />
        <InfoField
          label="Tipo de unidade"
          value={
            UnitTypeLabel[unit.type as keyof typeof UnitTypeLabel] ?? unit.type
          }
        />
        <InfoField
          label="Status"
          value={
            <StatusBadge
              label={UnitStatusLabel[unit.status]}
              color={UnitStatusColor(unit.status) as "green" | "red"}
            />
          }
        />{" "}
      </Card>

      <UnitConnectivityCard
        unitId={unit.id}
        onCreate={handleCreateConnectivity}
        onEdit={handleEditConnectivity}
        onDelete={handleInactivateConnectivity}
      />

      <AddressCard
        title="Localização"
        address={address}
        latitude={address?.latitude}
        longitude={address?.longitude}
        locationName={unit.name}
        onEdit={() => handleEditUnit("location")}
      />
    </InfoCardGrid>
  );
}
