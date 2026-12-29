import { useQuery } from "@tanstack/react-query";
import { apiClient } from "./api-client";
import { DEFAULT_PLATFORM_FEE_PERCENT } from "./fees";

/** Features the API has switched on. Anything missing counts as off. */
export interface PublicConfig {
  appleWalletEnabled: boolean;
  smsEnabled: boolean;
  supportEmail?: string;
  /** Percent added on top of ticket prices at checkout (the API's PLATFORM_FEE_PERCENT). */
  platformFeePercent: number;
}

const OFF: PublicConfig = { appleWalletEnabled: false, smsEnabled: false, platformFeePercent: DEFAULT_PLATFORM_FEE_PERCENT };

const readPercent = (value: unknown): number => {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) && n >= 0 && n <= 100 ? n : DEFAULT_PLATFORM_FEE_PERCENT;
};

export function usePublicConfig(): PublicConfig {
  const { data } = useQuery({
    queryKey: ["public-config"],
    staleTime: 30 * 60_000,
    retry: false,
    queryFn: async (): Promise<PublicConfig> => {
      try {
        const res = await apiClient.get("/config/public");
        const raw = res.data?.data || res.data || {};
        return {
          appleWalletEnabled: raw.appleWalletEnabled === true,
          smsEnabled: raw.smsEnabled === true,
          supportEmail: typeof raw.supportEmail === "string" && raw.supportEmail.includes("@") ? raw.supportEmail : undefined,
          platformFeePercent: readPercent(raw.platformFeePercent),
        };
      } catch {
        return OFF;
      }
    },
  });
  return data || OFF;
}
