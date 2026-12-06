"use client";
import { useEffect, useRef, useState } from "react";
import { MagnifyingGlassIcon, ArrowClockwiseIcon } from "@phosphor-icons/react";
import { Entry, explore, originalYear, workKey } from "../lib/collection";
import { useSearchPrompt } from "./search-prompts";
import { useCollectionSource } from "./collection/collection-source";
import { useCollection } from "./collection/use-collection";
import { useMasterYears } from "./collection/use-master-years";
import { CollectionFilters, initialFilters } from "./collection/filters";
import { RecordCard } from "./collection/record-card";
import { RecordDetails } from "./collection/record-details";
import { RandomSet } from "./sets/random-set";
import { CollectionFeedback, Feedback } from "./components/feedback";
import interaction from "./components/interaction.module.css";
import styles from "./collection/collection.module.css";
type CollectionProps = {
  blockedKeys?: string[];
  canBlock?: boolean;
  mode?: "sets" | "collection";
};

export default function Collection(props: CollectionProps) {
  const source = useCollectionSource();
  return (
    <CollectionExplorer
      key={source?.revision}
      {...props}
      username={source?.username}
    />
  );
}

function CollectionExplorer({
  mode = "collection",
  blockedKeys = [],
  canBlock = true,
  username,
}: CollectionProps & { username: string | undefined }) {
  const collection = useCollection(username);
  const blocked = new Set(blockedKeys);
  const { entries, loading } = collection;
  const lookup = useMasterYears(entries, loading);
  const [filters, setFilters] = useState(initialFilters),
    [focused, setFocused] = useState(false),
    [limit, setLimit] = useState(60),
    [selected, setSelected] = useState<Entry[] | null>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const prompt = useSearchPrompt(entries, focused || !!filters.query);
  const groups = explore(entries, filters, lookup.masters);
  useEffect(() => {
    setLimit(60);
  }, [filters]);
  useEffect(() => {
    setSelected(null);
  }, [collection.revision]);
  function addGenre(genre: string) {
    if (genre)
      setFilters((f) => ({
        ...f,
        genres: [...new Set([...(f.genres || []), genre])],
      }));
  }
  function close() {
    setSelected(null);
    trigger.current?.focus();
  }
  return (
    <section className={styles["explorer"]}>
      <div className={styles["section-title"]}>
        <h2>{mode === "sets" ? "Make a set" : "Collection"}</h2>
        {mode === "collection" && (
          <p className={styles["record-count"]}>
            {loading && !collection.refreshing
              ? entries.length + " / " + collection.total
              : entries.length}{" "}
            records
            {username && (
              <>
                {" "}
                from <strong>{username}’s collection</strong>
              </>
            )}
            {collection.lastUpdated && (
              <span className={styles.lastUpdated}>
                {" · Last updated "}
                <time dateTime={new Date(collection.lastUpdated).toISOString()}>
                  {new Date(collection.lastUpdated).toLocaleTimeString([], {
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </time>
              </span>
            )}
          </p>
        )}
        <button
          className={styles.refresh}
          aria-label="Refresh collection"
          title="Refresh collection"
          onClick={collection.refresh}
          disabled={loading}
        >
          <ArrowClockwiseIcon size={18} aria-hidden="true" />
        </button>
      </div>
      {mode === "collection" && (
        <>
          {" "}
          <div className={styles["search-row"]}>
            <label className={styles["search"]}>
              Find a record
              <MagnifyingGlassIcon
                className={styles["search-icon"]}
                size={22}
                aria-hidden="true"
              />
              <input
                type="search"
                placeholder={prompt}
                value={filters.query}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                onChange={(e) =>
                  setFilters((f) => ({ ...f, query: e.target.value }))
                }
              />
            </label>
          </div>
          <CollectionFilters
            showDisplayOptions={mode === "collection"}
            entries={entries}

            lookup={lookup}
            folders={collection.folders}
            filters={filters}
            setFilters={setFilters}
            loading={loading}
            addGenre={addGenre}
          />
        </>
      )}
      <CollectionFeedback {...collection} progressive={mode === "collection"} />
      {mode === "sets" && (
        <RandomSet
          standalone
          yearLookup={lookup}
          entries={entries.filter((entry) => !blocked.has(workKey(entry)))}

          masters={lookup.masters}
          disabled={loading || !!collection.error}
          collectionError={collection.error}
          onRefresh={collection.refresh}
          onOpen={(records, element) => {
            trigger.current = element;
            setSelected(records);
          }}
        />
      )}
      <a
        className={styles["collection-attribution"]}
        href={
          username
            ? `https://www.discogs.com/user/${encodeURIComponent(username)}/collection`
            : "https://www.discogs.com/mycollection"
        }
        target="_blank"
        rel="noopener"
      >
        Data provided by Discogs.
      </a>
      {mode === "collection" && (
        <>
          <p aria-live="polite">
            {groups.length} {filters.group ? "albums" : "records"} match
            {loading ? " so far" : ""}
          </p>
          {!loading && !entries.length && !collection.error && (
            <Feedback>
              {username
                ? "This public collection is empty."
                : "Your collection is empty. Add records on Discogs, then refresh."}
            </Feedback>
          )}
          {!loading &&
            !collection.error &&
            entries.length > 0 &&
            !groups.length && (
              <Feedback>
                No records match these filters.{" "}
                <button
                  className={interaction.filled}
                  onClick={() => setFilters(initialFilters)}
                >
                  Clear filters
                </button>
              </Feedback>
            )}
          <div className={styles["grid"]} data-testid="record-grid">
            {groups.slice(0, limit).map((group) => (
              <RecordCard
                canBlock={canBlock}
                key={
                  filters.group
                    ? "g" +
                      (group[0].basic_information.master_id || group[0].id)
                    : group[0].instance_id
                }
                group={group}
                blocked={blocked.has(workKey(group[0]))}
                year={originalYear(group[0], lookup.masters).year}
                onGenre={addGenre}
                onOpen={(records, element) => {
                  trigger.current = element;
                  setSelected(records);
                }}
              />
            ))}
          </div>
          {groups.length > limit && (
            <button
              className={styles["load-more"]}
              onClick={() => setLimit((n) => n + 60)}
            >
              Show more records
            </button>
          )}
        </>
      )}
      {selected && (
        <RecordDetails
          group={selected}

          masters={lookup.masters}
          onClose={close}
        />
      )}
    </section>
  );
}
