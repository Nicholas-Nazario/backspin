"use client";

import { useEffect, useId, useState } from "react";
import { api } from "../collection/api";
import { Feedback } from "./feedback";
import styles from "../settings/settings.module.css";

const messages: Record<string, string> = {
  invalid: "Enter a valid Discogs username.",
  missing: "Discogs couldn’t find a public collection for this username.",
  unavailable: "Discogs couldn’t load the collection. Try again shortly.",
};

function PublicCollectionStatus({ username }: { username: string }) {
  const [count, setCount] = useState<number | null | undefined>(undefined);

  useEffect(() => {
    const controller = new AbortController();
    api("/api/discogs?kind=collection&page=1", controller.signal)
      .then(({ data }) => {
        const items = data?.pagination?.items;
        if (!controller.signal.aborted)
          setCount(Number.isInteger(items) && items >= 0 ? items : null);
      })
      .catch(() => {
        if (!controller.signal.aborted) setCount(null);
      });
    return () => controller.abort();
  }, [username]);

  return (
    <div className={styles.publicCollectionStatus}>
      <strong>{username}</strong>
      <span>Connected</span>
      <span aria-live="polite">
        {count === undefined
          ? "Loading count…"
          : count === null
            ? "Count unavailable"
            : `${count.toLocaleString()} ${count === 1 ? "record" : "records"}`}
      </span>
    </div>
  );
}

export function PublicCollectionForm({
  username,
  result,
}: {
  username?: string;
  result?: string;
}) {
  const id = useId();
  return (
    <form
      className={styles.sourceForm}
      action="/api/auth/public-collection"
      method="post"
    >
      {username && <PublicCollectionStatus username={username} />}
      <label htmlFor={id}>
        {username
          ? "Change public Discogs username"
          : "Public Discogs username"}
      </label>
      <div className={styles.sourceControls}>
        <input
          id={id}
          name="username"
          placeholder={username}
          maxLength={64}
          autoCapitalize="none"
          spellCheck={false}
          required
        />
        <button className={styles.secondary} type="submit">
          {username ? "Switch collection" : "Load collection"}
        </button>
      </div>
      {result && Object.hasOwn(messages, result) && (
        <div data-settings-feedback>
          <Feedback tone="error">{messages[result]}</Feedback>
        </div>
      )}
    </form>
  );
}
