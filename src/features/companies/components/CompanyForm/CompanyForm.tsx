"use client";

import { useCallback, useRef, useState } from "react";
import { useForm, type FieldPath } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import Button from "@/components/ui/Button/Button";
import Input from "@/components/ui/Input/Input";
import Textarea from "@/components/ui/Textarea/Textarea";
import FormSection from "@/components/ui/FormSection/FormSection";

import { CompanyRelationshipStage } from "@/constants/enums/companies/company-relationship-stage.enum";

import { CompanyAddressType } from "@/constants/enums/companies/company-address-type.enum";
import type { Company } from "@/services/api/companies/companies.types";

import {
  createCompanyFormSchema,
  type CompanyFormData,
  type CompanyFormInput,
} from "@/features/companies/schemas/company-form.schema";
import CnpjSummary from "@/features/companies/components/CnpjSummary/CnpjSummary";
import summaryStyles from "@/features/companies/components/CnpjSummary/CnpjSummary.module.css";
import { cnpjLookupHelper, useCnpjLookup } from "@/features/companies/hooks/useCnpjLookup";
import type { CnpjLookupResult } from "@/services/api/companies/companies.types";

import styles from "./CompanyForm.module.css";
import { formatCnpj } from "@/utils/format-cnpj";
import AddressForm, {
  AddressFormErrors,
  AddressFormField,
  AddressFormValues,
} from "@/components/forms/AddressForm/AddressForm";
import { submitWithApiErrors } from "@/services/api/error-messages";

type FillField =
  | "corporateName"
  | "tradeName"
  | "address.zipCode"
  | "address.street"
  | "address.number"
  | "address.complement"
  | "address.neighborhood"
  | "address.state";

interface FillItem {
  field: FillField;
  label: string;
  value: string;
}

/** Mesmo valor, ignorando acentos, maiúsculas, espaços e pontuação (ex.: CEP com ou sem hífen). */
function same(a: string, b: string) {
  const normalize = (value: string) =>
    value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^0-9a-zA-Z]/g, "")
      .toLowerCase();
  return normalize(a) === normalize(b);
}

/** Campos existentes do cadastro que a consulta preenche (sem criar campos novos). */
function fillItems(result: CnpjLookupResult, withAddress: boolean): FillItem[] {
  const { data } = result;
  const zip = data.address.zipCode ? `${data.address.zipCode.slice(0, 5)}-${data.address.zipCode.slice(5)}` : null;
  const items: (FillItem | null)[] = [
    data.tradeName ? { field: "tradeName", label: "Nome fantasia", value: data.tradeName } : null,
    data.corporateName ? { field: "corporateName", label: "Razão social", value: data.corporateName } : null,
    ...(withAddress
      ? [
          zip ? { field: "address.zipCode" as const, label: "CEP", value: zip } : null,
          data.address.street ? { field: "address.street" as const, label: "Logradouro", value: data.address.street } : null,
          data.address.number ? { field: "address.number" as const, label: "Número", value: data.address.number } : null,
          data.address.complement ? { field: "address.complement" as const, label: "Complemento", value: data.address.complement } : null,
          data.address.neighborhood ? { field: "address.neighborhood" as const, label: "Bairro", value: data.address.neighborhood } : null,
          data.address.state ? { field: "address.state" as const, label: "UF", value: data.address.state } : null,
        ]
      : []),
  ];
  return items.filter((item): item is FillItem => Boolean(item));
}

interface CompanyFormProps {
  onSubmit: (data: CompanyFormData) => void | Promise<void>;
  isLoading?: boolean;
  initialData?: Company;
}

export default function CompanyForm({
  onSubmit,
  isLoading = false,
  initialData,
}: CompanyFormProps) {
  const { setError,
    register,
    handleSubmit,
    formState: { errors },
    watch,
    setValue,
    getValues,
  } = useForm<CompanyFormInput, unknown, CompanyFormData>({
    resolver: zodResolver(createCompanyFormSchema(initialData?.cnpj)),
    defaultValues: {
      corporateName: initialData?.corporateName ?? "",
      tradeName: initialData?.tradeName ?? "",
      cnpj: formatCnpj(initialData?.cnpj),
      relationshipStage:
        initialData?.relationshipStage ?? CompanyRelationshipStage.CUSTOMER,
      observations: initialData?.observations ?? "",
      address: {
        name: initialData?.addresses?.[0]?.name ?? "Matriz",
        type:
          initialData?.addresses?.[0]?.type ?? CompanyAddressType.HEADQUARTERS,
        zipCode: initialData?.addresses?.[0]?.zipCode ?? "",
        street: initialData?.addresses?.[0]?.street ?? "",
        number: initialData?.addresses?.[0]?.number ?? "",
        complement: initialData?.addresses?.[0]?.complement ?? "",
        neighborhood: initialData?.addresses?.[0]?.neighborhood ?? "",
        city: initialData?.addresses?.[0]?.city ?? "",
        state: initialData?.addresses?.[0]?.state ?? "",
        latitude: initialData?.addresses?.[0]?.latitude ?? null,
        longitude: initialData?.addresses?.[0]?.longitude ?? null,
        isPrimary: initialData?.addresses?.[0]?.isPrimary ?? true,
        observations: initialData?.addresses?.[0]?.observations ?? "",
      },
    },
  });
  const address = watch("address");
  const cnpjValue = watch("cnpj");
  const isCreating = !initialData;

  // Valores que a consulta preencheu: campos ainda iguais a eles podem ser
  // atualizados numa nova consulta; campos que o usuário editou não.
  const autoFilled = useRef<Record<string, string>>({});
  const [conflicts, setConflicts] = useState<FillItem[]>([]);
  const [addressFill, setAddressFill] = useState<{ key: number; zipCode: string; city: string; state: string } | null>(null);

  const applyFill = useCallback(
    (items: FillItem[]) => {
      for (const item of items) {
        setValue(item.field, item.value, { shouldDirty: true, shouldValidate: true });
        autoFilled.current[item.field] = item.value;
      }
    },
    [setValue],
  );

  const handleFound = useCallback(
    (result: CnpjLookupResult) => {
      const items = fillItems(result, isCreating);
      const safe: FillItem[] = [];
      const kept: FillItem[] = [];
      for (const item of items) {
        const current = String(getValues(item.field) ?? "").trim();
        const untouched = !current || current === autoFilled.current[item.field] || same(current, item.value);
        (untouched ? safe : kept).push(item);
      }
      applyFill(safe);
      setConflicts(kept);
      const state = result.data.address.state;
      if (isCreating && state && safe.some((item) => item.field === "address.state")) {
        setAddressFill({ key: Date.now(), zipCode: result.data.address.zipCode ?? "", city: result.data.address.city ?? "", state });
      }
    },
    [applyFill, getValues, isCreating],
  );

  const lookup = useCnpjLookup({ value: cnpjValue, skipCnpj: initialData?.cnpj, disabled: isLoading, onFound: handleFound });
  const helper = cnpjLookupHelper(lookup.status, lookup.message);

  // Atualiza os campos de endereço no React Hook Form.
  const handleAddressChange = useCallback(
    (field: AddressFormField, value: string) => {
      setValue(`address.${field}` as FieldPath<CompanyFormInput>, value, {
        shouldDirty: true,
        shouldValidate: true,
      });
    },
    [setValue]
  );

  // Transforma os erros do Zod no formato esperado pelo AddressForm.
  const addressErrors: AddressFormErrors = {
    zipCode: errors.address?.zipCode?.message,
    street: errors.address?.street?.message,
    number: errors.address?.number?.message,
    complement: errors.address?.complement?.message,
    neighborhood: errors.address?.neighborhood?.message,
    city: errors.address?.city?.message,
    state: errors.address?.state?.message,
  };

  const addressValues: AddressFormValues = {
    zipCode: address?.zipCode ?? "",
    street: address?.street ?? "",
    number: address?.number ?? "",
    complement: address?.complement ?? "",
    neighborhood: address?.neighborhood ?? "",
    city: address?.city ?? "",
    state: address?.state ?? "",
  };

  return (
    <form
      id="company-form"
      className={styles.form}
      onSubmit={handleSubmit(submitWithApiErrors(onSubmit, setError))}
      noValidate
    >
      <FormSection
        title="Identificação"
        description="Informações principais para identificar a empresa."
      >
        <Input
          label="Nome fantasia"
          placeholder="Ex.: Mega Telecom"
          required
          maxLength={255}
          disabled={isLoading}
          error={errors.tradeName?.message}
          {...register("tradeName")}
        />

        <Input
          label="Razão social"
          placeholder="Nome empresarial"
          maxLength={255}
          disabled={isLoading}
          error={errors.corporateName?.message}
          {...register("corporateName")}
        />

        <Input
          label="CNPJ"
          type="cnpj"
          placeholder="00.000.000/0000-00"
          disabled={isLoading}
          error={errors.cnpj?.message}
          helperText={errors.cnpj?.message ? undefined : helper.text}
          helperTextType={helper.type}
          aria-busy={lookup.status === "loading"}
          {...register("cnpj")}
        />

        {lookup.status === "error" || lookup.status === "rate_limited" ? (
          <div className={summaryStyles.actions}>
            <Button variant="outline" text="Tentar novamente" onClick={lookup.retry} disabled={isLoading} />
          </div>
        ) : null}

        {conflicts.length ? (
          <div className={summaryStyles.conflicts} role="status">
            <span>
              Mantivemos o que você já tinha preenchido. A consulta trouxe valores diferentes para:
            </span>
            <ul>
              {conflicts.map((item) => (
                <li key={item.field}>
                  <strong>{item.label}:</strong> {item.value}
                </li>
              ))}
            </ul>
            <div className={summaryStyles.actions}>
              <Button
                variant="outline"
                text="Usar dados da consulta"
                onClick={() => {
                  applyFill(conflicts);
                  const state = conflicts.find((item) => item.field === "address.state");
                  if (state && lookup.result) {
                    setAddressFill({
                      key: Date.now(),
                      zipCode: lookup.result.data.address.zipCode ?? "",
                      city: lookup.result.data.address.city ?? "",
                      state: state.value,
                    });
                  }
                  setConflicts([]);
                }}
              />
              <Button variant="secondary" text="Manter os meus" onClick={() => setConflicts([])} />
            </div>
          </div>
        ) : null}

        {lookup.status === "found" && lookup.result ? <CnpjSummary result={lookup.result} /> : null}
      </FormSection>

      {!initialData && (
        <FormSection
          title="Endereço"
          description="Informe o CEP para preencher automaticamente os dados de localização."
        >
          <AddressForm
            value={addressValues}
            onChange={handleAddressChange}
            errors={addressErrors}
            disabled={isLoading}
            externalFill={addressFill}
          />
        </FormSection>
      )}

      <Textarea
        label="Observações"
        placeholder="Digite informações relevantes sobre a empresa..."
        rows={4}
        disabled={isLoading}
        error={errors.observations?.message}
        {...register("observations")}
      />
    </form>
  );
}
