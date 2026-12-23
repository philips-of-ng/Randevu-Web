import React from "react";
import { Check, Minus, Plus, QrCode } from "lucide-react";
import images from "@/assets/images";

/**
 * Small, static recreations of real Randévu screens, shown inside the phone
 * frames on the landing page. Purely illustrative; nothing here is interactive.
 */

const StatusBar: React.FC = () => (
  <div className="flex items-center justify-between px-6 pb-2 pt-4 text-[10px] font-semibold text-white/70">
    <span>9:41</span>
    <span className="h-4 w-16 rounded-full bg-black" />
    <span>100%</span>
  </div>
);

const Wordmark: React.FC = () => (
  <p className="font-serif text-[15px] text-white">
    Randévu<span className="text-[#E8202A]">.</span>
  </p>
);

const lbl = "text-[8px] font-bold uppercase tracking-[0.2em] text-neutral-500";

export const CreateScreen: React.FC = () => (
  <div className="flex h-full flex-col bg-[#0b0b0c] text-left" aria-hidden="true">
    <StatusBar />
    <div className="flex items-center justify-between px-5 py-2">
      <Wordmark />
      <span className="text-[9px] font-semibold text-emerald-400">Draft saved</span>
    </div>
    <div className="px-5 pt-3">
      <p className={lbl}>Step 2 of 5</p>
      <p className="mt-1 font-serif text-[26px] leading-none text-white">Date & venue</p>
      <div className="mt-3 flex gap-1">
        {[1, 1, 0, 0, 0].map((on, i) => (
          <span key={i} className={`h-[3px] flex-1 ${on ? "bg-[#E8202A]" : "bg-white/10"}`} />
        ))}
      </div>
    </div>
    <div className="mt-5 space-y-3 px-5">
      {[
        ["Event name", "Rooftop Sessions"],
        ["Starts", "Sat 14 Jun · 9:00 PM"],
        ["Ends", "Sun 15 Jun · 3:00 AM"],
        ["Venue", "The Terrace, Victoria Island"],
      ].map(([k, v]) => (
        <div key={k}>
          <p className={lbl}>{k}</p>
          <p className="mt-1 border border-white/10 bg-white/[0.03] px-3 py-2 text-[11px] text-white">{v}</p>
        </div>
      ))}
      <div className="border border-white/10 p-3">
        <p className={lbl}>Ticket sales</p>
        <p className="mt-1 text-[11px] text-white">Open now · close when doors open</p>
      </div>
    </div>
    <div className="mt-auto border-t border-white/10 p-4">
      <p className="bg-[#E8202A] py-2.5 text-center text-[12px] font-bold text-white">Continue</p>
    </div>
  </div>
);

export const SellScreen: React.FC = () => (
  <div className="flex h-full flex-col bg-[#0b0b0c] text-left" aria-hidden="true">
    <div className="relative h-[42%] shrink-0 overflow-hidden">
      <img src={images.peoplePartying2} alt="" className="h-full w-full object-cover" />
      <div className="absolute inset-0 bg-gradient-to-t from-[#0b0b0c] via-transparent to-black/40" />
      <div className="absolute left-0 top-10 flex flex-col items-center bg-[#f4efe6] px-2 py-1 text-black">
        <span className="text-[7px] font-extrabold uppercase tracking-[0.18em]">Sat</span>
        <span className="font-serif text-lg leading-none">14</span>
        <span className="text-[7px] font-extrabold uppercase tracking-[0.18em] text-[#E8202A]">Jun</span>
      </div>
    </div>
    <div className="-mt-6 px-5">
      <p className="text-[8px] font-bold uppercase tracking-[0.22em] text-[#ff4d55]">This Saturday · Nightlife</p>
      <p className="mt-1 font-serif text-[24px] leading-none text-white">Rooftop Sessions</p>
    </div>
    <div className="mt-4 space-y-2 px-5">
      {[
        ["Early bird", "$15", "Sold out", false],
        ["General", "$25", "Only 12 left", true],
        ["VIP table", "$120", "Available", false],
      ].map(([name, price, note, on]) => (
        <div key={name as string} className={`flex items-center justify-between border px-3 py-2.5 ${on ? "border-white bg-white/[0.06]" : "border-white/10"}`}>
          <div>
            <p className="font-serif text-[13px] text-white">{name}</p>
            <p className={`text-[8px] font-bold uppercase tracking-[0.14em] ${note === "Sold out" ? "text-neutral-500" : on ? "text-[#ff4d55]" : "text-emerald-400"}`}>
              {note}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="font-serif text-[14px] text-white">{price}</span>
            {on && (
              <span className="flex items-center border border-white/20 text-white">
                <Minus className="h-3 w-3 m-1" />
                <span className="w-4 text-center text-[10px] font-bold">2</span>
                <Plus className="h-3 w-3 m-1" />
              </span>
            )}
          </div>
        </div>
      ))}
    </div>
    <div className="mt-auto flex items-center justify-between border-t border-white/10 px-5 py-3">
      <div>
        <p className="font-serif text-[18px] leading-none text-white">$50.00</p>
        <p className="text-[9px] text-neutral-400">2× General</p>
      </div>
      <p className="bg-[#E8202A] px-4 py-2 text-[11px] font-bold text-white">Checkout</p>
    </div>
  </div>
);

export const DoorScreen: React.FC = () => (
  <div className="flex h-full flex-col bg-[#0b0b0c] text-left" aria-hidden="true">
    <StatusBar />
    <div className="flex items-center justify-between px-5 py-2">
      <Wordmark />
      <span className="inline-flex items-center gap-1 text-[9px] font-semibold text-emerald-400">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> Online
      </span>
    </div>
    <div className="relative mx-5 mt-3 aspect-square bg-neutral-900">
      {[
        "left-3 top-3 border-l-2 border-t-2",
        "right-3 top-3 border-r-2 border-t-2",
        "bottom-3 left-3 border-b-2 border-l-2",
        "bottom-3 right-3 border-b-2 border-r-2",
      ].map((c) => (
        <span key={c} className={`absolute h-6 w-6 border-[#E8202A] ${c}`} />
      ))}
      <QrCode className="absolute left-1/2 top-1/2 h-16 w-16 -translate-x-1/2 -translate-y-1/2 text-white/25" />
    </div>
    <div className="mx-5 mt-4 bg-emerald-400 p-4 text-black">
      <div className="flex items-center gap-2">
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-black text-emerald-400">
          <Check className="h-4 w-4" />
        </span>
        <p className="font-serif text-[22px] leading-none">Let them in</p>
      </div>
      <p className="mt-2 text-[11px] font-semibold">Ada Okafor · VIP table</p>
      <p className="text-[9px] text-black/60">RNV-7K2Q-91</p>
    </div>
    <div className="mx-5 mt-4 grid grid-cols-2 gap-px border border-white/10 bg-white/10">
      <div className="bg-[#0b0b0c] p-3">
        <p className={lbl}>Checked in</p>
        <p className="mt-1 font-serif text-[20px] leading-none text-white">
          214<span className="font-sans text-[10px] text-neutral-500"> / 300</span>
        </p>
      </div>
      <div className="bg-[#0b0b0c] p-3">
        <p className={lbl}>Last scan</p>
        <p className="mt-1 text-[11px] font-semibold text-white">Just now</p>
      </div>
    </div>
  </div>
);
