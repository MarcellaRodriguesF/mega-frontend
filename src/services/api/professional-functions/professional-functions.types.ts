/** Função profissional (atuação do usuário). Independente do perfil de acesso. */
export interface ProfessionalFunction {
  id: string;
  name: string;
  description: string | null;
  isActive: boolean;
  usersCount: number;
  createdAt: string;
  updatedAt: string;
}

/** Forma resumida embutida no usuário. */
export interface ProfessionalFunctionRef {
  id: string;
  name: string;
  isActive: boolean;
}

export type ProfessionalFunctionStatusFilter = "ACTIVE" | "INACTIVE" | "ALL";

export interface ProfessionalFunctionRequest {
  name?: string;
  description?: string | null;
  isActive?: boolean;
}

export interface ProfessionalFunctionsResponse {
  data: ProfessionalFunction[];
}

export interface ProfessionalFunctionResponse {
  data: ProfessionalFunction;
}
