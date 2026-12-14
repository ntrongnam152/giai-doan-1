import { supabase } from "./supabase";

export type Word = {
  id: string; word: string; ipa: string | null; audio_url: string | null; pos: string | null;
  meaning_vi: string; definition_en: string | null; example_en: string | null; example_vi: string | null;
  synonyms: string[]; antonyms: string[]; collocations: string[]; phrasal_verbs: string[];
  level: "A2" | "B1" | "B2" | "C1"; topic_id: string | null; importance: number;
  is_favorite: boolean; is_learned: boolean; wrong_count: number; total_count: number;
};
export type Topic = { id: string; slug: string; name_vi: string; name_en: string };
export type WordList = { id: string; name: string };
export type Filters = { q: string; level: string; topic: string; pos: string; importance: string; status: string; list: string };

export const emptyFilters: Filters = { q: "", level: "", topic: "", pos: "", importance: "", status: "all", list: "" };
export const POS = ["noun", "verb", "adjective", "adverb", "preposition", "conjunction", "pronoun", "determiner", "interjection", "phrase"];
export const POS_VI: Record<string, string> = {
  noun: "Danh từ", verb: "Động từ", adjective: "Tính từ", adverb: "Trạng từ", preposition: "Giới từ",
  conjunction: "Liên từ", pronoun: "Đại từ", determiner: "Hạn định từ", interjection: "Thán từ", phrase: "Cụm từ",
};
export const IMPORTANCE_VI: Record<number, string> = { 3: "Rất hay gặp trong thi", 2: "Thường gặp", 1: "Mở rộng" };

export const PAGE = 30;

export async function searchWords(f: Filters, offset: number) {
  const { data, error } = await supabase.rpc("search_vocabulary", {
    p_q: f.q.trim() || null, p_level: f.level || null, p_topic: f.topic || null, p_pos: f.pos || null,
    p_importance: f.importance ? Number(f.importance) : null, p_status: f.status, p_list: f.list || null,
    p_limit: PAGE, p_offset: offset,
  });
  if (error) throw error;
  return (data ?? []) as Word[];
}

export function speak(w: { word: string; audio_url: string | null }) {
  if (w.audio_url) { new Audio(w.audio_url).play().catch(() => {}); return; }
  if (!("speechSynthesis" in window)) return;
  const u = new SpeechSynthesisUtterance(w.word);
  u.lang = "en-US"; u.rate = 0.9;
  speechSynthesis.cancel(); speechSynthesis.speak(u);
}

export async function setLearned(userId: string, id: string, learned: boolean) {
  if (learned) {
    await supabase.from("user_progress").upsert({ user_id: userId, item_type: "vocab", item_id: id, status: "learned", updated_at: new Date().toISOString() });
    await supabase.from("study_sessions").insert({ user_id: userId, activity: "vocab_learned", ref_id: id });
  } else {
    await supabase.from("user_progress").delete().eq("user_id", userId).eq("item_type", "vocab").eq("item_id", id);
  }
}
export async function setFavorite(userId: string, id: string, fav: boolean) {
  if (fav) await supabase.from("user_favorites").upsert({ user_id: userId, vocab_id: id });
  else await supabase.from("user_favorites").delete().eq("user_id", userId).eq("vocab_id", id);
}
