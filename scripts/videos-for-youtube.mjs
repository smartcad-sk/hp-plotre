#!/usr/bin/env node
/**
 * Helper for moving the 16 WordPress videos to YouTube (see docs/videa-youtube.md).
 *
 *   node scripts/videos-for-youtube.mjs download
 *     Downloads every video into videa-youtube/ (git-ignored), named "NN Title.mp4" with the
 *     suggested YouTube title, so a bulk upload in YouTube Studio fills the titles in by itself.
 *
 *   node scripts/videos-for-youtube.mjs ids videa-youtube/odkazy.txt
 *     Reads lines "NN https://youtu.be/XXXXXXXXXXX" (any YouTube URL form or the bare 11-char ID),
 *     writes the IDs into scripts/youtube-videos.mjs and switches the content over
 *     (same as `npm run apply:videos`).
 */
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { VIDEO_YOUTUBE } from "./youtube-videos.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "videa-youtube");
const UPLOADS = "https://hpplotre.sk/wp-content/uploads/";
const UA = "Mozilla/5.0 (compatible; hpplotre-importer)";

/** Rows of the table in docs/videa-youtube.md, in VIDEO_YOUTUBE order: { n, file, title }. */
async function rows() {
  const md = await readFile(path.join(ROOT, "docs", "videa-youtube.md"), "utf8");
  const list = [...md.matchAll(/^\|\s*(\d+)\s*\|\s*\[[^\]]*\]\(([^)]+)\)\s*\|[^|]*\|[^|]*\|\s*([^|]+?)\s*\|$/gm)].map((m) => ({
    n: Number(m[1]),
    file: decodeURIComponent(m[2].replace(UPLOADS, "")),
    title: m[3],
  }));
  const keys = Object.keys(VIDEO_YOUTUBE);
  if (list.length !== keys.length || list.some((r, i) => r.file !== keys[i])) {
    throw new Error("docs/videa-youtube.md table and VIDEO_YOUTUBE in scripts/youtube-videos.mjs are out of sync");
  }
  return list;
}

/** Windows-safe file name that keeps the Slovak title readable. */
const fileName = (r) => `${String(r.n).padStart(2, "0")} ${r.title.replace(/\s*\/\s*/g, " a ").replace(/[\\:*?"<>|]/g, "")}.mp4`;

async function download() {
  await mkdir(OUT, { recursive: true });
  for (const r of await rows()) {
    const dest = path.join(OUT, fileName(r));
    if ((await stat(dest).catch(() => null))?.size) {
      console.log("already there", fileName(r));
      continue;
    }
    const res = await fetch(UPLOADS + r.file, { headers: { "User-Agent": UA } });
    if (!res.ok) throw new Error(`${r.file}: HTTP ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.subarray(4, 8).toString() !== "ftyp") throw new Error(`${r.file}: not an MP4`);
    await writeFile(dest, buf);
    console.log("downloaded", fileName(r), `${Math.round(buf.length / 1048576)} MB`);
  }
  console.log(`\nAll videos are in ${OUT}`);
}

const ID = /(?:youtu\.be\/|[?&]v=|\/shorts\/|\/embed\/|\/live\/)([\w-]{11})|^([\w-]{11})$/;

async function ids(file) {
  const list = await rows();
  const text = await readFile(path.resolve(file), "utf8");
  let src = await readFile(path.join(ROOT, "scripts", "youtube-videos.mjs"), "utf8");
  let set = 0;
  for (const line of text.split(/\r?\n/)) {
    const m = line.trim().match(/^(\d+)[.)]?\s+(\S+)/);
    if (!m) continue;
    const row = list.find((r) => r.n === Number(m[1]));
    const id = m[2].match(ID)?.slice(1).find(Boolean);
    if (!row || !id) {
      console.warn("skipped:", line.trim());
      continue;
    }
    const key = JSON.stringify(row.file);
    src = src.replace(new RegExp(`(${key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}:\\s*)"[^"]*"`), `$1"${id}"`);
    console.log(`#${row.n} ${row.title} → ${id}`);
    set++;
  }
  await writeFile(path.join(ROOT, "scripts", "youtube-videos.mjs"), src);
  console.log(`\n${set} IDs written to scripts/youtube-videos.mjs`);
  // Separate process so the freshly written IDs are loaded.
  execFileSync(process.execPath, [path.join(ROOT, "scripts", "apply-video-ids.mjs")], { stdio: "inherit" });
}

const [cmd, arg] = process.argv.slice(2);
if (cmd === "download") await download();
else if (cmd === "ids" && arg) await ids(arg);
else console.log("Usage: node scripts/videos-for-youtube.mjs download | ids <file>");
