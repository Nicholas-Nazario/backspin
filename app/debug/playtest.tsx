"use client";

import { useEffect, useState } from "react";
import styles from "./playtest.module.css";

type Track = { title: string; artist: string; id: string };
export type Study = {
  id: string;
  graded?: boolean;
  methods: [string, string];
  rounds: { goal: string; lists: [Track[], Track[]]; enrichedSide: number }[];
};
type Vote = "left" | "right" | "tie" | "slight-left" | "slight-right";

export function Playtest({
  study,
  archived = false,
}: {
  study: Study;
  archived?: boolean;
}) {
  const key = "backspin:playtest:" + study.id;
  const [votes, setVotes] = useState<Vote[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    try {
      const stored: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
      if (
        !Array.isArray(stored) ||
        stored.length > study.rounds.length ||
        !stored.every((v) =>
          [
            "left",
            "right",
            "tie",
            ...(study.graded ? ["slight-left", "slight-right"] : []),
          ].includes(v),
        )
      )
        throw Error();
      setVotes(stored);
    } catch {
      setError("Your saved votes could not be loaded in this browser.");
    }
  }, [key, study.rounds.length, study.graded]);
  function vote(choice: Vote) {
    if (!votes) return;
    const next = [...votes, choice];
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setVotes(next);
      setError("");
    } catch {
      setError(
        "Your vote could not be saved. Check browser storage and try again.",
      );
    }
  }
  if (!votes) return <p role="status">{error || "Loading playtest…"}</p>;
  const round = study.rounds[votes.length];
  if (!round) {
    const wins = [0, 0];
    const clear = [0, 0];
    let ties = 0;
    const winners = votes.map((v, i) => {
      if (v === "tie") {
        ties++;
        return "Tie";
      }
      const method = Number(
        (v.endsWith("left") ? 0 : 1) === study.rounds[i].enrichedSide,
      );
      wins[method]++;
      const slight = v.startsWith("slight");
      if (!slight) clear[method]++;
      return (
        study.methods[method] +
        (study.graded ? (slight ? " (slight)" : " (clear)") : "")
      );
    });
    return (
      <section>
        <h2>Playtest results</h2>
        <p>
          {study.methods[0]} · {wins[0]} wins{" "}
          {study.graded && `(${clear[0]} clear)`}
          <br />
          {study.methods[1]} · {wins[1]} wins{" "}
          {study.graded && `(${clear[1]} clear)`}
          <br />
          Ties · {ties}
        </p>
        <ul>
          {study.rounds.map((r, i) => (
            <li key={r.goal}>
              {r.goal} — {winners[i]}{" "}
              {study.graded &&
                ` · ${r.lists[0].filter((t) => r.lists[1].some((other) => other.id === t.id)).length}/10 tracks shared`}
            </li>
          ))}
        </ul>
      </section>
    );
  }
  if (archived)
    return (
      <p>
        This study is closed. This browser has {votes.length} of{" "}
        {study.rounds.length} votes.
      </p>
    );
  return (
    <section className={styles.study}>
      <p>
        Playlist playtest · {votes.length + 1} of {study.rounds.length}
      </p>
      <h2>{round.goal}</h2>
      <p>
        Open tracks in Spotify, then choose the playlist you’d play for this
        goal. Your votes are saved in this browser.
      </p>
      <div className={styles.pair}>
        {round.lists.map((tracks, i) => (
          <section key={i} className={styles.card}>
            <h3>Playlist {i + 1}</h3>
            <ol>
              {tracks.map((t) => (
                <li key={t.id}>
                  <a
                    href={"https://open.spotify.com/track/" + t.id}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {t.title}
                  </a>
                  <small>{t.artist}</small>
                </li>
              ))}
            </ol>
          </section>
        ))}
      </div>
      <div className={styles.actions}>
        <button onClick={() => vote("left")}>
          {study.graded ? "Clearly prefer 1" : "Prefer playlist 1"}
        </button>
        {study.graded && (
          <button onClick={() => vote("slight-left")}>Slightly prefer 1</button>
        )}
        <button onClick={() => vote("tie")}>
          {study.graded ? "About the same" : "Tie"}
        </button>
        {study.graded && (
          <button onClick={() => vote("slight-right")}>
            Slightly prefer 2
          </button>
        )}
        <button onClick={() => vote("right")}>
          {study.graded ? "Clearly prefer 2" : "Prefer playlist 2"}
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
