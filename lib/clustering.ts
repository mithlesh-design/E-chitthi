import { and, inArray, isNull, isNotNull } from "drizzle-orm";
import { db } from "@/db/client";
import { grievanceCases } from "@/db/schema";

/* Suggests clusters of related, ungrouped, open cases so repeated complaints on
   the same theme (e.g. police grievances) can be handled in bulk. Prototype
   clusters by category (+ district affinity); Phase-3+ swaps in embeddings.
   Clustering is a suggestion — a reviewer confirms before a group is created. */

export type ClusterSuggestion = {
  key: string;
  category: string;
  district: string | null;
  caseIds: string[];
  sampleTitles: string[];
  size: number;
};

export async function suggestClusters(minSize = 2): Promise<ClusterSuggestion[]> {
  const rows = await db
    .select({
      id: grievanceCases.id,
      title: grievanceCases.title,
      category: grievanceCases.category,
      district: grievanceCases.district,
    })
    .from(grievanceCases)
    .where(
      and(
        isNull(grievanceCases.groupId),
        isNotNull(grievanceCases.category),
        inArray(grievanceCases.currentStatus, ["registered", "under_review"])
      )
    );

  const buckets = new Map<string, ClusterSuggestion>();
  for (const r of rows) {
    const category = r.category as string;
    const key = `${category}::${r.district ?? "any"}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = { key, category, district: r.district, caseIds: [], sampleTitles: [], size: 0 };
      buckets.set(key, bucket);
    }
    bucket.caseIds.push(r.id);
    if (bucket.sampleTitles.length < 3 && r.title) bucket.sampleTitles.push(r.title);
    bucket.size++;
  }

  return Array.from(buckets.values())
    .filter((b) => b.size >= minSize)
    .sort((a, b) => b.size - a.size);
}
