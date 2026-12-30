import { connection } from "next/server";
import { one, usesSupabase } from "@/lib/db";
import { models } from "@/lib/gemini/client";
import { LOCAL_EMBED_MODEL } from "@/lib/search/local-embed";
import { hasVectors } from "@/lib/search/vector";
import { embedLocalQuery } from "@/lib/search/local-embed";

/**
 * GET /api/health — index status and model configuration (no secrets). With ?search=1 it also loads the search model
 * and reports whether search by meaning works here: without it search quietly falls back to matching words.
 */
export async function GET(request: Request) {
  await connection();
  const search = new URL(request.url).searchParams.get("search") === "1" ? await searchModel() : undefined;
  let chunks = 0;
  let indexOk = false;
  try {
    chunks = (await one<{ n: number }>("SELECT COUNT(*)::int AS n FROM chunks"))!.n;
    indexOk = chunks > 0;
  } catch {
    /* index missing */
  }
  const vectors = await hasVectors().catch(() => false);
  return Response.json(
    {
      ok: indexOk && Boolean(process.env.GEMINI_API_KEY),
      index: { keyword: indexOk, chunks, vectors },
      database: usesSupabase() ? "supabase" : "local",
      models: { generate: models.generate, fast: models.fast, embeddings: `${LOCAL_EMBED_MODEL} (local)` },
      ...(search ? { search_model: search } : {}),
      gemini_key_set: Boolean(process.env.GEMINI_API_KEY),
    },
    { status: indexOk ? 200 : 503 },
  );
}

async function searchModel(): Promise<{ ok: boolean; ms: number }> {
  const t0 = Date.now();
  const ok = await embedLocalQuery("light", 60_000).then((v) => v.length === 384, (e) => (console.error("[health] search model:", (e as Error).message), false));
  return { ok, ms: Date.now() - t0 };
}
