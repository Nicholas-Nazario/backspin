import { CollectionSourceProvider } from "../collection/collection-source";
import { CatalogPreferenceProvider } from "../explore/catalog-preference";
import styles from "../page.module.css";
import {
  ArrowUpRightIcon,
  PathIcon,
  GearSixIcon,
  AlienIcon,
  VinylRecordIcon,
} from "@phosphor-icons/react/ssr";
import { session } from "../../lib/session";
import Link from "next/link";
import { BrandMark } from "./brand-mark";
import interaction from "./interaction.module.css";
export async function AppShell({
  children,
  active,
  tagline = "Less time choosing, more time listening.",
}: {
  children: React.ReactNode;
  active: "discover" | "collection" | "explore" | "settings";
  tagline?: string;
}) {
  const s = await session();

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
            href="/explore"
            aria-current={active === "explore" ? "page" : undefined}
          >
            <PathIcon size={19} aria-hidden="true" />
            Explore
          </Link>
        </nav>
        <Link
          href="/settings"
          aria-label="Settings"
          className={styles.settingsLink}
        >
          <GearSixIcon size={20} />
        </Link>
      </header>
      {s || active === "settings" ? (
        <CollectionSourceProvider key={s?.userId} account={s?.userId}>
          <CatalogPreferenceProvider account={s?.userId}>
            {children}
          </CatalogPreferenceProvider>
        </CollectionSourceProvider>
      ) : (
        <section className={styles["welcome"]}>
          <div className={styles["record"]} aria-hidden="true">
            ●
          </div>
          <h2>{tagline}</h2>
          <p>
            One album from your own collection, picked for right now. Connect
            Discogs to drop the needle.
          </p>
          {configured ? (
            <form action="/api/auth/connect" method="post">
              <button className={interaction.filled}>
                Connect Discogs{" "}
                <ArrowUpRightIcon size={18} aria-hidden="true" />
              </button>
            </form>
          ) : (
            <p className={styles["notice"]}>
              Connection setup is pending. Follow the local setup instructions
              in README.md.
            </p>
          )}
          <p className={styles["small"]}>
            No user access tokens are saved in our database. Connection lasts up
            to eight hours.
          </p>
        </section>
      )}
      <footer className={styles.footer}>
        {s && active !== "collection" && (
          <p>
            <a
              href="https://www.discogs.com/mycollection"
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
