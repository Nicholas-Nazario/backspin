import styles from "../page.module.css";
import {
  ArrowUpRightIcon,
  PathIcon,
  AlienIcon,
  VinylRecordIcon,
} from "@phosphor-icons/react/ssr";
import { PublicCollectionSource } from "../collection/collection-source";
import { PublicCollectionForm } from "./public-collection-form";
import { collectionAccess } from "../../lib/session";
import Link from "next/link";
import { BrandMark } from "./brand-mark";
import interaction from "./interaction.module.css";
import { SettingsMenu } from "./settings-menu";
import { spotifySession } from "../../lib/spotify-session";
import { spotifyConfiguration } from "../../lib/spotify";
export async function AppShell({
  children,
  active,
  discogsResult,
  publicCollectionResult,
  tagline = "Less time choosing, more time listening.",
  spotifyResult,
}: {
  children: React.ReactNode;
  active: "discover" | "collection" | "spotify";
  discogsResult?: string;
  publicCollectionResult?: string;
  tagline?: string;
  spotifyResult?: string;
}) {
  const s = await collectionAccess();
  const spotify = await spotifySession();
  const configured = !!(
    process.env.DISCOGS_CONSUMER_KEY &&
    process.env.DISCOGS_CONSUMER_SECRET &&
    process.env.SESSION_KEY
  );
  return (
    <main>
      <header className={styles.header}>
        <h1 className={styles.title}>
          <Link
            href="/"
            className={styles.brandLink}
            title="Back to Surprise Me"
          >
            <span className={styles.wordmark}>Backspin</span>
            <BrandMark size={36} />
          </Link>
        </h1>
        <nav
          className={styles.navigation}
          aria-label="Main navigation"
          inert={!s}
        >
          <Link
            className={interaction.navigation}
            href="/"
            aria-current={active === "discover" ? "page" : undefined}
          >
            <AlienIcon size={19} aria-hidden="true" />
            Surprise Me
          </Link>
          <Link
            className={interaction.navigation}
            href="/collection"
            aria-current={active === "collection" ? "page" : undefined}
          >
            <VinylRecordIcon size={19} aria-hidden="true" />
            Collection
          </Link>
          <Link
            className={interaction.navigation}
            href="/spotify"
            aria-current={active === "spotify" ? "page" : undefined}
          >
            <PathIcon size={19} aria-hidden="true" />
            Explore
          </Link>
        </nav>
        <SettingsMenu
          discogsUsername={s?.token ? s.username : null}
          publicUsername={s && !s.token ? s.username : undefined}
          publicCollectionResult={publicCollectionResult}
          discogsConfigured={configured}
          spotifyDisplayName={spotify?.displayName ?? null}
          spotifyConfigured={!!spotifyConfiguration()}
          discogsResult={discogsResult}
          spotifyResult={spotifyResult}
          returnTo={active === "discover" ? "/" : `/${active}`}
        />
      </header>
      {s?.token ? (
        children
      ) : s ? (
        <PublicCollectionSource key={s.username} username={s.username}>
          {children}
        </PublicCollectionSource>
      ) : (
        <section className={styles["welcome"]}>
          <div className={styles["record"]} aria-hidden="true">
            ●
          </div>
          <h2>{tagline}</h2>
          {configured ? (
            <div className={styles.welcomeActions}>
              <form action="/api/auth/connect" method="post">
                <span className={styles.welcomeHint}>
                  Use your own collection
                </span>
                <button className={interaction.filled}>
                  Connect Discogs{" "}
                  <ArrowUpRightIcon size={18} aria-hidden="true" />
                </button>
              </form>
              <div className={styles.welcomeDivider}>or</div>
              <div className={styles.publicCollectionOption}>
                <PublicCollectionForm result={publicCollectionResult} />
              </div>
            </div>
          ) : (
            <p className={styles["notice"]}>
              Connection setup is pending. Follow the local setup instructions
              in README.md.
            </p>
          )}
        </section>
      )}
      <footer className={styles.footer}>
        {s && active !== "collection" && (
          <p>
            <a
              href={`https://www.discogs.com/user/${encodeURIComponent(s.username)}/collection`}
              target="_blank"
              rel="noopener noreferrer"
            >
              Collection data and artwork provided by Discogs.
            </a>
          </p>
        )}
        <p>
          This application uses Discogs’ API but is not affiliated with,
          sponsored or endorsed by Discogs. ‘Discogs’ is a trademark of Zink
          Media, LLC.
        </p>
        <p>
          Spotify and the Spotify logo are trademarks of Spotify AB. Backspin is
          not affiliated with or endorsed by Spotify. Spotify authorization is
          provided by <a href="https://www.spotify.com/">Spotify</a>.
        </p>
        <p>
          <Link href="/privacy">Privacy and connections</Link>
        </p>
      </footer>
    </main>
  );
}
