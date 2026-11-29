import { useQuery } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

const db = supabase as unknown as SupabaseClient;

export const MAX_SCHOOLS = 10;

export const DEGREE_LEVELS = [
  { value: "high_school", label: "High school" },
  { value: "certificate", label: "Certificate / bootcamp" },
  { value: "associate", label: "Associate" },
  { value: "bachelor", label: "Bachelor's" },
  { value: "master", label: "Master's" },
  { value: "professional", label: "Professional (JD, MD, PharmD…)" },
  { value: "doctorate", label: "Doctorate (PhD)" },
  { value: "other", label: "Other" },
] as const;

export const degreeLabel = (v?: string | null) =>
  v ? (DEGREE_LEVELS.find((d) => d.value === v)?.label ?? v).replace(/ \(.*\)$/, "") : null;

export type Education = {
  id?: string;
  school: string;
  degree_level: string | null;
  field_of_study: string | null;
  grad_year: number | null;
  is_current: boolean;
  position?: number;
};

/** Current studies first, then most recent graduation year. */
export const sortEducation = (rows: Education[]) =>
  [...rows].sort(
    (a, b) =>
      Number(b.is_current) - Number(a.is_current) ||
      (b.grad_year ?? 0) - (a.grad_year ?? 0) ||
      (a.position ?? 0) - (b.position ?? 0),
  );

export function useEducation(userId?: string, enabled = true) {
  return useQuery({
    queryKey: ["education", userId],
    enabled: !!userId && enabled,
    queryFn: async () => {
      const { data, error } = await db
        .from("professional_education")
        .select("id, school, degree_level, field_of_study, grad_year, is_current, position")
        .eq("user_id", userId);
      if (error) throw error;
      return sortEducation((data ?? []) as Education[]);
    },
  });
}

/** Replace a member's whole education list (max 10). */
export async function saveEducation(userId: string, rows: Education[]) {
  const clean = rows
    .map((r, i) => ({
      user_id: userId,
      school: r.school.trim(),
      degree_level: r.degree_level || null,
      field_of_study: r.field_of_study?.trim() || null,
      grad_year: r.grad_year || null,
      is_current: r.is_current,
      position: i,
    }))
    .filter((r) => r.school.length >= 2)
    .slice(0, MAX_SCHOOLS);
  const { error: delError } = await db.from("professional_education").delete().eq("user_id", userId);
  if (delError) throw delError;
  if (clean.length === 0) return;
  const { error } = await db.from("professional_education").insert(clean);
  if (error) throw error;
}

/** "Student · Portland State, class of 2027" — or null if not currently studying. */
export function studentLine(rows: Education[]) {
  const cur = rows.find((r) => r.is_current);
  if (!cur) return null;
  return `Student · ${cur.school}${cur.grad_year ? `, class of ${cur.grad_year}` : ""}`;
}
