/**
 * MP4 videos from the old WordPress host → YouTube (smartCAD channel).
 *
 * The MP4s (336 MB) are too large for the repository and would 404 once hpplotre.sk points to
 * Vercel. smartCAD uploads them to YouTube; paste each video's 11-character ID below and run
 * `npm run apply:videos` (or a full re-import). Videos without an ID keep their MP4 link.
 *
 * Both kinds of embed are converted:
 *  - video sections ({ type: "video", src }) get `youtubeId` and lose `src`;
 *  - inline <video> tags in rich text become a `<!--youtube:ID-->` marker, which <Prose>
 *    renders as the click-to-load YouTube player (nothing loads from Google before the click).
 *
 * The upload checklist for smartCAD is docs/videa-youtube.md.
 */

/** Upload path under /wp-content/uploads/ → YouTube video ID ("" = not uploaded yet). */
export const VIDEO_YOUTUBE = {
  "2025/11/HP-DesignJet-T870-Plotter-Printer-Product-video_CS_5456603.mp4": "",
  "2023/10/T950.mp4": "",
  "2023/10/T850multimedia.mp4": "",
  "2023/10/main.mp4": "",
  "2023/11/XL-3800-video.mp4": "",
  "2022/01/2021-12_HP-DesignJet-Z9-plus-Pro.mp4": "",
  "2021/12/2021-12_HP-DesignJet-Z6-Pro.mp4": "",
  "2020/06/2020_Planografia.mp4": "OEfJGPHFKEk",
  "2025/04/atramenty-T850T950-video.mp4": "",
  "2025/04/vodeodolnost-pigmentovych-atramentov.mp4": "",
  "2025/04/T950-video-.mp4": "",
  "2025/04/1.-Efektivita-HP-vs-Epson-video.mp4": "",
  "2025/04/2.-Kvalita-HP-vs-Epson-video-.mp4": "",
  "2025/04/3.-Bezpecnost-HP-vs-Epson-video-.mp4": "",
  "2025/04/4.-Ekologia-HP-vs-Epson-video-.mp4": "",
  "2022/10/vymena-displeja-FINAL.mp4": "",
};

const UPLOADS = /https?:\/\/(?:www\.)?hpplotre\.sk\/wp-content\/uploads\/([^"'\s?<>]+\.mp4)/i;
const idFor = (url) => {
  const m = url?.match(UPLOADS);
  const id = m ? VIDEO_YOUTUBE[decodeURIComponent(m[1])] : "";
  return id && /^[\w-]{11}$/.test(id) ? id : null;
};

/** Replace one <video>…</video> (optionally inside <figure>/<p>) whose source has a YouTube ID. */
function replaceInline(html) {
  if (!html.includes("<video")) return html;
  return html.replace(/(?:<(figure|p)>\s*)?<video\b[\s\S]*?<\/video>(?:\s*<\/(?:figure|p)>)?/g, (block) => {
    const id = idFor(block);
    return id ? `<!--youtube:${id}-->` : block;
  });
}

/** Mutates pages/posts in place; returns how many videos were switched. */
export function applyYouTube(items) {
  let n = 0;
  const walk = (node) => {
    if (Array.isArray(node)) return node.forEach(walk);
    if (!node || typeof node !== "object") return;
    if (node.type === "video" && typeof node.src === "string") {
      const id = idFor(node.src);
      if (id) {
        node.youtubeId = id;
        delete node.src;
        n++;
      }
    }
    for (const [k, v] of Object.entries(node)) {
      if (typeof v === "string" && (k === "html" || k === "excerpt")) {
        const out = replaceInline(v);
        if (out !== v) {
          n += (out.match(/<!--youtube:/g) ?? []).length - (v.match(/<!--youtube:/g) ?? []).length;
          node[k] = out;
        }
      } else if (typeof v === "object") walk(v);
    }
  };
  walk(items);
  return n;
}
