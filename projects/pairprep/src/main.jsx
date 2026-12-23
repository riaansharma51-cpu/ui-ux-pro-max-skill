import ActionButton from "./ActionButton";
import React, { useState, useRef, useEffect, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import {
  MessagesSquare,
  Sticker,
  Sparkles,
  SlidersHorizontal,
  Check,
  LibraryBig,
  LockKeyhole,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  Smile,
  Send,
  Timer,
  Play,
  Pause,
  Bookmark,
  Layers,
  Maximize2,
  Minimize2,
  X,
  CheckCheck,
  Search,
  GraduationCap,
  ArrowUpRight,
  Upload,
  LogOut,
  RotateCcw,
  Lightbulb,
} from "lucide-react";
import "@fontsource-variable/dm-sans/index.css";
import "@fontsource-variable/outfit/index.css";
import { subjects, art, topics } from "./subjects";
import Entrance from "./Entrance";
import TopicBrowser from "./TopicBrowser";
import Library from "./Library";
import GifPacks, { GifImage } from "./GifPacks";
import { MediaPack, RichText, sticker } from "./MediaExtras";
import OnlineGifs from "./OnlineGifs";

import "./style.css";
import "./glass.css";
import "./motion.css";
const Emoji = lazy(() => import("emoji-picker-react"));
const pad = (n) => String(n).padStart(2, "0");
const clock = (n) => pad(Math.floor(n / 60)) + ":" + pad(n % 60);
const pic = (s) => "/person" + (s === 1 ? 1 : 2) + ".svg";
function initial() {
  return {
    seat: null,
    names: ["", ""],
    chat: [],
    deck: { q: 0, duration: 120, ends: 0 },
    saved: [],
  };
}
async function request(body, before) {
  const r = await fetch(
    "/api/room" + (before ? "?before=" + encodeURIComponent(before) : ""),
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          ...(body.action === "login" ? {signal: AbortSignal.timeout(20000)} : {}),
          body: JSON.stringify(body),
        }
      : { cache: "no-store", signal: AbortSignal.timeout(15000) },
  );
  if (!r.headers.get("content-type")?.includes("application/json")) {
    throw Error("Room service is unavailable. Please try again.");
  }
  const v = await r.json();
  if (!r.ok && !v.locked)
    throw Error(v.error || "The room could not be reached.");
  return v;
}
function Avatar({ seat, size = "small" }) {
  return <img className={"avatar " + size} src={pic(seat)} alt="" />;
}
const Notice = React.createContext("");
function Modal({ title, close, children, wide = false }) {
  const ref = useRef(null);
  const [leaving, setLeaving] = useState(false);
  const dismiss = () => setLeaving(true);
  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(
      close,
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 145,
    );
    return () => clearTimeout(timer);
  }, [leaving, close]);
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={wide ? "wide" : ""}
      data-leaving={leaving || undefined}
      onCancel={(e) => {
        e.preventDefault();
        dismiss();
      }}
      onClick={(e) => {
        if (e.target === ref.current) dismiss();
      }}
    >
      <div className="modalHead">
        <h2>{title}</h2>
        <button className="iconbtn" aria-label="Close dialog" onClick={dismiss}>
          <X size={20} />
        </button>
      </div>
      {children}
      <Notice.Consumer>
        {(e) =>
          e && (
            <p className="inlineError" role="alert">
              {e}
            </p>
          )
        }
      </Notice.Consumer>
    </dialog>
  );
}
function App() {
  const [data, setData] = useState(initial),
    [mode, setMode] = useState("loading"),
    [syncFailed, setSyncFailed] = useState(false),
    [expanded, setExpanded] = useState(false),
    [modal, M] = useState(""),
    [text, T] = useState(""),
    [librarySubject, LS] = useState(""),
    [ask, A] = useState(""),
    [hintBy, HB] = useState(""),
    [now, N] = useState(Date.now()),
    [err, E] = useState(""),
    [busy, B] = useState(false),
    [draft, chooseSubject] = useState(""),
    [focus, chooseFocus] = useState(""),
    [extracting, XQ] = useState(false),
    [hint, H] = useState(""),
    [key, K] = useState(""),
    [custom, C] = useState("120"),
    [link, L] = useState(""),
    [gifSearch, G] = useState(""),
    [older, O] = useState(false);
  const scroll = useRef(),
    input = useRef(),
    mutating = useRef(false),
    version = useRef(0),
    atBottom = useRef(true),
    upload = useRef();
  const { seat, names, chat, deck, saved } = data,
    host = seat === 0,
    canGenerate = data.canGenerate,
    catalog = (data.extra || []).filter(
      (it) => it.generated === true && Object.hasOwn(subjects, it.subject),
    ),
    q = catalog.find((it) => it.i === deck.q),
    selected = (host && draft) || q?.subject || "",
    subject = subjects[selected],
    selectedTopic = deck.topic || "",
    batch = catalog.filter(
      (it) =>
        it.subject === q?.subject &&
        (!selectedTopic || it.topic === selectedTopic),
    ),
    pos = batch.findIndex((it) => it.i === deck.q),
    peer = 1 - seat,
    remaining = Math.max(0, Math.ceil((deck.ends - now) / 1000)),
    expired = !!deck.ends && remaining === 0,
    running = !!deck.ends && !expired;
  const accept = (v) => {
    chooseSubject("");
    chooseFocus("");
    setSyncFailed(false);
    if (v.locked) {
      version.current++;
      T(""); K(""); H(""); A("");
      setMode("locked");
      M("");
      setData(initial());
    } else {
      setMode("live");
      setData(v);
    }
  };
  useEffect(() => {
    let active = true;
    request()
      .then((v) => active && accept(v))
      .catch((e) => {
        if (active) {
          setMode("error");
          E(e.message);
        }
      });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    if (mode !== "live") return;
    let active = true;
    let reading = false;
    const refresh = async () => {
      if (reading || mutating.current || document.hidden) return;
      reading = true;
      const v = version.current;
      try {
        const next = await request();
        if (active && v === version.current && !mutating.current) {
          setSyncFailed(false);
          if (next.locked || next.seat !== seat) accept(next);
          else
            setData((old) => ({
              ...next,
              chat: [
                ...old.chat.filter(
                  (m) => Number(m.id) < Number(next.chat[0]?.id),
                ),
                ...next.chat,
              ],
            }));
        }
      } catch (e) {
        if (active && v === version.current) setSyncFailed(true);
      } finally { reading = false; }
    };
    const t = setInterval(refresh, 3000);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("online", refresh);
    return () => {
      active = false;
      clearInterval(t);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("online", refresh);
    };
  }, [mode, seat]);
  useEffect(() => {
    if (!deck.ends) return;
    const t = setInterval(() => N(Date.now()), 250);
    return () => clearInterval(t);
  }, [deck.ends]);
  useEffect(() => {
    H("");
    HB("");
    A("");
  }, [deck.q, expired]);
  useEffect(() => {
    if (scroll.current && atBottom.current)
      scroll.current.scrollTop = scroll.current.scrollHeight;
  }, [chat.at(-1)?.id]);
  useEffect(() => {
    if (err && mode === "live") {
      const t = setTimeout(() => E(""), 6500);
      return () => clearTimeout(t);
    }
  }, [err, mode]);
  async function act(body) {
    if (mutating.current) return false;
    if (mode === "locked") {
      M("login");
      return false;
    }
    if (mode !== "live") {
      E("Please connect to the room first.");
      return false;
    }
    mutating.current = true;
    version.current++;
    B(true);
    XQ(body.action === "generate");
    try {
      {
        const v = await request(body);
        if (v.locked) {
          accept(v);
          return false;
        }
        if (body.action === "hint") {
          H(v.hint);
          HB(
            v.offline
              ? "AI unavailable · showing the card hint"
              : v.by || "Card hint",
          );
        } else
          setData((old) => ({
            ...v,
            chat: [
              ...old.chat.filter((m) => Number(m.id) < Number(v.chat[0]?.id)),
              ...v.chat,
            ],
          }));
      }
      N(Date.now());
      return true;
    } catch (e) {
      E(e.message);
      return false;
    } finally {
      XQ(false);
      mutating.current = false;
      B(false);
    }
  }
  const setDeck = (
    i = deck.q,
    d = deck.duration,
    run = false,
    topic = selectedTopic,
  ) => act({ action: "deck", q: i, duration: d, run, topic });
  const fresh = async (sub, t) => {
    if (!sub || !canGenerate) return;
    if (
      await act({
        action: "generate",
        subject: sub,
        topic: t,
        revision: deck.revision,
      })
    ) {
      chooseSubject("");
      chooseFocus("");
    }
  };
  const pick = (id) => {
    chooseSubject(id);
    chooseFocus("");
  };
  async function send(kind = "text", s = text) {
    if (!s.trim()) return;
    atBottom.current = true;
    if (await act({ action: "send", kind, text: s.trim() })) {
      if (kind === "text") T("");
      M("");
      L("");
      input.current?.focus();
    }
  }
  const lib = () => {
    LS("");
    M("library");
  };
  const close = React.useCallback(() => M(""), []);
  const showInfo = () => {
    M(mode === "locked" ? "login" : "room");
  };
  const login = async (e) => {
    e.preventDefault();
    B(true);
    E("");
    try {
      await request({ action: "login", key });
      const session = await request();
      if (session.locked)
        throw Error(
          "The session cookie was blocked. Open the preview in a new tab and sign in again.",
        );
      accept(session);
      K("");
      M("");
    } catch (e) {
      E(e.message);
    } finally {
      B(false);
    }
  };
  const scrollHistory = async () => {
    try {
      const v = await request(null, chat[0].id);
      if (v.locked || v.seat !== seat) { accept(v); return; }
      if (!v.chat?.length) {
        O(true);
        return;
      }
      atBottom.current = false;
      setData((o) => ({ ...o, chat: [...v.chat, ...o.chat] }));
      O(v.chat.length < 40);
    } catch (e) {
      E(e.message);
    }
  };
  if (mode !== "live")
    return (
      <Entrance
        mode={mode}
        code={key}
        setCode={K}
        login={login}
        busy={busy}
        error={err}
      />
    );
  return (
    <Notice.Provider value={err}>
      <div className="landscape" />
      <header className="top">
        <div className="bar">
          <a className="brand" href="/" aria-label="PairPrep home">
            <img src="/mark.svg" alt="" />
            PairPrep<span>.</span>
          </a>
          <nav>
            <button
              className={modal !== "library" ? "active" : ""}
              onClick={close}
            >
              <MessagesSquare />
              Study room
            </button>
            <button
              className={modal === "library" ? "active" : ""}
              onClick={lib}
            >
              <LibraryBig />
              Your questions
            </button>
          </nav>
          <button
            className="profile"
            onClick={showInfo}
            aria-label="Room members"
          >
            <span className="pair">
              <Avatar seat={1} />
              <Avatar seat={0} />
            </span>
            <ChevronDown size={14} />
          </button>
        </div>
      </header>
      <main>
        <section className="hero">
          <div className="over">
            <i /> DUO WORKSPACE
          </div>
          <h1>
            The study room<span>.</span>
            <svg className="rays" viewBox="0 0 36 40" aria-hidden="true">
              <path d="M5 22 10 6M14 26 26 14M18 34 32 32" />
            </svg>
          </h1>
          <p>A little chat, a little practice. Better together.</p>
          <button className="private" onClick={showInfo}>
            <LockKeyhole size={14} /> Private room <b>·</b> 2 seats
          </button>
        </section>
        <section className="subjectShelf" aria-label="Choose a study subject">
          <div className="shelfLabel">
            <span>STUDY SUBJECTS</span>
            <i />
            <small>Class X · CBSE</small>
          </div>
          <div className="subjectRail">
            {Object.entries(subjects).map(([id, sub]) => (
              <button
                key={id}
                type="button"
                aria-pressed={selected === id}
                disabled={busy || !host}
                className={"course " + (selected === id ? "current" : "")}
                style={{ "--tint": sub.tint }}
                onClick={() => pick(id)}
              >
                <div className="courseArt">
                  <img src={art(sub.icon)} alt="" />
                </div>
                <div className="courseCopy">
                  <strong>{sub.short}</strong>
                  <small>{topics[id].length} topics</small>
                </div>
                {selected === id && (
                  <span className="selectedMark">
                    <Check size={10} />
                  </span>
                )}
              </button>
            ))}
          </div>
        </section>
        <div className={"workspace" + (expanded ? " largeDeck" : "")}>
          <section className="panel chat">
            <div className="panelhead">
              <div className="tile apricot">
                <MessagesSquare />
              </div>
              <div>
                <h2>Duo chat</h2>
                <div className="sub">
                  <i className="dot" />
                  {names[peer]} & you
                </div>
              </div>
              <button
                className="iconbtn end"
                aria-label="Chat details"
                onClick={showInfo}
              >
                <MoreHorizontal />
              </button>
            </div>
            <div
              className="transcript"
              ref={scroll}
              onScroll={() => {
                const e = scroll.current;
                atBottom.current =
                  e.scrollHeight - e.scrollTop - e.clientHeight < 55;
              }}
            >
              {mode === "live" && chat.length >= 40 && !older && (
                <button className="load" onClick={scrollHistory}>
                  Load earlier messages
                </button>
              )}
              {mode === "live" &&
                chat.map((m, i) => {
                  const mine = m.seat === seat,
                    day = new Date(m.created).toDateString(),
                    isNew =
                      !i ||
                      new Date(chat[i - 1].created).toDateString() !== day;
                  return (
                    <React.Fragment key={m.id}>
                      {isNew && (
                        <div className="date">
                          <span>
                            {day === new Date().toDateString()
                              ? "Today"
                              : new Date(m.created).toLocaleDateString(
                                  undefined,
                                  {
                                    month: "short",
                                    day: "numeric",
                                    year: "numeric",
                                  },
                                )}
                          </span>
                        </div>
                      )}
                      <div className={"msg " + (mine ? "mine" : "")}>
                        <Avatar seat={m.seat} />
                        <div className="msgContent">
                          <div className="meta">
                            <strong>{mine ? "You" : names[m.seat]}</strong>
                            <span>
                              {new Date(m.created).toLocaleTimeString("en-US", {
                                hour: "numeric",
                                minute: "2-digit",
                              })}
                            </span>
                            {mine && <CheckCheck size={13} />}
                          </div>
                          {m.kind === "text" ? (
                            <div className="bubble">
                              <RichText text={m.text} />
                            </div>
                          ) : m.kind === "sticker" ? (
                            <img
                              className="sentSticker"
                              src={art(m.text)}
                              alt={sticker(m.text)?.title || "Study sticker"}
                            />
                          ) : (
                            <div className="gifmsg">
                              <GifImage src={m.text} />
                              <b>GIF</b>
                            </div>
                          )}
                        </div>
                      </div>
                    </React.Fragment>
                  );
                })}
              {((mode === "live" && !chat.length) ||
                mode === "locked" ||
                mode === "error") && (
                <div className="empty">
                  <MessagesSquare />
                  <h3>
                    {mode === "locked"
                      ? "Your seat is waiting"
                      : mode === "error"
                        ? "Connection unavailable"
                        : "Start your conversation"}
                  </h3>
                  {mode === "locked" ? (
                    <button onClick={() => M("login")}>Unlock room</button>
                  ) : mode === "error" ? (
                    <button onClick={() => location.reload()}>Reconnect</button>
                  ) : (
                    <p>Say hello to {names[peer]}.</p>
                  )}
                </div>
              )}
            </div>
            <form
              className="composer"
              onSubmit={(e) => {
                e.preventDefault();
                send();
              }}
            >
              <input
                maxLength="3000"
                ref={input}
                value={text}
                onChange={(e) => T(e.target.value)}
                aria-label="Message"
                placeholder="Message your study partner…"
              />
              <button
                type="button"
                className="iconbtn"
                aria-label="Choose an emoji"
                onClick={() => M("emoji")}
              >
                <Smile size={21} />
              </button>
              <button
                type="button"
                className="iconbtn stickerButton"
                aria-label="Choose a sticker"
                onClick={() => M("stickers")}
              >
                <Sticker size={19} />
              </button>
              <button
                type="button"
                className="gifbtn"
                aria-label="Choose a GIF"
                onClick={() => {
                  G("");
                  M("gif");
                }}
              >
                GIF
              </button>
              <ActionButton
                type="submit"
                className="send"
                aria-label="Send message"
                disabled={busy}
              >
                <Send size={18} />
              </ActionButton>
            </form>
          </section>
          <section className="panel deck">
            <div className="panelhead">
              <div className="tile violet">
                <Layers />
              </div>
              <div>
                <h2>Practice deck</h2>
                <div className="sub">
                  {host
                    ? "You control the deck"
                    : `Following ${names[0]}’s deck`}
                </div>
              </div>
              <button
                className="iconbtn end"
                aria-pressed={expanded}
                aria-label="Larger question box"
                title="Larger question box"
                onClick={() => setExpanded((v) => !v)}
              >
                {expanded ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
              </button>
              <button
                className="iconbtn"
                aria-label="Browse question library"
                onClick={lib}
              >
                <LibraryBig size={19} />
              </button>
            </div>
            <div className="deckbody">
              {!q || (host && draft) ? (
                <div className="newDeck">
                  <div className="decklabel">
                    <span>
                      <i />
                      FRESH PRACTICE
                    </span>
                    <Sparkles size={15} />
                  </div>
                  <div
                    key={selected || "intro"}
                    className="deckBlank"
                    style={{ "--tint": subject?.tint || "#e5dcf3" }}
                  >
                    <div className="blankArt">
                      <img src={art(subject?.icon || "books")} alt="" />
                    </div>
                    <small>
                      {" "}
                      {selected ? "SUBJECT SELECTED" : "YOUR NEXT SESSION"}
                    </small>
                    <h3>
                      {!host
                        ? "Waiting for the first question"
                        : selected
                          ? subject.name
                          : "What are we studying?"}
                    </h3>
                    <p>
                      {!host
                        ? `When ${names[0]} opens a question, it will appear here automatically.`
                        : selected
                          ? "Choose a focus, then ask Gemini for a fresh question."
                          : "Pick a subject above to start your practice deck."}
                    </p>
                  </div>
                  {selected && (
                    <div className="field">
                      <span>Practice topic</span>
                      <button
                        className="browseTrigger"
                        type="button"
                        aria-label={
                          "Choose practice topic: " + (focus || "Any topic")
                        }
                        aria-haspopup="dialog"
                        disabled={busy}
                        onClick={() => M("topics")}
                      >
                        <span>{focus || "Any topic"}</span>
                        <ChevronDown size={15} />
                      </button>
                    </div>
                  )}
                  {host && (
                    <>
                      <ActionButton
                        className="start"
                        disabled={!selected || busy || !canGenerate}
                        onClick={() => fresh(selected, focus)}
                      >
                        <Sparkles size={16} />
                        {extracting ? "Generating…" : "Generate question"}
                      </ActionButton>
                      <p className="extractNote" role="status">
                        {!selected
                          ? "No question is generated until you choose."
                          : !canGenerate
                            ? "Gemini is not connected. Configure server-side generation to begin."
                            : "Original Gemini practice, not an official past-paper question."}
                      </p>
                    </>
                  )}
                  {q && (
                    <button
                      className="secondary"
                      onClick={() => chooseSubject("")}
                    >
                      Back to current question
                    </button>
                  )}
                </div>
              ) : (
                <>
                  <div className="decklabel">
                    <span>
                      <i /> QUESTION CARD
                    </span>
                    <strong>
                      {pad(pos + 1)} <em>/ {pad(batch.length)}</em>
                    </strong>
                  </div>
                  <article
                    key={deck.q}
                    className={"question " + (expired ? "timeUp" : "")}
                    style={{ "--cardTint": subject.tint }}
                  >
                    <div className="qtop">
                      <span className="subject">
                        <GraduationCap size={14} />
                        {subject.short}
                      </span>
                      <button
                        className={
                          "bookmark " + (saved.includes(deck.q) ? "on" : "")
                        }
                        onClick={() =>
                          act({
                            action: "save",
                            q: deck.q,
                            on: !saved.includes(deck.q),
                          })
                        }
                        aria-label={
                          saved.includes(deck.q)
                            ? "Unsave question"
                            : "Save question"
                        }
                      >
                        <Bookmark size={17} />
                      </button>
                    </div>
                    <div className="year">
                      Gemini original <span>•</span> {q.marks}{" "}
                      {q.marks === 1 ? "mark" : "marks"}
                    </div>
                    {expired ? (
                      <div className="expiredCard" role="status">
                        <img src={art("hourglass-not-done")} alt="" />
                        <div>
                          <h3>Time’s up!</h3>
                          <p>Ready for the next card?</p>
                        </div>
                      </div>
                    ) : (
                      <h3>{q.text}</h3>
                    )}
                    <button
                      disabled={!host}
                      className="topicSelect"
                      onClick={() => pick(q.subject)}
                      title="Change practice topic"
                    >
                      <SlidersHorizontal size={13} />
                      {q.topic}
                    </button>
                    <div className="geometry" aria-hidden="true">
                      <svg viewBox="0 0 160 100">
                        <g fill="none" stroke="currentColor" strokeWidth="1.4">
                          <path d="M50 85 127 9 147 88Z M71 76 122 26 136 79Z" />
                          <path d="M34 93Q36 59 57 53M16 90L44 24 83 89M37 43L56 42M42 25L42 15M45 16L49 24" />
                          <circle cx="44" cy="27" r="4" />
                          <path d="M123 15l5 1m-12 5 4 3m-12 4 5 3m-13 5 4 2m-12 6 5 2m-12 6 4 3m-12 6 5 2" />
                        </g>
                      </svg>
                    </div>
                  </article>
                  <div className="decknav">
                    <button
                      className="hint"
                      disabled={expired || busy}
                      onClick={async () => {
                        M("hint");
                        H("");
                        HB("");
                        await act({ action: "hint", q: deck.q });
                      }}
                    >
                      <Lightbulb size={16} />
                      Get a hint
                    </button>
                    {host && (
                      <div>
                        <button
                          className="arrow"
                          onClick={() =>
                            setDeck(
                              batch[(pos - 1 + batch.length) % batch.length].i,
                            )
                          }
                          disabled={busy || batch.length < 2}
                          aria-label="Previous question"
                        >
                          <ChevronLeft />
                        </button>
                        <ActionButton
                          className="arrow nextAction"
                          disabled={busy || !canGenerate}
                          onClick={() => fresh(q.subject, selectedTopic)}
                          aria-label="Next question"
                        >
                          {extracting ? "Generating…" : "Next question"}
                          <ChevronRight />
                        </ActionButton>
                      </div>
                    )}
                  </div>
                  <p className="extractNote" role="status">
                    <Sparkles size={12} />
                    {!host
                      ? "The host controls the question and timer."
                      : extracting
                        ? "Creating a new question with Gemini…"
                        : canGenerate
                          ? "Next question creates a fresh Gemini original."
                          : "Gemini is offline. No new questions can be generated."}
                  </p>
                  <div className="timerline">
                    <div className="clockicon">
                      <Timer size={20} />
                    </div>
                    <div>
                      <h4>Question timer</h4>
                      <p>
                        {running
                          ? "Question hides when time is up."
                          : expired
                            ? "Time is up. Restart to reveal."
                            : "Set your display duration."}
                      </p>
                    </div>
                    <button
                      disabled={!host}
                      className="dur"
                      onClick={() => {
                        C(String(deck.duration));
                        M("duration");
                      }}
                    >
                      {running
                        ? clock(remaining)
                        : deck.duration % 60 === 0
                          ? deck.duration / 60 + " min"
                          : deck.duration + " sec"}
                      <ChevronDown size={13} />
                    </button>
                  </div>
                  {host && (
                    <ActionButton
                      className="start"
                      disabled={busy}
                      onClick={() => setDeck(deck.q, deck.duration, !running)}
                    >
                      {running ? (
                        <Pause size={15} />
                      ) : expired ? (
                        <RotateCcw size={15} />
                      ) : (
                        <Play size={15} />
                      )}{" "}
                      {running
                        ? "Stop timer"
                        : expired
                          ? "Restart timer"
                          : "Start timer"}
                    </ActionButton>
                  )}
                </>
              )}
            </div>
          </section>
        </div>
        <footer>
          <span>
            <LockKeyhole size={13} /> Just the two of you.
          </span>
          <button onClick={showInfo}>
            <i className="dot" />
            {syncFailed ? "Connection interrupted · retrying" : data.preview ? "Shared preview" : "Database connected"}
          </button>
        </footer>
      </main>
      {modal === "room" && (
        <Modal title="Room details" close={close}>
          <p className="muted">
            A private workspace with two seats.{" "}
            {data.preview
              ? "Preview data is shared between devices and resets when the server restarts."
              : "A seat code is required to access this chat."}
          </p>
          <p className="muted" role="status">{syncFailed
            ? "Room updates paused. Reconnecting automatically…"
            : data.preview ? "Signed in · temporary preview database" : "Signed in · shared database read confirmed"}</p>
          {names.map((n, i) => (
            <div className="member" key={i}>
              <Avatar seat={i} size="medium" />
              <strong>{n}</strong>
              <span>
                {i === 0 ? "Deck host" : "Study partner"}
                {i === seat ? " · You" : ""}
              </span>
            </div>
          ))}
          {mode === "live" && (
            <button
              className="secondary"
              onClick={async () => {
                try {
                  await request({ action: "logout" });
                  accept({locked:true});
                  E("");
                  T("");
                  K("");
                  M("");
                } catch (e) {
                  E(e.message);
                }
              }}
            >
              <LogOut size={16} />
              Lock my seat
            </button>
          )}
        </Modal>
      )}
      {modal === "topics" && selected && (
        <Modal wide title="Choose a practice topic" close={close}>
          <TopicBrowser
            key={selected}
            subject={selected}
            value={focus}
            select={(t) => {
              chooseFocus(t);
              close();
            }}
          />
        </Modal>
      )}
      {modal === "library" && (
        <Modal wide title="Your questions" close={close}>
          <Library
            cards={catalog}
            readOnly={!host}
            select={async (i, t) => {
              if (await setDeck(i, deck.duration, false, t)) {
                chooseSubject("");
                close();
              }
            }}
            saved={saved}
            expired={expired}
            current={deck.q}
            initialSubject={librarySubject}
          />
        </Modal>
      )}
      {modal === "duration" && (
        <Modal title="Question timer" close={close}>
          <p className="muted">
            How long should the card stay visible once you start?
          </p>
          <div className="presets">
            {[30, 60, 120, 300].map((n) => (
              <button
                className={+custom === n ? "chosen" : ""}
                onClick={() => C(String(n))}
                key={n}
              >
                {n < 60 ? n + " sec" : n / 60 + " min"}
              </button>
            ))}
          </div>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (await setDeck(deck.q, Number(custom))) close();
            }}
          >
            <label className="field">
              Custom duration (seconds)
              <input
                required
                type="number"
                min="5"
                max="3600"
                value={custom}
                onChange={(e) => C(e.target.value)}
              />
            </label>
            <ActionButton type="submit" disabled={busy} className="start">
              Set duration
            </ActionButton>
          </form>
        </Modal>
      )}
      {modal === "hint" && q && (
        <Modal title="Study assist" close={close}>
          <div className="assistLabel">
            <Sparkles size={14} />
            {busy ? "Thinking…" : hintBy || "Card hint"}
          </div>
          <div className="hintbox" role="status">
            {expired
              ? "Time’s up! Restart the timer to revisit this card."
              : busy
                ? "Finding a helpful explanation…"
                : hint || q.hint}
          </div>
          {!expired && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (await act({ action: "hint", q: deck.q, ask: ask.trim() }))
                  A("");
              }}
            >
              <label className="field">
                Ask about this card
                <input
                  placeholder={"Explain the first step…"}
                  maxLength={400}
                  required
                  value={ask}
                  disabled={busy || mode !== "live"}
                  onChange={(e) => A(e.target.value)}
                />
              </label>
              <ActionButton
                type="submit"
                className="start"
                disabled={busy || !ask.trim() || mode !== "live"}
              >
                <Sparkles size={15} />
                Ask study assist
              </ActionButton>
            </form>
          )}
        </Modal>
      )}
      {modal === "emoji" && (
        <Modal title="Choose an emoji" close={close}>
          <p className="packTitle">PAIRPREP CUSTOM EMOJI</p>
          <MediaPack
            small
            choose={(id) => {
              T((t) => (t + `:pp-${id}:`).slice(0, 3000));
              close();
              input.current?.focus();
            }}
          />
          <p className="packTitle">UNICODE EMOJI</p>
          <Suspense fallback={<p>Loading emoji…</p>}>
            <Emoji
              width="100%"
              height={390}
              emojiStyle="native"
              lazyLoadEmojis
              searchPlaceHolder="Search emojis"
              previewConfig={{ showPreview: false }}
              onEmojiClick={(e) => {
                T((t) => (t + e.emoji).slice(0, 3000));
                close();
                input.current?.focus();
              }}
            />
          </Suspense>
        </Modal>
      )}
      {modal === "stickers" && (
        <Modal title="Study stickers" close={close}>
          <p className="muted">
            A little encouragement for your study partner.
          </p>
          <MediaPack choose={(id) => send("sticker", id)} />
        </Modal>
      )}
      {modal === "gif" && (
        <Modal title="Send a GIF" close={close}>
          <label className="search">
            <Search size={16} />
            <input
              value={gifSearch}
              onChange={(e) => G(e.target.value)}
              aria-label="Search GIFs"
              placeholder="Search all packs…"
            />
          </label>
          <GifPacks
            query={gifSearch}
            clear={() => G("")}
            send={(url) => send("gif", url)}
          />
          <OnlineGifs query={gifSearch} choose={(url) => send("gif", url)} />
          <p className="muted">
            Share any GIF using a direct image link or a file.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!link.startsWith("https://")) {
                E("Use an HTTPS GIF link.");
                return;
              }
              send("gif", link);
            }}
          >
            <label className="field">
              GIF link
              <input
                type="url"
                required
                placeholder="https://…/image.gif"
                value={link}
                onChange={(e) => L(e.target.value)}
              />
            </label>
            <ActionButton type="submit" className="start" disabled={busy}>
              <Send size={15} />
              Send GIF
            </ActionButton>
          </form>
          <input
            hidden
            type="file"
            accept="image/gif"
            ref={upload}
            onChange={(e) => {
              const f = e.target.files[0];
              if (!f) return;
              if (f.type !== "image/gif" || f.size > 600000) {
                E("Choose a GIF under 600 KB.");
                return;
              }
              const r = new FileReader();
              r.onload = () => send("gif", String(r.result));
              r.readAsDataURL(f);
            }}
          />
          <button className="secondary" onClick={() => upload.current.click()}>
            <Upload size={16} />
            Upload a GIF (up to 600 KB)
          </button>
        </Modal>
      )}
      {err && !modal && (
        <div className="toast" role="alert">
          {err}
          <button aria-label="Dismiss alert" onClick={() => E("")}>
            <X size={14} />
          </button>
        </div>
      )}
    </Notice.Provider>
  );
}
createRoot(document.getElementById("root")).render(<App />);
