import type { z } from 'zod';
import type { coachItemSchema, coachReviewRequestSchema, coachReviewResponseSchema, coachReviewSchema } from '../schemas/coach.js';

// Wire shapes for /api/coach-review: inferred from src/schemas/coach.ts, never hand-written.
export type CoachReviewRequest = z.infer<typeof coachReviewRequestSchema>;
export type CoachItem = z.infer<typeof coachItemSchema>;
export type CoachReview = z.infer<typeof coachReviewSchema>;
export type CoachReviewResponse = z.infer<typeof coachReviewResponseSchema>;
export type CoachWarning = CoachReview['warnings'][number];
