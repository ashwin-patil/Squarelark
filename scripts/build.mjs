import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";
import { writeIcons } from "./icons.mjs";

await writeIcons("public");
execFileSync(process.execPath, ["node_modules/next/dist/bin/next", "build"], { stdio: "inherit" });

async function walk(directory) {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await walk(path));
    else files.push(path);
  }
  return files;
}
const files = (await walk("out")).filter(file => relative("out", file) !== "sw.js").sort();
const digest = createHash("sha256");
const source = await readFile("scripts/service-worker.js", "utf8");
digest.update(source);
for (const file of files) digest.update(relative("out", file).split(sep).join("/")).update(await readFile(file));
const version = digest.digest("hex").slice(0, 20);
const urls = ["/", ...files.map(file => "/" + relative("out", file).split(sep).map(encodeURIComponent).join("/"))];
await writeFile("out/sw.js", `const CACHE = "squarelark-${version}";\nconst ASSETS = ${JSON.stringify(urls)};\n${source}`);
console.log(`Offline build ${version}: ${urls.length} local resources precached.`);
