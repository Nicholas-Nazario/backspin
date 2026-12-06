"use client";
import { useRef, type ReactNode } from "react";
import { DiscIcon, MusicNotesIcon } from "@phosphor-icons/react";
import { Feedback } from "../../components/feedback";
import styles from "../settings.module.css";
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

const listeningResults: Record<string, string> = {
  invalid: "Enter a valid ListenBrainz username.",
  missing: "ListenBrainz couldn’t find that username.",
  unavailable: "ListenBrainz is unavailable. Try again shortly.",
  connected: "Listening account saved.",
  disconnected: "Listening account removed.",
};

export function Connections({
  discogsUsername,
  discogsConfigured,
  spotifyDisplayName,
  spotifyConfigured,
  listener,
  discogsResult,
  spotifyResult,
  listeningResult,
  collectionSource,
}: {
  discogsUsername?: string;
  discogsConfigured: boolean;
  spotifyDisplayName?: string;
  spotifyConfigured: boolean;
  listener?: string;
  discogsResult?: string;
  spotifyResult?: string;
  listeningResult?: string;
  collectionSource?: ReactNode;
}) {
  const discogsNotice = connectionNotice("Discogs", discogsResult);
  const spotifyNotice = connectionNotice("Spotify", spotifyResult);
  const listeningNotice =
    listeningResult && Object.hasOwn(listeningResults, listeningResult)
      ? listeningResults[listeningResult]
      : undefined;
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <div className={styles.accounts}>
      <h3 id="connected-accounts">Connected Accounts</h3>
      <section
        className={styles.accountGroup}
        aria-labelledby="collection-accounts"
      >
        <h4 id="collection-accounts">Collection</h4>
        <section
          className={styles.account}
          aria-labelledby="discogs-connection"
        >
          <DiscIcon className={styles.rowIcon} size={20} aria-hidden="true" />
          <div className={styles.rowCopy}>
            <h5 id="discogs-connection">Discogs</h5>
            <p className={styles.hint}>
              {discogsUsername ? (
                <>
                  Connected as <strong>{discogsUsername}</strong>
                </>
              ) : discogsConfigured ? (
                "Not connected"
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
            <div className={styles.accountFeedback} data-settings-feedback>
              <Feedback tone={connectionTone(discogsResult)}>
                {discogsNotice}
              </Feedback>
            </div>
          )}
        </section>
        {collectionSource}
      </section>
      <section
        className={styles.accountGroup}
        aria-labelledby="listening-accounts"
      >
        <h4 id="listening-accounts">Listening History</h4>
        <section
          id="listenbrainz"
          className={styles.listening}
          aria-labelledby="listenbrainz-connection"
        >
          <h5 id="listenbrainz-connection">ListenBrainz</h5>
          <p>
            Enter any public ListenBrainz username to find records in your
            selected collection based on recent listening. New imports can take
            several minutes or longer to appear.
          </p>
          <a href="https://listenbrainz.org/add-data/">
            Set up listening history at ListenBrainz
          </a>
          <form
            className={styles.sourceForm}
            action="/api/listening/account"
            method="post"
          >
            <label htmlFor="listener">ListenBrainz username</label>
            <input
              id="listener"
              name="username"
              defaultValue={listener}
              required
              maxLength={64}
              autoCapitalize="none"
              spellCheck={false}
            />
            <button className={styles.primary}>
              {listener ? "Update username" : "Connect ListenBrainz"}
            </button>
          </form>
          {listener && (
            <form action="/api/listening/account" method="post">
              <button
                className={styles.secondary}
                name="action"
                value="disconnect"
              >
                Disconnect ListenBrainz
              </button>
            </form>
          )}
          {listeningNotice && (
            <div className={styles.listeningFeedback} data-settings-feedback>
              <Feedback
                tone={
                  listeningResult === "connected" ||
                  listeningResult === "disconnected"
                    ? "success"
                    : "error"
                }
              >
                {listeningNotice}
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
            <h5 id="spotify-connection">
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
            </h5>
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
          {spotifyDisplayName ? (
            <form action="/api/spotify/disconnect" method="post">
              <button className={styles.secondary}>Disconnect Spotify</button>
            </form>
          ) : (
            <button
              className={styles.primary}
              type="button"
              disabled={!spotifyConfigured}
              onClick={() => dialog.current?.showModal()}
            >
              Connect Spotify
            </button>
          )}
          <dialog
            className={styles.prompt}
            ref={dialog}
            aria-labelledby="spotify-prompt"
          >
            <h3 id="spotify-prompt">Connect Spotify</h3>
            <p>
              ListenBrainz supports personalized shelf picks. A direct Spotify
              connection displays your profile only. To use Spotify plays for
              shelf picks, set up listening history at ListenBrainz.
            </p>
            <a href="#listenbrainz" onClick={() => dialog.current?.close()}>
              Set up ListenBrainz
            </a>
            <form action="/api/spotify/connect" method="post">
              <button>Continue with Spotify</button>
            </form>
            <button onClick={() => dialog.current?.close()}>Cancel</button>
          </dialog>
          {spotifyNotice && (
            <div className={styles.accountFeedback} data-settings-feedback>
              <Feedback tone={connectionTone(spotifyResult)}>
                {spotifyNotice}
              </Feedback>
            </div>
          )}
        </section>
      </section>
    </div>
  );
}
