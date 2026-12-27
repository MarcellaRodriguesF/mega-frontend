import type { Metadata } from "next";

import AuthShell from "@/features/auth/components/AuthShell";
import ForgotPasswordForm from "./ForgotPasswordForm";

export const metadata: Metadata = {
  title: { absolute: "MEGA | Recuperar senha" },
};

export default function ForgotPasswordPage() {
  return (
    <AuthShell>
      <ForgotPasswordForm />
    </AuthShell>
  );
}
