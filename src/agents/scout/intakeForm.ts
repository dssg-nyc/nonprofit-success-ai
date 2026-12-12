import type { Deliverable, PrimaryNeed, ScoutRegistry, ScoutRoutingInput } from "../../types/index.js";

/**
 * The Apply form (#84) asks DSSG's Google Form questions; Scout's routing still reads
 * `ScoutRoutingInput`. This file is the one translation between them, so the routing
 * rubric, its fallback and its evals are unchanged by the form.
 *
 * The applicant's website mission is deliberately NOT part of the routing input: it is
 * text from a third-party page, shown to the reviewer, never sent to a model.
 */

/** Which of Scout's needs each deliverable points at. */
export const DELIVERABLE_NEED: Record<Deliverable, PrimaryNeed | null> = {
  "Map": "build_tool",
  "Website Development": "build_tool",
  "Database Management": "organize_data",
  "UX Research and Design": "build_tool",
  "Front End Development": "build_tool",
  "AI Workflow Automation": "build_tool",
  "Statistical Modeling & Analysis": "analyze_data",
  "Dashboard": "build_tool",
  "AI Deployment": "ml_predictive",
  "Data Science & AB testing": "analyze_data",
  "Other": null,
};

/** Tie order: the more foundational need first (data before analysis before tools before ML). */
const TIE_ORDER: PrimaryNeed[] = ["organize_data", "analyze_data", "build_tool", "ml_predictive"];

/**
 * The need most of the chosen deliverables point at; ties go to the more foundational
 * need. Only "Other" chosen means Scout has no need to start from: `something_else`,
 * which always goes to human review.
 */
export function needFromDeliverables(deliverables: readonly Deliverable[]): PrimaryNeed {
  const counts = new Map<PrimaryNeed, number>();
  for (const d of new Set(deliverables)) {
    const need = DELIVERABLE_NEED[d];
    if (need) counts.set(need, (counts.get(need) ?? 0) + 1);
  }
  let best: PrimaryNeed | null = null;
  for (const need of TIE_ORDER) {
    const n = counts.get(need) ?? 0;
    if (n > 0 && (best === null || n > (counts.get(best) ?? 0))) best = need;
  }
  return best ?? "something_else";
}

export interface IntakeFormAnswers {
  contact_name: string;
  contact_title: string;
  project_requirements: string;
  deliverables: readonly Deliverable[];
  timeline: string;
  resources: string;
  impact: string;
  scale: string;
}

/**
 * The routing input for one form submission. The problem is the project requirements;
 * the systems are the references and resources the applicant listed; the scale is the
 * people-served answer when given, else who the work impacts; the contact reads "Name,
 * Title" as the POC score expects.
 */
export function routingInputFromForm(
  form: IntakeFormAnswers,
  registry?: ScoutRegistry | null,
): ScoutRoutingInput {
  const primary_need = needFromDeliverables(form.deliverables);
  return {
    scale: form.scale.trim() || form.impact.trim(),
    primary_need,
    primary_need_other: primary_need === "something_else" ? "Other deliverable" : undefined,
    problem_description: form.project_requirements,
    current_systems: form.resources,
    contact_name_role: `${form.contact_name.trim()}, ${form.contact_title.trim()}`,
    timeline: form.timeline,
    registry,
  };
}
