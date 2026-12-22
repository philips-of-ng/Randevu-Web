import React from 'react';

interface PartyEvent {
  id: string;
  title: string;
  image: string;
  date: string;
  location: string;
  status?: 'LIVE' | 'SOLD OUT' | 'DRAFT';
}

interface EventCardProps {
  event: PartyEvent;
  onClick?: () => void;
}

export const EventCard: React.FC<EventCardProps> = ({ event, onClick }) => {
  const isSoldOut = event.status === 'SOLD OUT';
  const isLive = event.status === 'LIVE';

  return (
    <div
      onClick={onClick}
      onKeyDown={(e) => {
        if (onClick && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          onClick();
        }
      }}
      role={onClick ? "link" : undefined}
      tabIndex={onClick ? 0 : undefined}
      aria-label={onClick ? `${event.title}, ${event.date}, ${event.location}` : undefined}
      className="group flex cursor-pointer flex-col rounded-[1.75rem] outline-none focus-visible:ring-2 focus-visible:ring-red-500/60 focus-visible:ring-offset-4 focus-visible:ring-offset-black transition-transform duration-300 hover:-translate-y-1.5">
      <div className="relative aspect-[4/5] w-full overflow-hidden rounded-[1.75rem] border border-neutral-800/80 bg-neutral-900 shadow-[0_18px_50px_rgba(0,0,0,0.35)]">
        <img
          src={event.image}
          alt={event.title}
          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
          loading="lazy"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />
        <div className="absolute top-3 right-3 flex flex-col items-end gap-1.5">
          {isSoldOut && (
            <span className="rounded-full border border-red-500/35 bg-black/75 px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-[0.16em] text-red-300 backdrop-blur-md">
              Sold Out
            </span>
          )}
          {isLive && (
            <span className="rounded-full border border-emerald-500/35 bg-black/75 px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-[0.16em] text-emerald-300 backdrop-blur-md">
              Live Now
            </span>
          )}
        </div>
      </div>

      <div className="mt-3.5 flex flex-col gap-1.5 px-1">
        <h3 className="line-clamp-1 font-sans text-sm font-bold tracking-tight text-white transition-colors group-hover:text-amber-300 sm:text-base">
          {event.title}
        </h3>
        <p className="text-xs font-medium tracking-wide text-neutral-400">{event.date}</p>
        <p className="pt-0.5 text-[11px] font-bold uppercase tracking-[0.14em] text-neutral-200">{event.location}</p>
      </div>
    </div>
  );
};

export default EventCard;