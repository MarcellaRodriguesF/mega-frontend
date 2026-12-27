"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, EnvelopeSimple } from "@phosphor-icons/react";

import Button from "@/components/ui/Button/Button";
import Input from "@/components/ui/Input/Input";
import AuthNotice from "@/features/auth/components/AuthNotice";
import styles from "@/features/auth/components/AuthShell.module.css";
import { ApiError } from "@/services/api/api-client";
import { authApi } from "@/services/api/auth/auth.api";
import { getApiErrorMessage } from "@/services/api/error-messages";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const value = email.trim();
    if (!value) return setFieldError("Informe o e-mail cadastrado.");
    if (!EMAIL_PATTERN.test(value)) return setFieldError("Informe um e-mail válido.");

    setIsLoading(true);
    try {
      await authApi.forgotPassword(value);
      setSentTo(value);
    } catch (error) {
      if (error instanceof ApiError) setFormError(getApiErrorMessage(error.code, error.message));
      else setFormError("Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.");
    } finally {
      setIsLoading(false);
    }
  }

  if (sentTo) {
    return (
      <div>
        <span className={styles.stateIcon} aria-hidden="true">
          <EnvelopeSimple size={26} weight="bold" />
        </span>
        <h1 className={styles.title}>Verifique seu e-mail</h1>
        <p className={styles.subtitle}>
          Se existir uma conta da MEGA com o e-mail <strong>{sentTo}</strong>, enviaremos as instruções para criar uma nova senha.
        </p>
        <AuthNotice tone="info" title="Não recebeu?">
          Confira a caixa de spam. O link vale por tempo limitado e só pode ser usado uma vez.
        </AuthNotice>
        <div className={styles.form} style={{ marginTop: "var(--spacing-5)" }}>
          <Button variant="outline" text="Enviar para outro e-mail" onClick={() => setSentTo(null)} />
        </div>
        <Link href="/login" className={`${styles.link} ${styles.back}`}>
          <ArrowLeft size={16} aria-hidden="true" /> Voltar ao login
        </Link>
      </div>
    );
  }

  return (
    <div>
      <h1 className={styles.title}>Recuperar senha</h1>
      <p className={styles.subtitle}>Informe o e-mail cadastrado na MEGA. Enviaremos as instruções para criar uma nova senha.</p>
      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        {formError ? <AuthNotice tone="error" title={formError} /> : null}
        <Input
          label="E-mail cadastrado"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="nome@empresa.com"
          value={email}
          autoFocus
          disabled={isLoading}
          error={fieldError}
          onChange={(event) => {
            setEmail(event.target.value);
            setFieldError(undefined);
            setFormError(null);
          }}
        />
        <Button type="submit" loading={isLoading} text="Enviar instruções" textLoading="Enviando..." />
      </form>
      <Link href="/login" className={`${styles.link} ${styles.back}`}>
        <ArrowLeft size={16} aria-hidden="true" /> Voltar ao login
      </Link>
    </div>
  );
}
