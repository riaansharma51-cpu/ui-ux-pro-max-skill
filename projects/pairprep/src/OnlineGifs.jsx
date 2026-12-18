import React, { useState } from "react";
import { Search } from "lucide-react";
// Search is opt-in: only the submitted query is sent to Wikimedia Commons.
export default function OnlineGifs({ query, choose }) {
  const [results, R] = useState([]),
    [status, S] = useState("");
  async function find() {
    const term = query.trim();
    if (!term) {
      S("Type a search above first.");
      return;
    }
    S("Searching…");
    R([]);
    try {
      const params = new URLSearchParams({
        action: "query",
        format: "json",
        origin: "*",
        generator: "search",
        gsrnamespace: "6",
        gsrsearch: term + " filemime:image/gif",
        gsrlimit: "12",
        prop: "imageinfo",
        iiprop: "url|mime|size",
      });
      const res = await fetch(
        "https://commons.wikimedia.org/w/api.php?" + params,
        { signal: AbortSignal.timeout(8000) },
      );
      if (!res.ok) throw Error();
      const data = await res.json();
      const hits = Object.values(data.query?.pages || {})
        .map((p) => ({
          name: p.title.replace(/^File:/, "").replace(/\.gif$/i, ""),
          ...p.imageinfo?.[0],
        }))
        .filter(
          (i) =>
            i.mime === "image/gif" &&
            i.url?.startsWith("https://") &&
            i.size < 5000000,
        );
      R(hits);
      S(
        hits.length
          ? "GIFs from Wikimedia Commons"
          : "No online matches. Try another search or paste a GIF link.",
      );
    } catch {
      S("Online GIF search is unavailable. Try a GIF link or upload instead.");
    }
  }
  return (
    <>
      <button
        className="onlineSearch"
        disabled={status === "Searching…"}
        onClick={find}
      >
        <Search size={14} />
        Search Wikimedia Commons
      </button>
      {status && (
        <p className="gifStatus" role="status">
          {status}
        </p>
      )}
      {results.length > 0 && (
        <div className="onlineGifs">
          {results.map((g) => (
            <div key={g.url}>
              <button title={"Send " + g.name} onClick={() => choose(g.url)}>
                <img loading="lazy" src={g.url} alt={g.name} />
              </button>
              <a href={g.descriptionurl} target="_blank" rel="noreferrer">
                Source & licence ↗
              </a>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
