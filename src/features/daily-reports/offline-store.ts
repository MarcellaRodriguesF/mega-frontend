/**
 * Armazenamento local do Diário de Obra (IndexedDB), para o preenchimento não
 * se perder ao fechar a página ou ficar sem internet:
 * - drafts: último conteúdo editado de cada diário, ainda não confirmado pelo servidor;
 * - photos: fotografias aguardando envio (fila), com legenda, local e atividade.
 *
 * Nada aqui decide regras: o servidor valida tudo quando a sincronização acontece.
 */
import type { DailyReportContentInput } from "@/services/api/daily-reports/daily-reports.types";

const DB_NAME = "mega-daily-reports";
const DB_VERSION = 1;

export type DraftContent = Omit<DailyReportContentInput, "version">;

export interface StoredDraft {
  reportId: string;
  /** Versão do servidor sobre a qual o rascunho foi editado. */
  baseVersion: number;
  content: DraftContent;
  updatedAt: string;
}

export interface QueuedPhoto {
  clientRequestId: string;
  reportId: string;
  blob: Blob;
  fileName: string;
  caption: string | null;
  locationLabel: string | null;
  dailyReportActivityId: string | null;
  takenAt: string;
  width: number | null;
  height: number | null;
  createdAt: string;
  attempts: number;
  lastError: string | null;
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") return Promise.reject(new Error("IndexedDB indisponível."));
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains("drafts")) db.createObjectStore("drafts", { keyPath: "reportId" });
        if (!db.objectStoreNames.contains("photos")) {
          const store = db.createObjectStore("photos", { keyPath: "clientRequestId" });
          store.createIndex("reportId", "reportId");
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => {
        dbPromise = null;
        reject(request.error ?? new Error("Falha ao abrir o armazenamento local."));
      };
    });
  }
  return dbPromise;
}

function run<T>(storeName: "drafts" | "photos", mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const transaction = db.transaction(storeName, mode);
        const request = action(transaction.objectStore(storeName));
        transaction.oncomplete = () => resolve(request.result);
        transaction.onerror = () => reject(transaction.error ?? request.error);
        transaction.onabort = () => reject(transaction.error ?? new Error("Operação local cancelada."));
      }),
  );
}

export const offlineStore = {
  getDraft: (reportId: string) => run<StoredDraft | undefined>("drafts", "readonly", (store) => store.get(reportId)).catch(() => undefined),
  saveDraft: (draft: StoredDraft) => run("drafts", "readwrite", (store) => store.put(draft)).then(() => true).catch(() => false),
  deleteDraft: (reportId: string) => run("drafts", "readwrite", (store) => store.delete(reportId)).catch(() => undefined),

  queuePhoto: (photo: QueuedPhoto) => run("photos", "readwrite", (store) => store.put(photo)),
  listPhotos: (reportId: string) =>
    run<QueuedPhoto[]>("photos", "readonly", (store) => store.index("reportId").getAll(reportId))
      .then((items) => items.sort((a, b) => a.createdAt.localeCompare(b.createdAt)))
      .catch(() => [] as QueuedPhoto[]),
  updatePhoto: (photo: QueuedPhoto) => run("photos", "readwrite", (store) => store.put(photo)).catch(() => undefined),
  deletePhoto: (clientRequestId: string) => run("photos", "readwrite", (store) => store.delete(clientRequestId)).catch(() => undefined),
};
