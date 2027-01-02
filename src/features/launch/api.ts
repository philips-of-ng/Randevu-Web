import { apiClient } from "@/lib/api-client";

const data = <T,>(res: any): T => (res?.data?.data ?? res?.data) as T;

/* ---------- Ticket transfers ---------- */

export type TransferBody = { email: string; fullName?: string; message?: string };
export type TransferResult = { ticketId: string; eventId: string; to: string };

export const transferTicket = async (ticketId: string, body: TransferBody) =>
  data<TransferResult>(await apiClient.post(`/tickets/${ticketId}/transfer`, body));

export const transferTicketWithLink = async (token: string, ticketId: string, body: TransferBody) =>
  data<TransferResult>(await apiClient.post(`/orders/access/${encodeURIComponent(token)}/tickets/${ticketId}/transfer`, body));

/* ---------- Reviews and photos ---------- */

export type Person = { id: string; name: string; username: string | null; avatarUrl: string | null };
export type Review = {
  id: string; rating: number; comment: string | null; hostReply: string | null; hostRepliedAt: string | null;
  createdAt: string; updatedAt: string; author: Person | null;
};
export type ReviewList = {
  reviews: Review[];
  summary: { averageRating: number | null; reviewCount: number; counts: Record<string, number> };
  myReview: Review | null;
  canReview: boolean;
  reviewBlockedReason: "signin" | "host" | "not_started" | "no_ticket" | null;
  isHost: boolean;
  pagination: { page: number; totalPages: number; total: number };
};
export type EventPhoto = { id: string; url: string; caption: string | null; createdAt: string; uploader: Person | null; hidden: boolean };
export type PhotoList = { photos: EventPhoto[]; hasMore: boolean; canUpload: boolean; isHost: boolean; total: number };

export const getReviews = async (eventId: string, page = 1) => data<ReviewList>(await apiClient.get(`/events/${eventId}/reviews`, { params: { page, limit: 6 } }));
export const saveReview = async (eventId: string, body: { rating: number; comment?: string | null }) =>
  data<Review>(await apiClient.post(`/events/${eventId}/reviews`, body));
export const deleteMyReview = async (eventId: string) => data(await apiClient.delete(`/events/${eventId}/reviews/mine`));
export const replyToReview = async (eventId: string, reviewId: string, text: string) =>
  data<Review>(await apiClient.post(`/events/${eventId}/reviews/${reviewId}/reply`, { text }));

export const getPhotos = async (eventId: string, before?: string) =>
  data<PhotoList>(await apiClient.get(`/events/${eventId}/photos`, { params: { limit: 24, ...(before ? { before } : {}) } }));
export const addPhoto = async (eventId: string, image: string, caption?: string) =>
  data<EventPhoto>(await apiClient.post(`/events/${eventId}/photos`, { image, caption: caption || undefined }));
export const removePhoto = async (eventId: string, photoId: string) => data(await apiClient.delete(`/events/${eventId}/photos/${photoId}`));
export const setPhotoHidden = async (eventId: string, photoId: string, hidden: boolean) =>
  data(await apiClient.patch(`/events/${eventId}/photos/${photoId}`, { hidden }));

/* ---------- Host messages ---------- */

export type Audience = "guests" | "checked_in" | "not_checked_in" | "followers";
export type AudienceSize = { recipients: number; email: number; sms: number; smsAvailable: boolean; emailAvailable: boolean };
export type Broadcast = {
  id: string; audience: Audience; subject: string; body: string; channels: string[]; recipients: number;
  emailed: number; texted: number; event: { id: string; title: string } | null; createdAt: string;
};

export const getAudienceSize = async (audience: Audience, eventId?: string) =>
  data<AudienceSize>(await apiClient.get("/organizer/broadcasts/audience", { params: { audience, ...(eventId ? { eventId } : {}) } }));
export const sendBroadcast = async (body: { audience: Audience; eventId?: string; subject: string; body: string; email: boolean; sms: boolean }) =>
  data<{ id: string; recipients: number; channels: string[] }>(await apiClient.post("/organizer/broadcasts", body));
export const listBroadcasts = async (eventId?: string) =>
  data<Broadcast[]>(await apiClient.get("/organizer/broadcasts", { params: eventId ? { eventId } : {} }));

/* ---------- Door sales ---------- */

export type DoorSale = {
  orderId: string; status: "PENDING" | "PAID" | "CANCELLED" | "EXPIRED"; totalAmount: number; currency: string;
  checkoutUrl: string | null; buyer: { fullName: string; email: string } | null;
  items: Array<{ tier: string; quantity: number; unitPrice: number }>; tickets: number; soldBy: string | null; createdAt: string;
};
export type DoorSaleStart = {
  orderId: string; status: "PENDING" | "PAID"; requiresPayment: boolean; checkoutUrl: string | null;
  totalAmount: number; platformFee: number; ticketSubtotal: number; currency: string; expiresAt: string | null;
};

export const startDoorSale = async (eventId: string, body: { items: Array<{ ticketTierId: string; quantity: number }>; buyer: { fullName: string; email: string; phoneNumber?: string } }) =>
  data<DoorSaleStart>(await apiClient.post(`/door/events/${eventId}/sales`, body));
export const getDoorSale = async (orderId: string) => data<DoorSale>(await apiClient.get(`/door/sales/${orderId}`));
export const cancelDoorSale = async (orderId: string) => data(await apiClient.delete(`/door/sales/${orderId}`));
export const listDoorSales = async (eventId: string) =>
  data<{ sales: DoorSale[]; totals: { paidSales: number; tickets: number; collected: number; ticketRevenue: number } }>(await apiClient.get(`/door/events/${eventId}/sales`));

/* ---------- Early bird prices ---------- */

export type PricePhaseInput = { label: string; price: number | string; endsAt?: string | null; endsAfterSold?: number | null };
export const setPricePhases = async (eventId: string, tierId: string, pricePhases: PricePhaseInput[]) =>
  data<any>(await apiClient.put(`/events/${eventId}/tiers/${tierId}/price-phases`, { pricePhases }));

/* ---------- Refundable tickets ---------- */

export type RefundResult = { ticketId: string; status: "REFUNDED"; refundAmount: number };

export const refundTicket = async (ticketId: string) => data<RefundResult>(await apiClient.post(`/tickets/${ticketId}/refund`));

export const refundTicketWithLink = async (token: string, ticketId: string) =>
  data<RefundResult>(await apiClient.post(`/orders/access/${encodeURIComponent(token)}/tickets/${ticketId}/refund`));

/* ---------- Updates from a host to past buyers ---------- */

export type PastBuyers = { subscribers: number; emailAvailable: boolean };

export const getPastBuyers = async () => data<PastBuyers>(await apiClient.get("/organizer/past-buyers"));

export const sendToPastBuyers = async (eventId: string) =>
  data<{ recipients: number; sending: boolean }>(await apiClient.post(`/organizer/events/${eventId}/past-buyers`, {}));

export const readUnsubscribe = async (token: string) =>
  data<{ hostName: string; unsubscribed: boolean }>(await apiClient.get("/updates/unsubscribe", { params: { token } }));

export const confirmUnsubscribe = async (token: string) => data<{ hostName: string }>(await apiClient.post("/updates/unsubscribe", { token }));
