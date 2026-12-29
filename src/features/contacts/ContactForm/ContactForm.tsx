"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import styles from "./ContactForm.module.css";
import Input from "@/components/ui/Input/Input";
import FormSection from "@/components/ui/FormSection/FormSection";
import {
  contactDefaultValues,
  ContactFormData,
  ContactFormInput,
  contactSchema,
} from "@/features/companies/schemas/contacts.schema";
import CheckBoxInput from "@/components/ui/CheckBoxInput/CheckBoxInput";
import { submitWithApiErrors } from "@/services/api/error-messages";

interface ContactFormProps {
  onSubmit: (data: ContactFormData) => void | Promise<void>;
  isLoading?: boolean;
  initialData?: ContactFormInput;
}

export default function ContactForm({
  onSubmit,
  isLoading = false,
  initialData,
}: ContactFormProps) {
  const { setError,
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ContactFormInput, unknown, ContactFormData>({
    resolver: zodResolver(contactSchema),
    defaultValues: initialData ?? contactDefaultValues,
  });

  return (
    <form
      id="contact-form"
      className={styles.form}
      onSubmit={handleSubmit(submitWithApiErrors(onSubmit, setError))}
      noValidate
    >
      <FormSection>
        <Input
          label="Nome completo"
          placeholder="Ex.: João Silva"
          required
          maxLength={150}
          disabled={isLoading}
          error={errors.name?.message}
          {...register("name")}
        />

        <Input
          label="Cargo"
          placeholder="Ex.: Gerente comercial"
          maxLength={100}
          disabled={isLoading}
          error={errors.role?.message}
          {...register("role")}
        />

        <Input
          label="E-mail"
          type="email"
          placeholder="Ex.: joao@empresa.com"
          maxLength={255}
          disabled={isLoading}
          error={errors.email?.message}
          {...register("email")}
        />

        <Input
          label="Telefone"
          placeholder="(34) 3333-4444"
          maxLength={20}
          inputMode="tel"
          type="phone"
          disabled={isLoading}
          error={errors.phone?.message}
          {...register("phone")}
        />
      </FormSection>
    </form>
  );
}
