import { apiClient } from "@/lib/api-client";
import { normalizeBackendEvent } from "@/features/discovery/utils/normalizeEvent";
import type { PublicEvent } from "@/features/discovery/utils/publicEvents";

export interface HostProfile {
  id: string;
  username: string | null;
  displayName: string;
  fullName: string;
  avatarUrl: string | null;
  bio: string;
  contactEmail: string | null;
  contactPhone: string | null;
  website: string | null;
  socials: Record<string, string | null> | null;
  followerCount: number;
  isFollowing: boolean;
  upcomingEvents: PublicEvent[];
  pastEventsCount: number;
  joinedAt?: string;
  /** Trust badge: NONE, VERIFIED, TRUSTED or TOP. */
  badgeLevel: string;
  averageRating: number | null;
  reviewCount: number;
}

export interface MemberProfile {
  username: string;
  fullName: string;
  avatarUrl: string | null;
  bio: string;
  socials: Record<string, string | null> | null;
}

const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);

export function normalizeHost(raw: any): HostProfile {
  const h = raw?.data ?? raw ?? {};
  return {
    id: String(h.id || ""),
    username: str(h.username),
    displayName: str(h.displayName) || str(h.businessName) || str(h.fullName) || str(h.username) || "Host",
    fullName: str(h.fullName) || "",
    avatarUrl: str(h.avatarUrl),
    bio: str(h.bio) || "",
    contactEmail: str(h.contactEmail),
    contactPhone: str(h.contactPhone),
    website: str(h.website),
    socials: h.socials && typeof h.socials === "object" ? h.socials : null,
    followerCount: Number(h.followerCount) || 0,
    isFollowing: Boolean(h.isFollowing),
    upcomingEvents: (Array.isArray(h.upcomingEvents) ? h.upcomingEvents : []).map(normalizeBackendEvent),
    pastEventsCount: Number(h.pastEventsCount) || 0,
    joinedAt: h.createdAt || h.joinedAt,
    badgeLevel: typeof h.badgeLevel === "string" ? h.badgeLevel : h.badge?.level || "NONE",
    averageRating: typeof h.averageRating === "number" ? h.averageRating : null,
    reviewCount: Number(h.reviewCount) || 0,
  };
}

export async function getHost(idOrUsername: string): Promise<HostProfile> {
  const res = await apiClient.get(`/hosts/${encodeURIComponent(idOrUsername)}`);
  return normalizeHost(res.data);
}

export async function followHost(hostId: string, follow: boolean): Promise<void> {
  if (follow) await apiClient.post(`/hosts/${encodeURIComponent(hostId)}/follow`);
  else await apiClient.delete(`/hosts/${encodeURIComponent(hostId)}/follow`);
}

export async function getMember(username: string): Promise<MemberProfile> {
  const res = await apiClient.get(`/users/${encodeURIComponent(username)}`);
  const u = res.data?.data ?? res.data ?? {};
  return {
    username: str(u.username) || username,
    fullName: str(u.fullName) || str(u.username) || username,
    avatarUrl: str(u.avatarUrl),
    bio: str(u.bio) || "",
    socials: u.socials && typeof u.socials === "object" ? u.socials : null,
  };
}

/** Hosts this person follows. */
export async function getFollowing(): Promise<Array<{ id: string; username: string | null; displayName: string; avatarUrl: string | null }>> {
  const res = await apiClient.get("/me/following");
  const rows = res.data?.data ?? res.data ?? [];
  return (Array.isArray(rows) ? rows : []).map((h: any) => {
    const n = normalizeHost(h);
    return { id: n.id, username: n.username, displayName: n.displayName, avatarUrl: n.avatarUrl };
  });
}
