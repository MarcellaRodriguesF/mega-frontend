import { UserStatus } from "@/constants/enums/users/user-status-record.enum";
import type { ProfessionalFunctionRef } from "../professional-functions/professional-functions.types";

export interface AccessProfile {
  id: string;
  name: string;
  description: string | null;
  status: UserStatus;
}

export interface User {
  id: string;
  email: string;
  name: string;
  accessProfileId: string;
  status: UserStatus;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
  accessProfile: AccessProfile;
  professionalFunctionId: string | null;
  professionalFunction: ProfessionalFunctionRef | null;
}

export interface CreateUserRequest {
  email: string;
  name: string;
  password: string;
  accessProfileId: string;
  professionalFunctionId?: string | null;
}

export interface UpdateUserRequest {
  email?: string;
  name?: string;
  password?: string;
  accessProfileId?: string;
  status?: UserStatus;
  professionalFunctionId?: string | null;
}

export interface UserResponse {
  data: User;
}

export interface UsersResponse {
  data: User[];
}
