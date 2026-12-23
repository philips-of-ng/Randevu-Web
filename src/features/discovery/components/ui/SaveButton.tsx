import React from "react";
import { Heart } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useSavedEvents } from "../../lib/saved";
import type { PublicEvent } from "../../utils/publicEvents";

/**
 * Heart toggle for saving an event. "overlay" sits on a poster, "outline"
 * matches the action buttons on the event page, "plain" is a bare icon for lists.
 */
export const SaveButton: React.FC<{
  event: PublicEvent;
  variant?: "overlay" | "outline" | "plain";
  large?: boolean;
  className?: string;
}> = ({ event, variant = "overlay", large = false, className = "" }) => {
  const { user } = useAuth();
  const { isSaved, toggle } = useSavedEvents(user?.id ? String(user.id) : undefined);
  const saved = isSaved(event.id);

  const onClick = (e: React.MouseEvent) => {
    // Posters are links; saving shouldn't open the event.
    e.preventDefault();
    e.stopPropagation();
    toggle(event);
  };

  if (variant === "outline") {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={saved}
        className={`inline-flex cursor-pointer items-center gap-2 border font-semibold transition ${
          large ? "px-5 py-3.5 text-[13px]" : "px-4 py-2.5 text-[12px]"
        } ${
          saved ? "border-[#E8202A] text-white" : "border-white/15 text-white hover:border-white"
        } ${className}`}
      >
        <Heart className={`h-3.5 w-3.5 ${saved ? "fill-[#E8202A] text-[#E8202A]" : ""}`} />
        {saved ? "Saved" : "Save"}
      </button>
    );
  }

  const label = saved ? `Remove ${event.title} from saved` : `Save ${event.title}`;

  if (variant === "plain") {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={saved}
        aria-label={label}
        className={`flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center text-neutral-500 transition hover:text-white ${className}`}
      >
        <Heart className={`h-4 w-4 ${saved ? "fill-[#E8202A] text-[#E8202A]" : ""}`} />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={saved}
      aria-label={label}
      className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-black/60 text-white backdrop-blur transition hover:bg-black/80 ${className}`}
    >
      <Heart className={`h-4 w-4 transition ${saved ? "scale-110 fill-[#E8202A] text-[#E8202A]" : ""}`} />
    </button>
  );
};

export default SaveButton;
