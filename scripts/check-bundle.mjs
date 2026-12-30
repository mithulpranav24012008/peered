/**
 * Does search by meaning work with only the files that get deployed? Run after `next build`: npm run check:bundle
 * Copies the traced files of /api/query to an empty folder and loads the search model there. On a computer the model
 * works even when the deployment lacks a file, because all of node_modules is present; this shows the difference.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const root = process.cwd();
const from = path.join(root, ".next/server/app/api/query");
const files = JSON.parse(fs.readFileSync(path.join(from, "route.js.nft.json"), "utf8")).files.map((f) => path.relative(root, path.resolve(from, f)));
const mb = [...new Set(files)].reduce((a, f) => a + (fs.existsSync(f) && fs.statSync(f).isFile() ? fs.statSync(f).size : 0), 0) / 1e6;
console.log(`deployed files: ${Math.round(mb)} MB (the host allows 250)`);
if (mb > 250) process.exit(1);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "peered-bundle-"));
// The deployment carries the Linux build of the runtime; add this computer's build so it can start here.
const native = `node_modules/onnxruntime-node/bin/napi-v6/${process.platform}/${process.arch}`;
if (fs.existsSync(native)) files.push(...fs.readdirSync(native).map((f) => path.join(native, f)));
for (const f of new Set(files)) {
  if (!/^(node_modules|model)\//.test(f) || !fs.existsSync(f)) continue;
  fs.mkdirSync(path.join(dir, path.dirname(f)), { recursive: true });
  fs.cpSync(f, path.join(dir, f), { dereference: true, recursive: true });
}
const code = `const t = Date.now(); const { pipeline, env } = await import("@huggingface/transformers"); env.localModelPath = "./model"; env.allowRemoteModels = false; env.cacheDir = "./none";
const f = await pipeline("feature-extraction", "Xenova/multilingual-e5-small", { dtype: "q8" }); const v = await f("query: light", { pooling: "mean", normalize: true }); console.log("search model works from the deployed files alone:", v.dims.join("x"), "in", Date.now() - t, "ms");`;
fs.writeFileSync(path.join(dir, "run.mjs"), code);
const r = spawnSync(process.execPath, ["run.mjs"], { cwd: dir, encoding: "utf8", timeout: 120_000 });
fs.rmSync(dir, { recursive: true, force: true });
console.log((r.stdout || r.stderr).trim().split("\n").slice(0, 6).join("\n"));
process.exit(r.status ?? 1);
