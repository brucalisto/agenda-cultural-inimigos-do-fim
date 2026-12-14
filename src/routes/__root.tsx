import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  createRootRouteWithContext,
  HeadContent,
  Link,
  Scripts,
  useRouterState,
} from "@tanstack/react-router";
import { type ReactNode } from "react";
import { Sparkles } from "lucide-react";
import { Toaster } from "sonner";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import appCss from "../styles.css?url";

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      ...(import.meta.env.VITE_TRAMA_DESIGN_PREVIEW === "1"
        ? [{ name: "robots", content: "noindex, nofollow" }]
        : []),
      { title: "Trama | Agenda Cultural" },
      {
        name: "description",
        content:
          "Trama: agenda cultural colaborativa e comunidade para artistas, coletivos e quem faz a cultura acontecer.",
      },
      { property: "og:title", content: "Trama" },
      { property: "og:site_name", content: "Trama" },
      { name: "theme-color", content: "var(--trama-verde)" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: "/trama-icon-ec2300.png", type: "image/png" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Toaster position="top-right" />
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const agendaReadOnly = import.meta.env.VITE_TRAMA_AGENDA_READ_ONLY === "1";
  const agendaPath = import.meta.env.VITE_TRAMA_DESIGN_PREVIEW === "1" ? "/" : "/agenda";
  const showAgendaCtas = pathname === agendaPath && !agendaReadOnly;

  return (
    <QueryClientProvider client={queryClient}>
      {import.meta.env.VITE_TRAMA_DESIGN_PREVIEW === "1" && !agendaReadOnly ? (
        <p
          role="note"
          className="bg-[var(--trama-ouro)] px-4 py-2 text-center text-sm font-semibold text-[#27241f]"
        >
          Prévia visual sem conexão com o banco. Não use credenciais reais.
        </p>
      ) : null}
      <Outlet />
      {showAgendaCtas ? (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2">
          <Popover>
            <PopoverTrigger asChild>
              <button
                type="button"
                className="grid h-[52px] w-[52px] place-items-center rounded-full border border-[var(--trama-urucum)]/20 bg-[var(--trama-areia)] text-[var(--trama-urucum-escuro)] shadow-xl transition hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--trama-urucum)] focus-visible:ring-offset-2"
                aria-label="Conhecer a Comunidade Trama"
              >
                <Sparkles className="h-6 w-6" />
              </button>
            </PopoverTrigger>
            <PopoverContent
              side="top"
              align="end"
              sideOffset={10}
              className="w-auto border-0 bg-transparent p-0 shadow-none"
            >
              <Link
                to="/community"
                className="flex max-w-[calc(100vw-2.5rem)] items-center gap-3 rounded-2xl border border-[var(--trama-urucum)]/20 bg-[var(--trama-areia)] px-4 py-3 text-[#5b291d] shadow-2xl transition hover:-translate-y-0.5"
                aria-label="Conhecer a Comunidade Trama"
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#f1e4d1] text-[var(--trama-urucum-escuro)]">
                  <Sparkles className="h-5 w-5" />
                </span>
                <span>
                  <strong className="block text-sm leading-tight">Conheça a nova comunidade</strong>
                  <span className="mt-0.5 block text-xs text-[#8a5c4d]">
                    Perfis, marketplace e publicação de eventos
                  </span>
                </span>
              </Link>
            </PopoverContent>
          </Popover>
        </div>
      ) : null}
    </QueryClientProvider>
  );
}
