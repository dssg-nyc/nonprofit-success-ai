import { describe, expect, it } from "vitest";
import {
  getOnboardingKitName,
  registryFlags,
  routeScoutIntake,
} from "../routing";
import type {
  ScoutBucket,
  ScoutCompositeSignal,
  ScoutConfidence,
  ScoutHitlTier,
  ScoutRegistry,
  ScoutRoutingInput,
} from "../../../types";

const BASE: ScoutRoutingInput = {
  scale: "40 full-time staff",
  primary_need: "analyze_data",
  problem_description:
    "We need to analyze three years of program participation data to report trends to our board, " +
    "and we cannot currently produce that report without weeks of manual spreadsheet work.",
  current_systems: "Salesforce CRM and a Postgres database",
  contact_name_role: "Dana Whitfield, Executive Director",
  timeline: "this quarter",
};

const intake = (
  overrides: Partial<ScoutRoutingInput> = {},
): ScoutRoutingInput => ({
  ...BASE,
  ...overrides,
});

const THIS_YEAR = new Date().getFullYear();

const REGISTRY: ScoutRegistry = {
  ein: "131624100",
  name: "Museum Of Modern Art",
  city: "New York",
  state: "NY",
  nteeCode: "A510",
  subsectionCode: 3,
  revenue: 362_023_464,
  assets: 2_670_935_041,
  latestFilingYear: THIS_YEAR - 1,
  source: "propublica",
};

const registry = (overrides: Partial<ScoutRegistry> = {}): ScoutRegistry => ({
  ...REGISTRY,
  ...overrides,
});

describe("routeScoutIntake — bucket assignment", () => {
  const cases: Array<{
    name: string;
    input: ScoutRoutingInput;
    bucket: ScoutBucket | null;
    confidence: ScoutConfidence;
  }> = [
    {
      name: "Q6 and Q7 agree → High confidence, Q6 bucket",
      input: intake(),
      bucket: "Analytics & Insight",
      confidence: "High",
    },
    {
      name: "Q7 contradicts Q6 → re-buckets to Q7, Low confidence",
      input: intake({
        primary_need: "analyze_data",
        problem_description:
          "We want to predict which donors are at risk of lapsing so we can intervene early, " +
          "using a risk score for each supporter in our database.",
      }),
      bucket: "ML / Predictive",
      confidence: "Low",
    },
    {
      name: "each Q6 value maps to its default bucket when Q7 agrees",
      input: intake({
        primary_need: "organize_data",
        problem_description:
          "Our records are messy and spread across many systems; we need to consolidate and " +
          "migrate them into one clean pipeline that staff can actually rely on day to day.",
      }),
      bucket: "Data Infrastructure",
      confidence: "High",
    },
  ];

  for (const { name, input, bucket, confidence } of cases) {
    it(name, () => {
      const result = routeScoutIntake(input);
      expect(result.bucket).toBe(bucket);
      expect(result.confidence).toBe(confidence);
    });
  }

  it("'something else' never auto-buckets and always lands in L3", () => {
    const result = routeScoutIntake(
      intake({
        primary_need: "something_else",
        primary_need_other: "board governance training",
      }),
    );
    expect(result.bucket).toBeNull();
    expect(result.confidence).toBeNull();
    expect(result.hitlTier).toBe("L3");
    expect(result.rationale).toContain("board governance training");
    expect(result.composite_signal).toBeTruthy();
  });
});

describe("routeScoutIntake — tiebreaker", () => {
  const ambiguous =
    "We need a dashboard and also want to predict future demand, plus our data is messy " +
    "and needs cleaning before any of that can happen at all.";

  it("small org with minimal systems routes to Advisory regardless of the stated ask", () => {
    const result = routeScoutIntake(
      intake({
        scale: "just me and 3 volunteers",
        current_systems: "a few google sheets",
        problem_description: ambiguous,
      }),
    );
    expect(result.bucket).toBe("Advisory / Strategy");
    expect(result.confidence).toBe("Low");
  });

  it("large org with real systems keeps the Q6 bucket at Medium confidence", () => {
    const result = routeScoutIntake(
      intake({
        scale: "250 full-time staff",
        current_systems: "Salesforce and a data warehouse",
        problem_description: ambiguous,
      }),
    );
    expect(result.bucket).toBe("Analytics & Insight");
    expect(result.confidence).toBe("Medium");
  });

  it("ambiguous signals default to Advisory", () => {
    const result = routeScoutIntake(
      intake({
        scale: "about 30 people",
        current_systems: "some internal tools",
        problem_description: ambiguous,
      }),
    );
    expect(result.bucket).toBe("Advisory / Strategy");
    expect(result.confidence).toBe("Low");
  });

  it("a vague description is flagged and never yields High confidence", () => {
    const result = routeScoutIntake(
      intake({ problem_description: "we need help" }),
    );
    expect(result.flags).toContain("vague problem description");
    expect(result.confidence).not.toBe("High");
  });

  describe("registry revenue stands in when the text names no org size", () => {
    // `scale` matches neither size signal, so without a registry this falls to Advisory.
    const sizeless = intake({
      scale: "a mid-sized community org",
      current_systems: "Salesforce and a data warehouse",
      problem_description: ambiguous,
    });

    it("revenue >= $1M reads as a larger org and keeps the Q6 bucket", () => {
      const result = routeScoutIntake({ ...sizeless, registry: registry({ revenue: 1_000_000 }) });
      expect(result.bucket).toBe("Analytics & Insight");
      expect(result.confidence).toBe("Medium");
      expect(result.rationale).toContain("IRS-reported revenue of $1,000,000");
    });

    it("revenue < $250k reads as a small org and routes to Advisory", () => {
      const result = routeScoutIntake({
        ...sizeless,
        current_systems: "a few google sheets",
        registry: registry({ revenue: 120_000 }),
      });
      expect(result.bucket).toBe("Advisory / Strategy");
      expect(result.confidence).toBe("Low");
    });

    it("revenue between the bands says nothing — the tie falls to Advisory as before", () => {
      const withRegistry = routeScoutIntake({ ...sizeless, registry: registry({ revenue: 500_000 }) });
      const without = routeScoutIntake(sizeless);
      expect(withRegistry.bucket).toBe(without.bucket);
      expect(withRegistry.confidence).toBe(without.confidence);
    });

    it("the applicant's own words win over the registry", () => {
      const result = routeScoutIntake({
        ...sizeless,
        scale: "just me and 3 volunteers",
        current_systems: "a few google sheets",
        registry: registry({ revenue: 50_000_000 }),
      });
      expect(result.bucket).toBe("Advisory / Strategy");
      expect(result.rationale).not.toContain("IRS-reported revenue");
    });

    it("a null registry (lookup attempted, nothing matched) does not break the tie", () => {
      const result = routeScoutIntake({ ...sizeless, registry: null });
      expect(result.bucket).toBe(routeScoutIntake(sizeless).bucket);
    });
  });
});

describe("routeScoutIntake — registry record", () => {
  it("never changes readiness scores or the tier", () => {
    const plain = routeScoutIntake(intake());
    const enriched = routeScoutIntake(intake({ registry: registry({ revenue: 5 }) }));
    expect(enriched.poc_score).toBe(plain.poc_score);
    expect(enriched.clarity_score).toBe(plain.clarity_score);
    expect(enriched.foothold_score).toBe(plain.foothold_score);
    expect(enriched.composite_signal).toBe(plain.composite_signal);
    expect(enriched.hitlTier).toBe(plain.hitlTier);
    expect(enriched.bucket).toBe(plain.bucket);
  });

  it("undefined means no lookup: output identical to the pre-registry router", () => {
    expect(routeScoutIntake(intake({ registry: undefined }))).toEqual(routeScoutIntake(intake()));
    expect(routeScoutIntake(intake()).flags.some((f) => f.startsWith("Registry:"))).toBe(false);
    expect(routeScoutIntake(intake()).rationale).not.toContain("IRS record");
  });

  it("names the record in the rationale without quoting a score", () => {
    const { rationale } = routeScoutIntake(intake({ registry: registry() }));
    expect(rationale).toContain(
      `IRS records list Museum Of Modern Art (EIN 13-1624100) as a 501(c)(3) with revenue of $362,023,464 in its ${THIS_YEAR - 1} filing.`,
    );
    expect(rationale).not.toMatch(/\d\s*\/\s*3\b/);
  });

  it("a null registry says so in the rationale and flags it", () => {
    const result = routeScoutIntake(intake({ registry: null }));
    expect(result.rationale).toContain("No IRS record matched the org name.");
    expect(result.flags).toContain(
      "Registry: no IRS record matched the org name — verify nonprofit status",
    );
  });

  it("flags reach the 'something else' path too", () => {
    const result = routeScoutIntake(intake({ primary_need: "something_else", registry: null }));
    expect(result.flags).toContain(
      "Registry: no IRS record matched the org name — verify nonprofit status",
    );
    expect(result.rationale).toContain("No IRS record matched the org name.");
  });

  describe("registryFlags", () => {
    it("is empty for a clean, current 501(c)(3)", () => {
      expect(registryFlags(registry())).toEqual([]);
    });

    it("is empty when no lookup was attempted", () => {
      expect(registryFlags(undefined)).toEqual([]);
    });

    it("flags a subsection other than 501(c)(3)", () => {
      expect(registryFlags(registry({ subsectionCode: 6 }))).toEqual([
        "Registry: 501(c)(6), not a 501(c)(3)",
      ]);
    });

    it("does not flag an unknown subsection", () => {
      expect(registryFlags(registry({ subsectionCode: null }))).toEqual([]);
    });

    it("flags a newest filing older than three years, not one exactly three years old", () => {
      expect(registryFlags(registry({ latestFilingYear: THIS_YEAR - 4 }))).toEqual([
        `Registry: newest IRS filing is from ${THIS_YEAR - 4}`,
      ]);
      expect(registryFlags(registry({ latestFilingYear: THIS_YEAR - 3 }))).toEqual([]);
    });

    it("flags a record with no filing at all", () => {
      expect(registryFlags(registry({ latestFilingYear: null }))).toEqual([
        "Registry: no IRS filing on record",
      ]);
    });

    it("stacks independent flags", () => {
      expect(
        registryFlags(registry({ subsectionCode: 4, latestFilingYear: THIS_YEAR - 10 })),
      ).toHaveLength(2);
    });
  });
});

describe("routeScoutIntake — readiness scoring", () => {
  it("scores all three dimensions at 3 for a well-formed intake", () => {
    const result = routeScoutIntake(intake());
    expect(result.poc_score).toBe(3);
    expect(result.clarity_score).toBe(3);
    expect(result.foothold_score).toBe(3);
    expect(result.composite_signal).toBe("Ready");
  });

  it("any dimension at 1 forces Conditional even when the others are strong", () => {
    const result = routeScoutIntake(intake({ current_systems: "nothing yet" }));
    expect(result.foothold_score).toBe(1);
    expect(result.composite_signal).toBe("Conditional");
  });

  const pocCases: Array<{
    name: string;
    role: string;
    timeline: string;
    score: 1 | 2 | 3;
  }> = [
    {
      name: "role and timeline",
      role: "Dana Whitfield, Executive Director",
      timeline: "Q3",
      score: 3,
    },
    {
      name: "role only",
      role: "Dana Whitfield, Executive Director",
      timeline: "whenever",
      score: 2,
    },
    {
      name: "timeline only",
      role: "someone",
      timeline: "this month",
      score: 2,
    },
    { name: "neither", role: "someone", timeline: "whenever", score: 1 },
  ];

  for (const { name, role, timeline, score } of pocCases) {
    it(`point-of-contact score is ${score} with ${name}`, () => {
      expect(
        routeScoutIntake(intake({ contact_name_role: role, timeline }))
          .poc_score,
      ).toBe(score);
    });
  }

  // The Lead path (#95) gives a free-text title and no name, so the title list has to
  // cover what a nonprofit writes (#137). Timeline held vague so the role alone moves the score.
  const titles = [
    "Chief Operating Officer",
    "COO",
    "VP of Programs",
    "Head of Data",
    "Board Chair",
    "Development Officer",
    "Data Analyst",
  ];
  for (const title of titles) {
    it(`reads "${title}" as a concrete role`, () => {
      expect(
        routeScoutIntake(intake({ contact_name_role: `Named contact, ${title}`, timeline: "whenever" })).poc_score,
      ).toBe(2);
    });
  }

  it("does not read a role into a contact with no title", () => {
    for (const role of ["Named contact", "Named contact, volunteer", ""]) {
      expect(routeScoutIntake(intake({ contact_name_role: role, timeline: "whenever" })).poc_score).toBe(1);
    }
  });

  // Role held unrecognised so the timeline alone moves the score.
  const timelines: Array<[string, 1 | 2]> = [
    ["next quarter", 2],
    ["next year", 2],
    ["by the fall", 2],
    ["within 90 days", 2],
    ["maybe later", 1],
    ["not sure yet", 1],
    ["whenever there is capacity", 1],
  ];
  for (const [timeline, score] of timelines) {
    it(`timeline "${timeline}" ${score === 2 ? "is" : "is not"} concrete`, () => {
      expect(routeScoutIntake(intake({ contact_name_role: "someone", timeline })).poc_score).toBe(score);
    });
  }

  it("empty current systems scores foothold at 1", () => {
    expect(
      routeScoutIntake(intake({ current_systems: "" })).foothold_score,
    ).toBe(1);
  });
});

describe("routeScoutIntake — HITL tiering", () => {
  const tierCases: Array<{
    name: string;
    input: ScoutRoutingInput;
    tier: ScoutHitlTier;
  }> = [
    { name: "High confidence + Ready → L2", input: intake(), tier: "L2" },
    {
      name: "High confidence but not Ready → L3",
      input: intake({ current_systems: "nothing yet" }),
      tier: "L3",
    },
    {
      name: "Ready but low confidence → L3",
      input: intake({
        problem_description:
          "We want to predict which donors are at risk of lapsing so we can intervene early, " +
          "using a risk score for each supporter in our database.",
      }),
      tier: "L3",
    },
  ];

  for (const { name, input, tier } of tierCases) {
    it(name, () => {
      expect(routeScoutIntake(input).hitlTier).toBe(tier);
    });
  }

  it("L2 requires both High confidence and a Ready signal", () => {
    const result = routeScoutIntake(intake());
    const expected: ScoutHitlTier =
      result.confidence === "High" &&
      (result.composite_signal as ScoutCompositeSignal) === "Ready"
        ? "L2"
        : "L3";
    expect(result.hitlTier).toBe(expected);
  });
});

describe("getOnboardingKitName", () => {
  const buckets: ScoutBucket[] = [
    "Data Infrastructure",
    "Analytics & Insight",
    "ML / Predictive",
    "Tooling & Automation",
    "Advisory / Strategy",
  ];

  it("returns a distinct kit for every bucket", () => {
    const kits = buckets.map(getOnboardingKitName);
    expect(new Set(kits).size).toBe(buckets.length);
    expect(kits.every((kit) => kit.length > 0)).toBe(true);
  });
});
