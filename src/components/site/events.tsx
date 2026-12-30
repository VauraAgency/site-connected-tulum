import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { events, readyEvents, img, ticketHref, tableMapFor, fmtDate, mxn, type TEvent } from "../../content/site";
import { Arrow } from "./ui";
import { InquireBtn } from "./inquiry";

/* ------------------------------------------------------------------ helpers */
const pad = (n: number) => String(n).padStart(2, "0");
export const isoOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** US style month/day, e.g. 12/31 */
const dotDate = (iso: string) => `${iso.slice(5, 7)}/${iso.slice(8, 10)}`;
const evName = (e: TEvent) => e.title;

/** Today's date, set after mount so prerendered HTML never mismatches. */
export function useToday() {
  const [t, setT] = useState<Date | null>(null);
  useEffect(() => { setT(new Date()); }, []);
  return t;
}

export function daysUntil(iso: string, from: Date) {
  const a = new Date(iso + "T00:00:00");
  const b = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  return Math.round((a.getTime() - b.getTime()) / 86400000);
}

/* ------------------------------------------------------------------ buttons */
export function TicketBtn({ e, className = "cta-ticket" }: { e: TEvent; className?: string }) {
  const href = ticketHref(e);
  if (e.cta === "table") {
    return (
      <InquireBtn className={className} ctx={{ kind: "table", title: evName(e), venue: e.venue, date: e.date }}>
        Table inquiries <Arrow />
      </InquireBtn>
    );
  }
  if (e.cta === "reserve" && e.ticketUrl) {
    return (
      <a className={className} href={e.ticketUrl} target="_blank" rel="noopener sponsored">
        Request a reservation <Arrow />
      </a>
    );
  }
  if (e.cta === "reserve") {
    return (
      <InquireBtn className={className} ctx={{ kind: "reservation", title: evName(e), venue: e.venue, date: e.date }}>
        Request a reservation <Arrow />
      </InquireBtn>
    );
  }
  if (href) {
    return <a className={className} href={href} target="_blank" rel="noopener sponsored">Get tickets <Arrow /></a>;
  }
  return (
    <InquireBtn className={className} ctx={{ kind: "tickets", title: evName(e), venue: e.venue, date: e.date }}>
      Get tickets <Arrow />
    </InquireBtn>
  );
}

/** Opens the venue's table map and price pages for this night (Zamna, Bagatelle, &ME). */
export function ViewTablesBtn({ e, className = "cta-table" }: { e: TEvent; className?: string }) {
  const map = tableMapFor(e);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const k = (ev: KeyboardEvent) => { if (ev.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", k);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", k); document.body.style.overflow = prev; };
  }, [open]);
  if (!map || e.cta === "reserve" || e.cta === "table") return null;
  const d = fmtDate(e.date);
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>View tables</button>
      {open && createPortal(
        <div className="tbx" role="dialog" aria-modal="true" aria-label={map.title} onClick={() => setOpen(false)}>
          <div className="tbx__in" onClick={(ev) => ev.stopPropagation()}>
            <div className="tbx__h">
              <div>
                <p className="mono">{evName(e)} · {d.long}</p>
                <h3>{map.title}</h3>
              </div>
              <button type="button" className="tbx__x" aria-label="Close" onClick={() => setOpen(false)}>&times;</button>
            </div>
            <div className="tbx__pages">
              {map.pages.map((p) => <img key={p.src} src={p.src} alt={p.alt} loading="lazy" decoding="async" />)}
            </div>
            <InquireBtn className="cta-hero tbx__cta" ctx={{ kind: "table", title: evName(e), venue: e.venue, date: e.date }}>Table inquiries</InquireBtn>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}

export function TableBtn({ e, className = "cta-table" }: { e: TEvent; className?: string }) {
  if (e.cta === "reserve" || e.cta === "table") return null;
  return (
    <InquireBtn className={className} ctx={{ kind: "table", title: evName(e), venue: e.venue, date: e.date }}>
      Table inquiries
    </InquireBtn>
  );
}

/* ------------------------------------------------------------------ flyer card */
const posterHue = (e: TEvent) => (e.festival === "zamna" ? "zamna" : e.festival === "tehmplo" ? "tehmplo" : e.festival === "day-zero" ? "dayzero" : e.type === "Festival" ? "fest" : "beach");

/** A designed poster stands in for the flyer until the real file is dropped into e.flyer. */
function Poster({ e }: { e: TEvent }) {
  const name = evName(e);
  const d = fmtDate(e.date);
  return (
    <div className={`ev__ph ev__ph--${posterHue(e)}`}>
      <span className="ev__tag mono">{e.type || "Event"}</span>
      <div className="ev__ph-in">
        <span className="ev__ph-d">{dotDate(e.date)}</span>
        <span className="ev__ph-t">{name}</span>
        {e.lineup && <span className="ev__ph-l">{e.lineup}</span>}
        <span className="ev__ph-v mono">{e.venue} · {d.wk}{e.time ? ` · ${e.time}` : ""}</span>
      </div>
    </div>
  );
}

// Dinner nights ("Dinner only", "Dinner + party") never show prices on the site.
export const hidePrices = (e: TEvent) => /dinner/i.test(e.type ?? "");

export function Prices({ e }: { e: TEvent }) {
  if (hidePrices(e)) return null;
  if (!e.prices?.length && !e.table && !e.priceNote) return null;
  return (
    <div className="ev__pr">
      {e.prices?.map((p) => (
        <p key={p.label}><span>{p.label}</span><b>{mxn(p.mxn)}</b></p>
      ))}
      {e.priceNote && <small>{e.priceNote}</small>}
      {e.table && <small className="ev__tbl">{e.table}</small>}
    </div>
  );
}

export function NightCard({ e }: { e: TEvent }) {
  const d = fmtDate(e.date);
  const name = evName(e);
  const [big, setBig] = useState(false);
  useEffect(() => {
    if (!big) return;
    const k = (ev: KeyboardEvent) => { if (ev.key === "Escape") setBig(false); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [big]);
  return (
    <article className="ev" data-rise>
      <div className={`ev__flyer ${e.flyer ? "ev__flyer--img" : ""}`}>
        {e.flyer ? (
          <button type="button" className="ev__zoom" onClick={() => setBig(true)} aria-label={`View ${name} flyer larger`}>
            {e.flyerVideo ? (
              <video className="ev__img" src={e.flyerVideo} poster={e.flyer} autoPlay muted loop playsInline preload="none" aria-label={`${name} flyer`} width={900} height={e.flyerH || 1600} style={{ aspectRatio: `900 / ${e.flyerH || 1600}` }} />
            ) : (
              <img className={`ev__img ${(e.flyerH || 1125) >= 1500 ? "ev__img--fill" : "ev__img--fit"}`} src={e.flyer} alt={`${name} flyer`} loading="lazy" width={900} height={e.flyerH || 1125} style={{ aspectRatio: `900 / ${e.flyerH || 1125}` }} />
            )}
          </button>
        ) : <Poster e={e} />}
      </div>
      {big && e.flyer && (
        <div className="lbx" role="dialog" aria-modal="true" aria-label={`${name} flyer`} onClick={() => setBig(false)}>
          {e.flyerVideo ? <video src={e.flyerVideo} poster={e.flyer} autoPlay muted loop playsInline controls aria-label={`${name} flyer`} onClick={(ev) => ev.stopPropagation()} /> : <img src={e.flyer} alt={`${name} flyer`} />}
          <button type="button" className="lbx__x" aria-label="Close" onClick={() => setBig(false)}>&times;</button>
        </div>
      )}
      <div className="ev__b">
        <p className="mono ev__meta"><span>{d.wk}{e.time ? ` · ${e.time}` : ""}</span><span>{e.venue}</span></p>
        <h3>{name}</h3>
        {e.desc && <p className="ev__lu">{e.desc}</p>}
        <Prices e={e} />
        <div className="ev__ctas">
          <TicketBtn e={e} />
          <ViewTablesBtn e={e} />
          <TableBtn e={e} />
        </div>
      </div>
    </article>
  );
}

/* ------------------------------------------------------------------ season scroller (big date + rail) */
export function SeasonScroller() {
  const list = useMemo(() => readyEvents.filter((e) => e.key), []);
  const n = list.length;
  const box = useRef<HTMLElement>(null);
  const [i, setI] = useState(0);

  useEffect(() => {
    let raf = 0;
    const on = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const el = box.current;
        if (!el) return;
        const r = el.getBoundingClientRect();
        const total = el.offsetHeight - window.innerHeight;
        const p = Math.min(1, Math.max(0, -r.top / Math.max(1, total)));
        setI(Math.min(n - 1, Math.floor(p * n)));
      });
    };
    on();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => { window.removeEventListener("scroll", on); window.removeEventListener("resize", on); cancelAnimationFrame(raf); };
  }, [n]);

  const jump = (k: number) => {
    const el = box.current;
    if (!el) return;
    const total = el.offsetHeight - window.innerHeight;
    const top = el.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: top + ((k + 0.5) / n) * total, behavior: "smooth" });
  };

  const cur = list[i];
  return (
    <section id="season" className="season" ref={box} style={{ height: `${n * 80 + 20}vh` }} aria-label="The season, night by night">
      <div className="season__stick">
        {list.map((e, k) => (
          <img key={k} className={`season__bg ${k === i ? "on" : ""}`} src={e.bg || img.festival} alt="" width={1600} height={900} loading={k === 0 ? "eager" : "lazy"} />
        ))}
        <div className="season__shade" aria-hidden="true" />
        <p className="season__k mono">The season · High Season 2027</p>
        <div className="season__txt" key={i}>
          <p className="season__date" aria-hidden="true">{dotDate(cur.date)}</p>
          <h3 className="season__t">{cur.title}</h3>
          <p className="season__l">{cur.venue}{cur.lineup ? `. ${cur.lineup}` : ""}</p>
          <div className="season__ctas">
            <TicketBtn e={cur} className="cta-hero" />
            <ViewTablesBtn e={cur} className="cta-table" />
            <TableBtn e={cur} className="cta-table" />
          </div>
        </div>
        <ol className="season__rail" aria-label="Jump to a night">
          {list.map((e, k) => (
            <li key={k}>
              <button type="button" className={k <= i ? "on" : ""} aria-current={k === i} onClick={() => jump(k)}>{dotDate(e.date)}</button>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ calendar (today highlighted) */
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const SEASON_START = { y: 2026, m: 11 }; // Dec 2026
const SEASON_END = { y: 2027, m: 0 }; // Jan 2027
const key = (y: number, m: number) => `${y}-${pad(m + 1)}`;

export function Calendar() {
  const today = useToday();
  const [active, setActive] = useState(key(SEASON_START.y, SEASON_START.m));
  const [sel, setSel] = useState<string>("2026-12-31");

  // Tabs run from today's month (if before the season) through the season end.
  const tabs = useMemo(() => {
    const out: { y: number; m: number }[] = [];
    let y = SEASON_START.y, m = SEASON_START.m;
    if (today && (today.getFullYear() < y || (today.getFullYear() === y && today.getMonth() < m))) {
      y = today.getFullYear(); m = today.getMonth();
    }
    while (y < SEASON_END.y || (y === SEASON_END.y && m <= SEASON_END.m)) {
      out.push({ y, m });
      m++; if (m > 11) { m = 0; y++; }
    }
    return out;
  }, [today]);

  // Once we know today, preselect the next night on/after today.
  useEffect(() => {
    if (!today) return;
    const t = isoOf(today);
    const next = events.map((e) => e.date).sort().find((d) => d >= t);
    if (next) setSel(next);
  }, [today]);

  const [ay, am] = active.split("-").map(Number);
  const first = new Date(ay, am - 1, 1);
  const dim = new Date(ay, am, 0).getDate();
  const lead = first.getDay();
  const todayIso = today ? isoOf(today) : "";
  const byDate = useMemo(() => {
    const m: Record<string, TEvent[]> = {};
    events.forEach((e) => { (m[e.date] ||= []).push(e); });
    return m;
  }, []);
  const selEvents = byDate[sel] || [];
  const days = today ? daysUntil("2026-12-31", today) : null;

  return (
    <div className="cal">
      <div className="cal__today" aria-live="polite">
        {today ? (
          <>
            <span className="cal__pill"><i /> Today</span>
            <b>{today.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}</b>
            {days !== null && days > 0 && <span className="cal__count">{days} days to NYE</span>}
            {days !== null && days <= 0 && todayIso <= "2027-01-10" && <span className="cal__count">High season is on</span>}
            <button type="button" className="cal__jump" onClick={() => { setActive(key(today.getFullYear(), today.getMonth())); }} hidden={!tabs.some((t) => t.y === today.getFullYear() && t.m === today.getMonth())}>
              Go to today
            </button>
          </>
        ) : (
          <span className="cal__count">High Season 2027 · 12/31 to 1/10</span>
        )}
      </div>

      <div className="cal__tabs" role="tablist" aria-label="Month">
        {tabs.map((t) => {
          const k = key(t.y, t.m);
          return (
            <button key={k} type="button" role="tab" aria-selected={active === k} className={active === k ? "on" : ""} onClick={() => setActive(k)}>
              {MONTHS[t.m].slice(0, 3)} <span>{t.y}</span>
            </button>
          );
        })}
      </div>

      <div className="cal__grid" role="grid" aria-label={`${MONTHS[am - 1]} ${ay}`}>
        {["S", "M", "T", "W", "T", "F", "S"].map((w, i) => <span key={i} className="cal__w mono" aria-hidden="true">{w}</span>)}
        {Array.from({ length: lead }).map((_, i) => <span key={`b${i}`} />)}
        {Array.from({ length: dim }).map((_, i) => {
          const day = i + 1;
          const iso = `${ay}-${pad(am)}-${pad(day)}`;
          const evs = byDate[iso] || [];
          const cls = ["cal__d", evs.length ? "has" : "", iso === todayIso ? "today" : "", iso === sel ? "sel" : ""].filter(Boolean).join(" ");
          return (
            <button key={iso} type="button" className={cls} onClick={() => setSel(iso)} aria-label={`${MONTHS[am - 1]} ${day}${evs.length ? `, ${evs.length} event${evs.length > 1 ? "s" : ""}` : ""}${iso === todayIso ? ", today" : ""}`} aria-pressed={iso === sel}>
              <b>{day}</b>
              {evs.length > 0 && <em>{evs.length}</em>}
            </button>
          );
        })}
      </div>

      <div className="cal__list">
        <p className="mono cal__sel">{fmtDate(sel).long}</p>
        {selEvents.length === 0 && <p className="cal__none">Nothing announced for this date yet. Pick a highlighted day.</p>}
        {selEvents.map((e, k) => (
          <div key={k} className="cal__ev">
            <div>
              <b>{evName(e)}</b>
              <span>{e.venue}{e.type ? ` · ${e.type}` : ""}{e.time ? ` · ${e.time}` : ""}{e.lineup ? ` · ${e.lineup}` : ""}</span>
              {e.prices?.length && !hidePrices(e) ? <span className="cal__pr">{e.prices.map((p) => `${p.label} ${mxn(p.mxn)}`).join("  ·  ")}</span> : null}
            </div>
            <div className="cal__btns">
              {e.ready ? <TicketBtn e={e} className="cta-ticket cta-ticket--sm" /> : <span className="cal__soon mono">Details soon</span>}
              <ViewTablesBtn e={e} className="cta-table cta-table--sm" />
              <TableBtn e={e} className="cta-table cta-table--sm" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
