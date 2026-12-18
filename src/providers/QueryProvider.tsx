"use client";

import { useEffect, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { registerDataChangedHandler } from "@/services/api/session-handler";

interface QueryProviderProps {
  children: React.ReactNode;
}

export default function QueryProvider({ children }: QueryProviderProps) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 1000 * 60,
            retry: 1,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  // Depois de qualquer escrita na API, revalida o contador de notificações
  // uma única vez (escritas em sequência são agrupadas).
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const unregister = registerDataChangedHandler(() => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        void queryClient.invalidateQueries({ queryKey: ["notifications"] });
      }, 400);
    });
    return () => {
      unregister();
      if (timer) clearTimeout(timer);
    };
  }, [queryClient]);

  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}
