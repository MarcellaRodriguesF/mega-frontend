"use client";

import { use, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useMutation, useQuery } from "@tanstack/react-query";
import { CameraPlus, ClipboardText, Clock, CloudSun, IdentificationCard, NotePencil, UsersThree } from "@phosphor-icons/react";

import Button from "@/components/ui/Button/Button";
import Card from "@/components/ui/Card/Card";
import HistoryTimeline, { type HistoryTone } from "@/components/ui/HistoryTimeline/HistoryTimeline";
import InfoCardGrid from "@/components/ui/InfoCardGrid/InfoCardGrid";
import InfoField from "@/components/ui/InfoField/InfoField";
import Modal from "@/components/ui/Modal/Modal";
import PageHeader from "@/components/ui/PageHeader/PageHeader";
import PageState from "@/components/ui/PageState/PageState";
import StatusBadge from "@/components/ui/StatusBadge/StatusBadge";
import Textarea from "@/components/ui/Textarea/Textarea";
import { PageContainer } from "@/components/layout/PageContainer/PageContainer";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { PERMISSIONS } from "@/constants/enums/permissions";
import { useInfiniteHistory } from "@/hooks/useInfiniteHistory";
import { dailyReportsApi } from "@/services/api/daily-reports/daily-reports.api";
import ActivitiesSection, { orderedActivities } from "@/features/daily-reports/components/ActivitiesSection";
import IdentificationDrawer from "@/features/daily-reports/components/IdentificationDrawer";
import { useDailyReportCatalogs } from "@/features/daily-reports/components/LinkFields";
import LaborSection from "@/features/daily-reports/components/LaborSection";
import PhotosSection from "@/features/daily-reports/components/PhotosSection";
import ReasonDrawer from "@/features/daily-reports/components/ReasonDrawer";
import SaveIndicator from "@/features/daily-reports/components/SaveIndicator";
import WeatherSection from "@/features/daily-reports/components/WeatherSection";
import { REPORT_STATUS_COLOR, dailyReportErrorMessage, formatDate, formatDateTime } from "@/features/daily-reports/daily-report-rules";
import { useDailyReportEditor } from "@/features/daily-reports/useDailyReportEditor";
import styles from "@/features/daily-reports/components/DailyReport.module.css";

const EVENT_TONE: Record<string, HistoryTone> = {
  DAILY_REPORT_APPROVED: "primary",
  DAILY_REPORT_REJECTED: "danger",
  DAILY_REPORT_RECTIFICATION_OPENED: "warning",
  DAILY_REPORT_SUBMITTED: "info",
  DAILY_REPORT_LINKS_CHANGED: "info",
};

export default function DailyReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const toast = useToast();
  const { hasPermission, user } = useAuth();
  const canAccess = hasPermission(PERMISSIONS.DAILY_REPORTS);
  const editor = useDailyReportEditor(id, canAccess);
  const { detail, content, editable } = editor;
  const [dialog, setDialog] = useState<"approve" | "reject" | "rectify" | "delete" | "identification" | null>(null);
  const links = { implementationId: content?.implementationId ?? null, companyId: content?.companyId ?? null };
  const { companies, implementations } = useDailyReportCatalogs(canAccess && editable);

  const weatherQuery = useQuery({
    queryKey: ["daily-report-weather", "active"],
    queryFn: async () => (await dailyReportsApi.weatherConditions()).data,
    enabled: canAccess && editable,
    staleTime: 10 * 60 * 1000,
  });
  const laborQuery = useQuery({
    queryKey: ["daily-report-labor", links.implementationId, links.companyId],
    queryFn: async () => (await dailyReportsApi.laborSuggestions(links)).data,
    enabled: Boolean(detail) && editable,
    staleTime: 5 * 60 * 1000,
  });
  const plannedQuery = useQuery({
    queryKey: ["daily-report-planned", links.implementationId],
    queryFn: async () => (await dailyReportsApi.plannedActivities(links.implementationId!)).data,
    enabled: Boolean(detail) && editable && Boolean(links.implementationId),
    staleTime: 5 * 60 * 1000,
  });
  const history = useInfiniteHistory({
    queryKey: ["daily-report-history", id, detail?.version],
    fetchPage: async (page, pageSize) => (await dailyReportsApi.history(id, page, pageSize)).data,
    enabled: canAccess && Boolean(detail),
  });

  const workflow = useMutation({
    mutationFn: async (action: "submit" | "approve" | "reject" | "rectify" | "delete" | { reject: string } | { rectify: string }) => {
      if (action === "submit") {
        const saved = await editor.flush();
        if (!saved) throw new Error("Salve as alterações (verifique a conexão) antes de enviar para análise.");
        return dailyReportsApi.submit(id);
      }
      if (action === "approve") return dailyReportsApi.approve(id);
      if (action === "delete") return dailyReportsApi.remove(id);
      if (typeof action === "object" && "reject" in action) return dailyReportsApi.reject(id, action.reject);
      if (typeof action === "object" && "rectify" in action) return dailyReportsApi.rectify(id, action.rectify);
      throw new Error("Ação desconhecida.");
    },
    onSuccess: (response, action) => {
      setDialog(null);
      if (action === "delete") {
        toast.success("Rascunho excluído.");
        router.push("/daily-reports");
        return;
      }
      if (response?.data) editor.replaceDetail(response.data);
      const message =
        action === "submit" ? "Diário enviado para análise." : action === "approve" ? "Diário aprovado." : typeof action === "object" && "reject" in action ? "Diário reprovado." : "Retificação aberta: o diário pode ser corrigido.";
      toast.success(message);
    },
    onError: (error) => toast.error(dailyReportErrorMessage(error)),
  });

  const pdf = useMutation({
    mutationFn: () => dailyReportsApi.downloadReportPdf(id, detail?.number ?? 0),
    onError: (error) => toast.error(dailyReportErrorMessage(error, "Não foi possível gerar o PDF.")),
  });

  if (!canAccess) {
    return (
      <PageContainer>
        <PageState type="forbidden" title="Sem permissão para o Diário de Obra" />
      </PageContainer>
    );
  }
  if (editor.detailQuery.isLoading) {
    return (
      <PageContainer>
        <PageState type="loading" title="Carregando diário" />
      </PageContainer>
    );
  }
  if (editor.detailQuery.isError || !detail || !content) {
    return (
      <PageContainer>
        <PageState type="error" title="Não foi possível carregar o diário" action={{ label: "Voltar aos diários", onClick: () => router.push("/daily-reports") }} />
      </PageContainer>
    );
  }

  const actions = detail.actions;
  const activities = orderedActivities(content.activities);
  const statusLabel = detail.status === "APPROVED" && detail.revision > 0 ? `${detail.statusLabel} · retificação ${detail.revision}` : detail.statusLabel;
  const updateContent = (changes: Partial<typeof content>) => editor.update((current) => ({ ...current, ...changes }));
  // Identificação: no modo de edição mostra o conteúdo local (ainda não sincronizado) com os nomes dos catálogos.
  const companyLabel = editable
    ? (companies.data?.find((item) => item.id === content.companyId)?.tradeName ?? (content.companyId === detail.company?.id ? detail.company?.name : null))
    : detail.company?.name;
  const implementationLabel = editable
    ? (implementations.data?.find((item) => item.id === content.implementationId)?.name ?? (content.implementationId === detail.implementation?.id ? detail.implementation?.name : null))
    : detail.implementation?.name;
  const implementationId = editable ? content.implementationId : (detail.implementation?.id ?? null);
  const workLabel = (editable ? content.workName : detail.workName) || implementationLabel || null;
  const plannedLinks = content.activities.filter((item) => item.activityId).length;

  return (
    <PageContainer>
      <PageHeader
        title={`Diário nº ${detail.number}`}
        description={`${detail.reportDateLong} (${detail.weekday})`}
        action={
          <div className={styles.row}>
            {editable ? <SaveIndicator state={editor.saveState} lastSavedAt={editor.lastSavedAt} pendingPhotos={editor.pendingPhotos.length} online={editor.online} /> : null}
            <Button variant="outline" text="Baixar PDF" loading={pdf.isPending} textLoading="Gerando..." onClick={() => pdf.mutate()} />
          </div>
        }
      />

      <div className={styles.stack}>
        {/* Identificação (modelo do relatório de referência) */}
        <Card
          title="Identificação"
          icon={<IdentificationCard size={20} />}
          display="default"
          actions={
            <div className={styles.row}>
              <StatusBadge label={statusLabel} color={REPORT_STATUS_COLOR[detail.status]} />
              {editable ? <Button variant="outline" text="Editar" onClick={() => setDialog("identification")} /> : null}
            </div>
          }
        >
          <InfoCardGrid>
            <InfoField label="Obra / serviço" value={workLabel} fallback="Não informada" />
            <InfoField label="Cliente" value={companyLabel} fallback="Não vinculado" />
            <InfoField
              label="Implantação"
              value={implementationId && implementationLabel ? <Link href={`/implementations/${implementationId}`}>{implementationLabel}</Link> : null}
              fallback="Não vinculada"
            />
            <InfoField label="Data" value={`${formatDate(detail.reportDate)} · ${detail.weekday}`} />
            <InfoField label="Criado por" value={detail.createdBy.name} />
            <InfoField label="Aprovado por" value={detail.approvedBy ? `${detail.approvedBy.name} (${formatDateTime(detail.approvedAt)})` : null} />
          </InfoCardGrid>
        </Card>

        {/* Avisos */}
        {detail.status === "REJECTED" && detail.rejectedReason ? (
          <div className={styles.banner} data-tone="danger">
            <p>
              <strong>Reprovado.</strong> Motivo: {detail.rejectedReason}
            </p>
            <p className={styles.muted}>Corrija e envie novamente para análise.</p>
          </div>
        ) : null}
        {detail.status === "RECTIFIED" ? (
          <div className={styles.banner} data-tone="warning">
            <p>
              <strong>Em retificação.</strong> A aprovação anterior está preservada no histórico. Corrija e reenvie para nova aprovação.
            </p>
          </div>
        ) : null}
        {detail.status === "IN_REVIEW" ? (
          <div className={styles.banner}>
            <p>
              <strong>Em análise.</strong> {actions.approve.allowed ? "Revise as informações e fotografias abaixo antes de aprovar ou reprovar." : "Aguardando a aprovação. O conteúdo está bloqueado para edição."}
            </p>
          </div>
        ) : null}
        {editor.recovered === "applied" ? (
          <div className={styles.banner} data-tone="success">
            <p>Recuperamos alterações que estavam salvas neste aparelho e elas estão sendo sincronizadas.</p>
            <div>
              <Button variant="outline" text="Entendi" onClick={editor.dismissRecovered} />
            </div>
          </div>
        ) : null}
        {editor.recovered === "stale" || editor.saveState === "conflict" ? (
          <div className={styles.banner} data-tone="warning">
            <p>
              <strong>Este diário foi alterado em outro aparelho ou aba</strong> depois da sua última edição neste aparelho. Escolha qual conteúdo manter.
            </p>
            <div className={styles.row}>
              <Button text="Manter o deste aparelho" onClick={() => void editor.keepLocal()} />
              <Button variant="outline" text="Usar a versão salva no servidor" onClick={() => void editor.discardLocal()} />
            </div>
          </div>
        ) : null}
        {editor.saveState === "error" && editor.errorMessage ? (
          <div className={styles.banner} data-tone="danger">
            <p>{editor.errorMessage}</p>
            <p className={styles.muted}>Suas alterações continuam salvas neste aparelho.</p>
          </div>
        ) : null}
        {!editable && actions.edit.code !== "DAILY_REPORT_INVALID_STATUS" && actions.edit.code !== "FORBIDDEN" && actions.edit.reason ? (
          <div className={styles.banner} data-tone="warning">
            <p>{actions.edit.reason}</p>
          </div>
        ) : null}

        <div id="clima" className={styles.anchor}>
          <Card title="Condições climáticas" icon={<CloudSun size={20} />} display="default">
            <WeatherSection
              conditions={weatherQuery.data ?? []}
              morningId={content.morningConditionId}
              afternoonId={content.afternoonConditionId}
              notes={editable ? content.weatherNotes : detail.weather.notes}
              saved={{ morning: detail.weather.morning, afternoon: detail.weather.afternoon }}
              editable={editable}
              onChange={updateContent}
            />
          </Card>
        </div>

        <div id="equipe" className={styles.anchor}>
          <Card title="Mão de obra" icon={<UsersThree size={20} />} description={`${content.labor.reduce((sum, row) => sum + row.quantity, 0)} profissional(is)`} display="default">
            <LaborSection rows={content.labor} suggestions={laborQuery.data} editable={editable} onChange={(labor) => updateContent({ labor })} />
          </Card>
        </div>

        <div id="atividades" className={styles.anchor}>
          <Card title="Atividades executadas" icon={<ClipboardText size={20} />} description="Atividades principais e subatividades, com quantidades e evolução." display="default">
            <ActivitiesSection
              rows={content.activities}
              planned={plannedQuery.data ?? []}
              hasImplementation={Boolean(content.implementationId)}
              editable={editable}
              canAdjustProgress={actions.adjustProgress.allowed}
              onChange={(rows) => updateContent({ activities: rows })}
            />
          </Card>
        </div>

        <div id="fotos" className={styles.anchor}>
          <Card title="Registros fotográficos" icon={<CameraPlus size={20} />} description="Agrupados por atividade ou local, como no relatório." display="default">
            <PhotosSection
              detail={detail}
              activities={activities.map((item) => ({ id: item.id, code: item.code, name: item.name }))}
              editable={actions.addPhoto.allowed}
              currentUserId={user?.id ?? null}
              canManage={hasPermission(PERMISSIONS.DAILY_REPORTS_MANAGE)}
              pending={editor.pendingPhotos}
              onAdd={editor.addPhotos}
              onDiscardPending={(clientRequestId) => void editor.discardPendingPhoto(clientRequestId)}
              onRetry={() => void editor.retryPhotos()}
            />
          </Card>
        </div>

        <div id="observacoes" className={styles.anchor}>
          <Card title="Observações" icon={<NotePencil size={20} />} display="default">
            {editable ? (
              <Textarea
                id="report-notes"
                label="Observações gerais do dia"
                rows={4}
                maxLength={10000}
                placeholder="Ocorrências, pendências, materiais, interferências..."
                value={content.notes ?? ""}
                onChange={(event) => updateContent({ notes: event.target.value || null })}
              />
            ) : (
              <p style={{ margin: 0, whiteSpace: "pre-wrap" }}>{detail.notes || <span className={styles.muted}>Sem observações.</span>}</p>
            )}
          </Card>
        </div>

        {actions.submit.allowed && detail.submitIssues.length ? (
          <div className={styles.banner} data-tone="warning">
            <p>
              <strong>Para enviar para análise:</strong>
            </p>
            <ul>
              {detail.submitIssues.map((issue) => (
                <li key={issue}>{issue}</li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className={styles.actionBar}>
          {actions.submit.allowed ? <Button text="Enviar para análise" loading={workflow.isPending && workflow.variables === "submit"} textLoading="Enviando..." onClick={() => workflow.mutate("submit")} /> : null}
          {actions.approve.allowed ? <Button text="Aprovar" onClick={() => setDialog("approve")} /> : null}
          {actions.reject.allowed ? <Button variant="outline" text="Reprovar" onClick={() => setDialog("reject")} /> : null}
          {actions.rectify.allowed ? <Button variant="outline" text="Abrir retificação" onClick={() => setDialog("rectify")} /> : null}
          {actions.delete.allowed ? <Button variant="outline" text="Excluir rascunho" onClick={() => setDialog("delete")} /> : null}
        </div>

        <div id="historico" className={styles.anchor}>
          <Card title="Histórico" icon={<Clock size={20} />} description="Abertura, envios, aprovações, reprovações, retificações e remoções de fotos." display="default">
            <HistoryTimeline
              label="Histórico do diário"
              items={history.items.map((event) => ({
                id: event.id,
                title: event.description,
                date: event.createdAt,
                actor: event.actorName,
                reason: event.reason,
                tone: EVENT_TONE[event.eventType],
              }))}
              isLoading={history.isLoading}
              isError={history.isError}
              onRetry={history.retry}
              total={history.total}
              hasMore={history.hasMore}
              loadingMore={history.loadingMore}
              onLoadMore={history.loadMore}
              emptyDescription="As ações do diário ficam registradas aqui."
            />
          </Card>
        </div>
      </div>

      {dialog === "identification" ? (
        <IdentificationDrawer
          open
          value={{ companyId: content.companyId, implementationId: content.implementationId, workName: content.workName }}
          plannedLinks={plannedLinks}
          onClose={() => setDialog(null)}
          onSave={(value, options) =>
            editor.update((current) => ({
              ...current,
              ...value,
              activities: options.clearPlannedLinks ? current.activities.map((item) => ({ ...item, activityId: null })) : current.activities,
            }))
          }
        />
      ) : null}
      <Modal
        open={dialog === "approve"}
        title="Aprovar diário?"
        description="Após a aprovação o conteúdo fica congelado. Correções só por retificação, com justificativa e histórico."
        confirmText="Aprovar"
        variant="info"
        isLoading={workflow.isPending}
        onConfirm={() => workflow.mutate("approve")}
        onClose={() => setDialog(null)}
      />
      <ReasonDrawer
        open={dialog === "reject"}
        title="Reprovar diário"
        description="O responsável recebe a justificativa e pode corrigir e reenviar."
        label="Justificativa da reprovação"
        confirmText="Reprovar"
        loading={workflow.isPending}
        onClose={() => setDialog(null)}
        onConfirm={(reason) => workflow.mutate({ reject: reason })}
      />
      <ReasonDrawer
        open={dialog === "rectify"}
        title="Abrir retificação"
        description="O diário aprovado volta para correção. A aprovação atual fica preservada no histórico de revisões."
        label="Motivo da retificação"
        confirmText="Abrir retificação"
        loading={workflow.isPending}
        onClose={() => setDialog(null)}
        onConfirm={(reason) => workflow.mutate({ rectify: reason })}
      />
      <Modal
        open={dialog === "delete"}
        title="Excluir rascunho?"
        description="O diário deixa de aparecer. O número não é reaproveitado e a exclusão fica no histórico."
        confirmText="Excluir"
        variant="danger"
        isLoading={workflow.isPending}
        onConfirm={() => workflow.mutate("delete")}
        onClose={() => setDialog(null)}
      />
    </PageContainer>
  );
}
