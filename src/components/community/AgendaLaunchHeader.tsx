import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

const launchHash = "#comunidade-em-breve";

export function CommunityLaunchButton({
  children,
  className,
  openFromAddress = false,
}: {
  children: ReactNode;
  className?: string;
  openFromAddress?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!openFromAddress || window.location.hash !== launchHash) return;
    setOpen(true);
    const { pathname, search } = window.location;
    window.history.replaceState(window.history.state, "", pathname + search);
  }, [openFromAddress]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button ref={trigger} type="button" className={className}>
          {children}
        </button>
      </DialogTrigger>
      <DialogContent
        className="w-[calc(100%-2rem)] max-w-md rounded-2xl border-[#dfd0bb] bg-[#fffdf8] text-[#27241f]"
        onCloseAutoFocus={(event) => {
          if (!trigger.current) return;
          event.preventDefault();
          trigger.current.focus();
        }}
      >
        <p className="text-xs font-black uppercase tracking-[.16em] text-[var(--trama-urucum-escuro)]">Comunidade Trama</p>
        <DialogTitle className="pr-6 font-serif text-3xl leading-tight">
          Estamos preparando algo incrível
        </DialogTitle>
        <DialogDescription className="text-base leading-relaxed text-[#5b443a]">
          Um espaço para artistas, coletivos e quem ama a cultura do Litoral Norte se encontrarem,
          divulgarem seus trabalhos e criarem juntos.
        </DialogDescription>
        <p className="font-bold text-[var(--trama-urucum-escuro)]">Aguarde: lançamento em breve.</p>
        <DialogClose asChild>
          <button type="button" className="min-h-11 w-fit rounded-lg bg-[var(--trama-urucum)] px-4 py-2 text-sm font-bold text-white hover:bg-[var(--trama-urucum-escuro)] hover:text-white">
            Entendi
          </button>
        </DialogClose>
      </DialogContent>
    </Dialog>
  );
}

export function AgendaLaunchHeader() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const agendaPath = import.meta.env.VITE_TRAMA_DESIGN_PREVIEW === "1" ? "/" : "/agenda";
  const isAgenda = pathname === agendaPath;
  const isFormacaoEFomento = pathname === "/formacao-e-fomento";
  const isAbout = pathname === "/quem-somos";
  const navLink = "inline-flex min-h-11 items-center rounded-md px-2 text-[var(--trama-urucum-escuro)] hover:underline sm:px-3";
  const activeLink = "inline-flex min-h-11 items-center rounded-md bg-[var(--trama-urucum)] px-2 text-white sm:px-3";

  return (
    <header className="sticky top-0 z-40 border-b border-[#dfd0bb] bg-[#fffcf7]">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-2 px-3 py-2 sm:px-6">
        <Link to={agendaPath} className="inline-flex items-center gap-1.5 font-serif text-xl font-black text-[#27241f]" aria-label="Trama: agenda cultural">
          <img src="/trama-logo-web-transparente.webp" alt="" width={36} height={36} className="size-9" /> Trama
        </Link>
        <nav aria-label="Navegação principal" className="flex flex-wrap items-center gap-x-0.5 text-sm font-bold sm:gap-x-3">
          <Link to={agendaPath} aria-current={isAgenda ? "page" : undefined} className={isAgenda ? activeLink : navLink}>Agenda</Link>
          <Link to="/formacao-e-fomento" aria-current={isFormacaoEFomento ? "page" : undefined} className={isFormacaoEFomento ? activeLink : navLink}>Formação e Fomento</Link>
          <CommunityLaunchButton className={navLink} openFromAddress={isAgenda}>Comunidade</CommunityLaunchButton>
          <Link to="/quem-somos" aria-current={isAbout ? "page" : undefined} className={isAbout ? activeLink : navLink}>Quem somos</Link>
        </nav>
      </div>
    </header>
  );
}
