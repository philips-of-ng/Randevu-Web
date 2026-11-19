// import React from 'react';
// import { PartyEvent } from '../../create/types';

// interface EventCardProps {
//   event: PartyEvent;
//   onClick?: () => void;
// }

// export const EventCard: React.FC<EventCardProps> = ({ event, onClick }) => {
//   const isSoldOut = event.status === 'SOLD OUT';
//   const isLive = event.status === 'LIVE';

//   return (
//     <div
//       onClick={onClick}
//       className="group flex flex-col cursor-pointer transition-transform duration-200 hover:-translate-y-1.5"
//     >
//       {/* Event Flyer / Image */}
//       <div className="relative aspect-square w-full overflow-hidden rounded-2xl sm:rounded-3xl border border-neutral-800/80 bg-neutral-900 shadow-lg">
//         <img
//           src={event.image}
//           alt={event.title}
//           className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
//           loading="lazy"
//         />
//       </div>

//       {/* Details Container */}
//       <div className="mt-3.5 flex flex-col gap-1 px-0.5">
//         {/* Title + Status Badge */}
//         <div className="flex items-center justify-between gap-2">
//           <h3 className="font-sans text-sm sm:text-base font-semibold text-white tracking-tight truncate">
//             {event.title}
//           </h3>

//           {/* Status Badge */}
//           {isSoldOut && (
//             <span className="shrink-0 rounded-full bg-red-950/70 border border-red-800/60 px-2 py-0.5 text-[9px] sm:text-[10px] font-bold tracking-wider text-red-500 uppercase">
//               Sold Out
//             </span>
//           )}
//           {isLive && (
//             <span className="shrink-0 rounded-full bg-emerald-950/70 border border-emerald-800/60 px-2 py-0.5 text-[9px] sm:text-[10px] font-bold tracking-wider text-emerald-400 uppercase">
//               Live
//             </span>
//           )}
//         </div>

//         {/* Date */}
//         <p className="text-xs text-neutral-400 font-normal">
//           {event.date}
//         </p>

//         {/* Location Pin */}
//         <div className="flex items-center gap-1.5 text-xs text-neutral-400">
//           <svg
//             className="w-3.5 h-3.5 shrink-0 text-neutral-500"
//             fill="none"
//             stroke="currentColor"
//             strokeWidth="1.8"
//             viewBox="0 0 24 24"
//           >
//             <circle cx="12" cy="10" r="3" />
//             <path strokeLinecap="round" strokeLinejoin="round" d="M12 2a8 8 0 0 0-8 8c0 5.25 8 12 8 12s8-6.75 8-12a8 8 0 0 0-8-8z" />
//           </svg>
//           <span className="truncate">{event.location}</span>
//         </div>
//       </div>
//     </div>
//   );
// };

// export default EventCard;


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
      className="group flex flex-col cursor-pointer transition-transform duration-200 hover:-translate-y-1.5"
    >
      {/* Event Flyer / Image */}
      <div className="relative aspect-square w-full overflow-hidden rounded-3xl border border-neutral-800/80 bg-neutral-900 shadow-xl">
        <img
          src={event.image}
          alt={event.title}
          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
          loading="lazy"
        />

        {/* Status Badges Overlay (Optional clean positioning) */}
        <div className="absolute top-3 right-3 flex flex-col gap-1 items-end">
          {isSoldOut && (
            <span className="rounded-full bg-black/80 backdrop-blur-md border border-red-500/40 px-2.5 py-1 text-[9px] font-extrabold tracking-wider text-red-400 uppercase shadow-lg">
              Sold Out
            </span>
          )}
          {isLive && (
            <span className="rounded-full bg-black/80 backdrop-blur-md border border-emerald-500/40 px-2.5 py-1 text-[9px] font-extrabold tracking-wider text-emerald-400 uppercase shadow-lg">
              Live Now
            </span>
          )}
        </div>
      </div>

      {/* Details Container - Bold & Heavy Presence */}
      <div className="mt-3.5 flex flex-col gap-1.5 px-0.5">
        {/* Title / Headliner */}
        <h3 className="font-sans text-sm sm:text-base font-bold text-white tracking-tight line-clamp-1 group-hover:text-amber-400 transition-colors">
          {event.title}
        </h3>

        {/* Date & Time */}
        <p className="text-xs font-medium text-neutral-400 tracking-wide">
          {event.date}
        </p>

        {/* City / Location */}
        <p className="text-xs font-bold text-white tracking-wide uppercase pt-0.5">
          {event.location}
        </p>
      </div>
    </div>
  );
};

export default EventCard;