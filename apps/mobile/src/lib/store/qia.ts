import {
  normalizeEntry,
  normalizeProject,
  type QiaEntry,
  type QiaProject,
} from "@umbil/shared";

import { getSupabase } from "../supabase";

export async function listQiaProjects(): Promise<QiaProject[]> {
  const {
    data: { user },
  } = await getSupabase().auth.getUser();
  if (!user) return [];

  const { data, error } = await getSupabase()
    .from("qia_projects")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error) {
    console.error(error);
    return [];
  }
  return (data ?? []).map((row) => normalizeProject(row as Record<string, unknown>));
}

export async function getQiaProject(id: string): Promise<{
  project: QiaProject | null;
  entries: QiaEntry[];
}> {
  const {
    data: { user },
  } = await getSupabase().auth.getUser();
  if (!user) return { project: null, entries: [] };

  const { data, error } = await getSupabase()
    .from("qia_projects")
    .select("*")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (error || !data) return { project: null, entries: [] };

  const { data: entryRows } = await getSupabase()
    .from("qia_entries")
    .select("*")
    .eq("project_id", id)
    .eq("user_id", user.id)
    .order("case_number", { ascending: true });

  return {
    project: normalizeProject(data as Record<string, unknown>),
    entries: (entryRows ?? []).map((row) => normalizeEntry(row as Record<string, unknown>)),
  };
}

export async function createQiaProject(input: {
  title: string;
  template_key: string;
  role_label: string | null;
  problem: string | null;
  smart_aim: string | null;
  metric_config: unknown;
  target_sample_size: number;
  intervention_details: unknown;
}) {
  const {
    data: { user },
  } = await getSupabase().auth.getUser();
  if (!user) return { data: null, error: { message: "Not signed in" } };

  const { data, error } = await getSupabase()
    .from("qia_projects")
    .insert({
      user_id: user.id,
      ...input,
      status: "planning",
      current_step: 1,
    })
    .select()
    .single();

  return { data: data ? normalizeProject(data as Record<string, unknown>) : null, error };
}

export async function updateQiaProject(id: string, patch: Record<string, unknown>) {
  const {
    data: { user },
  } = await getSupabase().auth.getUser();
  if (!user) return { error: { message: "Not signed in" } };

  const { error } = await getSupabase()
    .from("qia_projects")
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", user.id);

  return { error };
}

export async function deleteQiaProject(id: string) {
  const {
    data: { user },
  } = await getSupabase().auth.getUser();
  if (!user) return { error: { message: "Not signed in" } };

  const { error } = await getSupabase()
    .from("qia_projects")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);
  return { error };
}

export async function saveQiaEntry(input: {
  id?: string;
  project_id: string;
  cycle: "baseline" | "post";
  case_number: number;
  value_numeric: number;
  secondary_value: number | null;
  category_label: string | null;
  note: string | null;
}) {
  const {
    data: { user },
  } = await getSupabase().auth.getUser();
  if (!user) return { error: { message: "Not signed in" } };

  if (input.id) {
    const { error } = await getSupabase()
      .from("qia_entries")
      .update({
        value_numeric: input.value_numeric,
        secondary_value: input.secondary_value,
        category_label: input.category_label,
        note: input.note,
      })
      .eq("id", input.id)
      .eq("user_id", user.id);
    return { error };
  }

  const { error } = await getSupabase().from("qia_entries").insert({
    project_id: input.project_id,
    user_id: user.id,
    cycle: input.cycle,
    case_number: input.case_number,
    value_numeric: input.value_numeric,
    secondary_value: input.secondary_value,
    category_label: input.category_label,
    note: input.note,
  });
  return { error };
}

export async function deleteQiaEntry(id: string) {
  const {
    data: { user },
  } = await getSupabase().auth.getUser();
  if (!user) return { error: { message: "Not signed in" } };

  const { error } = await getSupabase()
    .from("qia_entries")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);
  return { error };
}
