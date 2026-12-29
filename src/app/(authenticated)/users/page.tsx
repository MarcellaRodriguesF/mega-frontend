"use client";

import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";

import Button from "@/components/ui/Button/Button";
import { PageContainer } from "@/components/layout/PageContainer/PageContainer";
import PageHeader from "@/components/ui/PageHeader/PageHeader";
import PageState from "@/components/ui/PageState/PageState";
import { useAuth } from "@/contexts/AuthContext";
import { PERMISSIONS } from "@/constants/enums/permissions";

import UserList from "@/features/users/components/UserList/UserList";

import type { UserFormData } from "@/features/users/schemas/user-form.schema";

import type { User } from "@/services/api/users/users.types";

import { usersApi } from "@/services/api/users/users.api";
import { accessProfilesApi } from "@/services/api/access-profiles/access-profiles.api";
import { professionalFunctionsApi, professionalFunctionsKeys } from "@/services/api/professional-functions/professional-functions.api";

import { useToast } from "@/contexts/ToastContext";
import { useDrawer } from "@/hooks/useDrawer";

import { ApiError } from "@/services/api/api-client";
import { describeApiError } from "@/services/api/error-messages";
import UserDrawer from "@/features/users/components/UserDrawer/UserDrawer";

export default function UsersPage() {
  const { hasPermission, user: currentUser } = useAuth();
  const canAccess = hasPermission(PERMISSIONS.USERS);
  const canListProfiles = hasPermission(PERMISSIONS.ACCESS_PROFILES);
  const permissionsRef = useRef({ canAccess, canListProfiles });
  const [isForbidden, setIsForbidden] = useState(false);
  const [isProfileCatalogForbidden, setIsProfileCatalogForbidden] =
    useState(false);
  const canUseProfileCatalog = canListProfiles && !isProfileCatalogForbidden;

  const toast = useToast();
  const { openDrawer, closeDrawer } = useDrawer();

  useEffect(() => {
    permissionsRef.current = {
      canAccess: canAccess && !isForbidden,
      canListProfiles: canUseProfileCatalog,
    };
    if (!canAccess || isForbidden) closeDrawer();
  }, [canAccess, canUseProfileCatalog, isForbidden, closeDrawer]);

  const usersQuery = useQuery({
    queryKey: ["users-page"],
    enabled: canAccess && !isForbidden,
    retry: false,
    gcTime: 0,
    staleTime: 0,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      try {
        const response = await usersApi.findAll();
        return response.data;
      } catch (error) {
        if (error instanceof ApiError && error.status === 403) {
          setIsForbidden(true);
        } else {
          const message =
            error instanceof ApiError
              ? describeApiError(error)
              : "Não foi possível carregar os usuários.";
          toast.error(message, { title: "Erro ao carregar usuários" });
        }
        throw error;
      }
    },
  });

  const profilesQuery = useQuery({
    queryKey: ["users-page-access-profiles"],
    enabled: canAccess && !isForbidden && canUseProfileCatalog,
    retry: false,
    gcTime: 0,
    staleTime: 0,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      try {
        const response = await accessProfilesApi.findAll();
        return response.data;
      } catch (error) {
        if (error instanceof ApiError && error.status === 403) {
          setIsProfileCatalogForbidden(true);
        } else {
          const message =
            error instanceof ApiError
              ? describeApiError(error)
              : "Não foi possível carregar os perfis de acesso.";
          toast.error(message, { title: "Erro ao carregar perfis" });
        }
        throw error;
      }
    },
  });
  // Funções profissionais (todas: a desativada aparece para quem já a tem).
  const functionsQuery = useQuery({
    queryKey: professionalFunctionsKeys.list("ALL"),
    enabled: canAccess && !isForbidden,
    queryFn: async () => (await professionalFunctionsApi.list("ALL")).data,
  });
  const functions = functionsQuery.data ?? [];

  const users = usersQuery.data ?? [];
  const profiles = profilesQuery.data ?? [];
  const isListLoading = usersQuery.isFetching;
  const isProfilesLoading = profilesQuery.isFetching;

  async function handleCreateUser(data: UserFormData) {
    if (
      !permissionsRef.current.canAccess ||
      !permissionsRef.current.canListProfiles
    ) {
      throw new Error(
        "Sem permissão para cadastrar usuários com um perfil de acesso.",
      );
    }
    try {
      if (!data.password) {
        throw new Error("A senha é obrigatória.");
      }

      await usersApi.create({
        name: data.name,
        email: data.email,
        password: data.password,
        accessProfileId: data.accessProfileId,
        ...(data.professionalFunctionId ? { professionalFunctionId: data.professionalFunctionId } : {}),
      });

      closeDrawer();

      toast.success("O usuário foi cadastrado com sucesso.", {
        title: "Usuário cadastrado!",
      });

      if (permissionsRef.current.canAccess) await usersQuery.refetch();
    } catch (error) {
      if (error instanceof ApiError && error.status === 403 && error.code === "FORBIDDEN") {
        setIsForbidden(true);
        throw error;
      }
      const message =
        error instanceof ApiError
          ? describeApiError(error)
          : error instanceof Error
            ? error.message
            : "Não foi possível cadastrar o usuário.";

      toast.error(message, {
        title: "Erro ao cadastrar usuário",
      });

      throw error;
    }
  }

  async function handleUpdateUser(data: UserFormData, user: User) {
    if (!permissionsRef.current.canAccess) {
      throw new Error("Sem permissão para atualizar usuários.");
    }
    if (
      !permissionsRef.current.canListProfiles &&
      data.accessProfileId !== user.accessProfileId
    ) {
      throw new Error(
        "Não é possível alterar o perfil de acesso sem o catálogo de perfis.",
      );
    }
    try {
      await usersApi.update(user.id, {
        name: data.name,
        email: data.email,
        ...(data.accessProfileId !== user.accessProfileId
          ? { accessProfileId: data.accessProfileId }
          : {}),
        status: data.status,
        ...((data.professionalFunctionId || null) !== user.professionalFunctionId
          ? { professionalFunctionId: data.professionalFunctionId || null }
          : {}),
        ...(data.password ? { password: data.password } : {}),
      });

      closeDrawer();

      toast.success("O usuário foi atualizado com sucesso.", {
        title: "Usuário atualizado!",
      });

      if (permissionsRef.current.canAccess) await usersQuery.refetch();
    } catch (error) {
      if (error instanceof ApiError && error.status === 403 && error.code === "FORBIDDEN") {
        setIsForbidden(true);
        throw error;
      }
      const message =
        error instanceof ApiError
          ? describeApiError(error)
          : "Não foi possível atualizar o usuário.";

      toast.error(message, {
        title: "Erro ao atualizar usuário",
      });

      throw error;
    }
  }

  function handleOpenCreateDrawer() {
    openDrawer(
      <UserDrawer
        open
        onClose={closeDrawer}
        onSubmit={handleCreateUser}
        profiles={profiles}
        functions={functions}
        isLoading={isProfilesLoading}
      />,
    );
  }

  function handleOpenEditDrawer(user: User) {
    openDrawer(
      <UserDrawer
        open
        onClose={closeDrawer}
        onSubmit={(data) => handleUpdateUser(data, user)}
        user={user}
        functions={functions}
        isSelf={user.id === currentUser?.id}
        profiles={
          canUseProfileCatalog && profiles.length > 0
            ? profiles
            : [user.accessProfile]
        }
        isLoading={canUseProfileCatalog && isProfilesLoading}
      />,
    );
  }

  if (!canAccess || isForbidden) {
    return (
      <PageContainer>
        <PageState type="forbidden" title="Sem permissão para usuários" />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <PageHeader
        title="Usuários"
        description="Gerencie os usuários e seus respectivos perfis de acesso."
        action={
          <Button
            text="Novo usuário"
            onClick={handleOpenCreateDrawer}
            disabled={
              !canUseProfileCatalog ||
              profiles.length === 0 ||
              isProfilesLoading
            }
          />
        }
      />

      {!canUseProfileCatalog && (
        <p role="status">
          O catálogo de perfis não está disponível. É possível editar os dados
          dos usuários mantendo seus perfis atuais, mas não cadastrar usuários
          nem alterar perfis.
        </p>
      )}

      {usersQuery.isLoading ? (
        <PageState type="loading" title="Carregando usuários" />
      ) : usersQuery.isError ? (
        <PageState
          type="error"
          title="Não foi possível carregar os usuários"
          action={{
            label: "Tentar novamente",
            onClick: () => void usersQuery.refetch(),
          }}
        />
      ) : (
        <UserList
          users={users}
          isLoading={isListLoading}
          onEdit={handleOpenEditDrawer}
        />
      )}
    </PageContainer>
  );
}
