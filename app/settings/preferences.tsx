"use client";
import { GlobeIcon } from "@phosphor-icons/react";
import { useCollectionSource } from "../collection/collection-source";
import { useCatalogPreference } from "../explore/catalog-preference";
import interaction from "../components/interaction.module.css";
import styles from "./settings.module.css";
export function Preferences({ discogsUsername }: { discogsUsername?: string }) {
  const collectionSource = useCollectionSource();
  const sourceUsername = collectionSource?.username;
  const { fetchCatalogOnline, setFetchCatalogOnline } = useCatalogPreference();
  return (
    <>
      <section className={styles.service} aria-label="Explore">
        <label className={styles.catalogPreference}>
          <GlobeIcon className={styles.rowIcon} size={20} aria-hidden="true" />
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
                const value = new FormData(event.currentTarget).get("username");
                if (typeof value === "string" && value.trim())
                  collectionSource?.setUsername(value.trim());
              }}
            >
              <label htmlFor="recommendation-username">
                Public Discogs username
              </label>
              <div className={styles.sourceControls}>
                <input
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
    </>
  );
}
