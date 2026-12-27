"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { ApiError } from "@/services/api/api-client";
import { dailyReportsApi } from "@/services/api/daily-reports/daily-reports.api";
import type { DailyReportDetail } from "@/services/api/daily-reports/daily-reports.types";
import { compressImage } from "./image-compress";
import { completeRowsOnly, newId } from "./daily-report-rules";
import { offlineStore, type DraftContent, type QueuedPhoto } from "./offline-store";

/**
 * Preenchimento progressivo do Diário de Obra.
 *
 * Cada alteração vai primeiro para o aparelho (IndexedDB) e, após uma pausa
 * curta, para o servidor (PUT /content com a versão de base). Assim:
 * - fechar a página ou perder a conexão não perde o que foi digitado;
 * - ao reabrir, o rascunho local é recuperado e sincronizado;
 * - edição simultânea em outro aparelho é detectada (conflito de versão) e o
 *   usuário escolhe qual conteúdo manter, nunca há sobrescrita silenciosa.
 * Fotografias entram numa fila local e são enviadas na ordem, com
 * identificador de envio (o servidor não duplica em caso de reenvio).
 */

export type SaveState = "idle" | "pending" | "saving" | "saved" | "offline" | "error" | "conflict";

const SERVER_DEBOUNCE_MS = 1500;
const LOCAL_DEBOUNCE_MS = 250;
const RETRY_MS = 15000;

export function detailToContent(detail: DailyReportDetail): DraftContent {
  return {
    companyId: detail.company?.id ?? null,
    implementationId: detail.implementation?.id ?? null,
    workName: detail.workName,
    morningConditionId: detail.weather.morning?.conditionId ?? null,
    afternoonConditionId: detail.weather.afternoon?.conditionId ?? null,
    weatherNotes: detail.weather.notes,
    notes: detail.notes,
    labor: detail.labor.map((item) => ({
      role: item.role,
      quantity: item.quantity,
      userId: item.userId,
      providerId: item.providerId,
      professionalName: item.professionalName,
      companyName: item.companyName,
      notes: item.notes,
    })),
    activities: detail.activities.map((item) => ({
      id: item.id,
      parentId: item.parentId,
      activityId: item.activityId,
      name: item.name,
      description: item.description,
      status: item.status,
      plannedQuantity: item.plannedQuantity,
      executedQuantity: item.executedQuantity,
      unit: item.unit,
      progressPercent: item.progressPercent,
      progressManual: item.progressManual,
      notes: item.notes,
    })),
  };
}

function subscribeOnline(callback: () => void) {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

function isNetworkError(error: unknown) {
  return !(error instanceof ApiError) || error.status === 0 || error.status >= 500;
}

export interface PendingPhoto {
  clientRequestId: string;
  previewUrl: string;
  caption: string | null;
  locationLabel: string | null;
  dailyReportActivityId: string | null;
  takenAt: string;
  lastError: string | null;
}

export function useDailyReportEditor(reportId: string, enabled: boolean) {
  const queryClient = useQueryClient();
  const queryKey = ["daily-report", reportId];
  const detailQuery = useQuery({
    queryKey,
    queryFn: async () => (await dailyReportsApi.get(reportId)).data,
    enabled,
    // O editor controla a sincronização; recarregar em foco sobrescreveria a edição local.
    refetchOnWindowFocus: false,
  });
  const detail = detailQuery.data;
  const editable = Boolean(detail?.actions.edit.allowed);

  const [content, setContent] = useState<DraftContent | null>(null);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [recovered, setRecovered] = useState<"none" | "applied" | "stale">("none");
  const [pendingPhotos, setPendingPhotos] = useState<PendingPhoto[]>([]);
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);

  const contentRef = useRef<DraftContent | null>(null);
  const baseVersionRef = useRef(0);
  const revisionRef = useRef(0);
  const savedRevisionRef = useRef(0);
  const savingRef = useRef<Promise<boolean> | null>(null);
  const serverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const localTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const initializedFor = useRef<string | null>(null);
  const uploadingRef = useRef(false);
  const previewUrls = useRef(new Map<string, string>());

  // ---------------------------------------------------------------------
  // Inicialização com recuperação de rascunho local
  // ---------------------------------------------------------------------
  useEffect(() => {
    if (!detail || initializedFor.current === reportId) return;
    initializedFor.current = reportId;
    const server = detailToContent(detail);
    baseVersionRef.current = detail.version;
    contentRef.current = server;
    setContent(server);
    if (!detail.actions.edit.allowed) {
      void offlineStore.deleteDraft(reportId);
      return;
    }
    void offlineStore.getDraft(reportId).then((draft) => {
      if (!draft) return;
      if (draft.baseVersion === detail.version) {
        contentRef.current = draft.content;
        setContent(draft.content);
        revisionRef.current += 1;
        setRecovered("applied");
        setSaveState("pending");
        scheduleServerSave(300);
      } else {
        // Servidor mudou depois do rascunho local: o usuário decide.
        setRecovered("stale");
      }
    });
     
  }, [detail, reportId]);

  /**
   * O conteúdo local continua sendo a fonte da edição: após salvar, só a versão
   * e o cache mudam. Assim, linhas ainda incompletas (não enviadas) não somem.
   */
  const applyServerDetail = useCallback(
    (next: DailyReportDetail) => {
      baseVersionRef.current = next.version;
      queryClient.setQueryData(queryKey, next);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [queryClient, reportId],
  );

  // ---------------------------------------------------------------------
  // Salvamento no servidor
  // ---------------------------------------------------------------------
  const flush = useCallback(async (): Promise<boolean> => {
    if (serverTimer.current) {
      clearTimeout(serverTimer.current);
      serverTimer.current = null;
    }
    if (savingRef.current) {
      await savingRef.current;
    }
    const current = contentRef.current;
    if (!current || revisionRef.current === savedRevisionRef.current) return true;

    const revision = revisionRef.current;
    const attempt = (async () => {
      setSaveState("saving");
      try {
        const response = await dailyReportsApi.saveContent(reportId, { ...completeRowsOnly(current), version: baseVersionRef.current });
        savedRevisionRef.current = revision;
        applyServerDetail(response.data);
        setLastSavedAt(new Date());
        setErrorMessage(null);
        if (revisionRef.current === revision) {
          await offlineStore.deleteDraft(reportId);
          setSaveState("saved");
        } else {
          setSaveState("pending");
          scheduleServerSave();
        }
        return true;
      } catch (error) {
        if (error instanceof ApiError && error.code === "DAILY_REPORT_VERSION_CONFLICT") {
          setSaveState("conflict");
          setErrorMessage(error.message);
        } else if (isNetworkError(error)) {
          setSaveState("offline");
          setErrorMessage("Sem conexão com o servidor. As alterações estão salvas neste aparelho.");
        } else {
          setSaveState("error");
          setErrorMessage(error instanceof Error ? error.message : "Não foi possível salvar.");
        }
        return false;
      }
    })();
    savingRef.current = attempt;
    try {
      return await attempt;
    } finally {
      savingRef.current = null;
    }
     
  }, [reportId, applyServerDetail]);

  const flushRef = useRef(flush);
  useEffect(() => {
    flushRef.current = flush;
  }, [flush]);

  function scheduleServerSave(delay = SERVER_DEBOUNCE_MS) {
    if (serverTimer.current) clearTimeout(serverTimer.current);
    serverTimer.current = setTimeout(() => void flushRef.current(), delay);
  }

  const update = useCallback(
    (updater: (current: DraftContent) => DraftContent) => {
      const current = contentRef.current;
      if (!current) return;
      const next = updater(current);
      contentRef.current = next;
      revisionRef.current += 1;
      setContent(next);
      setSaveState((state) => (state === "conflict" ? state : "pending"));
      if (localTimer.current) clearTimeout(localTimer.current);
      localTimer.current = setTimeout(() => {
        void offlineStore.saveDraft({ reportId, baseVersion: baseVersionRef.current, content: next, updatedAt: new Date().toISOString() });
      }, LOCAL_DEBOUNCE_MS);
      scheduleServerSave();
    },
     
    [reportId],
  );

  /** Conflito: mantém o conteúdo deste aparelho sobre a versão mais recente do servidor. */
  const keepLocal = useCallback(async () => {
    const latest = (await dailyReportsApi.get(reportId)).data;
    baseVersionRef.current = latest.version;
    queryClient.setQueryData(queryKey, latest);
    if (recovered === "stale") {
      const draft = await offlineStore.getDraft(reportId);
      if (draft) {
        contentRef.current = draft.content;
        setContent(draft.content);
      }
    }
    revisionRef.current += 1;
    setRecovered("none");
    setSaveState("pending");
    await flushRef.current();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reportId, recovered, queryClient]);

  /** Conflito: descarta a edição local e carrega a versão do servidor. */
  const discardLocal = useCallback(async () => {
    await offlineStore.deleteDraft(reportId);
    const latest = (await dailyReportsApi.get(reportId)).data;
    queryClient.setQueryData(queryKey, latest);
    baseVersionRef.current = latest.version;
    const server = detailToContent(latest);
    contentRef.current = server;
    setContent(server);
    revisionRef.current += 1;
    savedRevisionRef.current = revisionRef.current;
    setRecovered("none");
    setSaveState("saved");
    setErrorMessage(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reportId, queryClient]);

  // ---------------------------------------------------------------------
  // Fila de fotografias
  // ---------------------------------------------------------------------
  const refreshPending = useCallback(async () => {
    const queued = await offlineStore.listPhotos(reportId);
    const urls = previewUrls.current;
    setPendingPhotos(
      queued.map((item) => {
        let url = urls.get(item.clientRequestId);
        if (!url) {
          url = URL.createObjectURL(item.blob);
          urls.set(item.clientRequestId, url);
        }
        return {
          clientRequestId: item.clientRequestId,
          previewUrl: url,
          caption: item.caption,
          locationLabel: item.locationLabel,
          dailyReportActivityId: item.dailyReportActivityId,
          takenAt: item.takenAt,
          lastError: item.lastError,
        };
      }),
    );
    return queued;
  }, [reportId]);

  const processQueue = useCallback(async () => {
    if (uploadingRef.current) return;
    uploadingRef.current = true;
    try {
      const queued = await refreshPending();
      if (!queued.length) return;
      // A atividade vinculada precisa existir no servidor antes da foto.
      const saved = await flushRef.current();
      if (!saved) return;
      for (const item of queued) {
        try {
          await dailyReportsApi.uploadPhoto(reportId, {
            file: item.blob,
            fileName: item.fileName,
            caption: item.caption,
            locationLabel: item.locationLabel,
            dailyReportActivityId: item.dailyReportActivityId,
            takenAt: item.takenAt,
            clientRequestId: item.clientRequestId,
            width: item.width,
            height: item.height,
          });
          await offlineStore.deletePhoto(item.clientRequestId);
          const url = previewUrls.current.get(item.clientRequestId);
          if (url) URL.revokeObjectURL(url);
          previewUrls.current.delete(item.clientRequestId);
        } catch (error) {
          if (isNetworkError(error)) break;
          // Recusa definitiva (formato, permissão, diário enviado): fica visível para o usuário decidir.
          await offlineStore.updatePhoto({ ...item, attempts: item.attempts + 1, lastError: error instanceof Error ? error.message : "Falha no envio." });
        }
      }
      await queryClient.invalidateQueries({ queryKey });
      // Atualiza fotos/versão sem sobrescrever conteúdo local.
      const latest = queryClient.getQueryData<DailyReportDetail>(queryKey);
      if (latest) baseVersionRef.current = Math.max(baseVersionRef.current, latest.version);
    } finally {
      uploadingRef.current = false;
      await refreshPending();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reportId, refreshPending, queryClient]);

  const addPhotos = useCallback(
    async (files: File[], meta: { caption: string | null; locationLabel: string | null; dailyReportActivityId: string | null }) => {
      for (const file of files) {
        const compressed = await compressImage(file);
        const item: QueuedPhoto = {
          clientRequestId: newId(),
          reportId,
          blob: compressed.blob,
          fileName: compressed.fileName,
          caption: meta.caption,
          locationLabel: meta.locationLabel,
          dailyReportActivityId: meta.dailyReportActivityId,
          takenAt: new Date(file.lastModified || Date.now()).toISOString(),
          width: compressed.width,
          height: compressed.height,
          createdAt: new Date().toISOString(),
          attempts: 0,
          lastError: null,
        };
        await offlineStore.queuePhoto(item);
      }
      await refreshPending();
      void processQueue();
    },
    [reportId, refreshPending, processQueue],
  );

  const discardPendingPhoto = useCallback(
    async (clientRequestId: string) => {
      await offlineStore.deletePhoto(clientRequestId);
      const url = previewUrls.current.get(clientRequestId);
      if (url) URL.revokeObjectURL(url);
      previewUrls.current.delete(clientRequestId);
      await refreshPending();
    },
    [refreshPending],
  );

  // ---------------------------------------------------------------------
  // Conexão, tentativa periódica e proteção contra perda de dados
  // ---------------------------------------------------------------------
  useEffect(() => {
    if (!enabled) return;
    const handleOnline = () => {
      void flushRef.current().then(() => processQueue());
    };
    const handleOffline = () => {
      setSaveState((state) => (state === "saved" || state === "idle" ? state : "offline"));
    };
    const handleVisibility = () => {
      if (document.visibilityState === "hidden") void flushRef.current();
    };
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    document.addEventListener("visibilitychange", handleVisibility);
    const interval = setInterval(() => {
      if (!navigator.onLine) return;
      if (revisionRef.current !== savedRevisionRef.current) void flushRef.current();
      void processQueue();
    }, RETRY_MS);
    void refreshPending().then((queued) => {
      if (queued.length) void processQueue();
    });
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      document.removeEventListener("visibilitychange", handleVisibility);
      clearInterval(interval);
    };
  }, [enabled, processQueue, refreshPending]);

  const hasUnsynced = saveState === "pending" || saveState === "saving" || saveState === "offline" || saveState === "error" || pendingPhotos.length > 0;
  useEffect(() => {
    if (!hasUnsynced) return;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [hasUnsynced]);

  useEffect(() => {
    const urls = previewUrls.current;
    return () => {
      if (serverTimer.current) clearTimeout(serverTimer.current);
      if (localTimer.current) clearTimeout(localTimer.current);
      for (const url of urls.values()) URL.revokeObjectURL(url);
    };
  }, []);

  /** Recarrega do servidor após ações de fluxo (enviar, aprovar...). */
  const replaceDetail = useCallback(
    (next: DailyReportDetail) => {
      queryClient.setQueryData(queryKey, next);
      baseVersionRef.current = next.version;
      const server = detailToContent(next);
      contentRef.current = server;
      setContent(server);
      revisionRef.current += 1;
      savedRevisionRef.current = revisionRef.current;
      setSaveState("saved");
      void offlineStore.deleteDraft(reportId);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [queryClient, reportId],
  );

  return {
    detailQuery,
    detail,
    content,
    editable,
    update,
    flush,
    saveState,
    lastSavedAt,
    errorMessage,
    recovered,
    keepLocal,
    discardLocal,
    dismissRecovered: () => setRecovered("none"),
    pendingPhotos,
    addPhotos,
    discardPendingPhoto,
    retryPhotos: processQueue,
    online,
    hasUnsynced,
    replaceDetail,
  };
}
