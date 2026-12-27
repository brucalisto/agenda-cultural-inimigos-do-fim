import { AgendaLaunchHeader } from "@/components/community/AgendaLaunchHeader";
import { Link, createFileRoute, redirect } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import "./agenda-map.css";
import mapBoundaries from "@/lib/trama-map-boundaries.json";
import {
  ArrowRight,
  AtSign,
  CalendarDays,
  Minus,
  Plus,
  ChevronLeft,
  ChevronRight,
  Clock,
  LayoutGrid,
  List,
  LocateFixed,
  MapPin,
  Phone,
  Search,
  Sparkles,
  Star,
  Ticket,
  X,
} from "lucide-react";
import { EcosystemFooter, EcosystemHeader } from "@/components/community/EcosystemHeader";
import { Button } from "@/components/ui/button";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { categoryIllustration } from "@/lib/category-illustrations";
import {
  eventDateKey,
  formatEventDate,
  formatEventSchedule,
  scheduleDayInRange,
  formatEventTime,
  todayEventDateKey,
} from "@/lib/event-datetime";

import { eventPriceFilterKind, formatEventPrice } from "@/lib/event-price";
import { groupAgendaMonths, defaultAgendaMonth } from "@/lib/agenda-months";

export const publicAgendaHead = () => ({
  meta: [{ title: "Agenda Cultural | Trama" }],
  links: [{ rel: "stylesheet", href: "/leaflet/leaflet.css" }],
});

export const Route = createFileRoute("/agenda")({
  beforeLoad: ({ location }) => {
    if (import.meta.env.VITE_TRAMA_DESIGN_PREVIEW === "1") {
      throw redirect({
        href: `/${location.searchStr}${location.hash ? `#${location.hash}` : ""}`,
        replace: true,
      });
    }
  },
  head: publicAgendaHead,
  component: PublicAgenda,
});

type EventItem = {
  id: string;
  title: string | null;
  category: string | null;
  summary: string | null;
  full_description: string | null;
  event_date: string;
  event_end_date?: string | null;
  event_ends_at?: string | null;
  program_dates?: string[] | null;
  map_locations_by_date?: Record<string, { location: string; latitude: number; longitude: number }> | null;
  program_start_times?: Record<string, string> | null;
  location: string | null;
  city: string | null;
  price: string | null;
  contact_name: string | null;
  contact_phone: string | null;
  contact_instagram: string | null;
  source_url: string | null;
  image_url: string | null;
  keywords: string[] | null;
  is_featured: boolean;
  featured_priority: number;
  featured_starts_at: string | null;
  featured_ends_at: string | null;
  latitude: number | null;
  longitude: number | null;
};

type PriceFilter = "all" | "free" | "paid" | "unknown";
type ViewMode = "list" | "cards" | "calendar";

type MapToggle = { enable: () => void; disable: () => void };
type MapInstance = {
  setView: (point: [number, number], zoom: number) => void;
  fitBounds: (bounds: unknown, options: { padding: [number, number]; maxZoom: number; animate?: boolean }) => void;
  invalidateSize: (options?: { pan?: boolean }) => void;
  removeLayer: (layer: MapLayer) => void;
  scrollWheelZoom: MapToggle;
  dragging: MapToggle;
  getZoom: () => number;
  createPane: (name: string) => HTMLElement;
  remove: () => void;
};

type MapLayer = {
  addTo: (map: MapInstance | MapGroup) => MapLayer;
  bindPopup: (content: HTMLElement, options?: { maxWidth: number }) => MapLayer;
};
type MapGroup = MapLayer & { clearLayers: () => void };
type TileLayer = MapLayer & {
  on: (event: string, callback: () => void) => TileLayer;
  off: () => void;
};
type MapApi = {
  map: (element: HTMLElement, options: object) => MapInstance;
  geoJSON: (geojson: unknown, options: object) => MapLayer;
  tileLayer: (url: string, options: object) => TileLayer;
  layerGroup: () => MapGroup;
  marker: (point: [number, number], options: object) => MapLayer;
  divIcon: (options: object) => unknown;
  featureGroup: (layers: MapLayer[]) => { getBounds: () => unknown };
};
let leafletRequest: Promise<MapApi> | undefined;
function loadMap(): Promise<MapApi> {
  if (leafletRequest) return leafletRequest;
  leafletRequest = new Promise<MapApi>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "/leaflet/leaflet.js";
    script.async = true;
    script.onload = () => {
      const leaflet = (window as Window & { L?: MapApi }).L;
      if (leaflet) resolve(leaflet);
      else { script.remove(); reject(new Error("Mapa indisponível")); }
    };
    script.onerror = () => { script.remove(); reject(new Error("Mapa indisponível")); };
    document.head.appendChild(script);
  }).catch((error) => { leafletRequest = undefined; throw error; });
  return leafletRequest;
}

const dateKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const todayKey = () => todayEventDateKey();
const normalize = (value: string | null | undefined) => (value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();

const priceKind = eventPriceFilterKind;
const priceLabel = (event: EventItem) => priceKind(event.price) === "unknown"
  ? "Entrada não informada" : formatEventPrice(event.price);

const eventCity = (event: EventItem) => {
  if (event.city?.trim()) return event.city.trim();
  const location = event.location?.trim();
  if (!location) return "Não informada";
  const cityWithState = location.match(/([^,–-]+)\s*[-–]\s*[A-Z]{2}$/i)?.[1]?.trim();
  if (cityWithState) return cityWithState;
  const parts = location
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  return parts.at(-1) || "Não informada";
};

// Show the municipality alongside the venue whenever it is known.
function eventLocationLabel(event: EventItem): string {
  const location = event.location?.trim() || "";
  const city = event.city?.trim() || "";
  if (!city) return location || "Local não informado";
  if (!location) return city;
  const canonical = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const cityKey = canonical(city).replace(/ sp$/, "");
  if (cityKey && (" " + canonical(location) + " ").includes(" " + cityKey + " ")) return location;
  return location + " — " + city;
}

const instagramHandle = (value: string) => value.trim().replace(/^@/, "").split(/[/?#]/)[0];
const instagramUrl = (value: string) =>
  /^https?:\/\//i.test(value)
    ? value
    : `https://www.instagram.com/${encodeURIComponent(instagramHandle(value))}`;

function ViewSelector({ view, onView }: { view: ViewMode; onView: (view: ViewMode) => void }) {
  const options: Array<{ value: ViewMode; label: string; icon: typeof List }> = [
    { value: "list", label: "Linha", icon: List },
    { value: "cards", label: "Cards", icon: LayoutGrid },
    { value: "calendar", label: "Calendário", icon: CalendarDays },
  ];
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="mr-1 text-sm font-bold text-[#4d4439]">Modo de visualização</span>
      <div className="flex flex-wrap gap-1 rounded-xl border border-[#d8cbb8] bg-[#fffdf8] p-1">
        {options.map(({ value, label, icon: Icon }) => (
          <button
            key={value}
            type="button"
            onClick={() => onView(value)}
            aria-pressed={view === value}
            className={`inline-flex h-9 items-center gap-2 rounded-lg px-3 text-sm font-semibold transition ${
              view === value
                ? "bg-[#fae2a6] text-[#8f3525] shadow-sm"
                : "text-[#665b4d] hover:bg-[#f8efe0]"
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

// Editorial highlights for these editions only. Individual days keep the same event ID.
const editionHighlights: Record<string, { label: string; byDay: Record<string, string[]>; showLineup?: boolean }> = {
  "79fe4154-29a7-4467-80c8-8003167f41a2": {
    // https://www.turismosaosebastiao.com.br/item/natal-iluminado
    label: "Natal Iluminado",
    byDay: {
      "2026-12-18": ["Bruno Rocha, violinista"],
      "2026-12-19": ["Banda Municipal Maestro Manoel Ladislau de Mattos"],
      "2026-12-22": ["Banda Alegra"],
      "2026-12-23": ["Dr. Drive"],
    },
  },
  "95931cc2-fd8f-4239-b710-0fe79b44b6c9": {
    // https://www.band.com.br/entretenimento/ubatuba-recebe-shows-gratuitos-a-partir-de-18-de-dezembro-na-av-iperoig
    // https://ubatuba.sp.gov.br/noticias/programacaonatalsetur26 (UbatuBrass)
    label: "UBAFEST",
    showLineup: true,
    byDay: {
      "2026-12-10": ["Show especial de abertura"],
      "2026-12-11": ["Quarteto Diabaria"],
      "2026-12-12": ["Djavú"],
      "2026-12-13": ["Resenha em Dobro"],
      "2026-12-18": ["Batucada Muleke"],
      "2026-12-19": ["Samba do Banana"],
      "2026-12-20": ["Sampa Crew"],
      "2026-12-21": ["Kafé"],
      "2026-12-22": ["Kauan Brogio"],
      "2026-12-23": ["UbatuBrass","Cauê Banda"],
      "2026-12-24": ["Banda Complexo B"],
      "2026-12-25": ["República Urbana"],
      "2026-12-26": ["Sandro e Adriano"],
      "2026-12-27": ["Resenha em Dobro"],
      "2026-12-28": ["Sebah Vieira","DJ Koch"],
      "2026-12-29": ["Leandro César"],
      "2026-12-30": ["Especial Pagode"],
      "2026-12-31": ["Preto no Branco"],
      "2027-01-01": ["Samba do Banana"],
      "2027-01-02": ["Davi Oliveira"],
      "2027-01-03": ["Resenha em Dobro"],
      "2027-01-04": ["Adriano e Juliano"],
      "2027-01-05": ["Diabaria Banda"],
      "2027-01-06": ["Especial Pop Rock"],
      "2027-01-07": ["Preto no Branco"],
      "2027-01-08": ["Paula Melo"],
      "2027-01-09": ["Latitude 10"],
      "2027-01-10": ["Diabaria"],
    },
  },
};

function eventTitleForDay(event: EventItem, day: string | null | undefined) {
  const edition = editionHighlights[event.id];
  const acts = day ? edition?.byDay[day] : undefined;
  return acts?.length
    ? `${edition.label} — ${acts[0]}${acts.length > 1 ? " e outras apresentações" : ""}`
    : event.title || "Evento cultural";
}

function eventForDay(event: EventItem, day: string | null | undefined) {
  const title = eventTitleForDay(event, day);
  return title === (event.title || "Evento cultural") ? event : { ...event, title };
}

function eventMatchesText(event: EventItem, search: string, day?: string) {
  if (!search) return true;
  const base = normalize(`${event.title} ${event.category} ${event.location} ${event.city} ${event.summary}`);
  if (base.includes(search)) return true;
  const byDay = editionHighlights[event.id]?.byDay;
  const acts = day ? byDay?.[day] ?? [] : Object.values(byDay ?? {}).flat();
  const label = editionHighlights[event.id]?.label ?? "";
  return acts.some((act) => normalize(`${label} ${act}`).includes(search));
}

function daysForAgenda(event: EventItem, from: string, to: string, search: string) {
  if (!editionHighlights[event.id] || !event.program_dates?.length) {
    const day = scheduleDayInRange(event, from, to);
    return day ? [day] : [];
  }
  return [...new Set(event.program_dates)]
    .filter((day) => (!from || day >= from) && (!to || day <= to) && eventMatchesText(event, search, day))
    .sort();
}

function eventTimeForDay(event: EventItem, day: string) {
  const time = event.program_start_times?.[day] ??
    (eventDateKey(event.event_date) === day ? formatEventTime(event.event_date) : null);
  return time && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time) ? time : null;
}

function compareEventsForDay(day: string, a: EventItem, b: EventItem) {
  return (eventTimeForDay(a, day) ?? "99:99").localeCompare(eventTimeForDay(b, day) ?? "99:99")
    || (a.title ?? "").localeCompare(b.title ?? "", "pt-BR")
    || a.id.localeCompare(b.id);
}

function EventCard({ event, day, onSelect }: { event: EventItem; day: string; onSelect: (event: EventItem) => void }) {
  const kind = priceKind(event.price);
  return (
    <button
      onClick={() => onSelect(eventForDay(event, day))}
      className="group relative h-full overflow-hidden rounded-[1.35rem] border border-[#e1d4c2] bg-white text-left shadow-[0_12px_35px_rgba(74,52,31,.08)] transition duration-300 hover:-translate-y-1 hover:border-[#c78a35] hover:shadow-[0_20px_45px_rgba(133,76,32,.13)]"
    >
      <div className="grid aspect-[4/3] place-items-center overflow-hidden bg-[linear-gradient(135deg,#f3e6ce,var(--trama-areia-clara))]">
        <img
          src={categoryIllustration(event.category)}
          alt={`Ilustração da categoria ${event.category || "Outros"}`}
          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          loading="lazy"
        />
      </div>
      <div className="p-4">
        <div className="mb-4 flex items-start justify-between gap-2">
          <div className="rounded-2xl border border-[#e5d8c4] bg-[var(--trama-areia-clara)] px-3 py-2 text-center">
            <span className="block text-[10px] font-bold uppercase tracking-widest text-[var(--trama-urucum-escuro)]">
              {formatEventDate(day, { month: "short" }).replace(".", "")}
            </span>
            <span className="block text-2xl font-black leading-none">
              {formatEventDate(day, { day: "2-digit" })}
            </span>
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <span className="rounded-full bg-[#f1eadf] px-2 py-1 text-[11px] text-[#665b4d]">
              {event.category || "Cultura"}
            </span>
            <span
              className={`rounded-full px-2 py-1 text-[11px] font-semibold ${
                kind === "free"
                  ? "bg-emerald-100 text-emerald-700"
                  : kind === "paid"
                    ? "bg-amber-100 text-amber-700"
                    : "bg-stone-100 text-stone-500"
              }`}
            >
              {priceLabel(event)}
            </span>
          </div>
        </div>
        <h3 className="line-clamp-2 text-base font-extrabold leading-tight text-[#292620] group-hover:text-[var(--trama-urucum-escuro)]">
          {eventTitleForDay(event, day)}
        </h3>
        <div className="mt-4 space-y-2 border-t border-[#eee4d6] pt-4 text-xs text-[#5f574d]">
          <p className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-amber-400" />
            {eventTimeForDay(event, day) ?? "Horário não informado"}
          </p>
          <p className="flex items-start gap-2">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <span className="line-clamp-2">{eventLocationLabel(event)}</span>
          </p>
        </div>
        <span className="mt-4 flex items-center gap-2 text-xs font-bold text-[var(--trama-urucum-escuro)]">
          Ver detalhes <ArrowRight className="h-4 w-4" />
        </span>
      </div>
    </button>
  );
}

function EventRow({ event, day, onSelect }: { event: EventItem; day: string; onSelect: (event: EventItem) => void }) {
  const kind = priceKind(event.price);
  return (
    <button
      id={`evento-${event.id}${editionHighlights[event.id] ? `-${day}` : ""}`}
      type="button"
      onClick={() => onSelect(eventForDay(event, day))}
      className="group grid w-full gap-3 rounded-2xl border border-[#e2d7c8] bg-white p-4 text-left shadow-[0_7px_22px_rgba(74,52,31,.05)] transition hover:border-[#c78a35] hover:shadow-[0_10px_28px_rgba(133,76,32,.10)] md:grid-cols-[90px_1fr_170px_150px_auto] md:items-center"
    >
      <div>
        <p className="text-lg font-black text-[#292620]">{eventTimeForDay(event, day) ?? "Horário não informado"}</p>
        <p className="text-xs text-[#776b5c]">{editionHighlights[event.id] ? formatEventDate(day) : event.event_end_date && event.event_end_date > eventDateKey(event.event_date) ? formatEventSchedule(event).split(" · ")[0] : formatEventDate(event.event_date)}</p>
      </div>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="break-words font-extrabold text-[#292620] group-hover:text-[var(--trama-urucum-escuro)]">
            {eventTitleForDay(event, day)}
          </h3>
          <span className="rounded-full bg-[#f1eadf] px-2 py-1 text-[10px] text-[#665b4d]">
            {event.category || "Cultura"}
          </span>
        </div>
        <p className="mt-1 line-clamp-1 text-sm text-[#6d6255]">{event.summary || event.full_description}</p>
      </div>
      <div className="flex items-start gap-2 text-sm text-[#5f574d]">
        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
        <span className="line-clamp-2">{eventLocationLabel(event)}</span>
      </div>
      <div>
        <span
          className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
            kind === "free"
              ? "bg-emerald-100 text-emerald-700"
              : kind === "paid"
                ? "bg-amber-100 text-amber-700"
                : "bg-stone-100 text-stone-500"
          }`}
        >
          {priceLabel(event)}
        </span>
      </div>
      <span className="inline-flex items-center gap-1 text-xs font-bold text-[var(--trama-urucum-escuro)] md:justify-self-end">
        Detalhes <ArrowRight className="h-4 w-4" />
      </span>
    </button>
  );
}

function FeaturedEvents({ events, onSelect }: { events: EventItem[]; onSelect: (event: EventItem) => void }) {
  if (!events.length) return null;
  const feature = (event: EventItem) => (
    <article className="relative min-h-[340px] overflow-hidden rounded-[2rem] bg-[#30241d] p-7 text-[#fff8e8] shadow-[0_24px_70px_rgba(74,47,28,.18)] sm:p-10">
      <img src={categoryIllustration(event.category)} alt="" className="absolute inset-0 h-full w-full object-cover" />
      <div className="absolute inset-0 bg-gradient-to-r from-[#241a15]/95 via-[#241a15]/80 to-[#241a15]/35" />
      <Sparkles className="absolute bottom-8 right-8 h-28 w-28 text-[#d8a936]/20" />
      <div className="relative flex min-h-[270px] max-w-3xl flex-col justify-between gap-10">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full bg-[#d8a936] px-4 py-2 text-xs font-black uppercase tracking-wider text-[#2a211b]">
            <Star className="h-4 w-4 fill-current" /> Curadoria da Agenda
          </span>
          <h3 className="mt-6 font-serif text-3xl font-black leading-tight sm:text-5xl">{event.title || "Evento cultural"}</h3>
          <p className="mt-4 line-clamp-3 max-w-2xl leading-7 text-[#eadfce]">{event.summary || event.full_description}</p>
        </div>
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div className="space-y-2 text-sm">
            <p className="flex gap-2"><CalendarDays className="h-4 w-4 text-[#e5b64a]" />{formatEventSchedule(event)}</p>
            <p className="flex gap-2"><MapPin className="h-4 w-4 text-[#e5b64a]" />{eventLocationLabel(event)}</p>
          </div>
          <Button onClick={() => onSelect(event)} className="rounded-full bg-[#fff7df] px-6 text-[#442b1e] hover:bg-white">
            Ver evento <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </div>
      </div>
    </article>
  );
  return (
    <section className="bg-[var(--trama-areia-clara)] px-5 py-14">
      <div className="mx-auto max-w-7xl">
        <p className="text-xs font-black uppercase tracking-[.24em] text-[var(--trama-urucum-escuro)]">Escolhas da curadoria</p>
        <h2 className="mb-7 mt-2 font-serif text-4xl font-black text-[#2b2823]">Destaques</h2>
        {events.length === 1 ? feature(events[0]) : (
          <Carousel opts={{ loop: true }}>
            <CarouselContent>{events.map((event) => <CarouselItem key={event.id}>{feature(event)}</CarouselItem>)}</CarouselContent>
            <CarouselPrevious className="left-4 border-0 bg-white/90 text-[#3b2b20]" />
            <CarouselNext className="right-4 border-0 bg-white/90 text-[#3b2b20]" />
          </Carousel>
        )}
      </div>
    </section>
  );
}

function MonthCalendar({
  events,
  month,
  onMonth,
  onDay,
}: {
  events: EventItem[];
  month: Date;
  onMonth: (date: Date) => void;
  onDay: (key: string) => void;
}) {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const start = new Date(first);
  start.setDate(first.getDate() - first.getDay());

  const days = Array.from({ length: 42 }, (_, index) => {
    const day = new Date(start);
    day.setDate(start.getDate() + index);
    return day;
  });
  return (
    <div className="overflow-hidden rounded-[1.75rem] border border-[#dfd3c2] bg-white">
      <div className="flex items-center justify-between border-b border-[#e4d9c9] p-5">
        <Button variant="ghost" size="icon" onClick={() => onMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} className="text-[var(--trama-urucum-escuro)] hover:bg-[#f5e8d2]"><ChevronLeft /></Button>
        <h2 className="text-lg font-extrabold capitalize">{month.toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}</h2>
        <Button variant="ghost" size="icon" onClick={() => onMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} className="text-[var(--trama-urucum-escuro)] hover:bg-[#f5e8d2]"><ChevronRight /></Button>
      </div>
      <div className="grid grid-cols-7 border-b border-[#e4d9c9] text-center text-[10px] font-bold uppercase tracking-wider text-stone-500">
        {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((day) => <div key={day} className="py-3">{day}</div>)}
      </div>
      <div className="grid grid-cols-7">
        {days.map((day) => {
          const key = dateKey(day);
          const count = events.filter((event) => scheduleDayInRange(event, key, key)).length;
          const current = day.getMonth() === month.getMonth();
          const today = key === todayKey();
          return (
            <button
              key={key}
              onClick={() => count && onDay(key)}
              disabled={!count}
              className={`min-h-20 border-b border-r border-[#eee5d8] p-2 text-left transition sm:min-h-28 ${current ? "text-[#292620]" : "text-stone-400"} ${count ? "hover:bg-[#fff5df]" : "cursor-default"}`}
            >
              <span className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-sm ${today ? "bg-amber-400 font-black text-black" : ""}`}>{day.getDate()}</span>
              {count > 0 ? <span className="mt-2 block rounded-lg bg-[#fae2a6] px-2 py-1 text-[10px] font-bold text-[#8b4c2a] sm:text-xs">{count} {count === 1 ? "evento" : "eventos"}</span> : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function EventsMap({ events, day, onSelect }: { events: EventItem[]; day: string | null; onSelect: (event: EventItem) => void }) {
  const element = useRef<HTMLDivElement>(null);
  const mapRef = useRef<{ map: MapInstance; leaflet: MapApi; markers: MapGroup } | null>(null);
  const lastPositions = useRef("");
  const [nearMap, setNearMap] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [tilesOffline, setTilesOffline] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [locationNotice, setLocationNotice] = useState("");
  const [touchDevice, setTouchDevice] = useState(false);
  const [touchActive, setTouchActive] = useState(false);
  const mapped = useMemo(() => events.filter((event) => Number.isFinite(event.latitude) && Number.isFinite(event.longitude) && Math.abs(event.latitude!) <= 90 && Math.abs(event.longitude!) <= 180), [events]);
  const unmapped = useMemo(() => events.filter((event) => !mapped.includes(event)), [events, mapped]);
  const places = useMemo(() => {
    const groups = new Map<string, EventItem[]>();
    for (const event of mapped) {
      const key = `${event.latitude!.toFixed(5)},${event.longitude!.toFixed(5)}`;
      const group = groups.get(key);
      if (group) group.push(event);
      else groups.set(key, [event]);
    }
    return [...groups.values()];
  }, [mapped]);

  useEffect(() => {
    const node = element.current;
    if (!node) return;
    if (typeof IntersectionObserver === "undefined") { setNearMap(true); return; }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setNearMap(true);
        observer.disconnect();
      }
    }, { rootMargin: "240px 0px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const node = element.current;
    if (!nearMap || !node) return;
    let active = true;
    let observer: ResizeObserver | undefined;
    let tiles: TileLayer | undefined;
    let map: MapInstance | undefined;
    let closeWheel: (() => void) | undefined;
    let openWheel: (() => void) | undefined;
    let cycleLoaded = false;
    let streetTimeout: number | undefined;
    setTilesOffline(false);
    loadMap().then((leaflet) => {
      if (!active) return;
      const coarse = window.matchMedia("(pointer: coarse)").matches;
      setTouchDevice(coarse);
      setTouchActive(false);
      map = leaflet.map(node, { scrollWheelZoom: false, dragging: !coarse, touchZoom: true, fadeAnimation: false, zoomAnimation: false, markerZoomAnimation: false });
      map.createPane("regional-base").style.zIndex = "190";
      leaflet.geoJSON(mapBoundaries, {
        pane: "regional-base",
        interactive: false,
        attribution: 'Malha municipal: <a href="https://www.ibge.gov.br/geociencias/organizacao-do-territorio/malhas-territoriais.html">IBGE</a>',
        style: { className: "trama-municipality", color: "#55745b", weight: 1.3, fillColor: "#d7e4c4", fillOpacity: 1 },
      }).addTo(map);
      tiles = leaflet.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
        maxZoom: 19,
        updateWhenIdle: true,
        keepBuffer: 1,
        referrerPolicy: "strict-origin-when-cross-origin",
      });
      tiles.on("loading", () => {
        cycleLoaded = false;
        window.clearTimeout(streetTimeout);
        streetTimeout = window.setTimeout(() => { if (active && !cycleLoaded) setTilesOffline(true); }, 5500);
      }).on("tileload", () => {
        cycleLoaded = true;
        window.clearTimeout(streetTimeout);
        if (active) setTilesOffline(false);
      }).on("tileerror", () => {
        if (active && !cycleLoaded) setTilesOffline(true);
      });
      tiles.addTo(map);
      map.setView([-23.62, -45.41], 9);
      const markers = leaflet.layerGroup();
      markers.addTo(map);
      mapRef.current = { map, leaflet, markers };
      lastPositions.current = "";
      openWheel = () => { if (!coarse) map?.scrollWheelZoom.enable(); };
      closeWheel = () => map?.scrollWheelZoom.disable();
      node.addEventListener("click", openWheel);
      node.addEventListener("focus", openWheel);
      node.addEventListener("blur", closeWheel);
      node.addEventListener("pointerleave", closeWheel);
      if (typeof ResizeObserver !== "undefined") {
        observer = new ResizeObserver(() => { if (active) map?.invalidateSize({ pan: false }); });
        observer.observe(node);
      }
      setFailed(false);
      setReady(true);
    }).catch(() => { if (active) setFailed(true); });
    return () => {
      active = false;
      window.clearTimeout(streetTimeout);
      observer?.disconnect();
      if (openWheel) { node.removeEventListener("click", openWheel); node.removeEventListener("focus", openWheel); }
      if (closeWheel) { node.removeEventListener("blur", closeWheel); node.removeEventListener("pointerleave", closeWheel); }
      mapRef.current?.markers.clearLayers();
      if (tiles && map) { tiles.off(); map.removeLayer(tiles); }
      mapRef.current = null;
      map?.remove();
    };
  }, [nearMap, attempt]);

  useEffect(() => {
    if (!ready || !mapRef.current) return;
    const { map, leaflet, markers } = mapRef.current;
    markers.clearLayers();
    const layers = places.map((group) => {
      const first = group[0];
      const marker = leaflet.marker([first.latitude!, first.longitude!], {
        alt: group.length === 1 ? first.title || "Evento cultural" : `${group.length} eventos: ${eventLocationLabel(first)}`,
        icon: leaflet.divIcon({
          className: "trama-map-spot",
          html: `<svg viewBox="0 0 36 46" width="36" height="46" aria-hidden="true"><path d="M18 44C13 36 2 27 2 18a16 16 0 0 1 32 0c0 9-11 18-16 26Z" fill="#b8241d" stroke="white" stroke-width="2.5"/><circle cx="18" cy="18" r="10.5" fill="white"/><text x="18" y="22" text-anchor="middle" fill="#8f1a14">${group.length}</text></svg>`,
          iconSize: [36, 46],
          iconAnchor: [18, 44],
          popupAnchor: [0, -39],
        }),
      });
      const popup = document.createElement("div");
      popup.className = "trama-map-popup";
      const title = document.createElement("strong");
      title.textContent = eventLocationLabel(first);
      popup.append(title);
      for (const event of group) {
        const button = document.createElement("button");
        button.type = "button";
        const schedule = day ? eventTimeForDay(event, day) ?? "Horário não informado" : formatEventSchedule(event);
        button.textContent = `${eventTitleForDay(event, day)} · ${schedule} · ${priceLabel(event)}`;
        button.addEventListener("click", () => onSelect(eventForDay(event, day)));
        popup.append(button);
      }
      marker.addTo(markers).bindPopup(popup, { maxWidth: Math.min(255, (element.current?.clientWidth ?? 320) - 75) });
      return marker;
    });
    const positions = places.map(([first]) => `${first.latitude},${first.longitude}`).sort().join("|");
    if (positions !== lastPositions.current) {
      lastPositions.current = positions;
      if (layers.length) map.fitBounds(leaflet.featureGroup(layers).getBounds(), { padding: [42, 52], maxZoom: 14, animate: false });
    }
  }, [ready, places, day, onSelect]);

  const locate = () => {
    setLocationNotice("");
    if (!navigator.geolocation) { setLocationNotice("O navegador não oferece geolocalização."); return; }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => mapRef.current?.map.setView([coords.latitude, coords.longitude], 14),
      () => setLocationNotice("Não foi possível acessar sua localização. Você pode explorar o mapa manualmente."),
      { timeout: 8000 },
    );
  };

  const toggleTouch = () => {
    const map = mapRef.current?.map;
    if (!map) return;
    if (touchActive) map.dragging.disable();
    else map.dragging.enable();
    setTouchActive(!touchActive);
  };

  return (
    <section id="mapa-cultural" className="scroll-mt-24 border-y border-[#dfd0bb] bg-[#faead5] px-4 py-10 sm:px-6 sm:py-14">
      <div className="mx-auto max-w-7xl">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-black uppercase tracking-[.2em] text-[var(--trama-verde)]">O litoral em movimento</p>
            <h2 className="mt-1 font-serif text-3xl font-black sm:text-4xl">Mapa cultural</h2>
            <p role="status" className="mt-2 text-sm text-[#55493c]">{day ? `${formatEventDate(day)} · ` : ""}{mapped.length} de {events.length} eventos com ponto confirmado · {places.length} {places.length === 1 ? "local" : "locais"} no mapa.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {touchDevice && ready ? <Button variant="outline" onClick={toggleTouch} aria-pressed={touchActive} className="rounded-full border-[var(--trama-urucum)] bg-white text-[var(--trama-urucum-escuro)] hover:bg-[#fff3df]">{touchActive ? "Voltar a rolar a página" : "Mover o mapa"}</Button> : null}
            <Button variant="outline" onClick={locate} disabled={failed || !ready} className="rounded-full border-[var(--trama-azul)] bg-white text-[var(--trama-azul)] hover:bg-[var(--trama-azul-nevoa)]"><LocateFixed className="h-4 w-4" />Usar minha localização</Button>
          </div>
        </div>
        {locationNotice ? <p role="status" className="mb-2 text-sm text-[#55493c]">{locationNotice}</p> : null}
        <div className="isolate overflow-hidden rounded-2xl border border-[#d7b891] bg-white shadow-sm">
          <div ref={element} aria-label="Mapa dos eventos com localização confirmada" aria-describedby="mapa-instrucoes" role="region" className="h-[350px] w-full bg-[#eff1ea] sm:h-[480px]" />
          <div className="space-y-1 px-4 py-3 text-xs text-[#55493c]">
            {failed ? <p role="alert">Não foi possível carregar o mapa. <button type="button" className="ml-2 font-bold text-[var(--trama-urucum-escuro)] underline" onClick={() => setAttempt((value) => value + 1)}>Tentar novamente</button></p> : null}
            {tilesOffline ? <p role="status" className="font-semibold text-[var(--trama-urucum-escuro)]">As ruas não carregaram. Os limites dos municípios e os pontos confirmados continuam disponíveis.</p> : null}
            <p id="mapa-instrucoes">{touchDevice ? "Use dois dedos ou os botões + e − para dar zoom." : "Clique no mapa para usar a roda do mouse, ou use os botões + e − para aproximar."} {mapped.length ? "Toque em um pin para ver os eventos naquele local." : "Nenhum resultado deste filtro tem ponto confirmado; consulte os endereços da programação."}</p>
            <a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noreferrer" className="inline-block font-semibold text-[var(--trama-urucum-escuro)] underline underline-offset-2">Sugerir correção no mapa</a>
          </div>
        </div>
        {unmapped.length > 0 ? (
          <details className="mt-4 rounded-xl border border-[#d7b891] bg-white px-4 py-3">
            <summary className="cursor-pointer font-bold text-[#55493c]">Ver {unmapped.length} {unmapped.length === 1 ? "evento sem ponto confirmado" : "eventos sem ponto confirmado"}</summary>
            <ul className="mt-3 space-y-3">
              {unmapped.map((event) => (
                <li key={event.id}>
                  <button type="button" onClick={() => onSelect(event)} className="text-left font-semibold text-[var(--trama-urucum-escuro)] underline underline-offset-2">
                    {event.title || "Evento cultural"}
                  </button>
                  <p className="text-sm text-[#55493c]">{eventLocationLabel(event)}</p>
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </div>
    </section>
  );
}

export function PublicAgenda() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [filtersReady, setFiltersReady] = useState(false);
  const [selected, setSelected] = useState<EventItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [city, setCity] = useState("all");
  const [category, setCategory] = useState("all");
  const [price, setPrice] = useState<PriceFilter>("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [appliedFrom, setAppliedFrom] = useState("");
  const [appliedTo, setAppliedTo] = useState("");
  const [includePast, setIncludePast] = useState(false);
  const [view, setView] = useState<ViewMode>("list");
  const [today, setToday] = useState(todayEventDateKey);
  const [listDisclosure, setListDisclosure] = useState<{ scope: string; openDate: string | null } | null>(null);
  const [monthDisclosure, setMonthDisclosure] = useState<{ scope: string; overrides: Record<string, boolean> } | null>(null);
  const [month, setMonth] = useState(() => {
    const today = todayEventDateKey();
    const date = new Date(`${today}T12:00:00`);
    return new Date(date.getFullYear(), date.getMonth(), 1);
  });
  const [loadError, setLoadError] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setQuery(params.get("q") || "");
    setCity(params.get("cidade") || "all");
    setCategory(params.get("categoria") || "all");
    setPrice((params.get("preco") as PriceFilter) || "all");
    const initialFrom = params.get("de") || "";
    const initialTo = params.get("ate") || "";
    setFrom(initialFrom);
    setTo(initialTo);
    setAppliedFrom(initialFrom);
    setAppliedTo(initialTo);
    setIncludePast(Boolean(initialFrom || initialTo) || params.get("datas") === "todas");
    const requestedView = params.get("visao");
    setView(requestedView === "cards" || requestedView === "calendar" || requestedView === "list" ? requestedView : "list");

    setFiltersReady(true);
  }, []);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    let running = false;
    const loadEvents = async () => {
      if (running) return;
      setToday(todayEventDateKey());
      running = true;
      try {
        const response = await fetch("/api/public/events", { cache: "no-store", signal: controller.signal });
        if (!response.ok) throw new Error("Agenda indisponível");
        const value = await response.json();
        if (!Array.isArray(value.events)) throw new Error("Resposta inválida");
        if (active) { setEvents(value.events); setLoadError(false); }
      } catch {
        if (active) setLoadError(true);
      } finally {
        running = false;
        if (active) setLoading(false);
      }
    };
    void loadEvents();
    const refresh = window.setInterval(loadEvents, 60_000);
    return () => { active = false; controller.abort(); window.clearInterval(refresh); };
  }, [reload]);

  useEffect(() => {
    if (!filtersReady) return;
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (city !== "all") params.set("cidade", city);
    if (category !== "all") params.set("categoria", category);
    if (price !== "all") params.set("preco", price);
    if (appliedFrom) params.set("de", appliedFrom);
    if (appliedTo) params.set("ate", appliedTo);
    if (includePast && !appliedFrom && !appliedTo) params.set("datas", "todas");
    if (view !== "list") params.set("visao", view);
    window.history.replaceState(null, "", `${window.location.pathname}${params.size ? `?${params}` : ""}${window.location.hash}`);
  }, [filtersReady, query, city, category, price, appliedFrom, appliedTo, includePast, view]);

  const cities = useMemo(
    () => [...new Set(events.map(eventCity).filter((value) => value !== "Não informada"))].sort((a, b) => a.localeCompare(b)),
    [events],
  );
  const categories = useMemo(
    () => [...new Set(events.map((event) => event.category).filter(Boolean) as string[])].sort((a, b) => a.localeCompare(b)),
    [events],
  );

  const filtered = useMemo(() => {
    const defaultFrom = !includePast && !appliedFrom && !appliedTo ? today : "";
    const effectiveFrom = appliedFrom || defaultFrom;
    return events.filter((event) => {
      return (
        eventMatchesText(event, normalize(query)) &&
        (city === "all" || eventCity(event) === city) &&
        (category === "all" || event.category === category) &&
        (price === "all" || priceKind(event.price) === price) &&
        !!scheduleDayInRange(event, effectiveFrom, appliedTo)
      );
    });
  }, [events, query, city, category, price, appliedFrom, appliedTo, includePast, today]);

  const grouped = useMemo(
    () => Object.entries(filtered.reduce<Record<string, EventItem[]>>((groups, event) => {
      const from = appliedFrom || (!includePast && !appliedTo ? today : "");
      for (const key of daysForAgenda(event, from, appliedTo, normalize(query))) {
        (groups[key] ??= []).push(event);
      }
      return groups;
    }, {})).sort(([a], [b]) => a.localeCompare(b))
      .map(([day, items]): [string, EventItem[]] => [day, items.sort((a, b) => compareEventsForDay(day, a, b))]),
    [filtered, appliedFrom, appliedTo, includePast, today, query],
  );

  const disclosureScope = JSON.stringify([today, query, city, category, price, appliedFrom, appliedTo, includePast]);
  const groupedMonths = useMemo(() => groupAgendaMonths(grouped), [grouped]);
  const monthOverrides = monthDisclosure?.scope === disclosureScope ? monthDisclosure.overrides : {};
  const defaultMonth = defaultAgendaMonth(groupedMonths, today, Boolean(query || city !== "all" || category !== "all" || price !== "all" || appliedFrom || appliedTo || includePast));
  const firstUpcomingDate = grouped.find(([key]) => key >= today && key.slice(0, 7) === today.slice(0, 7))?.[0]
    ?? (appliedFrom && appliedFrom === appliedTo ? grouped[0]?.[0] ?? null : null);
  const requestedOpen = listDisclosure?.scope === disclosureScope ? listDisclosure.openDate : firstUpcomingDate;
  const openedDate = requestedOpen !== null && !grouped.some(([key]) => key === requestedOpen)
    ? firstUpcomingDate
    : requestedOpen;

  const featured = useMemo(() => {
    const now = new Date().toISOString();
    return filtered
      .filter((event) => event.is_featured && (!event.featured_starts_at || event.featured_starts_at <= now) && (!event.featured_ends_at || event.featured_ends_at >= now))
      .sort((a, b) => b.featured_priority - a.featured_priority);
  }, [filtered]);

  const mapDay = appliedFrom && appliedFrom === appliedTo
    ? appliedFrom
    : !includePast && !appliedFrom && !appliedTo ? today : null;
  const mapEvents = useMemo(() =>
    mapDay ? filtered.filter((event) => scheduleDayInRange(event, mapDay, mapDay) && eventMatchesText(event, normalize(query), mapDay))
      .map((event) => {
        const point = event.map_locations_by_date?.[mapDay];
        return point ? { ...event, ...point } : event;
      })
      .sort((a, b) => compareEventsForDay(mapDay, a, b)) : filtered,
    [filtered, mapDay, query],
  );

  const hasFilters = Boolean(query || city !== "all" || category !== "all" || price !== "all" || appliedFrom || appliedTo || includePast);

  const clearFilters = () => {
    setQuery("");
    setCity("all");
    setCategory("all");
    setPrice("all");
    setFrom("");
    setTo("");
    setAppliedFrom("");
    setAppliedTo("");
    setIncludePast(false);
  };

  const setPeriod = (period: "today" | "tomorrow" | "weekend" | "week" | "month" | "all") => {
    if (period === "all") {
      setFrom("");
      setTo("");
      setAppliedFrom("");
      setAppliedTo("");
      setIncludePast(true);
      return;
    }
    const start = new Date(`${todayEventDateKey()}T12:00:00`);
    const end = new Date(start);
    if (period === "tomorrow") {
      start.setDate(start.getDate() + 1);
      end.setDate(end.getDate() + 1);
    }
    if (period === "weekend") {
      start.setDate(start.getDate() + ((6 - start.getDay() + 7) % 7));
      end.setTime(start.getTime());
      end.setDate(start.getDate() + 1);
    }
    if (period === "week") end.setDate(start.getDate() + 6);
    if (period === "month") end.setDate(start.getDate() + 29);
    setFrom(dateKey(start));
    setTo(dateKey(end));
    setAppliedFrom(dateKey(start));
    setAppliedTo(dateKey(end));
    setIncludePast(true);
  };

  const applyPeriod = () => {
    setAppliedFrom(from);
    setAppliedTo(to);
    setIncludePast(Boolean(from || to));
  };

  return (
    <div className="min-h-screen bg-[#fffcf7] text-[#27241f]">
      {import.meta.env.VITE_TRAMA_AGENDA_READ_ONLY === "1" ? (
        <AgendaLaunchHeader />
      ) : <EcosystemHeader />}
      <main>
      <section aria-label="Trama, agenda cultural do Litoral Norte" className="bg-[#242c24]">
        <h1 className="sr-only">Trama: agenda cultural do Litoral Norte</h1>
        <img src="/trama-agenda-banner.webp" width={1774} height={887} alt="" fetchPriority="high" className="mx-auto block h-auto w-full max-w-[1440px]" />
      </section>
      <nav aria-label="Atalhos da agenda" className="border-b border-[#dfd0bb] bg-[var(--trama-urucum)] px-4 py-3 text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 text-[1.1875rem] font-bold">
          <a href="#buscar-eventos" className="py-1 underline-offset-4 hover:underline">Buscar eventos</a>
          <a href="#categorias" className="py-1 underline-offset-4 hover:underline">Categorias</a>
          <a href="#programacao" className="py-1 underline-offset-4 hover:underline">Programação</a>
          <a href="#mapa-cultural" className="py-1 underline-offset-4 hover:underline">Mapa cultural</a>
          <Link to="/quem-somos" className="rounded-md bg-[var(--trama-ouro)] px-2 py-1 text-black underline-offset-4 hover:underline">Conheça a Trama</Link>
        </div>
      </nav>

      <section id="buscar-eventos" className="scroll-mt-24 border-b border-[#dfd0bb] bg-white px-4 py-8 sm:px-6 sm:py-10">
        <div className="mx-auto max-w-7xl space-y-4">
          <div>
            <h2 className="mt-1 font-serif text-3xl font-black sm:text-4xl">Buscar eventos</h2>
          </div>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-[1.4fr_.8fr_.8fr_.8fr]">
            <div className="relative">
              <Search className="absolute left-4 top-3.5 h-5 w-5 text-stone-500" />
              <Input value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Buscar evento, artista ou local" placeholder="Evento, artista ou local" className="h-12 border-[#d8cbb8] bg-[#fffdf8] pl-12" />
            </div>
            <Select value={city} onValueChange={setCity}>
              <SelectTrigger aria-label="Cidade" className="h-12 border-[#d8cbb8] bg-[#fffdf8]"><SelectValue placeholder="Cidade" /></SelectTrigger>
              <SelectContent><SelectItem value="all">Todas as cidades</SelectItem>{cities.map((value) => <SelectItem key={value} value={value}>{value}</SelectItem>)}</SelectContent>
            </Select>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger aria-label="Categoria" className="h-12 border-[#d8cbb8] bg-[#fffdf8]"><SelectValue placeholder="Categoria" /></SelectTrigger>
              <SelectContent><SelectItem value="all">Todas as categorias</SelectItem>{categories.map((value) => <SelectItem key={value} value={value}>{value}</SelectItem>)}</SelectContent>
            </Select>
            <Select value={price} onValueChange={(value) => setPrice(value as PriceFilter)}>
              <SelectTrigger aria-label="Entrada" className="h-12 border-[#d8cbb8] bg-[#fffdf8]"><SelectValue placeholder="Preço" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os valores</SelectItem>
                <SelectItem value="free">Gratuitos</SelectItem>
                <SelectItem value="paid">Pagos</SelectItem>
                <SelectItem value="unknown">Não informado</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-sm">
            {[
              ["Hoje", "today"],
              ["Amanhã", "tomorrow"],
              ["Este fim de semana", "weekend"],
              ["Próximos 7 dias", "week"],
              ["Próximos 30 dias", "month"],
              ["Todas as datas", "all"],
            ].map(([label, value]) => (
              <button key={value} onClick={() => setPeriod(value as "today" | "tomorrow" | "weekend" | "week" | "month" | "all")} className="rounded-full border border-[#d2b782] bg-[#fff8e8] px-3 py-1.5 font-semibold text-[#672b1f] transition hover:bg-[#eed39d]">{label}</button>
            ))}
            <Input type="date" value={from} onClick={(event) => event.currentTarget.showPicker?.()} onChange={(event) => setFrom(event.target.value)} aria-label="Data inicial" className="h-9 w-auto border-[#d8cbb8] bg-[#fffdf8]" />
            <span className="text-stone-600">até</span>
            <Input type="date" value={to} onClick={(event) => event.currentTarget.showPicker?.()} onChange={(event) => setTo(event.target.value)} aria-label="Data final" className="h-9 w-auto border-[#d8cbb8] bg-[#fffdf8]" />
            <Button type="button" size="sm" onClick={applyPeriod} className="h-9 bg-[var(--trama-urucum)] font-bold text-white hover:bg-[var(--trama-urucum-escuro)] hover:text-white">Filtrar período</Button>
            {hasFilters ? <button onClick={clearFilters} className="ml-auto flex items-center gap-1 text-[#55493c] hover:text-[var(--trama-urucum-escuro)]"><X className="h-4 w-4" /> Limpar filtros</button> : null}
          </div>
        </div>
      </section>

      <section id="categorias" className="scroll-mt-24 bg-[#fffcf7] px-4 py-8 sm:px-6">
        <div className="mx-auto max-w-7xl">
          <h2 className="font-serif text-2xl font-black sm:text-3xl">Explore por categoria</h2>
          <div className="mt-4 flex flex-wrap gap-2">
            {["all", ...categories].map((value) => (
              <button key={value} type="button" onClick={() => setCategory(value)} aria-pressed={category === value}
                className={`rounded-full border px-4 py-2 text-sm font-bold capitalize transition ${category === value ? "border-[var(--trama-urucum)] bg-[var(--trama-urucum)] text-white" : "border-[#d7b891] bg-white text-[#27241f] hover:border-[var(--trama-urucum)] hover:text-[var(--trama-urucum-escuro)]"}`}>
                {value === "all" ? "Todas" : value}
              </button>
            ))}
          </div>
        </div>
      </section>

      <FeaturedEvents events={featured} onSelect={setSelected} />

      <section id="programacao" className="mx-auto max-w-7xl scroll-mt-24 px-4 py-10 sm:px-6 sm:py-14">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-black uppercase tracking-[.2em] text-[var(--trama-verde)]">Programação cultural</p>
            <h2 className="mt-2 font-serif text-3xl font-black sm:text-4xl">Programação</h2>
          </div>
          <span className="rounded-full bg-[#fae2a6] px-4 py-2 text-sm font-black text-[#75442b]">{filtered.length} resultado{filtered.length === 1 ? "" : "s"}</span>
        </div>

        <div className="mb-5"><ViewSelector view={view} onView={setView} /></div>

        {loading ? <div className="space-y-3">{[1, 2, 3].map((item) => <div key={item} className="h-24 animate-pulse rounded-2xl bg-[#eee6d9]" />)}</div> : null}

        {!loading && loadError ? (
          <div role="alert" className="mb-6 rounded-xl border border-amber-300 bg-amber-50 p-5">
            <p className="font-bold">Não foi possível atualizar a agenda.</p>
            <p className="mt-1 text-sm">Tente novamente. Os eventos já carregados permanecem disponíveis.</p>
            <Button onClick={() => setReload((value) => value + 1)} className="mt-3">Tentar novamente</Button>
          </div>
        ) : null}
        {!loading && !loadError && !filtered.length ? (
          <div className="rounded-[1.75rem] border border-dashed border-[#cfbea6] bg-white p-14 text-center">
            <CalendarDays className="mx-auto h-10 w-10 text-stone-600" />
            <h2 className="mt-4 text-xl font-bold">Nenhum evento encontrado</h2>
            <p className="mt-2 text-stone-600">{events.length ? "Não há eventos publicados neste período ou com estes filtros." : "Ainda não há eventos disponíveis na agenda."}</p>
            {events.length > 0 && !includePast && !appliedFrom && !appliedTo ? <Button onClick={() => setPeriod("all")} variant="outline" className="mt-4">Ver também eventos anteriores</Button> : null}
            {hasFilters ? <Button onClick={clearFilters} className="mt-6 bg-[var(--trama-urucum)] text-white hover:bg-[var(--trama-urucum-escuro)] hover:text-white">Limpar filtros</Button> : null}
          </div>
        ) : null}

        {!loading && filtered.length && view === "list" ? (
          <div className="space-y-2.5">
            {groupedMonths.map(({ key: monthKey, days }) => {
              const isOpen = monthOverrides[monthKey] ?? (monthKey === defaultMonth);
              const monthId = `agenda-mes-${monthKey}`;
              return (
                <section key={monthKey} className="space-y-2.5">
                  <h3>
                    <button
                      type="button"
                      id={`${monthId}-toggle`}
                      aria-expanded={isOpen}
                      aria-controls={`${monthId}-days`}
                      onClick={() => setMonthDisclosure({ scope: disclosureScope, overrides: { ...monthOverrides, [monthKey]: !isOpen } })}
                      className="flex min-h-12 w-full items-center gap-2 rounded-xl border border-[#d2b782] bg-[#fff0cf] px-3 py-3 text-left text-[#672b1f] transition hover:bg-[#fae2a6] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[var(--trama-urucum)] sm:gap-3 sm:px-4"
                    >
                      <CalendarDays aria-hidden="true" className="size-5 shrink-0" />
                      <span className="min-w-0 flex-1 text-base font-black capitalize sm:text-lg">
                        {formatEventDate(`${monthKey}-01`, { month: "long", year: "numeric" })}
                      </span>
                      <span className="shrink-0 text-xs font-bold sm:text-sm">
                        {days.length} {days.length === 1 ? "dia com eventos" : "dias com eventos"}
                      </span>
                      {isOpen ? <Minus aria-hidden="true" className="size-5 shrink-0" /> : <Plus aria-hidden="true" className="size-5 shrink-0" />}
                    </button>
                  </h3>
                  <div id={`${monthId}-days`} aria-labelledby={`${monthId}-toggle`} hidden={!isOpen} className="space-y-2.5">
                    {isOpen ? days.map(([key, items]) => {
                        const expanded = openedDate === key;
                        const id = `agenda-dia-${key}`;
                        return (
                          <section key={key} className="overflow-hidden rounded-xl border border-[#dfd0bb] bg-white">
                            <h4>
                              <button
                                type="button"
                                id={`${id}-toggle`}
                                aria-expanded={expanded}
                                aria-controls={`${id}-events`}
                                onClick={() => setListDisclosure({ scope: disclosureScope, openDate: expanded ? null : key })}
                                className="flex min-h-12 w-full items-center gap-2 px-3 py-3 text-left transition hover:bg-[#fff5e6] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[var(--trama-urucum)] sm:gap-3 sm:px-4"
                              >
                                <CalendarDays aria-hidden="true" className="size-4 shrink-0 text-[#a43a28] sm:size-5" />
                                <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2 gap-y-0.5 text-sm sm:text-base">
                                  {key === today ? <span className="font-black text-[var(--trama-urucum-escuro)]">Hoje</span> : null}
                                  <time dateTime={key} className="font-extrabold first-letter:uppercase">
                                    {formatEventDate(key, { weekday: "long", day: "numeric", month: "long" })}
                                  </time>
                                </span>
                                <span className="shrink-0 rounded-full bg-[#fff0cf] px-2 py-1 text-xs font-bold text-[#672b1f]">
                                  {items.length} {items.length === 1 ? "evento" : "eventos"}
                                </span>
                                {expanded ? <Minus aria-hidden="true" className="size-4 shrink-0 text-[var(--trama-urucum-escuro)] sm:size-5" /> : <Plus aria-hidden="true" className="size-4 shrink-0 text-[var(--trama-urucum-escuro)] sm:size-5" />}
                              </button>
                            </h4>
                            <div id={`${id}-events`} aria-labelledby={`${id}-toggle`} hidden={!expanded}>
                              {expanded ? (
                                <div className="space-y-2 border-t border-[#efe4d6] bg-[#fffcf7] p-2 sm:p-3">
                                  {items.map((event) => <EventRow key={event.id} event={event} day={key} onSelect={setSelected} />)}
                                </div>
                              ) : null}
                            </div>
                          </section>
                        );
                    }) : null}
                  </div>
                </section>
              );
            })}
          </div>
        ) : null}

        {!loading && filtered.length && view === "cards" ? (
          <div className="space-y-12">
            {grouped.map(([key, items]) => (
              <section key={key}>
                <div className="mb-5 flex items-center gap-3">
                  <div className="h-px flex-1 bg-[#e2d7c8]" />
                  <h2 className="flex items-center gap-2 text-lg font-extrabold capitalize"><CalendarDays className="h-5 w-5 text-amber-400" />{new Date(`${key}T12:00:00`).toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" })}</h2>
                  <div className="h-px flex-1 bg-[#e2d7c8]" />
                </div>
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">{items.map((event) => <EventCard key={event.id} event={event} day={key} onSelect={setSelected} />)}</div>
              </section>
            ))}
          </div>
        ) : null}

        {!loading && filtered.length && view === "calendar" ? (
          <MonthCalendar
            events={filtered}
            month={month}
            onMonth={setMonth}
            onDay={(key) => {
              setFrom(key);
              setTo(key);
              setAppliedFrom(key);
              setAppliedTo(key);
              setIncludePast(true);
              setView("list");
            }}
          />
        ) : null}
      </section>

      <EventsMap events={mapEvents} day={mapDay} onSelect={setSelected} />

      <Dialog open={Boolean(selected)} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="max-h-[88vh] overflow-y-auto border-[#ddcfbd] bg-[#fffdf8] text-[#292620] sm:max-w-2xl">
          <DialogHeader><DialogTitle className="pr-8 text-3xl leading-tight">{selected?.title}</DialogTitle></DialogHeader>
          {selected ? (
            <div className="space-y-6">
              {selected.image_url ? <img src={selected.image_url} alt="" className="aspect-video w-full rounded-2xl object-cover" /> : null}
              <div className="flex flex-wrap gap-2">
                <span className="rounded-full bg-amber-100 px-3 py-1 text-sm text-amber-800">{selected.category || "Cultura"}</span>
                <span className="rounded-full bg-stone-100 px-3 py-1 text-sm text-stone-600">{priceLabel(selected)}</span>
              </div>
              <div className="grid gap-3 rounded-2xl border border-[#e1d5c5] bg-white p-4 sm:grid-cols-2">
                <p className="flex gap-2"><Clock className="h-5 w-5 text-amber-500" />{formatEventSchedule(selected)}</p>
                <p className="flex gap-2"><MapPin className="h-5 w-5 text-amber-500" />{eventLocationLabel(selected)}</p>
              </div>
              <p className="whitespace-pre-wrap leading-7 text-[#5f574d]">{selected.full_description || selected.summary}</p>
              {editionHighlights[selected.id]?.showLineup ? (
                <section className="space-y-2" aria-label="Atrações por dia">
                  <h3 className="font-bold">Atrações por dia</h3>
                  <ul className="space-y-1 text-sm text-[#5f574d]">
                    {Object.entries(editionHighlights[selected.id].byDay).map(([day, acts]) => (
                      <li key={day}><strong>{formatEventDate(day, { day: "2-digit", month: "2-digit" })}</strong> · {acts.join(" · ")}</li>
                    ))}
                  </ul>
                </section>
              ) : null}
              {selected.latitude != null && selected.longitude != null && Number.isFinite(selected.latitude) && Number.isFinite(selected.longitude) ? (
                <a className="inline-flex items-center gap-2 text-sm font-bold text-[var(--trama-urucum-escuro)] underline underline-offset-4"
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${selected.latitude},${selected.longitude}`)}`}
                  target="_blank" rel="noreferrer"><MapPin className="size-4" /> Abrir local no Google Maps</a>
              ) : null}
              {selected.contact_phone || selected.contact_instagram ? (
                <div className="space-y-3 rounded-2xl border border-[#e1d5c5] bg-white p-4">
                  <p className="flex items-center gap-2 font-bold text-[#8f3525]"><Ticket className="h-5 w-5" /> Contato{selected.contact_name ? ` — ${selected.contact_name}` : ""}</p>
                  <div className="flex flex-wrap gap-3">
                    {selected.contact_phone ? <a href={`tel:${selected.contact_phone.replace(/[^\d+]/g, "")}`} className="flex items-center gap-2 rounded-full border border-[#d8cbb8] px-4 py-2 text-sm hover:border-amber-500"><Phone className="h-4 w-4" /> {selected.contact_phone}</a> : null}
                    {selected.contact_instagram ? <a href={instagramUrl(selected.contact_instagram)} target="_blank" rel="noreferrer" className="flex items-center gap-2 rounded-full border border-[#d8cbb8] px-4 py-2 text-sm hover:border-[var(--trama-urucum)]"><AtSign className="h-4 w-4" />@{instagramHandle(selected.contact_instagram)}</a> : null}
                  </div>
                </div>
              ) : null}
              {selected.source_url ? <Button asChild className="bg-amber-400 font-bold text-black hover:bg-amber-300"><a href={selected.source_url} target="_blank" rel="noreferrer">Ver fonte oficial <ArrowRight className="ml-2 h-4 w-4" /></a></Button> : null}
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
      </main>
      <EcosystemFooter />
    </div>
  );
}
