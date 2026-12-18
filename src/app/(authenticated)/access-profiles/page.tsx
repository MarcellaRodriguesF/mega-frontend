"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";

import Button from "@/components/ui/Button/Button";
import { PageContainer } from "@/components/layout/PageContainer/PageContainer";
import PageHeader from "@/components/ui/PageHeader/PageHeader";
import PageState from "@/components/ui/PageState/PageState";
import { useAuth } from "@/contexts/AuthContext";
import { PERMISSIONS } from "@/constants/enums/permissions";

import AccessProfileDrawer from "@/features/access-profiles/components/AccessProfileDrawer/AccessProfileDrawer";
import AccessProfileList from "@/features/access-profiles/components/AccessProfileList/AccessProfileList";

import type { AccessProfileFormData } from "@/features/access-profiles/schemas/access-profile-form.schema";
import type { AccessProfile } from "@/services/api/access-profiles/access-profiles.types";

import { accessProfilesApi } from "@/services/api/access-profiles/access-profiles.api";

import { useToast } from "@/contexts/ToastContext";
import { useDrawer } from "@/hooks/useDrawer";

import { ApiError } from "@/services/api/api-client";
import { getApiErrorMessage } from "@/services/api/error-messages";

export default function AccessProfilesPage() {
  const router = useRouter();
  const { hasPermission } = useAuth();
  const canAccess = hasPermission(PERMISSIONS.ACCESS_PROFILES);
  const canAccessRef = useRef(canAccess);

  const [isForbidden, setIsForbidden] = useState(false);

  const toast = useToast();
  const { openDrawer, closeDrawer } = useDrawer();

  useEffect(() => {
    canAccessRef.current = canAccess && !isForbidden;
    if (!canAccess || isForbidden) closeDrawer();
  }, [canAccess, isForbidden, closeDrawer]);

  const profilesQuery = useQuery({
    queryKey: ["access-profiles-page"],
    enabled: canAccess && !isForbidden,
    retry: false,
    gcTime: 0,
    staleTime: 0,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      try {
        const response = await accessProfilesApi.findAll();
        return response.data;
      } catch (err) {
        if (err instanceof ApiError && err.status === 403) {
          setIsForbidden(true);
        } else {
          const message =
            err instanceof ApiError
              ? getApiErrorMessage(err.code, err.message)
              : "Não foi possível carregar os perfis de acesso.";
          toast.error(message, { title: "Erro ao carregar perfis" });
        }
        throw err;
      }
    },
  });
  const profiles = profilesQuery.data ?? [];
  const isListLoading = profilesQuery.isFetching;

  async function handleCreateAccessProfile(data: AccessProfileFormData) {
    if (!canAccessRef.current) {
      throw new Error("Sem permissão para cadastrar perfis de acesso.");
    }
    try {
      const response = await accessProfilesApi.create({
        name: data.name,
        description: data.description.trim() || null,
        permissionCodes: [],
      });

      closeDrawer();

      toast.success("O perfil foi criado com sucesso.", {
        title: "Perfil cadastrado!",
      });

      router.push(`/access-profiles/${response.data.id}`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 403 && err.code === "FORBIDDEN") {
        setIsForbidden(true);
        throw err;
      }
      const message =
        err instanceof ApiError
          ? getApiErrorMessage(err.code, err.message)
          : "Não foi possível cadastrar o perfil. Tente novamente.";

      toast.error(message, {
        title: "Erro ao cadastrar perfil",
      });

      throw err;
    }
  }

  function handleOpenCreateDrawer() {
    openDrawer(
      <AccessProfileDrawer
        open
        onClose={closeDrawer}
        onSubmit={handleCreateAccessProfile}
      />,
    );
  }

  function handleOpenProfile(profile: AccessProfile) {
    router.push(`/access-profiles/${profile.id}`);
  }

  if (!canAccess || isForbidden) {
    return (
      <PageContainer>
        <PageState
          type="forbidden"
          title="Sem permissão para perfis de acesso"
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <PageHeader
        title="Perfis de acesso"
        description="Gerencie os perfis e configure as permissões de cada grupo de usuários."
        action={<Button text="Novo perfil" onClick={handleOpenCreateDrawer} />}
      />

      {profilesQuery.isError ? (
        <PageState
          type="error"
          title="Não foi possível carregar os perfis de acesso"
          action={{
            label: "Tentar novamente",
            onClick: () => void profilesQuery.refetch(),
          }}
        />
      ) : (
        <AccessProfileList
          profiles={profiles}
          isLoading={isListLoading}
          onEdit={handleOpenProfile}
        />
      )}
    </PageContainer>
  );
}
