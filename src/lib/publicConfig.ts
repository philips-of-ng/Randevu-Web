import { useQuery } from "@tanstack/react-query";
import { apiClient } from "./api-client";

/** Features the API has switched on. Anything missing counts as off. */
export interface PublicConfig {
  appleWalletEnabled: boolean;
  smsEnabled: boolean;
  supportEmail?: string;
}

const OFF: PublicConfig = { appleWalletEnabled: false, smsEnabled: false };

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
        };
      } catch {
        return OFF;
      }
    },
  });
  return data || OFF;
}
