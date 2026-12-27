import { apiClient } from "../api-client";
import type { ApiSuccess, LoginRequest, LoginResponse, MeResponse, ResetPasswordRequest } from "./auth.types";

export const authApi = {
  login(data: LoginRequest): Promise<LoginResponse> {
    return apiClient.post<LoginResponse>("/auth/login", data);
  },

  me(): Promise<MeResponse> {
    return apiClient.get<MeResponse>("/auth/me");
  },

  /** Resposta sempre igual, exista ou não a conta. */
  forgotPassword(email: string): Promise<ApiSuccess<null>> {
    return apiClient.post<ApiSuccess<null>>("/auth/forgot-password", { email });
  },

  verifyResetToken(token: string): Promise<ApiSuccess<{ expiresAt: string }>> {
    return apiClient.post<ApiSuccess<{ expiresAt: string }>>("/auth/reset-password/verify", { token });
  },

  resetPassword(data: ResetPasswordRequest): Promise<ApiSuccess<null>> {
    return apiClient.post<ApiSuccess<null>>("/auth/reset-password", data);
  },

  logout(): Promise<void> {
    return apiClient.post<void>("/auth/logout");
  },
};
