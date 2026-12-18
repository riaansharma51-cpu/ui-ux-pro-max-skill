import React, { useState } from "react";
import { ArrowUpRight, Check, Search, Shuffle } from "lucide-react";
import { subjects } from "./subjects";
import { topicGroups, syllabusSources } from "./syllabus";

const normalise = (text) =>
  text
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
export default function TopicBrowser({ subject, value, select }) {
  const [search, setSearch] = useState("");
  const words = normalise(search).split(" ");
  const groups = Object.entries(topicGroups[subject])
    .map(([group, list]) => [
      group,
      list.filter((name) =>
        words.every((word) => normalise(`${group} ${name}`).includes(word)),
      ),
    ])
    .filter(([, list]) => list.length);
  const count = groups.reduce((sum, [, list]) => sum + list.length, 0);
  return (
    <div className="topicBrowser">
      <p className="muted">{subjects[subject].name} · Class X · 2026–27</p>
      <label className="search">
        <Search size={16} />
        <input
          aria-label="Search topics"
          placeholder="Search chapters, skills or topics…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </label>
      <div className="browseMeta">
        <small role="status">
          {count} {count === 1 ? "topic" : "topics"}
        </small>
        <a href={syllabusSources[subject]} target="_blank" rel="noreferrer">
          CBSE syllabus <ArrowUpRight size={12} />
        </a>
      </div>
      <div className="browseList">
        <button
          className="anyChoice"
          aria-pressed={!value}
          onClick={() => select("")}
        >
          <Shuffle size={15} />
          Any topic in {subjects[subject].short}
          {!value && <Check size={15} />}
        </button>
        {groups.map(([group, list]) => (
          <section key={group}>
            <h3>{group}</h3>
            <div className="topicChips">
              {list.map((name) => (
                <button
                  key={name}
                  aria-pressed={value === name}
                  onClick={() => select(name)}
                >
                  {name}
                  {value === name && <Check size={13} />}
                </button>
              ))}
            </div>
          </section>
        ))}
        {!count && (
          <p className="empty">
            No matching topics. Try a chapter name or a shorter search.
          </p>
        )}
      </div>
    </div>
  );
}
