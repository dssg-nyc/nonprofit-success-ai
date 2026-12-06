/**
 * Bridges the Scout/Architect pipeline to the client-facing Business/Engagement
 * model. The business id is the assessment id, so "has this graduated?" is an
 * existence check. Live assessment ids are the scout-intake uuid, which is a
 * valid `businesses.id`.
 */

export function businessIdForAssessment(assessmentId: string): string {
  return assessmentId;
}
