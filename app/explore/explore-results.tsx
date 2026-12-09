import {
  CaretLeftIcon,
  CaretRightIcon,
  VinylRecordIcon,
} from "@phosphor-icons/react";
import { useId, useState, type ReactNode } from "react";
import type { RecentPick, ShelfPick } from "../../lib/recent-recommendation";
import {
  featuredPickCount,
  rankExplorePicks,
  type ExploreMode,
} from "../../lib/explore-ranking";
import { sharedGenreLabels } from "../../lib/genre-labels";
import { Cover } from "../collection/record-card";
import interaction from "../components/interaction.module.css";
import styles from "./explore-picks.module.css";

const exploreModes = {
  close: "Stay close",
  branch: "Branch out",
  further: "Go further",
} as const;
const sourcesPerPage = 3;

export function ExploreResults({
  recommended,
  onShelf,
  username,
}: {
  recommended: RecentPick[];
  onShelf: ShelfPick[];
  username: string;
}) {
  const [mode, setMode] = useState<ExploreMode>("branch");
  const modeId = useId();
  return (
    <>
      {recommended.length > 0 && (
        <MatchList
          title={
            username
              ? `Recommended from ${username}’s collection`
              : "Recommended from Your Collection"
          }
          picks={rankExplorePicks(recommended, mode)}
          controls={
            <fieldset className={styles.exploreModes}>
              <legend className={styles.loadingAnnouncement}>
                How far should picks stray?
              </legend>
              {Object.entries(exploreModes).map(([value, label]) => (
                <label key={value}>
                  <input
                    type="radio"
                    name={modeId}
                    checked={mode === value}
                    onChange={() => setMode(value as ExploreMode)}
                  />
                  <span>{label}</span>
                </label>
              ))}
            </fieldset>
          }
          renderPick={(pick) => <ShelfConnection key={mode} pick={pick} />}
        />
      )}
      {onShelf.length > 0 && (
        <MatchList
          title={
            username
              ? `Already in ${username}’s collection`
              : "Already On Your Shelf"
          }
          subtitle={
            username
              ? "You’ve been listening to these recently."
              : "You've been listening to these recently and they are in your collection"
          }
          picks={onShelf}
          listClass={styles.shelfList}
          renderPick={(pick) => (
            <article>
              <ShelfRecord pick={pick} />
            </article>
          )}
        />
      )}
    </>
  );
}

function MatchList<Pick extends ShelfPick>({
  title,
  subtitle,
  picks,
  controls,
  listClass,
  renderPick,
}: {
  title: string;
  subtitle?: string;
  picks: Pick[];
  controls?: ReactNode;
  listClass?: string;
  renderPick: (pick: Pick) => ReactNode;
}) {
  const [showAll, setShowAll] = useState(false);
  const visiblePicks = showAll ? picks : picks.slice(0, featuredPickCount);
  return (
    <section className={styles.matchSection} aria-label={title}>
      <h3>{title}</h3>
      {subtitle && <p className={styles.matchSubtitle}>{subtitle}</p>}
      {controls}
      <ol className={`${styles.exploreResults} ${listClass ?? ""}`}>
        {visiblePicks.map((pick) => (
          <li key={pick.key}>{renderPick(pick)}</li>
        ))}
      </ol>
      {!showAll && picks.length > featuredPickCount && (
        <button className={interaction.filled} onClick={() => setShowAll(true)}>
          Show all matches
        </button>
      )}
    </section>
  );
}

function ListeningArtwork({ artworkUrl }: { artworkUrl?: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className={styles.listeningArtwork}>
      {artworkUrl && !failed ? (
        <img
          src={artworkUrl}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
        />
      ) : (
        <VinylRecordIcon size={36} weight="duotone" aria-hidden="true" />
      )}
    </div>
  );
}

function ShelfConnection({ pick }: { pick: RecentPick }) {
  const { entry, matches } = pick;
  const [sourcePage, setSourcePage] = useState(0);
  const sourceListId = useId();
  const lastPage = Math.max(0, Math.ceil(matches.length / sourcesPerPage) - 1);
  const page = Math.min(sourcePage, lastPage);
  const start = page * sourcesPerPage;
  const end = Math.min(start + sourcesPerPage, matches.length);

  return (
    <article
      className={styles.recordMatch}
      aria-label={`Why we picked ${entry.basic_information.title}`}
    >
      <ShelfRecord pick={pick} />
      <div className={styles.matchEvidence}>
        <h5>
          Based on {matches.length} recently played{" "}
          {matches.length === 1 ? "album" : "albums"}
        </h5>
        {lastPage > 0 && (
          <div
            className={styles.sourcePager}
            role="group"
            aria-label="Recently played albums pagination"
          >
            <span role="status">
              {start + 1 === end ? end : `${start + 1}–${end}`} of{" "}
              {matches.length}
            </span>
            <button
              type="button"
              className={`${interaction.quiet} ${interaction.icon}`}
              aria-label="Previous supporting albums"
              aria-controls={sourceListId}
              disabled={page === 0}
              onClick={() => setSourcePage(page - 1)}
            >
              <CaretLeftIcon size={18} aria-hidden="true" />
            </button>
            <button
              type="button"
              className={`${interaction.quiet} ${interaction.icon}`}
              aria-label="Next supporting albums"
              aria-controls={sourceListId}
              disabled={page === lastPage}
              onClick={() => setSourcePage(page + 1)}
            >
              <CaretRightIcon size={18} aria-hidden="true" />
            </button>
          </div>
        )}
        <ul
          id={sourceListId}
          className={styles.sourceList}
          data-paginated={lastPage > 0}
        >
          {matches
            .slice(start, end)
            .map(
              ({
                play,
                connection,
                sourceYear,
                sharedStyles,
                sharedGenres,
                musicBrainzGenres,
                genreLabels,
              }) => {
                const labels =
                  genreLabels ??
                  sharedGenreLabels(
                    sharedStyles,
                    musicBrainzGenres ?? [],
                    sharedGenres,
                  );
                const genreReason = labels.length
                  ? `Shared genres: ${labels.join(", ")}`
                  : "";
                const artistReason =
                  connection.kind === "artist"
                    ? `Same artist · ${connection.artists.join(", ")}`
                    : null;
                const artist = play.artists.join(", ");
                return (
                  <li key={play.albumId}>
                    <ListeningArtwork
                      key={play.artworkUrl}
                      artworkUrl={play.artworkUrl}
                    />
                    <div className={styles.sourceInfo}>
                      <span className={styles.sourceTitle} title={play.album}>
                        {play.album}
                      </span>
                      <p className={styles.sourceByline}>
                        <span title={artist}>{artist}</span>
                        {sourceYear != null && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className={styles.releaseYear}>
                              {sourceYear}
                            </span>
                          </>
                        )}
                      </p>
                      <div className={styles.sourceReasons}>
                        {artistReason && (
                          <p
                            className={styles.sourceReason}
                            data-single-line={!!genreReason}
                            title={artistReason}
                          >
                            {artistReason}
                          </p>
                        )}
                        {genreReason && (
                          <p
                            className={styles.sourceReason}
                            data-single-line={!!artistReason}
                            title={genreReason}
                          >
                            {genreReason}
                          </p>
                        )}
                      </div>
                    </div>
                  </li>
                );
              },
            )}
        </ul>
      </div>
    </article>
  );
}

function ShelfRecord({ pick: { entry, year } }: { pick: ShelfPick }) {
  return (
    <div className={styles.shelfRecord}>
      <Cover entry={entry} />
      <h4>{entry.basic_information.title}</h4>
      <p>
        {entry.basic_information.artists.map(({ name }) => name).join(", ")}
      </p>
      {year != null && <p className={styles.releaseYear}>{year}</p>}
    </div>
  );
}
