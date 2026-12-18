import React, { useState } from "react";
import { Bookmark, Search, ArrowUpRight, BookOpen } from "lucide-react";

import { subjects } from "./subjects";
export default function Library({
  cards: questions,
  select,
  readOnly = false,
  saved,
  expired,
  current,
  initialSubject = "",
}) {
  const [subject, S] = useState(initialSubject),
    [topic, T] = useState(""),
    [query, Q] = useState(""),
    [only, B] = useState(false);
  const topics = [
    ...new Set(
      questions
        .filter((q) => !subject || q.subject === subject)
        .map((q) => q.topic),
    ),
  ];
  const hits = questions.filter(
    (q) =>
      (!subject || q.subject === subject) &&
      (!topic || topic === q.topic) &&
      (!only || saved.includes(q.i)) &&
      (q.topic + " " + q.text).toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <>
      <p className="muted">
        Class 10 · {questions.length} Gemini practice cards{" "}
        {readOnly && "· Only the host can display a card"}
      </p>
      <div className="libFilters">
        <label>
          Subject
          <select
            aria-label="Subject"
            value={subject}
            onChange={(e) => {
              S(e.target.value);
              T("");
            }}
          >
            <option value="">All subjects</option>
            {Object.entries(subjects).map(([id, s]) => (
              <option key={id} value={id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Topic
          <select
            aria-label="Topic"
            value={topic}
            onChange={(e) => T(e.target.value)}
          >
            <option value="">All topics</option>
            {topics.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="filters">
        <label className="search">
          <Search size={15} />
          <input
            aria-label="Search question text"
            value={query}
            placeholder="Search within these cards"
            onChange={(e) => Q(e.target.value)}
          />
        </label>
        <button
          className={"filter " + (only ? "chosen" : "")}
          aria-pressed={only}
          onClick={() => B(!only)}
        >
          <Bookmark size={15} />
          Saved
        </button>
      </div>
      <small className="resultCount" aria-live="polite">
        {hits.length} matching {hits.length === 1 ? "card" : "cards"}
      </small>
      <div className="qlist">
        {hits.map((q) => (
          <div className="libitem" key={q.i}>
            <button disabled={readOnly} onClick={() => select(q.i, topic)}>
              <small>
                {subjects[q.subject].short} · Gemini original · {q.topic}
              </small>
              <strong>
                {expired && q.i === current
                  ? readOnly
                    ? "Timed card hidden"
                    : "Timed card hidden — select to restart"
                  : q.text}
              </strong>
            </button>
          </div>
        ))}
        {!hits.length && (
          <p className="empty">
            {questions.length
              ? "No matching cards. Try another filter."
              : readOnly
                ? "No questions yet. Your host can generate the first card."
                : "No questions yet. Choose a subject and generate your first question with Gemini."}
          </p>
        )}
      </div>
    </>
  );
}
