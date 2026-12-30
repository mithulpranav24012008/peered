/**
 * Put the search model in ./model so it is deployed with the app (next.config.ts includes it). Runs before every build.
 * A new server then loads it from its own files in a few seconds; downloading 135 MB there took about a minute, and
 * search by meaning (all Tamil questions) did not work until it was done.
 * If the download fails the build goes on: the app then downloads the model when it is first needed, as before.
 */
import fs from "node:fs";
import path from "node:path";

const MODEL = "Xenova/multilingual-e5-small";
const FILES = { "config.json": 100, "tokenizer_config.json": 100, "tokenizer.json": 10_000_000, "onnx/model_quantized.onnx": 100_000_000 }; // smallest sensible size of each

for (const [file, min] of Object.entries(FILES)) {
  const to = path.join("model", MODEL, file);
  const ok = (p) => fs.existsSync(p) && fs.statSync(p).size >= min;
  if (ok(to)) continue;
  fs.mkdirSync(path.dirname(to), { recursive: true });
  const local = path.join("data", "models", MODEL, file); // already downloaded by the ingest scripts
  try {
    if (ok(local)) fs.copyFileSync(local, to, fs.constants.COPYFILE_FICLONE);
    else {
      const r = await fetch(`https://huggingface.co/${MODEL}/resolve/main/${file}`, { signal: AbortSignal.timeout(240_000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      fs.writeFileSync(`${to}.part`, Buffer.from(await r.arrayBuffer()));
      if (!ok(`${to}.part`)) throw new Error("the file is too small");
      fs.renameSync(`${to}.part`, to);
    }
    console.log(`search model: ${file} ready`);
  } catch (err) {
    console.warn(`search model: ${file} could not be fetched (${err.message}); the app will download it when needed`);
    fs.rmSync("model", { recursive: true, force: true }); // never deploy half a model
    break;
  }
}
