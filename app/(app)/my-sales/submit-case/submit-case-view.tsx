"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { stageLabel } from "@/lib/pipeline-stages";
import { LeadNo } from "@/components/lead-no";
import { LeadFormFields } from "@/app/(app)/leads/lead-form-fields";
import { createLeadForCase } from "../actions";
import { CaseForm, type CaseFormLead } from "../case-form";
import { fmtRM } from "../certificate-panel";
import { CaseDetailModal } from "./case-detail-modal";
import { PLAN_CATEGORIES, PLAN_CATEGORY_LABEL, type PlanCategoryKey } from "@/lib/plan-catalogue";
import {
  CASE_STATUS_LABEL,
  CASE_STATUS_TONE,
  type BenefitOption,
  type CaseStatus,
  type CaseSubmission,
  type SubmittableLead,
} from "../types";

const STATUS_FILTERS: { value: CaseStatus | "all"; label: string }[] = [
  { value: "all", label: "All" },
  { value: "submitted", label: "Awaiting underwriting" },
  { value: "inforce", label: "Inforce" },
  { value: "rejected", label: "Rejected" },
  { value: "withdrawn", label: "Withdrawn" },
];

export function SubmitCaseView({
  cases,
  leads,
  benefitOptions,
}: {
  cases: CaseSubmission[];
  leads: SubmittableLead[];
  benefitOptions: BenefitOption[];
}) {
  const [statusFilter, setStatusFilter] = useState<CaseStatus | "all">("all");
  const [planFilter, setPlanFilter] = useState<PlanCategoryKey | "all">("all");
  const [caseQuery, setCaseQuery] = useState("");
  const [leadQuery, setLeadQuery] = useState("");
  const [onlyReady, setOnlyReady] = useState(true);
  const [filingFor, setFilingFor] = useState<CaseFormLead | null>(null);
  // Which case's details are open in the modal -- null when none is.
  const [openCaseId, setOpenCaseId] = useState<string | null>(null);

  // NRIC -> every already-filed case sharing it, regardless of which lead
  // filed it. The client portal groups certificates this way already; this is
  // the same fact surfaced while an agent is still typing, so a second
  // certificate for someone already in the system reads as "another one for
  // them" rather than a coincidence worth double-checking by hand.
  const casesByIdNo = useMemo(() => {
    const map = new Map<string, { name: string; certificateNo: string | null; planName: string }[]>();
    for (const c of cases) {
      if (!c.idNo) continue;
      const list = map.get(c.idNo) ?? [];
      list.push({ name: c.leadName, certificateNo: c.certificateNo, planName: c.planName });
      map.set(c.idNo, list);
    }
    return map;
  }, [cases]);

  // The "Submit A Case" entry point and its two routes in.
  const [menuOpen, setMenuOpen] = useState(false);
  const [picking, setPicking] = useState(false);
  const [pickQuery, setPickQuery] = useState("");
  const [freshOpen, setFreshOpen] = useState(false);
  const [freshError, setFreshError] = useState<string | null>(null);
  const [freshPending, startFresh] = useTransition();
  const router = useRouter();

  const readyLeads = useMemo(() => leads.filter((l) => l.canSubmit), [leads]);
  const pickable = useMemo(() => {
    const q = pickQuery.trim().toLowerCase();
    if (!q) return readyLeads;
    return readyLeads.filter(
      (l) => l.fullName.toLowerCase().includes(q) || l.phone.includes(q) || String(l.leadNo) === q.replace(/^#/, ""),
    );
  }, [readyLeads, pickQuery]);
  // The picker groups the same list under two headings rather than sorting it
  // -- Submission and later is where the work usually is, so it stays first.
  const pickableAtSubmission = useMemo(() => pickable.filter((l) => !l.preSubmission), [pickable]);
  const pickableEarlier = useMemo(() => pickable.filter((l) => l.preSubmission), [pickable]);

  function openCaseFor(l: SubmittableLead) {
    setFilingFor({
      id: l.id,
      fullName: l.fullName,
      email: l.email,
      idNo: l.idNo,
      dateOfBirth: l.dateOfBirth,
      gender: l.gender,
      isSmoker: l.isSmoker,
      occupation: l.occupation,
      interest: l.interest,
    });
  }

  // Save the lead, then hand straight on to the case form for the same
  // person -- the whole point of the fresh path is not stopping in between.
  function handleFreshSubmit(formData: FormData) {
    setFreshError(null);
    startFresh(async () => {
      try {
        const result = await createLeadForCase(formData);
        if (result.error || !result.lead) {
          setFreshError(result.error ?? "Couldn't save this lead. Please try again.");
          return;
        }
        const lead = result.lead as {
          id: string; full_name: string; email: string | null; date_of_birth: string | null;
          gender: string | null; is_smoker: boolean | null; occupation: string | null; interest: string | null;
        };
        setFreshOpen(false);
        setFilingFor({
          id: lead.id,
          fullName: lead.full_name,
          email: lead.email ?? null,
          dateOfBirth: lead.date_of_birth,
          gender: lead.gender,
          isSmoker: lead.is_smoker,
          occupation: lead.occupation,
          interest: lead.interest,
        });
        router.refresh();
      } catch {
        setFreshError("Couldn't connect. Check your internet connection and try again.");
      }
    });
  }

  const visibleCases = useMemo(() => {
    const q = caseQuery.trim().toLowerCase();
    return cases.filter((c) => {
      if (statusFilter !== "all" && c.status !== statusFilter) return false;
      if (planFilter !== "all" && !c.planCategories.includes(planFilter)) return false;
      if (!q) return true;
      return (
        c.leadName.toLowerCase().includes(q) ||
        c.planName.toLowerCase().includes(q) ||
        (c.certificateNo ?? "").toLowerCase().includes(q)
      );
    });
  }, [cases, statusFilter, planFilter, caseQuery]);

  // The case whose details modal is open, plus the matching lead record (for
  // fields the case snapshot doesn't carry, e.g. a since-updated gender).
  const openCase = useMemo(() => cases.find((c) => c.id === openCaseId) ?? null, [cases, openCaseId]);
  const openCaseLead = useMemo(
    () => (openCase ? leads.find((l) => l.id === openCase.leadId) : undefined),
    [leads, openCase],
  );

  const visibleLeads = useMemo(() => {
    const q = leadQuery.trim().toLowerCase();
    return leads
      .filter((l) => {
        if (onlyReady && !l.canSubmit) return false;
        if (!q) return true;
        return (
          l.fullName.toLowerCase().includes(q) ||
          l.phone.includes(q) ||
          String(l.leadNo) === q.replace(/^#/, "")
        );
      })
      // Submission and later first, then the earlier-stage leads that can
      // still be filed; newest lead first within each group.
      .sort((a, b) => {
        if (a.preSubmission !== b.preSubmission) return a.preSubmission ? 1 : -1;
        return b.leadNo - a.leadNo;
      });
  }, [leads, leadQuery, onlyReady]);

  const awaiting = cases.filter((c) => c.status === "submitted").length;
  const inforce = cases.filter((c) => c.status === "inforce").length;
  const readyCount = leads.filter((l) => l.canSubmit).length;

  return (
    <div>
      <div className="sticky top-0 z-20 lg:static flex flex-wrap items-start gap-3 border-b border-sand bg-white/85 backdrop-blur-md px-5 py-4 lg:bg-white lg:backdrop-blur-none lg:px-[30px] lg:py-5">
        <div className="min-w-0 flex-1">
          <div className="text-[18px] font-extrabold tracking-[-0.02em] text-navy lg:text-[22px]">Manage Cases</div>
          <div className="mt-[3px] text-[12.5px] font-medium text-muted lg:text-[13px]">
            {awaiting} awaiting underwriting · {inforce} inforce · {readyCount} lead
            {readyCount === 1 ? "" : "s"} ready to file
          </div>
        </div>

        <div className="relative flex-none">
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            className="press flex items-center gap-2 rounded-[11px] bg-brand px-4 py-2.5 text-[13px] font-semibold text-white"
          >
            <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="var(--color-gold)" strokeWidth={2.4} strokeLinecap="round">
              <path d="M12 5v14M5 12h14" />
            </svg>
            Submit A Case
          </button>

          {menuOpen && (
            <>
              <div className="fixed inset-0 z-20" onClick={() => setMenuOpen(false)} />
              <div className="absolute top-full right-0 z-30 mt-1.5 w-[286px] rounded-[14px] border border-sand-2 bg-white p-1.5 shadow-elevated">
                <button
                  type="button"
                  onClick={() => { setMenuOpen(false); setPicking(true); setPickQuery(""); }}
                  className="w-full rounded-[10px] px-3 py-2.5 text-left hover:bg-cream"
                >
                  <span className="block text-[12.5px] font-bold text-navy">Submit Existing Case</span>
                  <span className="block text-[11px] font-medium text-taupe">
                    Pick a lead from your pipeline
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => { setMenuOpen(false); setFreshOpen(true); setFreshError(null); }}
                  className="w-full rounded-[10px] px-3 py-2.5 text-left hover:bg-cream"
                >
                  <span className="block text-[12.5px] font-bold text-navy">Submit A Fresh Case</span>
                  <span className="block text-[11px] font-medium text-taupe">
                    Add someone new, then file their case
                  </span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-5 px-5 py-5 lg:px-[30px]">
        {/* ---- Leads to file against ---- */}
        <section className="rounded-[16px] border border-sand bg-white p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <div className="text-[14px] font-bold text-navy">File a case</div>
              <div className="mt-0.5 text-[11.5px] font-medium text-muted">
                Leads at Submission are ready to file. Leads earlier in the pipeline can be filed too --
                filing moves them to Submission.
              </div>
            </div>
            <label className="flex items-center gap-2 text-[11.5px] font-semibold text-navy">
              <input
                type="checkbox"
                checked={onlyReady}
                onChange={(e) => setOnlyReady(e.target.checked)}
                className="h-[15px] w-[15px] accent-brand"
              />
              Only leads I can file
            </label>
          </div>

          <input
            value={leadQuery}
            onChange={(e) => setLeadQuery(e.target.value)}
            placeholder="Search a lead by name, phone or number…"
            aria-label="Search leads"
            className="mt-3 h-[38px] w-full rounded-[10px] border border-sand-2 bg-cream px-3.5 text-[12.5px] font-medium text-navy outline-none focus:border-gold placeholder:text-taupe"
          />

          <div className="mt-3 max-h-[340px] overflow-y-auto pr-1">
            {visibleLeads.length === 0 ? (
              <p className="py-6 text-center text-[12.5px] font-medium text-muted">
                {onlyReady
                  ? "No leads can be filed yet. Move one along the Sales Pipeline first."
                  : "No leads match that search."}
              </p>
            ) : (
              <div className="flex flex-col gap-1.5">
                {visibleLeads.map((l) => (
                  <div
                    key={l.id}
                    className="flex flex-wrap items-center gap-2.5 rounded-[11px] border border-sand-2 bg-cream px-3 py-2.5"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                      <LeadNo no={l.leadNo} />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Link href={`/leads/${l.id}`} className="block truncate text-[12.5px] font-bold text-navy hover:underline">
                            {l.fullName}
                          </Link>
                          {l.preSubmission && (
                            <span className="flex-none rounded-[6px] bg-warn-gold-bg px-2 py-[2px] text-[9.5px] font-bold text-warn-gold-text">
                              Before Submission · {stageLabel(l.stage)}
                            </span>
                          )}
                        </div>
                        <div className="truncate text-[10.5px] font-medium text-taupe">
                          {stageLabel(l.stage)}
                          {l.agentName ? ` · ${l.agentName}` : ""}
                          {l.caseCount > 0 ? ` · ${l.caseCount} case${l.caseCount === 1 ? "" : "s"} filed` : ""}
                        </div>
                      </div>
                    </div>
                    {l.canSubmit ? (
                      <button
                        type="button"
                        onClick={() => openCaseFor(l)}
                        className="flex-none rounded-[9px] bg-brand px-3 py-2 text-[11.5px] font-semibold text-white"
                      >
                        Submit case
                      </button>
                    ) : l.inforced ? (
                      // Its certificate is recorded, so there is nothing left
                      // to file here -- point at where the work actually is.
                      <Link
                        href="/my-sales/servicing"
                        className="flex-none rounded-[9px] border border-sand-2 bg-success-bg px-3 py-2 text-[11.5px] font-semibold text-green hover:border-green"
                      >
                        Inforce · Servicing
                      </Link>
                    ) : (
                      // The only lead that ever lands here is Closed Lost --
                      // every other stage is either fileable now or fileable
                      // once filing pulls it forward.
                      <span
                        title="A case can't be filed for a Closed Lost lead."
                        className="flex-none rounded-[9px] border border-sand-2 bg-white px-3 py-2 text-[11.5px] font-semibold text-taupe-2"
                      >
                        Not fileable
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* ---- Cases already filed ---- */}
        <section>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-[14px] font-bold text-navy">Manage cases ({cases.length})</div>
            <input
              value={caseQuery}
              onChange={(e) => setCaseQuery(e.target.value)}
              placeholder="Search a case…"
              aria-label="Search cases"
              className="h-[34px] w-full max-w-[260px] rounded-[9px] border border-sand-2 bg-white px-3 text-[12px] font-medium text-navy outline-none focus:border-gold placeholder:text-taupe"
            />
          </div>

          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {STATUS_FILTERS.map((f) => (
              <button
                key={f.value}
                type="button"
                onClick={() => setStatusFilter(f.value)}
                className={`rounded-full px-3 py-1.5 text-[11.5px] font-semibold ${
                  statusFilter === f.value ? "bg-brand text-white" : "border border-sand-2 bg-white text-navy"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* By what the certificate covers, not by its plan name: a case
              tagged Medical Card is one whether it was filed as i-MEDI
              EVOLUSI or as free text years ago. */}
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-taupe-2">Plan</span>
            <button
              type="button"
              onClick={() => setPlanFilter("all")}
              className={`rounded-full px-3 py-1.5 text-[11.5px] font-semibold ${
                planFilter === "all" ? "bg-green text-white" : "border border-sand-2 bg-white text-navy"
              }`}
            >
              All plans
            </button>
            {PLAN_CATEGORIES.map((key) => {
              const count = cases.filter((c) => c.planCategories.includes(key)).length;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setPlanFilter(key)}
                  className={`rounded-full px-3 py-1.5 text-[11.5px] font-semibold ${
                    planFilter === key ? "bg-green text-white" : "border border-sand-2 bg-white text-navy"
                  }`}
                >
                  {PLAN_CATEGORY_LABEL[key]}
                  <span className={planFilter === key ? "ml-1.5 text-white/70" : "ml-1.5 text-taupe"}>{count}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex flex-col gap-2.5">
            {visibleCases.length === 0 ? (
              <p className="rounded-[12px] border border-dashed border-sand-2 bg-white py-8 text-center text-[12.5px] font-medium text-muted">
                No cases here yet.
              </p>
            ) : (
              visibleCases.map((c) => (
                <div key={c.id} className="rounded-[14px] border border-sand bg-white">
                  <button
                    type="button"
                    onClick={() => setOpenCaseId(c.id)}
                    className="flex w-full flex-wrap items-center gap-2.5 px-4 py-3 text-left sm:flex-nowrap"
                  >
                    {/* Client, its own column -- name and status only, so a
                        long plan name never pushes the status pill or
                        crowds the case details beside it. */}
                    <div className="min-w-0 flex-1 sm:basis-[46%]">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-[13px] font-bold text-navy">{c.leadName}</span>
                        <span className={`rounded-[6px] px-2 py-[2px] text-[9.5px] font-bold uppercase tracking-[0.06em] ${CASE_STATUS_TONE[c.status]}`}>
                          {CASE_STATUS_LABEL[c.status]}
                        </span>
                      </div>
                    </div>
                    {/* Case details, its own column. */}
                    <div className="min-w-0 flex-1 truncate text-[11px] font-medium text-taupe sm:text-right">
                      {c.planName}
                      {c.certificateNo ? ` · ${c.certificateNo}` : ""}
                      {c.installmentContribution != null ? ` · RM${fmtRM(c.installmentContribution)}` : ""}
                    </div>
                    {/* Opens the case's details in a modal -- not an inline
                        expand, so this reads the same on desktop and mobile. */}
                    <svg
                      width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor"
                      strokeWidth={2.4} strokeLinecap="round"
                      className="flex-none text-taupe"
                    >
                      <path d="m9 6 6 6-6 6" />
                    </svg>
                  </button>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* ---- Submit Existing Case: pick who ---- */}
      {picking && (
        <div className="fixed inset-0 z-30 flex items-start justify-center overflow-y-auto bg-navy/55 p-4">
          <div className="my-8 w-full max-w-[520px] rounded-2xl bg-white p-5 shadow-elevated">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[15px] font-bold text-navy">Submit an existing case</div>
                <div className="mt-0.5 text-[11.5px] font-medium text-muted">
                  Leads you can file a case for.
                </div>
              </div>
              <button type="button" onClick={() => setPicking(false)} className="flex-none text-[12px] font-semibold text-muted">
                Cancel
              </button>
            </div>

            <input
              value={pickQuery}
              onChange={(e) => setPickQuery(e.target.value)}
              placeholder="Search a lead…"
              aria-label="Search leads ready to file"
              className="mt-3.5 h-[38px] w-full rounded-[10px] border border-sand-2 bg-cream px-3.5 text-[12.5px] font-medium text-navy outline-none focus:border-gold placeholder:text-taupe"
            />

            <div className="mt-3 flex max-h-[50vh] flex-col gap-3 overflow-y-auto pr-1">
              {pickable.length === 0 ? (
                <p className="py-8 text-center text-[12.5px] font-medium text-muted">
                  {readyLeads.length === 0
                    ? "No leads can be filed yet. Move one along the Sales Pipeline, or start a fresh case instead."
                    : "No leads match that search."}
                </p>
              ) : (
                <>
                  {pickableAtSubmission.length > 0 && (
                    <div className="flex flex-col gap-1.5">
                      <div className="text-[10px] font-bold uppercase tracking-[0.08em] text-taupe-2">
                        At Submission
                      </div>
                      {pickableAtSubmission.map((l) => (
                        <button
                          key={l.id}
                          type="button"
                          onClick={() => { setPicking(false); openCaseFor(l); }}
                          className="flex items-center gap-2.5 rounded-[11px] border border-sand-2 bg-cream px-3 py-2.5 text-left hover:border-brand"
                        >
                          <LeadNo no={l.leadNo} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[12.5px] font-bold text-navy">{l.fullName}</span>
                            <span className="block truncate text-[10.5px] font-medium text-taupe">
                              {stageLabel(l.stage)}
                              {l.caseCount > 0 ? ` · ${l.caseCount} case${l.caseCount === 1 ? "" : "s"} filed` : ""}
                            </span>
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                  {pickableEarlier.length > 0 && (
                    <div className="flex flex-col gap-1.5">
                      <div className="text-[10px] font-bold uppercase tracking-[0.08em] text-taupe-2">
                        Earlier in the pipeline
                      </div>
                      {pickableEarlier.map((l) => (
                        <button
                          key={l.id}
                          type="button"
                          onClick={() => { setPicking(false); openCaseFor(l); }}
                          className="flex items-center gap-2.5 rounded-[11px] border border-sand-2 bg-cream px-3 py-2.5 text-left hover:border-brand"
                        >
                          <LeadNo no={l.leadNo} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[12.5px] font-bold text-navy">{l.fullName}</span>
                            <span className="block truncate text-[10.5px] font-medium text-taupe">
                              {stageLabel(l.stage)}
                              {l.caseCount > 0 ? ` · ${l.caseCount} case${l.caseCount === 1 ? "" : "s"} filed` : ""}
                            </span>
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ---- Submit A Fresh Case: the lead form, then straight into the case ---- */}
      {freshOpen && (
        <div className="fixed inset-0 z-30 flex items-start justify-center overflow-y-auto bg-navy/55 p-4">
          <div className="my-8 w-full max-w-xl rounded-2xl bg-white p-6 shadow-elevated">
            <div className="text-lg font-bold text-navy">Submit a fresh case</div>
            <p className="mt-0.5 text-[12.5px] text-muted">
              Add the person first. Saving puts them straight at the Submission stage and opens the case form.
            </p>
            <form action={handleFreshSubmit} className="mt-4 flex flex-col gap-3">
              <LeadFormFields defaults={{}} />

              {freshError && (
                <div className="rounded-[10px] bg-alert-red-bg px-3.5 py-2.5 text-[12.5px] font-medium text-alert-red">
                  {freshError}
                </div>
              )}

              <div className="mt-2 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setFreshOpen(false)}
                  className="rounded-[10px] border border-sand-2 px-4 py-2.5 text-[13px] font-semibold text-navy"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={freshPending}
                  className="rounded-[10px] bg-brand px-4 py-2.5 text-[13px] font-semibold text-white disabled:opacity-60"
                >
                  {freshPending ? "Saving…" : "Save and continue"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ---- File a new case ---- */}
      {filingFor && (
        <div className="fixed inset-0 z-30 flex items-start justify-center overflow-y-auto bg-navy/55 p-4">
          <div className="my-6 w-full max-w-[720px] rounded-2xl bg-white p-5 shadow-elevated">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[15px] font-bold text-navy">Submit case · {filingFor.fullName}</div>
                <div className="mt-0.5 text-[11.5px] font-medium text-muted">
                  What you are sending to the operator. The certificate number and commencement date come later,
                  when underwriting returns.
                </div>
              </div>
              <button type="button" onClick={() => setFilingFor(null)} className="flex-none text-[12px] font-semibold text-muted">
                Cancel
              </button>
            </div>
            <div className="mt-4">
              <CaseForm
                lead={{
                  id: filingFor.id,
                  fullName: filingFor.fullName,
                  email: filingFor.email,
                  idNo: filingFor.idNo,
                  dateOfBirth: filingFor.dateOfBirth,
                  gender: filingFor.gender,
                  isSmoker: filingFor.isSmoker,
                  occupation: filingFor.occupation,
                  interest: filingFor.interest,
                }}
                benefitOptions={benefitOptions}
                casesByIdNo={casesByIdNo}
                onDone={() => setFilingFor(null)}
                onCancel={() => setFilingFor(null)}
              />
            </div>
          </div>
        </div>
      )}

      {/* ---- Case details, flush on mobile and centred on desktop ---- */}
      {openCase && (
        <CaseDetailModal
          submission={openCase}
          lead={{
            id: openCase.leadId,
            fullName: openCase.leadName,
            email: openCase.leadEmail,
            dateOfBirth: openCaseLead?.dateOfBirth ?? openCase.dateOfBirth,
            gender: openCaseLead?.gender ?? openCase.gender,
            isSmoker: openCaseLead?.isSmoker ?? openCase.isSmoker,
            occupation: openCaseLead?.occupation ?? openCase.occupation,
          }}
          benefitOptions={benefitOptions}
          onClose={() => setOpenCaseId(null)}
        />
      )}
    </div>
  );
}
