import { many } from "../db";
import { filterSql } from "./db";
import { tsParts } from "./query-terms";
import { rarity } from "./spell";
import type { SearchFilters } from "./types";

export interface RankedId {
  rowid: number;
  id: string;
}

/** A chapter title (A) counts most, then the section (B), then body text (D). */
const WEIGHTS = "'{0.25, 0, 0.5, 0.7}'";
/** A long pasted question has many words; the rarest ones decide. */
const MAX_RANKED = 24;

/**
 * Keyword search: each word's ts_rank, weighted by how rare the word is in the books, added up (as BM25 does; Postgres'
 * own ts_rank counts every word the same, so a common word in a title outranked the word that mattered).
 * Normalisation 1 keeps long passages from winning on length.
 */
export async function keywordSearch(query: string, filters: SearchFilters = {}, limit = 50): Promise<RankedId[]> {
  const parts = tsParts(query);
  if (!parts.length) return [];
  const weighed = await Promise.all(parts.map(async (p) => ({ query: p.query, weight: (await rarity(p.words)).reduce((a, b) => a + b, 0) })));
  const ranked = weighed.sort((a, b) => b.weight - a.weight).slice(0, MAX_RANKED);
  const { where, params } = filterSql(filters, 3 + ranked.length);
  const score = ranked.map((r, i) => `ts_rank(${WEIGHTS}, c.tsv, to_tsquery('simple', $${i + 3}), 1) * ${r.weight.toFixed(3)}`).join(" + ");
  return many<RankedId>(
    `SELECT c.rowid, c.id FROM chunks c
     WHERE c.tsv @@ to_tsquery('simple', $1) AND ${where}
     ORDER BY ${score} DESC, c.rowid
     LIMIT $2`,
    [parts.map((p) => p.query).join(" | "), limit, ...ranked.map((r) => r.query), ...params],
  );
}
