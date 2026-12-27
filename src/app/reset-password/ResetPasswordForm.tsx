"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, CheckCircle, Circle, LinkBreak } from "@phosphor-icons/react";

import Button from "@/components/ui/Button/Button";
import Input from "@/components/ui/Input/Input";
import PageState from "@/components/ui/PageState/PageState";
import AuthNotice from "@/features/auth/components/AuthNotice";
import styles from "@/features/auth/components/AuthShell.module.css";
import { ApiError } from "@/services/api/api-client";
import { authApi } from "@/services/api/auth/auth.api";
import { getApiErrorMessage } from "@/services/api/error-messages";

/** Mesma política do backend (cadastro de usuários): 8 a 100 caracteres. */
const MIN_LENGTH = 8;
const MAX_LENGTH = 100;
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{32,128}$/;

type LinkState = { status: "checking" } | { status: "valid" } | { status: "invalid"; reason: "expired" | "invalid" | "network" };

export default function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const wellFormed = TOKEN_PATTERN.test(token);
  const [link, setLink] = useState<LinkState>(wellFormed ? { status: "checking" } : { status: "invalid", reason: "invalid" });
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [errors, setErrors] = useState<{ password?: string; confirmation?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [done, setDone] = useState(false);

  // Remove o token da barra de endereço (histórico) depois de lê-lo.
  useEffect(() => {
    if (token) window.history.replaceState(null, "", "/reset-password");
  }, [token]);

  useEffect(() => {
    if (!wellFormed) return;
    let cancelled = false;
    authApi
      .verifyResetToken(token)
      .then(() => !cancelled && setLink({ status: "valid" }))
      .catch((error: unknown) => {
        if (cancelled) return;
        if (error instanceof ApiError) setLink({ status: "invalid", reason: error.code === "PASSWORD_RESET_TOKEN_EXPIRED" ? "expired" : "invalid" });
        else setLink({ status: "invalid", reason: "network" });
      });
    return () => {
      cancelled = true;
    };
  }, [token, wellFormed]);

  const requirements = [
    { label: `Pelo menos ${MIN_LENGTH} caracteres`, met: password.length >= MIN_LENGTH },
    { label: `No máximo ${MAX_LENGTH} caracteres`, met: password.length > 0 && password.length <= MAX_LENGTH },
    { label: "As duas senhas são iguais", met: confirmation.length > 0 && password === confirmation },
  ];

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const next: typeof errors = {};
    if (password.length < MIN_LENGTH) next.password = `A senha deve ter pelo menos ${MIN_LENGTH} caracteres.`;
    else if (password.length > MAX_LENGTH) next.password = `A senha deve ter no máximo ${MAX_LENGTH} caracteres.`;
    if (!confirmation) next.confirmation = "Confirme a nova senha.";
    else if (password !== confirmation) next.confirmation = "As senhas não conferem.";
    setErrors(next);
    if (next.password || next.confirmation) return;

    setIsLoading(true);
    try {
      await authApi.resetPassword({ token, password, passwordConfirmation: confirmation });
      setDone(true);
    } catch (error) {
      if (error instanceof ApiError && (error.code === "PASSWORD_RESET_TOKEN_INVALID" || error.code === "PASSWORD_RESET_TOKEN_EXPIRED")) {
        setLink({ status: "invalid", reason: error.code === "PASSWORD_RESET_TOKEN_EXPIRED" ? "expired" : "invalid" });
      } else if (error instanceof ApiError) {
        setFormError(getApiErrorMessage(error.code, error.message));
      } else {
        setFormError("Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.");
      }
    } finally {
      setIsLoading(false);
    }
  }

  if (done) {
    return (
      <div>
        <span className={styles.stateIcon} aria-hidden="true">
          <CheckCircle size={28} weight="fill" />
        </span>
        <h1 className={styles.title}>Senha redefinida</h1>
        <p className={styles.subtitle}>Sua nova senha já está valendo. Por segurança, as sessões abertas foram encerradas.</p>
        <div className={styles.form}>
          <Button text="Voltar ao login" onClick={() => router.push("/login?reset=1")} />
        </div>
      </div>
    );
  }

  if (link.status === "checking") return <PageState type="loading" title="Conferindo o link" description="Só um instante." />;

  if (link.status === "invalid") {
    const copy = {
      expired: { title: "Este link expirou", text: "Por segurança, o link de redefinição vale por tempo limitado. Solicite um novo para continuar." },
      invalid: { title: "Link inválido ou já utilizado", text: "Cada link só pode ser usado uma vez, e um pedido mais novo invalida os anteriores. Solicite um novo link." },
      network: { title: "Não foi possível conferir o link", text: "Verifique sua conexão e abra o link do e-mail novamente." },
    }[link.reason];
    return (
      <div>
        <span className={`${styles.stateIcon} ${styles.stateIconError}`} aria-hidden="true">
          <LinkBreak size={26} weight="bold" />
        </span>
        <h1 className={styles.title}>{copy.title}</h1>
        <p className={styles.subtitle}>{copy.text}</p>
        <div className={styles.form}>
          <Button text="Solicitar novo link" onClick={() => router.push("/forgot-password")} />
        </div>
        <Link href="/login" className={`${styles.link} ${styles.back}`}>
          <ArrowLeft size={16} aria-hidden="true" /> Voltar ao login
        </Link>
      </div>
    );
  }

  return (
    <div>
      <h1 className={styles.title}>Criar nova senha</h1>
      <p className={styles.subtitle}>Escolha uma senha nova para acessar a MEGA.</p>
      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        {formError ? <AuthNotice tone="error" title={formError} /> : null}
        <Input
          label="Nova senha"
          name="new-password"
          type="password"
          showPasswordToggle
          autoComplete="new-password"
          autoFocus
          maxLength={MAX_LENGTH}
          value={password}
          disabled={isLoading}
          error={errors.password}
          onChange={(event) => {
            setPassword(event.target.value);
            setErrors((current) => ({ ...current, password: undefined }));
          }}
        />
        <Input
          label="Confirmar nova senha"
          name="confirm-password"
          type="password"
          showPasswordToggle
          autoComplete="new-password"
          maxLength={MAX_LENGTH}
          value={confirmation}
          disabled={isLoading}
          error={errors.confirmation}
          onChange={(event) => {
            setConfirmation(event.target.value);
            setErrors((current) => ({ ...current, confirmation: undefined }));
          }}
        />
        <ul className={styles.requirements} aria-label="Requisitos da senha">
          {requirements.map((item) => (
            <li key={item.label} className={item.met ? styles.requirementMet : undefined}>
              {item.met ? <Check size={16} weight="bold" aria-hidden="true" /> : <Circle size={16} aria-hidden="true" />}
              <span>
                {item.label}
                <span className="visually-hidden">{item.met ? " (atendido)" : " (pendente)"}</span>
              </span>
            </li>
          ))}
        </ul>
        <Button type="submit" loading={isLoading} text="Salvar nova senha" textLoading="Salvando..." />
      </form>
      <Link href="/login" className={`${styles.link} ${styles.back}`}>
        <ArrowLeft size={16} aria-hidden="true" /> Voltar ao login
      </Link>
    </div>
  );
}
