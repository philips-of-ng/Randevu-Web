import React, { useMemo, useState } from "react";
import HostBadge from "@/components/ui/HostBadge";
import { Stars } from "@/components/ui/StarRating";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Check, Globe, Mail, Phone, Share2, UserCheck, UserPlus } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api-client";
import { normalizeRole } from "@/lib/auth-routing";
import Avatar from "@/components/ui/Avatar";
import SocialLinks from "@/components/ui/SocialLinks";
import PosterCard, { PosterSkeleton } from "@/features/discovery/components/ui/PosterCard";
import { useCatalog } from "@/features/discovery/hooks/useCatalog";
import MessageHostButton from "@/features/messages/components/MessageHostButton";
import { followHost, getHost, type HostProfile } from "../api";

/** Public page for an event host: who they are, how to reach them, and what's coming up. */
export const HostProfilePage: React.FC = () => {
  const { hostId = "" } = useParams<{ hostId: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { events: catalog, isLoading: catalogLoading } = useCatalog();
  const [shared, setShared] = useState(false);
  const [followError, setFollowError] = useState<string | null>(null);

  const { data: host, isLoading, error } = useQuery({
    queryKey: ["host", hostId],
    enabled: Boolean(hostId),
    retry: (n, err) => !(err instanceof ApiError && err.status === 404) && n < 2,
    queryFn: () => getHost(hostId),
  });

  // Until the API serves host profiles, build a basic one from the host's published events.
  const fallback = useMemo<HostProfile | null>(() => {
    if (host) return null;
    const theirs = catalog.filter((e) => e.host && (e.host.id === hostId || e.host.username === hostId));
    const h = theirs[0]?.host;
    if (!h) return null;
    return {
      id: h.id,
      username: h.username,
      displayName: h.displayName,
      fullName: h.displayName,
      avatarUrl: h.avatarUrl,
      bio: h.bio || "",
      contactEmail: null,
      contactPhone: null,
      website: null,
      socials: h.socials,
      followerCount: 0,
      isFollowing: false,
      upcomingEvents: theirs,
      pastEventsCount: 0,
      badgeLevel: (h as any).badgeLevel || "NONE",
      averageRating: null,
      reviewCount: 0,
    };
  }, [host, catalog, hostId]);

  const profile = host || fallback;
  const followSupported = Boolean(host);

  const toggleFollow = async () => {
    if (!profile) return;
    if (!user) {
      navigate("/login", { state: { from: location } });
      return;
    }
    const next = !profile.isFollowing;
    setFollowError(null);
    queryClient.setQueryData<HostProfile>(["host", hostId], (old) =>
      old ? { ...old, isFollowing: next, followerCount: Math.max(0, old.followerCount + (next ? 1 : -1)) } : old,
    );
    try {
      await followHost(profile.id, next);
      queryClient.invalidateQueries({ queryKey: ["following"] });
    } catch (err) {
      queryClient.setQueryData<HostProfile>(["host", hostId], (old) =>
        old ? { ...old, isFollowing: !next, followerCount: Math.max(0, old.followerCount + (next ? -1 : 1)) } : old,
      );
      setFollowError(err instanceof Error ? err.message : "That didn't save. Try again.");
    }
  };

  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: profile?.displayName, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setShared(true);
      setTimeout(() => setShared(false), 2000);
    } catch {
      /* dismissed */
    }
  };

  if (isLoading || (!host && catalogLoading)) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="flex items-center gap-6">
          <div className="h-28 w-28 animate-pulse rounded-full bg-neutral-900" />
          <div className="flex-1 space-y-3">
            <div className="h-10 w-2/3 animate-pulse bg-neutral-900" />
            <div className="h-4 w-1/3 animate-pulse bg-neutral-900" />
          </div>
        </div>
        <div className="mt-14 grid grid-cols-2 gap-5 md:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <PosterSkeleton key={i} />
          ))}
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-4 text-center">
        <p className="font-serif text-4xl text-white">Host not found</p>
        <p className="mt-2 text-sm text-neutral-400">
          {error instanceof ApiError && error.status !== 404 ? "Their page didn't load. Try again in a moment." : "This host may have changed their name or closed their account."}
        </p>
        <Link to="/events" className="mt-6 bg-white px-5 py-3 text-[13px] font-bold text-black transition hover:bg-[#E8202A] hover:text-white">
          Back to Discover
        </Link>
      </div>
    );
  }

  const isMe = user && String(user.id) === profile.id;
  const canFollow = followSupported && !isMe && (!user || normalizeRole(user.role) === "ATTENDEE");
  const contact = [
    profile.contactEmail && { icon: Mail, label: profile.contactEmail, href: `mailto:${profile.contactEmail}` },
    profile.contactPhone && { icon: Phone, label: profile.contactPhone, href: `tel:${profile.contactPhone.replace(/[^\d+]/g, "")}` },
    profile.website && { icon: Globe, label: profile.website.replace(/^https?:\/\//, "").replace(/\/$/, ""), href: profile.website },
  ].filter(Boolean) as Array<{ icon: typeof Mail; label: string; href: string }>;

  return (
    <div className="pb-20">
      <section className="relative isolate overflow-hidden border-b border-white/[0.06]">
        {profile.avatarUrl && (
          <img src={profile.avatarUrl} alt="" aria-hidden="true" className="absolute inset-0 -z-10 h-full w-full scale-125 object-cover opacity-25 blur-3xl saturate-150" />
        )}
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-[#0b0b0c]/30 to-[#0b0b0c]" />
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-col gap-6 sm:flex-row sm:items-end"
          >
            <Avatar name={profile.displayName} src={profile.avatarUrl} size={120} className="ring-4 ring-[#0b0b0c]" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#ff4d55]">Host</p>
                <HostBadge level={profile.badgeLevel} />
              </div>
              <h1 className="mt-2 break-words font-serif text-5xl leading-[0.95] text-white sm:text-6xl">{profile.displayName}</h1>
              {profile.reviewCount > 0 && profile.averageRating !== null && (
                <p className="mt-3 inline-flex items-center gap-2 text-[14px] text-neutral-300">
                  <Stars value={profile.averageRating} size={15} />
                  <span className="font-semibold tabular-nums text-white">{profile.averageRating.toFixed(1)}</span>
                  <span className="text-neutral-500">from {profile.reviewCount} {profile.reviewCount === 1 ? "review" : "reviews"}</span>
                </p>
              )}
              <p className="mt-2 text-[14px] text-neutral-400">
                {profile.username ? `@${profile.username}` : null}
                {followSupported && (
                  <>
                    {profile.username ? " · " : ""}
                    <span className="tabular-nums">{profile.followerCount}</span> {profile.followerCount === 1 ? "follower" : "followers"}
                  </>
                )}
                {profile.upcomingEvents.length > 0 && ` · ${profile.upcomingEvents.length} upcoming`}
              </p>
            </div>
          </motion.div>

          <div className="mt-8 flex flex-wrap gap-2">
            {canFollow && (
              <motion.button
                type="button"
                onClick={toggleFollow}
                whileTap={{ scale: 0.96 }}
                aria-pressed={profile.isFollowing}
                className={`inline-flex cursor-pointer items-center gap-2 px-5 py-2.5 text-[13px] font-bold transition ${
                  profile.isFollowing ? "border border-white/30 text-white hover:border-white" : "bg-[#E8202A] text-white hover:bg-[#ff2f39]"
                }`}
              >
                {profile.isFollowing ? <UserCheck className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
                {profile.isFollowing ? "Following" : "Follow"}
              </motion.button>
            )}
            <MessageHostButton hostId={profile.id} hostName={profile.displayName} />
            <button
              type="button"
              onClick={share}
              className="inline-flex cursor-pointer items-center gap-2 border border-white/15 px-4 py-2.5 text-[12px] font-semibold text-white transition hover:border-white"
            >
              {shared ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Share2 className="h-3.5 w-3.5" />}
              {shared ? "Link copied" : "Share"}
            </button>
            {isMe && (
              <Link to="/organizer/settings" className="inline-flex items-center gap-2 border border-white/15 px-4 py-2.5 text-[12px] font-semibold text-white transition hover:border-white">
                Edit your public profile
              </Link>
            )}
          </div>
          {followError && (
            <p role="alert" className="mt-3 text-[13px] text-[#ff4d55]">
              {followError}
            </p>
          )}
        </div>
      </section>

      <div className="mx-auto grid max-w-6xl gap-12 px-4 pt-12 sm:px-6 lg:grid-cols-[1fr_300px]">
        <section aria-labelledby="upcoming-heading">
          <h2 id="upcoming-heading" className="font-serif text-3xl text-white">
            Coming up
          </h2>
          {profile.upcomingEvents.length === 0 ? (
            <p className="mt-4 border border-dashed border-white/10 p-6 text-sm text-neutral-400">
              Nothing on sale right now.{canFollow && !profile.isFollowing ? " Follow to hear when they announce their next event." : ""}
            </p>
          ) : (
            <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-5 md:grid-cols-3">
              {profile.upcomingEvents.map((e) => (
                <PosterCard key={e.id} event={e} />
              ))}
            </div>
          )}
          {profile.pastEventsCount > 0 && (
            <p className="mt-8 text-[13px] text-neutral-500">
              {profile.pastEventsCount} past {profile.pastEventsCount === 1 ? "event" : "events"} hosted on Randévu.
            </p>
          )}
        </section>

        <aside className="space-y-8">
          {profile.bio && (
            <div>
              <h2 className="text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-500">About</h2>
              <p className="mt-3 whitespace-pre-line break-words text-[14px] leading-relaxed text-neutral-300">{profile.bio}</p>
            </div>
          )}
          {contact.length > 0 && (
            <div>
              <h2 className="text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-500">Contact</h2>
              <ul className="mt-3 space-y-2">
                {contact.map(({ icon: Icon, label, href }) => (
                  <li key={href}>
                    <a
                      href={href}
                      target={href.startsWith("http") ? "_blank" : undefined}
                      rel="noopener noreferrer nofollow"
                      className="flex items-center gap-2.5 text-[14px] text-white underline decoration-white/20 underline-offset-4 hover:decoration-[#E8202A]"
                    >
                      <Icon className="h-4 w-4 shrink-0 text-neutral-500" />
                      <span className="truncate">{label}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {profile.socials && (
            <div>
              <h2 className="text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-500">Follow along</h2>
              <SocialLinks socials={profile.socials} className="mt-3" />
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};

export default HostProfilePage;
