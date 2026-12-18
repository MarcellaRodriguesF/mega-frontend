type SessionExpiredHandler = () => void;

let sessionExpiredHandler: SessionExpiredHandler | null = null;

export function registerSessionExpiredHandler(handler: SessionExpiredHandler) {
  sessionExpiredHandler = handler;

  return () => {
    if (sessionExpiredHandler === handler) {
      sessionExpiredHandler = null;
    }
  };
}

export function notifySessionExpired() {
  sessionExpiredHandler?.();
}

/**
 * Escritas bem-sucedidas na API (POST/PUT/PATCH/DELETE) podem criar ou ler
 * notificações; quem escuta (QueryProvider) revalida o contador de não lidas.
 */
type DataChangedHandler = () => void;

let dataChangedHandler: DataChangedHandler | null = null;

export function registerDataChangedHandler(handler: DataChangedHandler) {
  dataChangedHandler = handler;
  return () => {
    if (dataChangedHandler === handler) dataChangedHandler = null;
  };
}

export function notifyDataChanged() {
  dataChangedHandler?.();
}
