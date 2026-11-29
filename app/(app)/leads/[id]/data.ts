import { createClient } from "@/lib/supabase/server";
import type { MalaysianState, LeadSource } from "@/lib/lead-constants";
import type { CurrentProfile } from "@/lib/profile-types";

export type LeadDetail = {
  id: string;
  lead_no: number;
  full_name: string;
  phone: string;
  email: string | null;
  address: string | null;
  state: MalaysianState | null;
  postcode: string | null;
  agent_remark: string | null;
  date_of_birth: string | null;
  occupation: string | null;
  occupation_class: string | null;
  gender: "male" | "female" | null;
  is_smoker: boolean | null;
  lead_source: LeadSource | null;
  interest: string | null;
  budget_indicated: string | null;
  best_time_to_reach: string | null;
  status: string;
  pipeline_stage: string;
  agent_id: string | null;
  created_at: string;
  /** Business date the sale closed. Null until the lead is won. */
  closed_on: string | null;
  parent_lead_id: string | null;
  relationship: string | null;
  // Collected through the lead form links (or entered by the agent).
  marital_status: string | null;
  id_no: string | null;
  nationality: string | null;
  race: string | null;
  religion: string | null;
  city: string | null;
  employment_sector: string | null;
  employment_sector_other: string | null;
  employer_name: string | null;
  employer_address: string | null;
  income_range: string | null;
  height_cm: number | null;
  weight_kg: number | null;
  has_medical_condition: boolean | null;
  medical_condition_details: string | null;
  correspondence_same: boolean | null;
  correspondence_address: string | null;
  correspondence_city: string | null;
  correspondence_postcode: string | null;
  correspondence_state: string | null;
  bank_name: string | null;
  bank_account_no: string | null;
  payment_frequency: string | null;
  payment_method: string | null;
  profiles: { full_name: string; units: { name: string } | null } | null;
  // "Leader Assigned" -- absent until the lead-batches migration has run.
  assigned_by?: string | null;
  assigned_at?: string | null;
  assigned_by_profile?: { full_name: string } | null;
};

// One line of the family box: enough to recognise the person and open them.
export type RelativeRow = {
  id: string;
  lead_no: number;
  full_name: string;
  phone: string;
  relationship: string | null;
  status: string;
  pipeline_stage: string;
};

export type ActivityRow = {
  id: string;
  activity_type: string;
  content: string | null;
  created_at: string;
  profiles: { full_name: string } | null;
};

export type QuotationPlanRow = {
  sort_order: number;
  plan_label: string;
  monthly_contribution: number | null;
  annual_contribution: number | null;
};

export type QuotationRow = {
  id: string;
  product: string;
  language: string | null;
  status: string;
  created_at: string;
  // A resave overwrites the same quotation (capture-quotation upserts by
  // lead+product+tool) rather than creating a new row, so this -- not
  // created_at -- is "when was this last touched", which is also what
  // quotationForActivity matches a timeline entry against.
  updated_at: string;
  // Only the marker is read here -- a customizer-authored quotation is the
  // one that can be reopened for editing. The full payload stays server-side
  // until the tool asks for it via /api/quotations/[id].
  raw_payload: { __customizer?: boolean } | null;
  quotation_plans: QuotationPlanRow[];
};

export async function getLeadDetail(id: string) {
  const supabase = await createClient();

  const [{ data: lead }, { data: activity }] = await Promise.all([
    supabase
      .from("leads")
      .select(
        "id, lead_no, full_name, phone, email, address, state, postcode, agent_remark, date_of_birth, occupation, occupation_class, gender, is_smoker, lead_source, interest, budget_indicated, best_time_to_reach, status, pipeline_stage, agent_id, created_at, closed_on, parent_lead_id, relationship, marital_status, id_no, nationality, race, religion, city, employer_name, employer_address, income_range, height_cm, weight_kg, has_medical_condition, medical_condition_details, employment_sector, employment_sector_other, correspondence_same, correspondence_address, correspondence_city, correspondence_postcode, correspondence_state, bank_name, bank_account_no, payment_frequency, payment_method, profiles!leads_agent_id_fkey(full_name, units!profiles_unit_id_fkey(name))",
      )
      .eq("id", id)
      .single<LeadDetail>(),
    supabase
      .from("lead_activity")
      .select("id, activity_type, content, created_at, profiles(full_name)")
      .eq("lead_id", id)
      .order("created_at", { ascending: false })
      .returns<ActivityRow[]>(),
  ]);

  // Separate, tolerant query: these columns only exist once the lead-batches
  // migration has run, so a profile opened before then must still render.
  let withTag = lead;
  if (lead) {
    const { data: tag, error: tagError } = await supabase
      .from("leads")
      .select("assigned_by, assigned_at, assigned_by_profile:profiles!leads_assigned_by_fkey(full_name)")
      .eq("id", id)
      .maybeSingle();
    if (!tagError && tag) {
      withTag = {
        ...lead,
        assigned_by: (tag.assigned_by as string | null) ?? null,
        assigned_at: (tag.assigned_at as string | null) ?? null,
        assigned_by_profile: (tag.assigned_by_profile as unknown as { full_name: string } | null) ?? null,
      };
    }
  }

  return { lead: withTag, activity: activity ?? [] };
}

// The family around a lead: who they were added from, and who was added from
// them.
//
// Two plain queries rather than a self-embed. `parent_lead_id` points at
// `leads` from `leads`, so a PostgREST embed has to be told which direction
// is meant and reads identically for both -- and this codebase has already
// lost an afternoon to an ambiguous embed returning nothing at all.
export async function getLeadFamily(lead: Pick<LeadDetail, "id" | "parent_lead_id">) {
  const supabase = await createClient();
  const COLS = "id, lead_no, full_name, phone, relationship, status, pipeline_stage";

  const [{ data: relatives }, parentResult] = await Promise.all([
    supabase
      .from("leads")
      .select(COLS)
      .eq("parent_lead_id", lead.id)
      .is("deleted_at", null)
      .order("created_at", { ascending: true })
      .returns<RelativeRow[]>(),
    lead.parent_lead_id
      ? supabase
          .from("leads")
          .select(COLS)
          .eq("id", lead.parent_lead_id)
          .is("deleted_at", null)
          .maybeSingle<RelativeRow>()
      : Promise.resolve({ data: null }),
  ]);

  return { parent: parentResult.data ?? null, relatives: relatives ?? [] };
}

// Quotations saved against this lead, newest first, with their plan options
// so Lead Detail can show the figures without a second round trip.
export async function getLeadQuotations(leadId: string): Promise<QuotationRow[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("quotations")
    .select(
      "id, product, language, status, created_at, updated_at, raw_payload, quotation_plans(sort_order, plan_label, monthly_contribution, annual_contribution)",
    )
    .eq("lead_id", leadId)
    .order("updated_at", { ascending: false })
    .returns<QuotationRow[]>();

  return (data ?? []).map((q) => ({
    ...q,
    quotation_plans: [...(q.quotation_plans ?? [])].sort((a, b) => a.sort_order - b.sort_order),
  }));
}

export type ReassignOption = { id: string; full_name: string; role: string };

// Scoped the same way as Settings' org-hierarchy assignment picker: an agent
// gets nothing (no subordinates, no self-service reassignment), a unit
// manager gets their own agents, a group manager gets the unit managers and
// agents under their units, superadmin gets everyone. "At or below the
// viewer's level" includes the viewer's own level, so the list always
// includes the viewer themself -- that's what makes "assign to Self" mean
// anything for an unassigned lead.
//
// Deactivated people are filtered out: My Team's active toggle is what
// decides who can take new leads, and reassignLead() re-checks against this
// same list, so a lead can't be handed to someone switched off.
export async function getReassignableUsers(profile: CurrentProfile): Promise<ReassignOption[]> {
  const supabase = await createClient();

  if (profile.role === "agent") return [];

  // An Aspirant Unit Manager can only hand a lead to their own agents (or
  // take it themselves) -- the profiles RLS policy already narrows the query
  // to parent_id = them, so this needs no extra filter beyond self.
  if (profile.role === "aspirant_unit_manager") {
    const { data } = await supabase
      .from("profiles")
      .select("id, full_name, role")
      .eq("unit_id", profile.unit_id)
      .in("role", ["aspirant_unit_manager", "agent"])
      .eq("is_active", true)
      .order("full_name");
    const rows = data ?? [];
    return rows.some((r) => r.id === profile.id)
      ? rows
      : [{ id: profile.id, full_name: profile.full_name, role: "aspirant_unit_manager" }, ...rows];
  }

  if (profile.role === "unit_manager") {
    const { data } = await supabase
      .from("profiles")
      .select("id, full_name, role")
      .eq("unit_id", profile.unit_id)
      .in("role", ["unit_manager", "aspirant_unit_manager", "agent"])
      .eq("is_active", true)
      .order("full_name");
    return data ?? [];
  }

  if (profile.role === "group_manager") {
    const { data: units } = await supabase.from("units").select("id").eq("group_manager_id", profile.id);
    const unitIds = (units ?? []).map((u) => u.id);
    const scoped = unitIds.length
      ? await supabase
          .from("profiles")
          .select("id, full_name, role")
          .in("unit_id", unitIds)
          .in("role", ["unit_manager", "aspirant_unit_manager", "agent"])
          .eq("is_active", true)
          .order("full_name")
      : { data: [] as ReassignOption[] };
    return [{ id: profile.id, full_name: profile.full_name, role: "group_manager" }, ...(scoped.data ?? [])];
  }

  // superadmin: anyone still active
  const { data } = await supabase
    .from("profiles")
    .select("id, full_name, role")
    .eq("is_active", true)
    .order("full_name");
  return data ?? [];
}
