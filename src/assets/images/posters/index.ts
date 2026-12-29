import p01 from "./p01-confetti.webp";
import p02 from "./p02-hands-up.webp";
import p03 from "./p03-violet.webp";
import p04 from "./p04-friends.webp";
import p05 from "./p05-dancers.webp";
import p06 from "./p06-mono.webp";
import p07 from "./p07-lasers.webp";
import p08 from "./p08-sparklers.webp";
import p09 from "./p09-teal.webp";
import p10 from "./p10-stage.webp";
import p11 from "./p11-blue.webp";
import p12 from "./p12-cheering.webp";
import p13 from "./p13-pink.webp";
import p14 from "./p14-spotlights.webp";

/** Landing page poster row: 480×600 (4:5) WebP crops. Photographers are listed in ../CREDITS.md. */
export interface Poster {
  src: string;
  alt: string;
  /** A mood word for the ticket-stub tag, never an event name, date or price. */
  tag: string;
}

export const posters: Poster[] = [
  { src: p01, alt: "Crowd celebrating under confetti and coloured lights", tag: "Live" },
  { src: p02, alt: "People dancing with their hands up at a club", tag: "Tonight" },
  { src: p03, alt: "Dancing under violet light", tag: "Party" },
  { src: p04, alt: "Friends in sunglasses partying at a club", tag: "Night out" },
  { src: p05, alt: "People dancing at a packed party", tag: "Dance" },
  { src: p06, alt: "Black and white photo of friends dancing", tag: "Late" },
  { src: p07, alt: "Green lasers over a dancing crowd", tag: "Rave" },
  { src: p08, alt: "Sparklers held up over a party crowd", tag: "Tonight" },
  { src: p09, alt: "Concert crowd under teal light with hands in the air", tag: "Live" },
  { src: p10, alt: "Stage lights over a large concert crowd", tag: "Concert" },
  { src: p11, alt: "Crowd at a concert under blue stage lights", tag: "Music" },
  { src: p12, alt: "Excited crowd cheering at a concert", tag: "Party" },
  { src: p13, alt: "Pink lasers over a large crowd", tag: "Weekend" },
  { src: p14, alt: "Spotlights cutting through haze over a crowd", tag: "After dark" },
];

export default posters;
