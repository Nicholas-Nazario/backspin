"use client";

import { useEffect, useRef, useState } from "react";
import {
  GearSixIcon,
  DiscIcon,
  GlobeIcon,
  MusicNotesIcon,
  XIcon,
  ArrowUpRightIcon,
} from "@phosphor-icons/react";
import { api } from "../collection/api";
import { useCollectionSource } from "../collection/collection-source";
import { useCatalogPreference } from "../spotify/catalog-preference";
import type { SpotifyReturnPath } from "../../lib/spotify-session";
import { PublicCollectionForm } from "./public-collection-form";
import { Feedback } from "./feedback";
import styles from "./settings-menu.module.css";
import interaction from "./interaction.module.css";

function connectionNotice(
  provider: "Discogs" | "Spotify",
  result: string | undefined,
) {
  switch (result) {
    case "connected":
      return `${provider} is connected.`;
    case "disconnected":
      return `${provider} is disconnected from Backspin.`;
    case "denied":
      return `${provider} connection was cancelled.`;
    case "error":
      return `Couldn’t connect to ${provider}. Try connecting again.`;
    case "unavailable":
      return `${provider} connection is unavailable right now.`;
    default:
      return null;
  }
}

function connectionTone(result: string | undefined) {
  if (result === "connected" || result === "disconnected") return "success";
  if (result === "error" || result === "unavailable") return "error";
  return "info";
}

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

export function SettingsMenu({
  discogsUsername,
  publicUsername,
  publicCollectionResult,
  discogsConfigured,
  spotifyDisplayName,
  spotifyConfigured,
  discogsResult,
  spotifyResult,
  returnTo,
}: {
  discogsUsername: string | null;
  publicUsername?: string;
  publicCollectionResult?: string;
  discogsConfigured: boolean;
  spotifyDisplayName: string | null;
  spotifyConfigured: boolean;
  discogsResult?: string;
  spotifyResult?: string;
  returnTo: SpotifyReturnPath;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const details = useRef<HTMLDetailsElement>(null);
  const trigger = useRef<HTMLElement>(null);
  const { fetchCatalogOnline, setFetchCatalogOnline } = useCatalogPreference();
  const collectionSource = useCollectionSource();
  const sourceUsername = collectionSource?.username;
  const sourceInput = useRef<HTMLInputElement>(null);
  const discogsNotice = connectionNotice("Discogs", discogsResult);
  const spotifyNotice = connectionNotice("Spotify", spotifyResult);

  useEffect(() => {
    const menu = details.current;
    if (!menu) return;

    const closeOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !menu.contains(event.target)) {
        menu.open = false;
      }
    };

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && menu.open) {
        event.preventDefault();
        menu.open = false;
        trigger.current?.focus();
      }
    };

    document.addEventListener("pointerdown", closeOutside, true);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside, true);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, []);

  useEffect(() => {
    if (!sourceUsername && details.current?.open) sourceInput.current?.focus();
  }, [sourceUsername]);

  function closeSettings() {
    if (details.current) details.current.open = false;
    trigger.current?.focus();
  }

  function selectCollection(username: string) {
    collectionSource?.setUsername(username);
    closeSettings();
  }

  return (
    <details
      ref={details}
      onToggle={(event) => setIsOpen(event.currentTarget.open)}
      className={styles.settings}
      open={
        !!(
          discogsNotice ||
          spotifyNotice ||
          (publicUsername && publicCollectionResult)
        )
      }
    >
      <summary
        ref={trigger}
        className={styles.trigger}
        aria-label="Settings"
        title="Settings"
      >
        <GearSixIcon size={18} aria-hidden="true" />
      </summary>
      <div className={styles.panel}>
        <header className={styles.header}>
          <h2>Settings</h2>
          <button
            className={styles.close}
            type="button"
            aria-label="Close settings"
            onClick={closeSettings}
          >
            <XIcon size={18} aria-hidden="true" />
          </button>
        </header>
        <section className={styles.service} aria-label="Explore">
          <label className={styles.catalogPreference}>
            <GlobeIcon
              className={styles.rowIcon}
              size={20}
              aria-hidden="true"
            />
            <span className={styles.rowCopy}>
              <span>Fetch catalog metadata online</span>
              <span id="catalog-preference-hint" className={styles.hint}>
                More matches, slower picks.
              </span>
            </span>
            <input
              className={styles.catalogSwitchInput}
              role="switch"
              type="checkbox"
              checked={fetchCatalogOnline}
              onChange={(event) =>
                setFetchCatalogOnline(event.currentTarget.checked)
              }
              aria-label="Fetch catalog metadata online"
              aria-describedby="catalog-preference-hint"
            />
            <span className={styles.catalogSwitchTrack} aria-hidden="true" />
          </label>
        </section>
        {discogsUsername && collectionSource && (
          <section
            className={styles.service}
            aria-labelledby="recommendation-source"
          >
            <h3 id="recommendation-source">Collection source</h3>
            {sourceUsername ? (
              <div className={styles.selectedSource}>
                <span>
                  <strong>{sourceUsername}</strong>’s collection
                </span>
                <button
                  className={styles.clearSource}
                  type="button"
                  aria-label={`Remove ${sourceUsername} and use my collection`}
                  onClick={() => collectionSource.setUsername("")}
                >
                  Use my collection
                </button>
              </div>
            ) : (
              <form
                className={styles.sourceForm}
                onSubmit={(event) => {
                  event.preventDefault();
                  const value = new FormData(event.currentTarget).get(
                    "username",
                  );
                  if (typeof value === "string" && value.trim())
                    selectCollection(value.trim());
                }}
              >
                <label htmlFor="recommendation-username">
                  Public Discogs username
                </label>
                <div className={styles.sourceControls}>
                  <input
                    ref={sourceInput}
                    id="recommendation-username"
                    name="username"
                    maxLength={64}
                    autoCapitalize="none"
                    spellCheck={false}
                    required
                  />
                  <button className={interaction.filled} type="submit">
                    Load collection
                  </button>
                </div>
              </form>
            )}
          </section>
        )}
        {publicUsername && (
          <section
            className={styles.service}
            aria-labelledby="public-collection-source"
          >
            <h3 id="public-collection-source">Public collection</h3>
            {isOpen && (
              <PublicCollectionStatus
                key={publicUsername}
                username={publicUsername}
              />
            )}
            <PublicCollectionForm
              username={publicUsername}
              result={publicCollectionResult}
            />
          </section>
        )}
        <div className={styles.accounts}>
          <h3>Connected accounts</h3>
          <section
            className={styles.account}
            aria-labelledby="discogs-connection"
          >
            <DiscIcon className={styles.rowIcon} size={20} aria-hidden="true" />
            <div className={styles.rowCopy}>
              <h4 id="discogs-connection">Discogs</h4>
              <p className={styles.hint}>
                {discogsUsername ? (
                  <>
                    Connected as <strong>{discogsUsername}</strong>
                  </>
                ) : discogsConfigured ? (
                  publicUsername ? (
                    "Connect to use your own collection"
                  ) : (
                    "Not connected"
                  )
                ) : (
                  "Unavailable"
                )}
              </p>
            </div>
            <form
              action={
                discogsUsername ? "/api/auth/disconnect" : "/api/auth/connect"
              }
              method="post"
            >
              <button
                className={discogsUsername ? styles.secondary : styles.primary}
                aria-label={
                  discogsUsername ? "Disconnect Discogs" : "Connect Discogs"
                }
                disabled={!discogsUsername && !discogsConfigured}
              >
                {discogsUsername ? "Disconnect" : "Connect"}
              </button>
            </form>
            {discogsNotice && (
              <div className={styles.accountFeedback}>
                <Feedback tone={connectionTone(discogsResult)}>
                  {discogsNotice}
                </Feedback>
              </div>
            )}
          </section>
          <section
            className={styles.account}
            aria-labelledby="spotify-connection"
          >
            <MusicNotesIcon
              className={styles.rowIcon}
              size={20}
              aria-hidden="true"
            />
            <div className={styles.rowCopy}>
              <h4 id="spotify-connection">
                <a
                  href="https://www.spotify.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <img
                    src="/spotify/spotify-logo-black.svg"
                    alt="Spotify"
                    width={74}
                    height={20}
                  />
                </a>
              </h4>
              <p className={styles.hint}>
                {spotifyDisplayName ? (
                  <>
                    Connected as <strong>{spotifyDisplayName}</strong>
                  </>
                ) : spotifyConfigured ? (
                  "Not connected"
                ) : (
                  "Unavailable"
                )}
              </p>
            </div>
            <form
              action={
                spotifyDisplayName
                  ? "/api/spotify/disconnect"
                  : "/api/spotify/connect"
              }
              method="post"
            >
              <button
                className={
                  spotifyDisplayName ? styles.secondary : styles.primary
                }
                aria-label={
                  spotifyDisplayName ? "Disconnect Spotify" : "Connect Spotify"
                }
                disabled={!spotifyDisplayName && !spotifyConfigured}
                name="returnTo"
                value={returnTo}
              >
                {spotifyDisplayName ? "Disconnect" : "Connect"}
              </button>
            </form>
            {spotifyNotice && (
              <div className={styles.accountFeedback}>
                <Feedback tone={connectionTone(spotifyResult)}>
                  {spotifyNotice}
                </Feedback>
              </div>
            )}
          </section>
        </div>
        <footer className={styles.footer}>
          <a href="/privacy">
            Privacy and connections{" "}
            <ArrowUpRightIcon size={14} aria-hidden="true" />
          </a>
        </footer>
      </div>
    </details>
  );
}
