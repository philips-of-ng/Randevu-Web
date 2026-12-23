export type EventStatus = "DRAFT" | "PUBLISHED" | "CANCELLED" | "LIVE" | string;
export type OrderStatus = "PENDING" | "PAID" | "FAILED" | "REFUNDED" | "CANCELLED" | string;
export type TicketStatus = "VALID" | "USED" | "CHECKED_IN" | "EXPIRED" | "CANCELLED" | string;

export interface ApiEnvelope<T> {
  data?: T;
  message?: string;
  status?: string;
  [key: string]: unknown;
}

export interface Paginated<T> {
  items: T[];
  total?: number;
  page?: number;
  pageSize?: number;
}

export interface AdminEvent {
  id: string;
  title: string;
  description?: string;
  eventType?: string;
  status?: EventStatus;
  startDate?: string;
  endDate?: string;
  city?: string;
  venue?: string;
  isVirtual?: boolean;
  organizerId?: string;
  organizerName?: string;
  bannerUrl?: string;
  flyerUrl?: string;
  tiers?: AdminTicketTier[];
  organizer?: { id?: string; fullName?: string; username?: string; email?: string };
  totalCapacity?: number;
  ticketsSold?: number;
  paidOrders?: number;
  grossRevenue?: number;
  [key: string]: unknown;
}

export interface AdminTicketTier {
  id?: string;
  name?: string;
  title?: string;
  price?: number;
  quantity?: number;
  totalCapacity?: number;
  availableCapacity?: number;
  sold?: number;
  ticketsSold?: number;
  [key: string]: unknown;
}

export interface AdminGuest {
  id?: string;
  name?: string;
  email?: string;
  ticketTier?: string;
  ticketCode?: string;
  checkedIn?: boolean;
  purchaseDate?: string;
  [key: string]: unknown;
}

export interface AdminOrder {
  id: string;
  status?: OrderStatus;
  totalAmount?: number;
  currency?: string;
  createdAt?: string;
  buyer?: { id?: string; name?: string; email?: string; [key: string]: unknown };
  event?: { id?: string; title?: string; [key: string]: unknown };
  lineItems?: Array<Record<string, unknown>>;
  user?: { id?: string; fullName?: string; email?: string };
  platformFee?: number;
  organizerShare?: number;
  paymentIntentId?: string | null;
  quantity?: number;
  items?: Array<{ tier?: string; quantity?: number }>;
  [key: string]: unknown;
}

export interface TicketInspectResult {
  valid?: boolean;
  status?: TicketStatus;
  ticketCode?: string;
  qrSignature?: string;
  eventId?: string;
  eventTitle?: string;
  attendeeName?: string;
  checkedInAt?: string | null;
  [key: string]: unknown;
}

export interface TicketVerifyResult extends TicketInspectResult {
  message?: string;
}

export interface TicketStats {
  eventId?: string;
  totalTickets?: number;
  checkedIn?: number;
  pending?: number;
  [key: string]: unknown;
}

export interface AnalyticsOverview {
  [key: string]: unknown;
}
export interface EventAnalytics {
  [key: string]: unknown;
}

export type KycStatus = "pending" | "approved" | "rejected";
export type VerificationState = "unverified" | "pending" | "verified";

export interface KycOrganizer {
  id: string;
  email?: string;
  fullName?: string | null;
  username?: string | null;
  isVerified?: VerificationState | string;
}

export interface KycDocument {
  id: string;
  organizerId: string;
  idType?: string;
  idNumber?: string;
  cloudinaryPublicId?: string;
  resourceType?: string;
  format?: string;
  fileName?: string;
  mimeType?: string;
  bytes?: number;
  status: KycStatus | string;
  uploadedAt?: string;
  createdAt?: string;
  updatedAt?: string;
  organizer?: KycOrganizer;
}

export interface KycListResult {
  items: KycDocument[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface KycDocumentUrl {
  id: string;
  url: string;
  expiresInSeconds?: number;
  mimeType?: string;
  fileName?: string;
}

export interface KycReviewResult {
  kyc: { id: string; organizerId: string; idType?: string; status: KycStatus | string; fileName?: string; mimeType?: string; createdAt?: string; updatedAt?: string };
  user?: Record<string, unknown>;
  isVerified?: VerificationState | string;
}
