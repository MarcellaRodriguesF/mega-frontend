"use client";

import { withProfessionalFunction } from "@/features/users/professional-function-label";
import { Suspense, use, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowsLeftRight } from "@phosphor-icons/react";

import Button from "@/components/ui/Button/Button";
import Card from "@/components/ui/Card/Card";
import { ActivityDailyExecutions } from "@/features/daily-reports/components/ImplementationDailyReports";
import InfoField from "@/components/ui/InfoField/InfoField";
import { PageContainer } from "@/components/layout/PageContainer/PageContainer";
import PageHeader from "@/components/ui/PageHeader/PageHeader";
import PageState from "@/components/ui/PageState/PageState";
import Select from "@/components/ui/Select/Select";
import StatusBadge from "@/components/ui/StatusBadge/StatusBadge";
import InfoCardGrid from "@/components/ui/InfoCardGrid/InfoCardGrid";
import CheckBoxInput from "@/components/ui/CheckBoxInput/CheckBoxInput";
import HistoryTimeline from "@/components/ui/HistoryTimeline/HistoryTimeline";
import { useInfiniteHistory } from "@/hooks/useInfiniteHistory";
import { implementationEventToTimelineItem } from "@/features/implementations/utils/implementation-history";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { PERMISSIONS } from "@/constants/enums/permissions";
import {
  ActivityDeadlineColor,
  ActivityDeadlineLabel,
} from "@/constants/enums/activities/activity-deadline-status.enum";
import {
  ImplementationStatusColor,
  ImplementationStatusLabel,
} from "@/constants/enums/implementations/implementation-status.enum";
import { ActivityRequirementTypeLabel } from "@/constants/enums/templates/activity-requirement-type.enum";
import { EvidenceTypeLabel } from "@/constants/enums/templates/evidence-type";
import {
  ImplementationWorkStatusColor,
  ImplementationWorkStatusLabel,
} from "@/constants/enums/implementations/implementation-work-status.enum";
import ActivityEditDrawer, {
  type ActivityEditMode,
} from "@/features/activities/components/ActivityEditDrawer/ActivityEditDrawer";
import ActivityExecutionActions from "@/features/activities/components/ActivityExecutionActions/ActivityExecutionActions";
import { formatDateTime, formatPlannedDay } from "@/features/activities/activity-format";
import { activitiesApi } from "@/services/api/activities/activities.api";
import type { AssignmentRole } from "@/services/api/activities/activities.types";
import { ApiError } from "@/services/api/api-client";
import { describeApiError } from "@/services/api/error-messages";
import { implementationsApi } from "@/services/api/implementations/implementations.api";

import styles from "./page.module.css";

const roleLabel = {
  EXECUTOR: "Executor",
  SUPERVISOR: "Supervisor",
} as const;

function messageFrom(error: unknown, fallback: string) {
  return error instanceof ApiError
    ? describeApiError(error)
    : fallback;
}

/** Só aceita retorno para a própria Central (evita redirecionamento arbitrário). */
function safeBackQuery(value: string | null) {
  if (!value || value.length > 1000 || value.includes("://") || value.startsWith("/")) return "";
  return value;
}

function ActivityDetailsContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { hasPermission } = useAuth();
  const canAccessDailyReports = hasPermission(PERMISSIONS.DAILY_REPORTS);
  const toast = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const back = safeBackQuery(searchParams.get("back"));
  const queryClient = useQueryClient();
  const canAccess = hasPermission(PERMISSIONS.ACTIVITIES);
  const canAssign = hasPermission(PERMISSIONS.ACTIVITIES_ASSIGN);
  const canLink = hasPermission(PERMISSIONS.ACTIVITIES_LINK);
  const canUpdate = hasPermission(PERMISSIONS.ACTIVITIES_UPDATE);
  const canPlan = hasPermission(PERMISSIONS.ACTIVITIES_PLAN);
  const [editMode, setEditMode] = useState<ActivityEditMode | null>(null);

  function goBack() {
    router.push(back ? `/activities?${back}` : "/activities");
  }
  const [userId, setUserId] = useState("");
  const [role, setRole] = useState<AssignmentRole>("EXECUTOR");
  const [implementationId, setImplementationId] = useState("");
  const [stageId, setStageId] = useState("none");
  const [acknowledgeCompleted, setAcknowledgeCompleted] = useState(false);
  const [busy, setBusy] = useState(false);

  const activityQuery = useQuery({
    queryKey: ["activity", id],
    queryFn: () => activitiesApi.findById(id),
    enabled: canAccess,
  });
  // 10 eventos por vez com "Ver mais" (antes: até 50 de uma vez, sem acesso aos anteriores).
  const history = useInfiniteHistory({
    queryKey: ["activity-history", id],
    fetchPage: async (page, pageSize) => (await activitiesApi.history(id, page, pageSize)).data,
    enabled: canAccess,
  });
  const usersQuery = useQuery({
    queryKey: ["activity-users"],
    queryFn: () => activitiesApi.listAssignableUsers(),
    enabled: canAccess && canAssign,
  });
  const implementationsQuery = useQuery({
    queryKey: ["implementations", "picker"],
    queryFn: () => implementationsApi.findAll({ page: 1, pageSize: 100 }),
    enabled: canAccess && canLink && hasPermission(PERMISSIONS.IMPLEMENTATIONS),
  });
  const linkedImplementationId = activityQuery.data?.data.implementation?.id;
  const linkedImplementationQuery = useQuery({
    queryKey: ["implementation", linkedImplementationId],
    queryFn: () => implementationsApi.findById(linkedImplementationId ?? ""),
    enabled:
      Boolean(linkedImplementationId) &&
      canLink &&
      hasPermission(PERMISSIONS.IMPLEMENTATIONS),
  });

  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: ["activity", id] });
    await queryClient.invalidateQueries({ queryKey: ["activity-history", id] });
    await queryClient.invalidateQueries({ queryKey: ["activities"] });
    await queryClient.invalidateQueries({ queryKey: ["activities-summary"] });
    await queryClient.invalidateQueries({ queryKey: ["activities-catalog"] });
    await queryClient.invalidateQueries({ queryKey: ["implementation"] });
    if (linkedImplementationId) {
      await queryClient.invalidateQueries({
        queryKey: ["implementation-events", linkedImplementationId],
      });
    }
  }

  async function run(
    action: () => Promise<unknown>,
    success: string,
    fallback: string,
  ) {
    try {
      setBusy(true);
      await action();
      toast.success(success);
      await refresh();
    } catch (error) {
      toast.error(messageFrom(error, fallback));
    } finally {
      setBusy(false);
    }
  }

  if (!canAccess) {
    return (
      <PageContainer>
        <PageState
          type="forbidden"
          title="Sem permissão para atividades"
          description="Esta área é restrita a usuários com acesso ao módulo de atividades."
        />
      </PageContainer>
    );
  }

  if (activityQuery.isLoading) {
    return (
      <PageContainer>
        <PageState type="loading" title="Carregando atividade" />
      </PageContainer>
    );
  }

  if (activityQuery.isError || !activityQuery.data) {
    return (
      <PageContainer>
        <PageState
          type="error"
          title="Não foi possível carregar a atividade"
          action={{
            label: "Voltar",
            onClick: goBack,
          }}
        />
      </PageContainer>
    );
  }

  const activity = activityQuery.data.data;
  const linkToActivity = (activityId: string) =>
    back ? `/activities/${activityId}?back=${encodeURIComponent(back)}` : `/activities/${activityId}`;
  // Mesma regra do backend: edição e planejamento exigem a implantação recebida.
  const awaitingHandoff = activity.implementation?.status === "WAITING_ASSIGNMENT" ||
    activity.implementation?.status === "WAITING_RECEIPT";
  // Implantação encerrada (Entrega 4): consulta e histórico seguem disponíveis; alterações não.
  const implementationClosed =
    activity.implementation?.status === "COMPLETED" || activity.implementation?.status === "CANCELLED";
  const editBlockedReason = awaitingHandoff
    ? "A implantação precisa ser recebida antes de editar ou planejar a atividade."
    : implementationClosed
      ? `A implantação está ${activity.implementation?.status === "COMPLETED" ? "concluída" : "cancelada"}: a atividade não pode mais ser alterada.`
      : undefined;
  const canChangeAssignments = canAssign && !implementationClosed;
  const editButton = (label: string, mode: ActivityEditMode) => (
    <Button
      variant="outline"
      text={label}
      disabled={Boolean(editBlockedReason)}
      title={editBlockedReason}
      onClick={() => setEditMode(mode)}
    />
  );

  return (
    <PageContainer>
      <PageHeader
        title={activity.name}
        description={activity.description || "Atividade operacional."}
        action={
          <div className={styles.headerActions}>
            <StatusBadge
              label={ImplementationWorkStatusLabel(activity.status)}
              color={ImplementationWorkStatusColor(activity.status)}
            />
            <ActivityExecutionActions activity={activity} />
            <Button variant="outline" text="Voltar" onClick={goBack} />
          </div>
        }
      />

      <Card
        title="Contexto da atividade"
        display="default"
        description={canUpdate || canPlan ? editBlockedReason : undefined}
        actions={canUpdate ? editButton("Editar", "details") : undefined}
      >
        <InfoCardGrid className={styles.contextGrid}>
          <InfoField
            label="Implantação"
            value={
              activity.implementation ? (
                <span className={styles.inline}>
                  <Link href={`/implementations/${activity.implementation.id}`}>
                    {activity.implementation.name}
                  </Link>
                  <StatusBadge
                    label={ImplementationStatusLabel(activity.implementation.status)}
                    color={ImplementationStatusColor(activity.implementation.status)}
                  />
                </span>
              ) : (
                "Independente"
              )
            }
          />
          <InfoField label="Cliente" value={activity.company?.name || "Não informado"} />
          <InfoField label="Unidade" value={activity.unit?.name || "Não informada"} />
          <InfoField label="Etapa" value={activity.stage?.name || "Sem etapa"} />
          <InfoField
            label="Executor"
            value={
              activity.executors.length
                ? activity.executors.map((person) => withProfessionalFunction(person.userName, person.professionalFunction)).join(", ")
                : "Não atribuído"
            }
          />
          <InfoField
            label="Supervisor"
            value={activity.supervisor ? withProfessionalFunction(activity.supervisor.userName, activity.supervisor.professionalFunction) : "Não atribuído"}
          />
        </InfoCardGrid>
      </Card>

      <Card
        title="Prazo e execução"
        display="default"
        actions={canPlan ? editButton("Editar planejamento", "planning") : undefined}
      >
        <InfoCardGrid className={styles.contextGrid}>
          <InfoField label="Início planejado" value={formatPlannedDay(activity.plannedStartAt) ?? "Não definido"} />
          <InfoField label="Conclusão planejada" value={formatPlannedDay(activity.plannedEndAt) ?? "Não definida"} />
          <InfoField
            label="Duração"
            value={
              activity.plannedDurationDays
                ? `${activity.plannedDurationDays} ${activity.plannedDurationDays === 1 ? "dia corrido" : "dias corridos"}`
                : "Não definida"
            }
          />
          <InfoField
            label="Situação do prazo"
            value={
              <StatusBadge
                label={ActivityDeadlineLabel(activity.deadline.status, activity.deadline.daysOverdue)}
                color={ActivityDeadlineColor(activity.deadline.status)}
              />
            }
          />
          <InfoField
            label="Iniciada em"
            value={activity.startedAt ? `${formatDateTime(activity.startedAt)}${activity.startedBy ? ` por ${activity.startedBy.name}` : ""}` : "—"}
          />
          <InfoField
            label="Concluída em"
            value={activity.completedAt ? `${formatDateTime(activity.completedAt)}${activity.completedBy ? ` por ${activity.completedBy.name}` : ""}` : "—"}
          />
        </InfoCardGrid>
        {activity.planningNotes ? <p className={styles.notes}>{activity.planningNotes}</p> : null}
      </Card>

      <Card
        title="Dependências"
        display="default"
        description="A atividade só pode ser iniciada ou concluída quando todas as predecessoras estiverem concluídas."
      >
        {activity.dependencies.blocked ? (
          <p className={styles.blocked}>
            Bloqueada: conclua {activity.dependencies.pending.length === 1 ? "a predecessora" : "as predecessoras"}{" "}
            {activity.dependencies.pending.map((item) => `“${item.name}”`).join(", ")} para liberar a execução.
          </p>
        ) : null}
        {activity.predecessors.length === 0 ? (
          <p className={styles.emptyAssignments}>Esta atividade não depende de outras atividades.</p>
        ) : (
          <div className={styles.assignmentList}>
            {activity.predecessors.map((item) => (
              <div className={styles.assignment} key={item.dependencyId}>
                <Link href={linkToActivity(item.id)}>{item.name}</Link>
                <StatusBadge
                  label={item.status === "COMPLETED" ? "Satisfeita" : `Pendente · ${ImplementationWorkStatusLabel(item.status)}`}
                  color={item.status === "COMPLETED" ? "green" : "red"}
                />
              </div>
            ))}
          </div>
        )}
        {activity.successors.length > 0 ? (
          <>
            <p className={styles.subheading}>Atividades que dependem desta</p>
            <div className={styles.assignmentList}>
              {activity.successors.map((item) => (
                <div className={styles.assignment} key={item.dependencyId}>
                  <Link href={linkToActivity(item.id)}>{item.name}</Link>
                  <StatusBadge
                    label={ImplementationWorkStatusLabel(item.status)}
                    color={ImplementationWorkStatusColor(item.status)}
                  />
                </div>
              ))}
            </div>
          </>
        ) : null}
      </Card>

      <Card
        title="Responsáveis e executores"
        display="default"
        description="Usuários atribuídos e seus papéis nesta atividade."
      >
        {activity.assignments.length === 0 ? (
          <p className={styles.emptyAssignments}>
            Ainda não há usuários atribuídos a esta atividade.
          </p>
        ) : (
          <div className={styles.assignmentList}>
            {activity.assignments.map((assignment) => (
              <div className={styles.assignment} key={assignment.id}>
                <strong>{assignment.userName}</strong>
                <StatusBadge
                  label={roleLabel[assignment.role]}
                  color={assignment.role === "SUPERVISOR" ? "purple" : "blue"}
                />
                {canChangeAssignments ? (
                  <Button
                    variant="outline"
                    text="Remover atribuição"
                    disabled={busy}
                    onClick={() =>
                      run(
                        () => activitiesApi.removeAssignment(id, assignment.id),
                        "Atribuição removida.",
                        "Não foi possível remover a atribuição.",
                      )
                    }
                  />
                ) : null}
              </div>
            ))}
          </div>
        )}
        {canChangeAssignments ? (
          <div className={styles.assignForm}>
            <Select
              label="Usuário"
              value={userId}
              options={(usersQuery.data?.data ?? []).map((user) => ({
                value: user.id,
                label: withProfessionalFunction(user.name?.trim() || user.email, user.professionalFunction?.name),
              }))}
              onChange={(event) => setUserId(event.target.value)}
            />
            <Select
              label="Papel"
              value={role}
              options={[
                { value: "EXECUTOR", label: "Executor" },
                { value: "SUPERVISOR", label: "Supervisor" },
              ]}
              onChange={(event) =>
                setRole(event.target.value as AssignmentRole)
              }
            />
            <Button
              text="Atribuir"
              disabled={busy || !userId}
              onClick={() =>
                run(
                  () => activitiesApi.assign(id, { userId, role }),
                  "Responsável atribuído.",
                  "Não foi possível atribuir.",
                )
              }
            />
          </div>
        ) : null}
      </Card>

      <Card
        title="Requisitos e formulários"
        display="default"
        description="Critérios configurados para a conclusão da atividade."
      >
        {activity.requirements.length === 0 &&
        activity.formSnapshots.length === 0 ? (
          <p className={styles.emptyAssignments}>
            Esta atividade não possui requisitos ou formulários vinculados.
          </p>
        ) : null}
        <div className={styles.requirementList}>
          {activity.requirements.map((requirement) => (
            <article className={styles.requirement} key={requirement.id}>
              <div className={styles.requirementHeading}>
                <strong>
                  {ActivityRequirementTypeLabel(requirement.type)}
                </strong>
                <StatusBadge
                  label={requirement.isRequired ? "Obrigatório" : "Opcional"}
                  color={requirement.isRequired ? "blue" : "gray"}
                />
              </div>
              {requirement.evidenceTypes.length > 0 ? (
                <p>
                  Tipos aceitos:{" "}
                  {requirement.evidenceTypes
                    .map((item) => EvidenceTypeLabel(item.type))
                    .join(", ")}
                </p>
              ) : null}
              {requirement.formSnapshot ? (
                <p>
                  Formulário:{" "}
                  {requirement.formSnapshot.sourceFormTemplateId ? (
                    <Link
                      href={`/form-templates/${requirement.formSnapshot.sourceFormTemplateId}`}
                    >
                      {requirement.formSnapshot.name}
                    </Link>
                  ) : (
                    requirement.formSnapshot.name
                  )}
                </p>
              ) : null}
            </article>
          ))}
          {activity.formSnapshots.map((form) => (
            <article className={styles.requirement} key={form.id}>
              <div className={styles.requirementHeading}>
                <strong>{form.name}</strong>
                <StatusBadge label="Formulário" color="purple" />
              </div>
              <p>
                {form.fields.length}{" "}
                {form.fields.length === 1
                  ? "campo configurado"
                  : "campos configurados"}
                . O preenchimento deste formulário ainda não está disponível
                nesta tela.
              </p>
              {form.sourceFormTemplateId ? (
                <Link href={`/form-templates/${form.sourceFormTemplateId}`}>
                  Acessar formulário reutilizável
                </Link>
              ) : null}
            </article>
          ))}
        </div>
      </Card>

      {canLink && !implementationClosed ? (
        <details className={styles.secondaryActions}>
          <summary>
            {activity.independent
              ? "Vincular a uma implantação"
              : "Movimentar ou desvincular atividade"}
          </summary>
          <Card
            title={
              activity.independent
                ? "Vínculo da atividade"
                : "Destino da atividade"
            }
            display="default"
            description="A atividade mantém seus dados e identificador durante a movimentação."
          >
            {activity.independent &&
            hasPermission(PERMISSIONS.IMPLEMENTATIONS) ? (
              <div className={styles.moveForm}>
                <Select
                  label="Implantação"
                  value={implementationId}
                  options={(implementationsQuery.data?.data.items ?? []).map(
                    (item) => ({
                      value: item.id,
                      label: item.name,
                    }),
                  )}
                  onChange={(event) => setImplementationId(event.target.value)}
                />
                {activity.status === "COMPLETED" ? (
                  <CheckBoxInput
                    label="Confirmo a movimentação desta atividade concluída"
                    checked={acknowledgeCompleted}
                    onChange={(event) =>
                      setAcknowledgeCompleted(event.target.checked)
                    }
                  />
                ) : null}
                <Button
                  text="Vincular"
                  disabled={
                    busy ||
                    !implementationId ||
                    (activity.status === "COMPLETED" && !acknowledgeCompleted)
                  }
                  onClick={() =>
                    run(
                      () =>
                        activitiesApi.place(id, {
                          implementationId,
                          stageId: null,
                          acknowledgeCompleted,
                          reason: "Vinculada pela atividade",
                        }),
                      "Atividade vinculada.",
                      "Não foi possível vincular.",
                    )
                  }
                />
              </div>
            ) : null}
            {!activity.independent && activity.implementation ? (
              <div className={styles.moveForm}>
                <Select
                  label="Mover nesta implantação"
                  value={stageId}
                  options={[
                    { value: "none", label: "Atividade direta, sem etapa" },
                    ...(linkedImplementationQuery.data?.data.stages ?? []).map(
                      (stage) => ({
                        value: stage.id,
                        label: stage.name,
                      }),
                    ),
                  ]}
                  onChange={(event) => setStageId(event.target.value)}
                />
                <Button
                  text="Mover"
                  disabled={
                    busy ||
                    (activity.status === "COMPLETED" && !acknowledgeCompleted)
                  }
                  onClick={() =>
                    run(
                      () =>
                        activitiesApi.place(id, {
                          implementationId: activity.implementation!.id,
                          stageId: stageId === "none" ? null : stageId,
                          acknowledgeCompleted,
                          reason: "Movida dentro da implantação",
                        }),
                      "Atividade movida.",
                      "Não foi possível mover a atividade.",
                    )
                  }
                />
                <Button
                  variant="outline"
                  text="Desvincular"
                  disabled={
                    busy ||
                    (activity.status === "COMPLETED" && !acknowledgeCompleted)
                  }
                  onClick={() =>
                    run(
                      () =>
                        activitiesApi.detach(id, {
                          acknowledgeCompleted,
                          reason: "Desvinculada pela atividade",
                        }),
                      "Atividade desvinculada.",
                      "Não foi possível desvincular.",
                    )
                  }
                />
              </div>
            ) : null}
            {activity.status === "COMPLETED" && !activity.independent ? (
              <CheckBoxInput
                label="Confirmo a movimentação desta atividade concluída"
                checked={acknowledgeCompleted}
                onChange={(event) =>
                  setAcknowledgeCompleted(event.target.checked)
                }
              />
            ) : null}
          </Card>
        </details>
      ) : null}

      {activity.placements.length > 0 ? (
        <Card
          title="Histórico de movimentação"
          description="Entradas e saídas desta atividade entre implantações e etapas."
          display="default"
        >
          <HistoryTimeline
            label="Histórico de movimentação"
            items={activity.placements.map((placement) => ({
              id: placement.id,
              title: placement.toImplementationName ? `Movida para ${placement.toImplementationName}` : "Tornada independente",
              date: placement.createdAt,
              actor: placement.userName,
              changes: [
                {
                  label: "Implantação",
                  before: placement.fromImplementationName ?? "Independente",
                  after: placement.toImplementationName ?? "Independente",
                },
                ...(placement.fromStageName || placement.toStageName
                  ? [{ label: "Etapa", before: placement.fromStageName ?? "Sem etapa", after: placement.toStageName ?? "Sem etapa" }]
                  : []),
              ],
              details: placement.explicitConfirmation ? ["Movimentação de atividade concluída confirmada explicitamente."] : [],
              reason: placement.reason,
              tone: "info",
              icon: <ArrowsLeftRight size={14} />,
            }))}
          />
        </Card>
      ) : null}

      {canAccessDailyReports && activity.implementation ? (
        <Card
          title="Execução registrada em diários de obra"
          display="default"
          description="Quantidades e evolução lançadas nos diários. Não alteram o status nem o planejamento desta atividade."
        >
          <ActivityDailyExecutions activityId={activity.id} />
        </Card>
      ) : null}

      <Card
        title="Histórico de alterações"
        display="default"
        description="Planejamento, dependências, atribuições, início e conclusão registrados na implantação."
      >
        <HistoryTimeline
          label="Histórico de alterações da atividade"
          items={history.items.map((event) => implementationEventToTimelineItem(event, [`Implantação: ${event.implementation.name}`]))}
          isLoading={history.isLoading}
          isError={history.isError}
          onRetry={history.retry}
          total={history.total}
          hasMore={history.hasMore}
          loadingMore={history.loadingMore}
          onLoadMore={history.loadMore}
          emptyTitle="Nenhuma alteração registrada"
          emptyDescription={
            activity.independent
              ? "Atividades independentes não têm eventos de implantação; movimentações aparecem acima."
              : "As alterações desta atividade aparecem aqui."
          }
        />
      </Card>
      <ActivityEditDrawer activity={activity} mode={editMode} onClose={() => setEditMode(null)} />
    </PageContainer>
  );
}

export default function ActivityDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  // useSearchParams (retorno à Central com filtros) exige limite de Suspense.
  return (
    <Suspense
      fallback={
        <PageContainer>
          <PageState type="loading" title="Carregando atividade" />
        </PageContainer>
      }
    >
      <ActivityDetailsContent params={params} />
    </Suspense>
  );
}
