import { supabase } from "./supabase";

export type StreakStatus = {
  current_streak: number; longest_streak: number; last_active_date: string | null; today_done: boolean;
  lost_streak: number; recoverable: boolean; quota: number; bonus: boolean; used: number; remaining: number;
};

export async function fetchStreak(): Promise<StreakStatus | null> {
  const { data, error } = await supabase.rpc("get_streak_status");
  if (error) return null;
  return ((data as StreakStatus[]) ?? [])[0] ?? null;
}

/** Ngày hiện tại theo giờ Việt Nam, dạng YYYY-MM-DD */
export const vnToday = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" });
