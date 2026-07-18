/* Client-safe constants — no server-only imports. Safe to import from client
   components (never pulls the db/pg driver into the browser bundle). */

export const LOW_CONFIDENCE_THRESHOLD = 0.75;
