import React, { useState } from "react";
import { CalendarPlus } from "lucide-react";
import { downloadIcs, googleCalendarUrl } from "../../lib/calendar";

interface Props {
  id: string;
  title: string;
  start: Date;
  end?: Date | null;
  location?: string;
  description?: string;
  url?: string;
  /** "dark" for the event page, "light" for the cream ticket. */
  tone?: "dark" | "light";
}

/** "Add to calendar" with a choice of Google Calendar or a .ics file (Apple, Outlook). */
export const CalendarMenu: React.FC<Props> = ({ tone = "dark", ...ev }) => {
  const [open, setOpen] = useState(false);
  const end = ev.end && ev.end > ev.start ? ev.end : new Date(ev.start.getTime() + 3 * 3600_000);
  const data = { ...ev, end };

  const btn =
    tone === "dark"
      ? "border-white/15 text-white hover:border-white"
      : "border-black/15 text-black hover:border-black";

  return (
    <div className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={`inline-flex cursor-pointer items-center gap-2 border px-4 py-2.5 text-[12px] font-semibold transition ${btn}`}
      >
        <CalendarPlus className="h-3.5 w-3.5" /> Add to calendar
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-30" aria-hidden="true" onClick={() => setOpen(false)} />
          <div role="menu" className="absolute left-0 z-40 mt-2 w-56 border border-white/10 bg-[#111113] py-1 text-left shadow-2xl">
            <a
              role="menuitem"
              href={googleCalendarUrl(data)}
              target="_blank"
              rel="noreferrer"
              onClick={() => setOpen(false)}
              className="block px-4 py-2.5 text-[13px] font-semibold text-neutral-200 hover:bg-white/[0.05]"
            >
              Google Calendar
            </a>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                downloadIcs(data);
                setOpen(false);
              }}
              className="block w-full cursor-pointer px-4 py-2.5 text-left text-[13px] font-semibold text-neutral-200 hover:bg-white/[0.05]"
            >
              Apple / Outlook (.ics)
            </button>
          </div>
        </>
      )}
    </div>
  );
};

export default CalendarMenu;
