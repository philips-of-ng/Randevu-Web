import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { Camera, ChevronLeft, ChevronRight, Eye, EyeOff, ImagePlus, MessageSquareReply, Trash2, X } from "lucide-react";
import Avatar from "@/components/ui/Avatar";
import { StarInput, Stars } from "@/components/ui/StarRating";
import { FormError, fieldInput, ghostButton, primaryButton } from "@/components/ui/Modal";
import { compressImage } from "@/lib/image";
import { imageUrl } from "@/lib/images";
import { useAuth } from "@/context/AuthContext";
import {
  addPhoto, deleteMyReview, getPhotos, getReviews, removePhoto, replyToReview, saveReview, setPhotoHidden,
  type EventPhoto, type Review,
} from "./api";

const errorText = (err: unknown) => (err instanceof Error && err.message ? err.message : "That didn't work. Try again.");
const when = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

/* ---------- Reviews ---------- */

const ReviewItem: React.FC<{ review: Review; eventId: string; isHost: boolean }> = ({ review, eventId, isHost }) => {
  const qc = useQueryClient();
  const [replying, setReplying] = useState(false);
  const [text, setText] = useState(review.hostReply || "");
  const reply = useMutation({
    mutationFn: () => replyToReview(eventId, review.id, text.trim()),
    onSuccess: () => { setReplying(false); qc.invalidateQueries({ queryKey: ["event-reviews", eventId] }); },
  });
  return (
    <li className="border-b border-white/[0.06] py-5 last:border-b-0">
      <div className="flex items-start gap-3">
        <Avatar name={review.author?.name || "Guest"} src={review.author?.avatarUrl} size={36} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="text-[14px] font-semibold text-white">{review.author?.name || "Guest"}</span>
            <Stars value={review.rating} size={13} />
            <span className="text-[12px] text-neutral-500">{when(review.createdAt)}</span>
          </div>
          {review.comment && <p className="mt-2 whitespace-pre-line text-[14px] leading-relaxed text-neutral-300">{review.comment}</p>}
          {review.hostReply && !replying && (
            <div className="mt-3 border-l-2 border-[#E8202A]/60 bg-white/[0.02] px-4 py-3">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-neutral-500">Host's reply</p>
              <p className="mt-1 whitespace-pre-line text-[13px] leading-relaxed text-neutral-300">{review.hostReply}</p>
            </div>
          )}
          {isHost && !replying && (
            <button type="button" onClick={() => setReplying(true)} className="mt-3 inline-flex cursor-pointer items-center gap-1.5 text-[12px] font-semibold text-neutral-400 hover:text-white">
              <MessageSquareReply className="h-3.5 w-3.5" /> {review.hostReply ? "Edit your reply" : "Reply"}
            </button>
          )}
          {isHost && replying && (
            <div className="mt-3">
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={3}
                maxLength={1000}
                placeholder="Thank them, or answer their point. Everyone can read this."
                className={fieldInput}
                aria-label="Your reply"
              />
              <div className="mt-2 flex gap-2">
                <button type="button" className={primaryButton} disabled={reply.isPending} onClick={() => reply.mutate()}>
                  {reply.isPending ? "Saving…" : text.trim() ? "Post reply" : "Remove reply"}
                </button>
                <button type="button" className={ghostButton} onClick={() => { setReplying(false); setText(review.hostReply || ""); }}>Cancel</button>
              </div>
              <FormError text={reply.error ? errorText(reply.error) : null} />
            </div>
          )}
        </div>
      </div>
    </li>
  );
};

const ReviewForm: React.FC<{ eventId: string; mine: Review | null; onDone: () => void }> = ({ eventId, mine, onDone }) => {
  const qc = useQueryClient();
  const [rating, setRating] = useState(mine?.rating || 0);
  const [comment, setComment] = useState(mine?.comment || "");
  const save = useMutation({
    mutationFn: () => saveReview(eventId, { rating, comment: comment.trim() || null }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["event-reviews", eventId] }); onDone(); },
  });
  const remove = useMutation({
    mutationFn: () => deleteMyReview(eventId),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["event-reviews", eventId] }); onDone(); },
  });
  return (
    <form
      onSubmit={(e) => { e.preventDefault(); if (rating) save.mutate(); }}
      className="border border-white/10 bg-white/[0.02] p-5"
    >
      <p className="text-[13px] font-semibold text-white">{mine ? "Edit your review" : "How was it?"}</p>
      <div className="mt-3"><StarInput value={rating} onChange={setRating} disabled={save.isPending} /></div>
      <textarea
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        rows={3}
        maxLength={1000}
        placeholder="The music, the crowd, the door… anything the next guest should know (optional)"
        className={`${fieldInput} mt-4`}
        aria-label="Your review"
      />
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="submit" className={primaryButton} disabled={!rating || save.isPending}>{save.isPending ? "Saving…" : mine ? "Save changes" : "Post review"}</button>
        {mine && (
          <button type="button" className={ghostButton} disabled={remove.isPending} onClick={() => remove.mutate()}>
            <Trash2 className="h-4 w-4" /> Delete
          </button>
        )}
        <span className="ml-auto text-[11px] text-neutral-500">{comment.length}/1000</span>
      </div>
      <FormError text={save.error ? errorText(save.error) : remove.error ? errorText(remove.error) : null} />
    </form>
  );
};

const Reviews: React.FC<{ eventId: string; started: boolean }> = ({ eventId, started }) => {
  const { user } = useAuth();
  const [editing, setEditing] = useState(false);
  const query = useInfiniteQuery({
    queryKey: ["event-reviews", eventId, user?.id ?? "guest"],
    queryFn: ({ pageParam }) => getReviews(eventId, pageParam),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.pagination.page < last.pagination.totalPages ? last.pagination.page + 1 : undefined),
  });
  const first = query.data?.pages[0];
  if (!first) return null;
  const reviews = query.data!.pages.flatMap((p) => p.reviews);
  const { summary } = first;
  if (!started && summary.reviewCount === 0) return null;

  return (
    <section aria-labelledby="reviews-heading" id="reviews" className="mt-14 scroll-mt-24">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h2 id="reviews-heading" className="font-serif text-3xl text-white">Reviews</h2>
        {summary.reviewCount > 0 && summary.averageRating !== null && (
          <p className="flex items-center gap-2 text-[14px] text-neutral-300">
            <Stars value={summary.averageRating} size={16} />
            <span className="font-semibold tabular-nums text-white">{summary.averageRating.toFixed(1)}</span>
            <span className="text-neutral-500">· {summary.reviewCount} {summary.reviewCount === 1 ? "review" : "reviews"}</span>
          </p>
        )}
      </div>

      {summary.reviewCount > 0 && (
        <div className="mt-5 grid max-w-sm gap-1.5" aria-hidden="true">
          {[5, 4, 3, 2, 1].map((n) => {
            const count = summary.counts[String(n)] || 0;
            const pct = summary.reviewCount ? Math.round((count / summary.reviewCount) * 100) : 0;
            return (
              <div key={n} className="grid grid-cols-[1.5rem_1fr_2.5rem] items-center gap-2 text-[11px] text-neutral-500">
                <span className="tabular-nums">{n}★</span>
                <span className="h-1.5 overflow-hidden bg-white/10"><span className="block h-full bg-amber-300" style={{ width: `${pct}%` }} /></span>
                <span className="text-right tabular-nums">{count}</span>
              </div>
            );
          })}
        </div>
      )}

      <div className="mt-6">
        {first.canReview && (!first.myReview || editing) ? (
          <ReviewForm eventId={eventId} mine={first.myReview} onDone={() => setEditing(false)} />
        ) : first.myReview ? (
          <p className="text-[13px] text-neutral-400">
            Thanks for your review.{" "}
            <button type="button" onClick={() => setEditing(true)} className="cursor-pointer font-semibold text-white underline decoration-white/30 underline-offset-4">Edit it</button>
          </p>
        ) : first.reviewBlockedReason === "signin" && started ? (
          <p className="text-[13px] text-neutral-400">
            Went to this event? <Link to="/login" className="font-semibold text-white underline decoration-white/30 underline-offset-4">Sign in</Link> to leave a review.
          </p>
        ) : null}
      </div>

      {reviews.length > 0 ? (
        <ul className="mt-4">
          {reviews.map((r) => <ReviewItem key={r.id} review={r} eventId={eventId} isHost={first.isHost} />)}
        </ul>
      ) : (
        <p className="mt-4 text-[14px] text-neutral-500">No reviews yet.</p>
      )}
      {query.hasNextPage && (
        <button type="button" onClick={() => query.fetchNextPage()} disabled={query.isFetchingNextPage} className={`${ghostButton} mt-4`}>
          {query.isFetchingNextPage ? "Loading…" : "More reviews"}
        </button>
      )}
    </section>
  );
};

/* ---------- Photos ---------- */

const Photos: React.FC<{ eventId: string; started: boolean }> = ({ eventId, started }) => {
  const { user } = useAuth();
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(0);
  const key = ["event-photos", eventId, user?.id ?? "guest"];
  const { data } = useQuery({ queryKey: key, queryFn: () => getPhotos(eventId) });

  const toggle = useMutation({
    mutationFn: (p: EventPhoto) => setPhotoHidden(eventId, p.id, !p.hidden),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["event-photos", eventId] }),
  });
  const remove = useMutation({
    mutationFn: (p: EventPhoto) => removePhoto(eventId, p.id),
    onSuccess: () => { setOpen(null); qc.invalidateQueries({ queryKey: ["event-photos", eventId] }); },
  });

  if (!data) return null;
  const photos = data.photos;
  if (photos.length === 0 && !data.canUpload && !started) return null;

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploadError(null);
    const list = [...files].slice(0, 10);
    setUploading(list.length);
    for (const file of list) {
      try {
        const { dataUrl } = await compressImage(file, { maxEdge: 2000, maxChars: 7_000_000 });
        await addPhoto(eventId, dataUrl);
      } catch (err) {
        setUploadError(errorText(err));
      } finally {
        setUploading((n) => n - 1);
      }
    }
    if (fileRef.current) fileRef.current.value = "";
    qc.invalidateQueries({ queryKey: ["event-photos", eventId] });
  };

  const current = open !== null ? photos[open] : null;
  const canDelete = (p: EventPhoto) => Boolean(user?.id && p.uploader?.id === String(user.id));

  return (
    <section aria-labelledby="photos-heading" id="photos" className="mt-14 scroll-mt-24">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="photos-heading" className="font-serif text-3xl text-white">Photos</h2>
          <p className="mt-1 text-[13px] text-neutral-500">
            {data.total > 0 ? `${data.total} from the night` : started ? "Be the first to share one." : "The host can add photos here."}
          </p>
        </div>
        {data.canUpload && (
          <>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" onChange={(e) => upload(e.target.files)} />
            <button type="button" className={ghostButton} onClick={() => fileRef.current?.click()} disabled={uploading > 0}>
              {uploading > 0 ? <Camera className="h-4 w-4 animate-pulse" /> : <ImagePlus className="h-4 w-4" />}
              {uploading > 0 ? `Uploading ${uploading}…` : "Add photos"}
            </button>
          </>
        )}
      </div>
      <FormError text={uploadError} />
      {photos.length > 0 && (
        <ul className="mt-5 grid grid-cols-3 gap-1.5 sm:grid-cols-4">
          {photos.map((p, i) => (
            <li key={p.id} className="relative aspect-square overflow-hidden bg-white/[0.04]">
              <button type="button" onClick={() => setOpen(i)} className="group block h-full w-full cursor-zoom-in" aria-label={`Open photo${p.uploader ? ` by ${p.uploader.name}` : ""}`}>
                <img src={imageUrl(p.url, 480, { crop: "fill", aspect: 1 })} alt={p.caption || ""} loading="lazy" className={`h-full w-full object-cover transition duration-500 group-hover:scale-105 ${p.hidden ? "opacity-30" : ""}`} />
              </button>
              {p.hidden && <span className="pointer-events-none absolute left-1.5 top-1.5 bg-black/80 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-neutral-300">Hidden</span>}
            </li>
          ))}
        </ul>
      )}

      <AnimatePresence>
        {current && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Photo"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[70] flex flex-col bg-black/95 backdrop-blur-md"
            onKeyDown={(e) => {
              if (e.key === "Escape") setOpen(null);
              if (e.key === "ArrowRight") setOpen((i) => (i === null ? i : Math.min(photos.length - 1, i + 1)));
              if (e.key === "ArrowLeft") setOpen((i) => (i === null ? i : Math.max(0, i - 1)));
            }}
            tabIndex={-1}
            ref={(el) => el?.focus()}
          >
            <div className="flex items-center justify-between gap-3 p-4 text-[13px] text-neutral-300">
              <span className="min-w-0 truncate">{current.uploader ? `${current.uploader.name} · ` : ""}{when(current.createdAt)}</span>
              <div className="flex items-center gap-1">
                {data.isHost && (
                  <button type="button" onClick={() => toggle.mutate(current)} className="inline-flex cursor-pointer items-center gap-1.5 px-3 py-2 hover:text-white">
                    {current.hidden ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />} {current.hidden ? "Show" : "Hide"}
                  </button>
                )}
                {canDelete(current) && (
                  <button type="button" onClick={() => remove.mutate(current)} className="inline-flex cursor-pointer items-center gap-1.5 px-3 py-2 text-[#ff4d55] hover:text-white">
                    <Trash2 className="h-4 w-4" /> Delete
                  </button>
                )}
                <button type="button" aria-label="Close" onClick={() => setOpen(null)} className="cursor-pointer p-2 hover:text-white"><X className="h-5 w-5" /></button>
              </div>
            </div>
            <div className="relative flex min-h-0 flex-1 items-center justify-center px-4 pb-6">
              <img src={imageUrl(current.url, 1600, { crop: "limit" })} alt={current.caption || ""} className="max-h-full max-w-full object-contain" />
              {open! > 0 && (
                <button type="button" aria-label="Previous photo" onClick={() => setOpen(open! - 1)} className="absolute left-3 top-1/2 flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20">
                  <ChevronLeft className="h-5 w-5" />
                </button>
              )}
              {open! < photos.length - 1 && (
                <button type="button" aria-label="Next photo" onClick={() => setOpen(open! + 1)} className="absolute right-3 top-1/2 flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20">
                  <ChevronRight className="h-5 w-5" />
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
};

/** Photos and reviews under an event. Both stay out of the way until the event has started or has content. */
export const EventCommunity: React.FC<{ eventId: string; startDate?: string | null }> = ({ eventId, startDate }) => {
  const started = Boolean(startDate && new Date(startDate).getTime() <= Date.now());
  // A link to #reviews or #photos (say, from a notification) lands on that section once it's drawn.
  useEffect(() => {
    const hash = window.location.hash.slice(1);
    if (hash !== "reviews" && hash !== "photos") return;
    const t = window.setTimeout(() => document.getElementById(hash)?.scrollIntoView({ behavior: "smooth", block: "start" }), 600);
    return () => window.clearTimeout(t);
  }, [eventId]);
  return (
    <>
      <Photos eventId={eventId} started={started} />
      <Reviews eventId={eventId} started={started} />
    </>
  );
};

export default EventCommunity;
