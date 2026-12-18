import ActionButton from "./ActionButton";
import React from "react";
import {
  ArrowRight,
  KeyRound,
  LockKeyhole,
  UsersRound,
  BookOpen,
  Check,
  ShieldCheck,
} from "lucide-react";
import "./entrance.css";
export default function Entrance({ code, setCode, login, busy, mode, error }) {
  const loading = mode === "loading",
    unavailable = mode === "error";
  return (
    <div className="entrance">
      <header className="entryBar">
        <a className="brand" href="/" aria-label="PairPrep home">
          <img src="/mark.svg" alt="" />
          PairPrep<span>.</span>
        </a>
        <span className="entryTag">
          <i />
          Private study space
        </span>
      </header>
      <main className="entryMain">
        <section className="entryStory">
          <div className="entryEyebrow">
            <i /> THE DUO WORKSPACE
          </div>
          <h1>
            A little focus.
            <br />
            <em>Better together.</em>
          </h1>
          <p>
            A quiet room to chat, practise board questions and study at your own
            pace. Just you and your study partner.
          </p>
          <div className="entrySpecs">
            <span>
              <UsersRound />
              Two seats
            </span>
            <span>
              <BookOpen />
              Class 10 · CBSE
            </span>
          </div>
        </section>
        <section className="entryCard" aria-labelledby="entryTitle">
          <div className="entryCardTop">
            <span className="entryKey">
              <KeyRound size={26} />
            </span>
            <small>
              <LockKeyhole size={12} /> MEMBER ACCESS
            </small>
          </div>
          <h2 id="entryTitle">
            Unlock your seat<span>.</span>
          </h2>
          <p>Enter your two-digit room code to join your study partner.</p>
          <form onSubmit={login}>
            <label htmlFor="seatCode">Seat code</label>
            <div className="pinRow">
              <KeyRound size={18} />
              <input
                id="seatCode"
                type="password"
                inputMode="numeric"
                autoComplete="off"
                required
                pattern="[0-9]{2}"
                maxLength={2}
                placeholder="• •"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/[^0-9]/g, ""))}
                disabled={loading || unavailable || busy}
                aria-describedby={error ? "entryError" : undefined}
              />
              <span>2 DIGITS</span>
            </div>
            {error && (
              <p id="entryError" className="entryError" role="alert">
                {error}
              </p>
            )}
            {unavailable ? (
              <ActionButton
                type="button"
                onClick={() => location.reload()}
                className="enterButton"
              >
                Retry connection <ArrowRight size={17} />
              </ActionButton>
            ) : (
              <ActionButton
                type="submit"
                className="enterButton"
                disabled={busy || loading}
              >
                {busy
                  ? "Unlocking…"
                  : loading
                    ? "Connecting…"
                    : "Enter study room"}
                <ArrowRight size={18} />
              </ActionButton>
            )}
          </form>
          <div className="entryCardFoot">
            <ShieldCheck size={15} />
            Only two seats. No public sign-up.
          </div>
        </section>
      </main>
      <footer className="entryFooter">
        <span>
          <i /> PAIRPREP · STUDY ROOM
        </span>
        <span>Made for a study duo.</span>
      </footer>
    </div>
  );
}
