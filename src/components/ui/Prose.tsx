import { cn } from "@/lib/cn";
import { YouTubeEmbed } from "@/components/blocks/YouTubeEmbed";

/** Placed by scripts/youtube-videos.mjs where an inline MP4 was replaced by a YouTube video. */
const YOUTUBE_MARKER = /<!--youtube:([\w-]{11})-->/;

/**
 * Renders rich text that was sanitized with an allow-list at import time
 * (scripts/import-content.mjs). Never pass user input here.
 * `<!--youtube:ID-->` markers become the click-to-load YouTube player.
 */
export function Prose({ html, invert, className, videoTitle = "Video" }: { html: string; invert?: boolean; className?: string; videoTitle?: string }) {
  const classes = cn("prose-content", invert && "prose-invert", className);
  if (!YOUTUBE_MARKER.test(html)) return <div className={classes} dangerouslySetInnerHTML={{ __html: html }} />;

  // split() with a capture group alternates: html, id, html, id, …
  const parts = html.split(new RegExp(YOUTUBE_MARKER.source, "g"));
  return (
    <div className={classes}>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <YouTubeEmbed key={i} id={part} title={videoTitle} />
        ) : (
          part.trim() && <div key={i} className="space-y-4" dangerouslySetInnerHTML={{ __html: part }} />
        ),
      )}
    </div>
  );
}
