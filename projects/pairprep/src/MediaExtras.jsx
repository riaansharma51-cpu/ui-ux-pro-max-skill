import React from "react";
import media from "./media.json";
import { art } from "./subjects";
export const sticker = (id) => media.stickers.find((s) => s.id === id);
export function RichText({ text }) {
  return text.split(/(:pp-[a-z-]+:)/g).map((part, i) => {
    const s = part.startsWith(":pp-") && sticker(part.slice(4, -1));
    return s ? (
      <img
        key={i}
        className="inlineEmote"
        src={art(s.id)}
        alt={s.emoji}
        title={s.title}
      />
    ) : (
      part
    );
  });
}
export function MediaPack({ choose, small = false }) {
  return (
    <div className={small ? "emotePack" : "stickerPack"}>
      {media.stickers.map((s) => (
        <button
          key={s.id}
          title={s.title}
          aria-label={s.title}
          onClick={() => choose(s.id)}
        >
          <img loading="lazy" src={art(s.id)} alt="" />
          {!small && <span>{s.title}</span>}
        </button>
      ))}
    </div>
  );
}
