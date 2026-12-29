import React, { useRef, useState } from "react";
import { MapPin, Calendar, X } from "lucide-react";

interface EventFiltersProps {
  locationValue: string;
  onLocationChange: (val: string) => void;
  onClearLocation: () => void;
  dateValue: string;
  onDateChange: (newDate: string) => void;
}

const SUGGESTED_LOCATIONS = ["Lagos", "Abuja", "Ibadan", "Online"];

export const EventFilters: React.FC<EventFiltersProps> = ({
  locationValue,
  onLocationChange,
  onClearLocation,
  dateValue,
  onDateChange,
}) => {
  const dateInputRef = useRef<HTMLInputElement>(null);
  const [showSuggestions, setShowSuggestions] = useState(false);

  const normalizedDateInputValue =
    dateValue && dateValue !== "Select Date" && dateValue !== "All Dates"
      ? dateValue
      : "";

  const openDatePicker = () => {
    const el = dateInputRef.current;
    if (!el) return;
    el.focus();
    if (typeof (el as any).showPicker === "function") {
      try {
        (el as any).showPicker();
      } catch {
        // Fallback to native click behavior
      }
    }
  };

  return (
    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full lg:w-auto">
      {/* Location Input */}
      <div className="relative flex-1 sm:w-56">
        <MapPin className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
        <input
          type="text"
          value={locationValue}
          onFocus={() => setShowSuggestions(true)}
          onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
          onChange={(e) => onLocationChange(e.target.value)}
          placeholder="Type location (e.g. Ibadan)"
          className="w-full rounded-[4px] border border-neutral-800 bg-[#141416] py-2.5 pl-10 pr-8 text-xs font-medium text-white placeholder-neutral-500 outline-none transition-colors focus:border-red-500/50 focus:ring-1 focus:ring-red-500/30"
        />
        {locationValue && (
          <button
            type="button"
            onClick={() => {
              onClearLocation();
              onLocationChange("");
            }}
            aria-label="Clear location"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-neutral-400 hover:bg-neutral-800 hover:text-white transition-colors cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}

        {showSuggestions && !locationValue && (
          <div className="absolute left-0 right-0 top-full mt-1.5 z-40 flex flex-wrap gap-1.5 rounded-[4px] border border-neutral-800 bg-[#141416] p-2.5 shadow-xl">
            {SUGGESTED_LOCATIONS.map((city) => (
              <button
                key={city}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  onLocationChange(city);
                  setShowSuggestions(false);
                }}
                className="rounded-[3px] border border-neutral-800 bg-neutral-900 px-2.5 py-1 text-[11px] font-medium text-neutral-300 hover:border-neutral-700 hover:text-white transition-colors cursor-pointer"
              >
                {city}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Full-Area Clickable Date Input */}
      <div
        onClick={openDatePicker}
        className="relative flex-1 sm:w-48 flex items-center rounded-[4px] border border-neutral-800 bg-[#141416] px-3.5 py-2.5 text-xs font-medium text-white hover:border-red-500/40 focus-within:border-red-500/50 transition-colors cursor-pointer"
      >
        <Calendar className="pointer-events-none mr-2.5 h-4 w-4 shrink-0 text-rose-400" />
        <input
          ref={dateInputRef}
          type="date"
          value={normalizedDateInputValue}
          onChange={(e) =>
            onDateChange(e.target.value ? e.target.value : "Select Date")
          }
          className="w-full bg-transparent text-xs font-medium text-white outline-none cursor-pointer [color-scheme:dark]"
        />
        {normalizedDateInputValue && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDateChange("Select Date");
            }}
            aria-label="Clear date"
            className="ml-1.5 rounded-full p-1 text-neutral-400 hover:bg-neutral-800 hover:text-white transition-colors cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  );
};

export default EventFilters;