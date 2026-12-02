"use client";

import { useEffect, useRef } from "react";
import {
  GearSixIcon,
  SignOutIcon,
  XIcon,
  ArrowUpRightIcon,
} from "@phosphor-icons/react";
import { useCollectionSource } from "../collection/collection-source";
import { useCatalogPreference } from "../spotify/catalog-preference";
import type { SpotifyReturnPath } from "../../lib/spotify-session";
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

export function SettingsMenu({
  discogsUsername,
  discogsConfigured,
  spotifyDisplayName,
  spotifyConfigured,
  discogsResult,
  spotifyResult,
  returnTo,
}: {
  discogsUsername: string | null;
  discogsConfigured: boolean;
  spotifyDisplayName: string | null;
  spotifyConfigured: boolean;
  discogsResult?: string;
  spotifyResult?: string;
  returnTo: SpotifyReturnPath;
}) {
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

  function selectCollection(username: string) {
    collectionSource?.setUsername(username);
    if (details.current) details.current.open = false;
    trigger.current?.focus();
  }

  return (
    <details
      ref={details}
      className={styles.settings}
      open={!!(discogsNotice || spotifyNotice)}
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
        <h2>Connections</h2>
        <p className={styles.privacy}>
          <a href="/privacy">Privacy and connections</a>
        </p>
        <section
          className={styles.service}
          aria-labelledby="explore-preference"
        >
          <h3 id="explore-preference">Explore</h3>
          <label className={styles.catalogPreference}>
            <span>Fetch catalog metadata online</span>
            <input
              className={styles.catalogSwitchInput}
              role="switch"
              type="checkbox"
              checked={fetchCatalogOnline}
              onChange={(event) =>
                setFetchCatalogOnline(event.currentTarget.checked)
              }
              aria-describedby="catalog-preference-hint"
            />
            <span className={styles.catalogSwitchTrack} aria-hidden="true" />
          </label>
          <p id="catalog-preference-hint" className={styles.hint}>
            Online lookups can find more matches but take longer. Turn them off
            for faster picks using your selected shelf and a catalog snapshot
            that may be incomplete or out of date.
          </p>
        </section>
        {discogsUsername && collectionSource && (
          <section
            className={styles.service}
            aria-labelledby="recommendation-source"
          >
            <h3 id="recommendation-source">Discogs collection source</h3>
            {sourceUsername ? (
              <div className={styles.selectedSource}>
                <span>
                  Spinning <strong>{sourceUsername}</strong>’s collection
                </span>
                <button
                  className={styles.clearSource}
                  type="button"
                  aria-label={`Remove ${sourceUsername} and use my collection`}
                  onClick={() => collectionSource.setUsername("")}
                >
                  <XIcon size={16} aria-hidden="true" />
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
              </form>
            )}
          </section>
        )}
        <section
          className={styles.service}
          aria-labelledby="discogs-connection"
        >
          <h3 id="discogs-connection">Discogs</h3>
          {discogsNotice && (
            <Feedback tone={connectionTone(discogsResult)}>
              {discogsNotice}
            </Feedback>
          )}
          <p className={styles.hint}>
            Your record collection and release details.
          </p>
          <p>
            {discogsUsername ? (
              <>
                Connected as <strong>{discogsUsername}</strong>
              </>
            ) : (
              "Not connected"
            )}
          </p>
          <form
            action={
              discogsUsername ? "/api/auth/disconnect" : "/api/auth/connect"
            }
            method="post"
          >
            <button
              className={interaction.filled}
              disabled={!discogsUsername && !discogsConfigured}
            >
              {discogsUsername ? (
                <SignOutIcon size={18} aria-hidden="true" />
              ) : (
                <ArrowUpRightIcon size={18} aria-hidden="true" />
              )}
              {discogsUsername ? "Disconnect Discogs" : "Connect Discogs"}
            </button>
          </form>
          <p className={styles.hint}>
            Disconnecting signs you out of Discogs in Backspin. You can also
            revoke access in{" "}
            <a
              href="https://www.discogs.com/settings/applications"
              target="_blank"
              rel="noopener noreferrer"
            >
              Discogs settings
            </a>
            .
          </p>
        </section>
        <section
          className={styles.service}
          aria-labelledby="spotify-connection"
        >
          <h3 id="spotify-connection">
            <a
              href="https://www.spotify.com/"
              target="_blank"
              rel="noopener noreferrer"
            >
              <img
                src="/spotify/spotify-logo-black.svg"
                alt="Spotify"
                width={110}
                height={30}
              />
            </a>
          </h3>
          {spotifyNotice && (
            <Feedback tone={connectionTone(spotifyResult)}>
              {spotifyNotice}
            </Feedback>
          )}
          <p className={styles.hint}>
            Connect your Spotify profile. Listening history and playback aren’t
            used yet.
          </p>
          <p>
            {spotifyDisplayName ? (
              <>
                Connected as <strong>{spotifyDisplayName}</strong>
              </>
            ) : (
              "Not connected"
            )}
          </p>
          <form
            action={
              spotifyDisplayName
                ? "/api/spotify/disconnect"
                : "/api/spotify/connect"
            }
            method="post"
          >
            <button
              className={interaction.filled}
              disabled={!spotifyDisplayName && !spotifyConfigured}
              name="returnTo"
              value={returnTo}
            >
              {spotifyDisplayName ? (
                <SignOutIcon size={18} aria-hidden="true" />
              ) : (
                <ArrowUpRightIcon size={18} aria-hidden="true" />
              )}
              {spotifyDisplayName ? "Disconnect Spotify" : "Connect Spotify"}
            </button>
          </form>
          <p className={styles.hint}>
            {spotifyDisplayName
              ? "This connection is temporary. Reconnect when it expires."
              : !spotifyConfigured
                ? "Spotify connection is not available yet."
                : "Spotify handles sign-in and permission to connect."}
          </p>
          <p className={styles.hint}>
            Disconnecting removes Spotify from this browser. To revoke
            permission at Spotify,{" "}
            <a
              href="https://www.spotify.com/account/apps/"
              target="_blank"
              rel="noopener noreferrer"
            >
              manage your apps
            </a>
            .
          </p>
        </section>
      </div>
    </details>
  );
}
