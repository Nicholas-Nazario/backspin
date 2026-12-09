import { LightbulbIcon, XIcon } from "@phosphor-icons/react";
import { useRef } from "react";
import { genreMatchYearWindow } from "../../lib/recent-recommendation";
import interaction from "../components/interaction.module.css";
import styles from "./explore-picks.module.css";

export function ExploreHelp() {
  const dialog = useRef<HTMLDialogElement>(null);
  const iconButton = `${interaction.quiet} ${interaction.icon}`;

  return (
    <>
      <button
        className={iconButton}
        type="button"
        aria-label="How Explore picks work"
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        <LightbulbIcon size={23} aria-hidden="true" />
      </button>
      <dialog
        className={styles.exploreHelp}
        ref={dialog}
        aria-labelledby="explore-help-title"
        onClick={(event) => {
          if (event.target !== event.currentTarget) return;
          const { left, right, top, bottom } =
            event.currentTarget.getBoundingClientRect();
          if (
            event.clientX < left ||
            event.clientX > right ||
            event.clientY < top ||
            event.clientY > bottom
          )
            event.currentTarget.close();
        }}
      >
        <div className={styles.exploreHelpHeading}>
          <h3 id="explore-help-title">How Explore picks work</h3>
          <button
            className={iconButton}
            type="button"
            aria-label="Close Explore help"
            onClick={() => dialog.current?.close()}
          >
            <XIcon size={19} aria-hidden="true" />
          </button>
        </div>
        <p>
          Backspin compares your recent ListenBrainz listening with the selected
          Discogs collection. It checks the Discogs catalog for releases it
          can’t match in that collection.
        </p>
        <ul>
          <li>
            <strong>Same artist.</strong> A record shares an artist with a
            recent play.
          </li>
          <li>
            <strong>Shared style.</strong> The releases have a specific Discogs
            tag in common, such as Neo Soul.
          </li>
          <li>
            <strong>Shared genre and era.</strong> The releases share a broad
            category, such as Hip Hop, and came out within{" "}
            {genreMatchYearWindow} years of each other.
          </li>
        </ul>
        <p>
          Newer plays carry more weight, and support from several distinct
          releases can lift a pick. Albums you played that are also in the
          collection appear in their own section.
        </p>
        <h4>How far should picks stray?</h4>
        <ul>
          <li>
            <strong>Stay close.</strong> Start with the strongest connections to
            your recent plays.
          </li>
          <li>
            <strong>Branch out.</strong> Start with the same top pick, then make
            room for different artists, supporting albums, styles, and decades
            in the first five. This is the default.
          </li>
          <li>
            <strong>Go further.</strong> Give more weight to specific shared
            styles between different artists. The supporting album that provides
            that connection appears first on the card.
          </li>
        </ul>
        <p>
          All three levels use the same shelf matches. Changing levels updates
          the order immediately using the results you already loaded.
        </p>
        <details className={styles.exploreHelpDetails}>
          <summary>Scoring weights</summary>
          <h4>Stay close</h4>
          <p>
            A connection earns 2 points per shared style (up to 6), 1.5 for a
            shared artist, 1 for a shared genre within {genreMatchYearWindow}{" "}
            years, and 0.5 for a year gap within that window.
          </p>
          <p>
            A play three days older than the newest play carries half the
            recency weight. Each of the first two repeat plays adds 10% to that
            album’s weight. The strongest connection sets the record’s score.
            Other connections add 10% of their combined score, capped at 20% of
            the strongest connection.
          </p>
          <h4>Branch out</h4>
          <p>
            Each position below the top of Stay close costs 0.16 points. For
            each prior pick in the first five, subtract 2 points for a shared
            artist, 1 for the same supporting album, 0.75 for a shared style in
            the supporting evidence, and 0.25 for the same decade. The penalties
            add up.
          </p>
          <h4>Go further</h4>
          <p>
            Use the Branch out weights and add a bonus for the most specific
            shared style across different artists. A style found on under 0.1%
            of catalog albums earns 2.5 points. From 0.1% to under 1% earns
            1.75, and 1% or more earns 1. An unknown frequency earns 1.75. Any
            same-artist supporting match costs 1.5 points. A larger year gap can
            break a tie.
          </p>
        </details>
        <p>
          Shared genres include data from{" "}
          <a href="https://musicbrainz.org/">MusicBrainz</a>, licensed under{" "}
          <a href="https://creativecommons.org/licenses/by-nc-sa/3.0/">
            CC BY-NC-SA 3.0
          </a>
          .
        </p>
      </dialog>
    </>
  );
}
