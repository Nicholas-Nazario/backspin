import {
  CollectionSourceProvider,
  PublicCollectionSource,
} from "../collection/collection-source";
import { CatalogPreferenceProvider } from "../explore/catalog-preference";
import styles from "../page.module.css";
import {
  ArrowUpRightIcon,
  PathIcon,
  ShoppingBagIcon,
  AlienIcon,
  VinylRecordIcon,
} from "@phosphor-icons/react/ssr";
import { collectionAccess } from "../../lib/session";
import { PublicCollectionForm } from "./public-collection-form";
import Link from "next/link";
import { BrandMark } from "./brand-mark";
import interaction from "./interaction.module.css";
import { SettingsPanel } from "../settings/settings-panel";
import {
  SettingsContent,
  type SettingsResults,
} from "../settings/settings-content";
export async function AppShell({
  children,
  active,
  publicCollectionResult,
  settingsSection,
  settingsResults,
  tagline = "Less time choosing, more time listening.",
}: {
  children: React.ReactNode;
  active: "discover" | "collection" | "explore" | "shop";
  publicCollectionResult?: string;
  settingsSection?: string;
  settingsResults?: SettingsResults;
  tagline?: string;
}) {
  const s = await collectionAccess();

  const configured = !!(
    process.env.DISCOGS_CONSUMER_KEY &&
    process.env.DISCOGS_CONSUMER_SECRET &&
    process.env.SESSION_KEY
  );
  const shell = (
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
          <Link
            className={interaction.navigation}
            href="/shop"
            aria-current={active === "shop" ? "page" : undefined}
          >
            <ShoppingBagIcon size={19} aria-hidden="true" />
            Shop
          </Link>
        </nav>
        <SettingsPanel initialSection={settingsSection}>
          <SettingsContent
            access={s}
            discogsConfigured={configured}
            results={settingsResults}
          />
        </SettingsPanel>
      </header>
      {s ? (
        children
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

  return s?.purpose === "public-collection" ? (
    <PublicCollectionSource key={s.username} username={s.username}>
      <CatalogPreferenceProvider>{shell}</CatalogPreferenceProvider>
    </PublicCollectionSource>
  ) : (
    <CollectionSourceProvider key={s?.userId} account={s?.userId}>
      <CatalogPreferenceProvider account={s?.userId}>
        {shell}
      </CatalogPreferenceProvider>
    </CollectionSourceProvider>
  );
}
