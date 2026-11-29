import { useEffect } from "react";
import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { NocUserProfile } from "@/lib/nocAnalytics";

export const NOC_USER_DIRECTORY_KEY = ["noc-user-directory"] as const;

export async function fetchNocUserDirectory(): Promise<NocUserProfile[]> {
  const profiles: NocUserProfile[] = [];
  for (let start = 0; ; start += 1000) {
    const { data, error } = await supabase.from("profiles").select("user_id, display_name, email")
      .order("user_id").range(start, start + 999);
    if (error) throw error;
    profiles.push(...(data ?? []));
    if (!data || data.length < 1000) return profiles;
  }
}

const subscriptions = new WeakMap<QueryClient, { count: number; channel: ReturnType<typeof supabase.channel> }>();

export function useNocUserDirectory() {
  const qc = useQueryClient();
  const query = useQuery({ queryKey: NOC_USER_DIRECTORY_KEY, queryFn: fetchNocUserDirectory,
    staleTime: 30_000, refetchInterval: 30_000 });
  useEffect(() => {
    let subscription = subscriptions.get(qc);
    if (!subscription) {
      const channel = supabase.channel("noc-user-directory")
        .on("postgres_changes", { event: "*", schema: "public", table: "profiles" }, () => {
          void qc.invalidateQueries({ queryKey: NOC_USER_DIRECTORY_KEY });
        }).subscribe();
      subscription = { count: 0, channel };
      subscriptions.set(qc, subscription);
    }
    subscription.count++;
    return () => {
      const current = subscriptions.get(qc);
      if (!current) return;
      current.count--;
      if (current.count === 0) {
        void supabase.removeChannel(current.channel);
        subscriptions.delete(qc);
      }
    };
  }, [qc]);
  return query;
}