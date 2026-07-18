/* Grievance reference number. Format: GRV/<year>/<6-digit sequence>.
   Sequence is derived from the yearly case count; the DB unique constraint on
   reference_number is the real guard against the small insert race. */

export function formatReferenceNumber(year: number, sequence: number): string {
  return `GRV/${year}/${String(sequence).padStart(6, "0")}`;
}
