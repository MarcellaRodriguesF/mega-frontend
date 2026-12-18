import { apiClient } from "../api-client";

import type {
  ActivitiesResponse,
  ActivityCentralCatalogResponse,
  ActivityCentralFilters,
  ActivityCentralSummaryResponse,
  ActivityHistoryResponse,
  ActivityResponse,
  AssignableUsersResponse,
  AssignmentRole,
  CreateActivityRequest,
  ListActivitiesQuery,
} from "./activities.types";

function toQuery(params: Record<string, string | number | undefined>) {
  const searchParams = new URLSearchParams();

  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") continue;
    searchParams.set(key, String(value));
  }

  const query = searchParams.toString();
  return query ? `?${query}` : "";
}

function filterParams(params: ActivityCentralFilters) {
  return {
    scope: params.scope,
    assignee: params.assignee,
    status: params.status,
    situation: params.situation,
    companyId: params.companyId,
    unitId: params.unitId,
    implementationId: params.implementationId,
    executorId: params.executorId,
    supervisorId: params.supervisorId,
    from: params.from,
    to: params.to,
    search: params.search,
  };
}

export const activitiesApi = {
  updatePlanning(id: string, data: { plannedStartAt?: string | null; plannedEndAt?: string | null; plannedDurationDays?: number | null; planningNotes?: string | null; reason?: string | null }): Promise<ActivityResponse> {
    return apiClient.patch<ActivityResponse>(`/activities/${id}/planning`, data);
  },
  addDependency(id: string, predecessorActivityId: string): Promise<ActivityResponse> {
    return apiClient.post<ActivityResponse>(`/activities/${id}/dependencies`, { predecessorActivityId });
  },
  removeDependency(id: string, dependencyId: string): Promise<ActivityResponse> {
    return apiClient.delete<ActivityResponse>(`/activities/${id}/dependencies/${dependencyId}`);
  },
  create(data: CreateActivityRequest): Promise<ActivityResponse> {
    return apiClient.post<ActivityResponse>("/activities", data);
  },

  update(id: string, data: { name: string; description: string | null }): Promise<ActivityResponse> {
    return apiClient.patch<ActivityResponse>(`/activities/${id}`, data);
  },

  findAll(params: ListActivitiesQuery = {}): Promise<ActivitiesResponse> {
    return apiClient.get<ActivitiesResponse>(
      `/activities${toQuery({
        ...filterParams(params),
        page: params.page,
        pageSize: params.pageSize,
      })}`,
    );
  },

  summary(params: ActivityCentralFilters = {}): Promise<ActivityCentralSummaryResponse> {
    return apiClient.get<ActivityCentralSummaryResponse>(
      `/activities/summary${toQuery(filterParams(params))}`,
    );
  },

  centralCatalog(): Promise<ActivityCentralCatalogResponse> {
    return apiClient.get<ActivityCentralCatalogResponse>("/activities/catalog/filters");
  },

  history(id: string, page = 1, pageSize = 50): Promise<ActivityHistoryResponse> {
    return apiClient.get<ActivityHistoryResponse>(
      `/activities/${id}/history${toQuery({ page, pageSize })}`,
    );
  },

  findById(id: string): Promise<ActivityResponse> {
    return apiClient.get<ActivityResponse>(`/activities/${id}`);
  },

  listAssignableUsers(): Promise<AssignableUsersResponse> {
    return apiClient.get<AssignableUsersResponse>("/activities/catalog/users");
  },

  assign(
    id: string,
    data: { userId: string; role: AssignmentRole },
  ): Promise<ActivityResponse> {
    return apiClient.post<ActivityResponse>(`/activities/${id}/assignments`, data);
  },

  removeAssignment(id: string, assignmentId: string): Promise<ActivityResponse> {
    return apiClient.delete<ActivityResponse>(
      `/activities/${id}/assignments/${assignmentId}`,
    );
  },

  place(
    id: string,
    data: {
      implementationId: string;
      stageId: string | null;
      acknowledgeCompleted: boolean;
      reason: string | null;
    },
  ): Promise<ActivityResponse> {
    return apiClient.post<ActivityResponse>(`/activities/${id}/placement`, data);
  },

  detach(
    id: string,
    data: { acknowledgeCompleted: boolean; reason: string | null },
  ): Promise<ActivityResponse> {
    return apiClient.post<ActivityResponse>(`/activities/${id}/detach`, data);
  },

  start(id: string): Promise<ActivityResponse> {
    return apiClient.post<ActivityResponse>(`/activities/${id}/start`);
  },

  complete(id: string): Promise<ActivityResponse> {
    return apiClient.post<ActivityResponse>(`/activities/${id}/complete`);
  },
};
