#!/usr/bin/env node
/**
 * Apply the YouTube IDs from scripts/youtube-videos.mjs to the already imported content
 * (src/content/pages.json + posts.json) without re-crawling the old site.
 *
 * Usage: npm run apply:videos
 */
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { VIDEO_YOUTUBE, applyYouTube } from "./youtube-videos.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let total = 0;
for (const name of ["pages.json", "posts.json"]) {
  const file = path.join(ROOT, "src", "content", name);
  const data = JSON.parse(await readFile(file, "utf8"));
  const n = applyYouTube(data);
  if (n) await writeFile(file, JSON.stringify(data, null, 2) + "\n");
  total += n;
}
const ids = Object.values(VIDEO_YOUTUBE).filter(Boolean).length;
const left = Object.keys(VIDEO_YOUTUBE).length - ids;
console.log(`YouTube IDs filled: ${ids}, switched now: ${total}, still on the old host: ${left}`);
