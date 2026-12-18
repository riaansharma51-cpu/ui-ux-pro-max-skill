import React, { useState } from "react";
import { Heart, Orbit, BookOpen } from "lucide-react";
import media from "./media.json";
const packs = [
  ["Love notes", Heart],
  ["Better together", Orbit],
  ["Study club", BookOpen],
];
const local = new Map(
  media.gifs.map(([id, title]) => ["/" + id + ".gif", title]),
);
export function GifImage({ src, lazy = false }) {
  const title = local.get(src);
  return (
    <picture>
      {title && (
        <source
          media="(prefers-reduced-motion: reduce)"
          srcSet={src.replace(/\.gif$/, ".webp")}
        />
      )}
      <img
        loading={lazy ? "lazy" : undefined}
        alt={title || "Shared animated GIF"}
        src={src}
      />
    </picture>
  );
}
export default function GifPacks({ query, clear, send }) {
  const [pack, setPack] = useState(packs[0][0]);
  const term = query.trim().toLowerCase();
  const results = media.gifs.filter(([id, name, group]) =>
    term
      ? `${name} ${group} ${id} ${group === "Better together" ? "love couple couples" : ""}`
          .toLowerCase()
          .includes(term)
      : group === pack,
  );
  return (
    <section className="packShelf" aria-label="Installed GIF packs">
      <div className="packTitle">INSTALLED PACKS</div>
      <div className="packSwitch">
        {packs.map(([name, Icon]) => (
          <button
            key={name}
            aria-pressed={!term && name === pack}
            onClick={() => {
              setPack(name);
              clear();
            }}
          >
            <Icon size={14} />
            {name}
          </button>
        ))}
      </div>
      <div className="packSummary" role="status">
        {term ? "Across all packs" : pack} <span>· {results.length} GIFs</span>
      </div>
      <div className="gifs" key={term ? "search" : pack}>
        {results.map(([id, name]) => (
          <button
            type="button"
            key={id}
            aria-label={"Send " + name}
            onClick={() => send("/" + id + ".gif")}
          >
            <GifImage lazy src={"/" + id + ".gif"} />
            <span>{name}</span>
          </button>
        ))}
      </div>
      {!results.length && (
        <p className="muted">
          No installed GIFs match. Try another word or search online.
        </p>
      )}
    </section>
  );
}
