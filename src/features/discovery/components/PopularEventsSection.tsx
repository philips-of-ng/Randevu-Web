import React, { useState } from "react";
import EventCard from "./EventCard";
import EventFilters from "./EventFilters";

interface PopularEvent {
  id: string;
  title: string;
  image: string;
  date: string;
  isoDate: string;
  location: string;
  status: "LIVE" | "SOLD OUT";
}

const MOCK_EVENTS: PopularEvent[] = [
  { id: "1", title: "Carti Picnic", image: "https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?w=800&auto=format&fit=crop&q=80", date: "Sat, December 25", isoDate: "2026-12-25", location: "Atlanta, Georgia", status: "SOLD OUT" },
  { id: "2", title: "Black n' White", image: "https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=800&auto=format&fit=crop&q=80", date: "Sat, December 25", isoDate: "2026-12-25", location: "Atlanta, Georgia", status: "LIVE" },
  { id: "3", title: "New Jersey Greek Picnic", image: "https://images.unsplash.com/photo-1533174072545-7a4b6ad7a6c3?w=800&auto=format&fit=crop&q=80", date: "Sat, December 25", isoDate: "2026-12-25", location: "Atlanta, Georgia", status: "SOLD OUT" },
  { id: "4", title: "Back In The Yard", image: "https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?w=800&auto=format&fit=crop&q=80", date: "Sat, December 25", isoDate: "2026-12-25", location: "Atlanta, Georgia", status: "LIVE" },
];

export const PopularEventsSection: React.FC = () => {
  const [selectedLocation, setSelectedLocation] = useState("");
  const [selectedDate, setSelectedDate] = useState("Select Date");

  const filteredEvents = MOCK_EVENTS.filter((event) => {
    const matchesLoc = selectedLocation
      ? event.location.toLowerCase().includes(selectedLocation.toLowerCase())
      : true;
    const matchesDate =
      !selectedDate || selectedDate === "Select Date" ? true : event.isoDate === selectedDate;
    return matchesLoc && matchesDate;
  });

  return (
    <section className="relative w-full overflow-hidden bg-black px-4 py-16 text-white sm:px-8 sm:py-24">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-red-500/40 to-transparent" />
      <div className="mx-auto max-w-7xl">
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-amber-400">Discover the vibe</p>
          <h2 className="mt-3 font-serif text-3xl font-normal tracking-tight sm:text-5xl md:text-6xl">
            Popular Events near you.
          </h2>
          <p className="mt-4 text-sm text-neutral-400">Curated experiences with the same bold, premium energy as the Randevu brand.</p>
        </div>

        <div className="mt-8 sm:mt-10">
          <EventFilters
            locationValue={selectedLocation}
            onLocationChange={(val) => setSelectedLocation(val)}
            onClearLocation={() => setSelectedLocation("")}
            dateValue={selectedDate}
            onDateChange={(val) => setSelectedDate(val)}
          />
        </div>

        <div className="mt-8 grid grid-cols-2 gap-3 sm:mt-14 sm:gap-5 md:grid-cols-3 lg:grid-cols-4 lg:gap-6">
          {filteredEvents.map((event) => (
            <EventCard
              key={event.id}
              event={event}
              onClick={() => console.log("Selected event:", event.id)}
            />
          ))}
        </div>
      </div>
    </section>
  );
};

export default PopularEventsSection;
