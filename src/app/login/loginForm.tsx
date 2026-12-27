"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import Button from "@/components/ui/Button/Button";
import CheckBoxInput from "@/components/ui/CheckBoxInput/CheckBoxInput";
import Input from "@/components/ui/Input/Input";
import AuthNotice from "@/features/auth/components/AuthNotice";
import styles from "@/features/auth/components/AuthShell.module.css";
import { ApiError } from "@/services/api/api-client";
import { authApi } from "@/services/api/auth/auth.api";
import { getApiErrorMessage } from "@/services/api/error-messages";

/** Destino após o login: só caminhos internos (evita redirecionamento para outro site). */
function safeNextPath() {
  const next = new URLSearchParams(window.location.search).get("next");
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\") || next.startsWith("/login")) return null;
  return next;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface FieldErrors {
  email?: string;
  password?: string;
}

export default function LoginForm({ notice = null }: { notice?: string | null }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // Já autenticado: vai direto para a plataforma.
  useEffect(() => {
    let cancelled = false;
    authApi
      .me()
      .then(() => {
        if (!cancelled) router.replace(safeNextPath() ?? "/dashboard");
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [router]);

  function validate(): FieldErrors {
    const errors: FieldErrors = {};
    if (!email.trim()) errors.email = "Informe seu e-mail.";
    else if (!EMAIL_PATTERN.test(email.trim())) errors.email = "Informe um e-mail válido.";
    if (!password) errors.password = "Informe sua senha.";
    return errors;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const errors = validate();
    setFieldErrors(errors);
    if (errors.email || errors.password) return;

    setIsLoading(true);
    try {
      await authApi.login({ email: email.trim(), password, remember });
      router.replace(safeNextPath() ?? "/dashboard");
      router.refresh();
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.code === "INVALID_CREDENTIALS" || (error.status === 401 && error.code === "UNKNOWN_ERROR")) {
          // Mensagem única: não revela se o e-mail existe.
          setFormError("E-mail ou senha inválidos. Confira os dados e tente novamente.");
        } else {
          setFormError(getApiErrorMessage(error.code, error.message));
        }
      } else {
        setFormError("Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.");
      }
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate aria-describedby={formError ? "login-error" : undefined}>
      {notice && !formError ? <AuthNotice tone="success" title={notice} /> : null}
      {formError ? (
        <div id="login-error">
          <AuthNotice tone="error" title={formError} />
        </div>
      ) : null}

      <Input
        label="E-mail"
        name="email"
        type="email"
        placeholder="nome@empresa.com"
        autoComplete="username"
        inputMode="email"
        value={email}
        onChange={(event) => {
          setEmail(event.target.value);
          setFieldErrors((current) => ({ ...current, email: undefined }));
          setFormError(null);
        }}
        required
        disabled={isLoading}
        error={fieldErrors.email}
      />

      <Input
        label="Senha"
        name="password"
        type="password"
        showPasswordToggle
        placeholder="Digite sua senha"
        autoComplete="current-password"
        value={password}
        onChange={(event) => {
          setPassword(event.target.value);
          setFieldErrors((current) => ({ ...current, password: undefined }));
          setFormError(null);
        }}
        required
        disabled={isLoading}
        error={fieldErrors.password}
      />

      <div className={styles.row}>
        <CheckBoxInput
          id="remember"
          label="Manter conectado"
          checked={remember}
          disabled={isLoading}
          onChange={(event) => setRemember(event.target.checked)}
        />
        <Link href="/forgot-password" className={styles.link}>
          Esqueci minha senha
        </Link>
      </div>

      <Button type="submit" loading={isLoading} text="Entrar" textLoading="Entrando..." />
      <p className={styles.helpText}>Acesso restrito a usuários cadastrados. Problemas para entrar? Fale com o administrador da MEGA.</p>
    </form>
  );
}
