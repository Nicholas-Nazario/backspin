"use client";

import { ArrowUpRightIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { useCallback, useRef, useState } from "react";
import type {
  ShopMode,
  ShopRecommendations,
} from "../../lib/shop-recommendations";
import { RecordArtwork } from "../collection/record-card";
import { useCollectionSource } from "../collection/collection-source";
import { Feedback } from "../components/feedback";
import { HelpDialog } from "../components/help-dialog";
import { SegmentedControl } from "../components/segmented-control";
import interaction from "../components/interaction.module.css";
import styles from "./shop.module.css";
import { shopPickLimit } from "../../lib/shop-limits";
import { ShopCrateLoader } from "./shop-crate-loader";
import { useShopPicks } from "./use-shop-picks";

const shopModes = [
  { value: "recent", label: "Recent plays" },
  { value: "recommendations", label: "Recommendations" },
] as const;

const stickerColors = [
  "orange",
  "yellow",
  "peach",
  "blue",
  "green",
  "lilac",
] as const;
type StickerColor = (typeof stickerColors)[number];

function shuffleStickerColors() {
  const colors = [...stickerColors];
  for (let index = colors.length - 1; index > 0; index--) {
    const swap = Math.floor(Math.random() * (index + 1));
    [colors[index], colors[swap]] = [colors[swap], colors[index]];
  }
  return colors;
}

export function Shop({ listener }: { listener?: string }) {
  const source = useCollectionSource();
  const [mode, setMode] = useState<ShopMode>(
    listener ? "recent" : "recommendations",
  );
  return (
    <section className={styles.shop} aria-labelledby="shop-title">
      <div className={styles.heading}>
        <h2 id="shop-title">Grow your collection</h2>
        <ShopHelp />
      </div>
      <SegmentedControl<ShopMode>
        label="Ways to find vinyl"
        options={shopModes}
        value={mode}
        onChange={setMode}
      />
      <ShopPicks
        key={JSON.stringify([source?.revision, source?.username, listener])}
        username={source?.username}
        connected={!!listener}
        mode={mode}
      />
    </section>
  );
}

function ShopHelp() {
  return (
    <HelpDialog title="How Shop picks work" closeLabel="Close Shop help">
      <h4>Where the picks come from</h4>
      <ul>
        <li>
          <strong>Recent plays.</strong> Shop looks for vinyl pressings of
          albums you’ve played on ListenBrainz. Albums with more plays come
          first.
        </li>
        <li>
          <strong>Recommendations.</strong> Shop uses styles from your Discogs
          shelf to find other albums. Each pick shows a connection to a record
          you own. The results favor different artists.
        </li>
      </ul>
      <h4>Why the number of picks varies</h4>
      <p>
        Shop skips albums on your shelf and pressings without a listed copy and
        price. Recent plays shows matches as it finds them and keeps checking
        until it has up to {shopPickLimit} picks. Use <strong>Show more</strong>{" "}
        when there are more albums to check.
      </p>
      <h4>Prices and shipping</h4>
      <p>
        Max price filters the loaded picks by their lowest asking price in USD,
        before shipping. The copy count is for the whole pressing. Confirm which
        copies ship to you and what they cost on Discogs.
      </p>
    </HelpDialog>
  );
}

function ShopPicks({
  username,
  connected,
  mode,
}: {
  username?: string;
  connected: boolean;
  mode: ShopMode;
}) {
  const { statuses, load, stop } = useShopPicks(username, connected);
  const [maxPrice, setMaxPrice] = useState("30");
  const [palette] = useState(shuffleStickerColors);
  const status = statuses[mode];
  const stamped = useRef(new Set<ShopMode>());
  const stampFirstPrice = useCallback(
    (node: HTMLElement | null) => {
      if (!node || stamped.current.has(mode)) return;
      node.dataset.stamp = "true";
      stamped.current.add(mode);
    },
    [mode],
  );

  if (mode === "recent" && !connected)
    return (
      <Link className={styles.connect} href="/?settings=listenbrainz">
        Connect ListenBrainz
      </Link>
    );

  const ceiling = maxPrice === "" ? null : Number(maxPrice);
  const result = status?.result;
  return (
    <>
      <label className={styles.priceFilter}>
        Max price
        <input
          type="number"
          min="0"
          step="0.01"
          inputMode="decimal"
          placeholder="Any"
          value={maxPrice}
          onChange={(event) => setMaxPrice(event.target.value)}
        />
        <span>USD</span>
      </label>
      {result && (
        <ShopResults
          key={mode}
          result={result}
          ceiling={ceiling}
          palette={palette}
          stampFirstPrice={stampFirstPrice}
        />
      )}
      {!status || status.phase === "loading" ? (
        <div className={styles.actions}>
          <ShopCrateLoader compact={!!result?.picks.length} />
          {status && (
            <button
              className={interaction.quiet}
              type="button"
              onClick={() => stop(mode)}
            >
              Stop
            </button>
          )}
        </div>
      ) : status.phase === "ready" ? (
        status.result.nextOffset !== null && (
          <button
            className={interaction.filled}
            type="button"
            onClick={() => {
              if (status.result.nextOffset !== null)
                void load(mode, status.result.nextOffset);
            }}
          >
            Show more
          </button>
        )
      ) : (
        <Feedback tone={status.phase === "error" ? "error" : "info"}>
          <p>{status.phase === "error" ? status.message : "Search stopped."}</p>
          <button
            className={interaction.filled}
            type="button"
            onClick={() => load(mode, status.offset)}
          >
            Retry picks
          </button>
        </Feedback>
      )}
      {!!result?.picks.length && (
        <p className={styles.attribution}>Data provided by Discogs.</p>
      )}
    </>
  );
}

function ShopResults({
  result,
  ceiling,
  palette,
  stampFirstPrice,
}: {
  result: ShopRecommendations;
  ceiling: number | null;
  palette: StickerColor[];
  stampFirstPrice: (node: HTMLElement | null) => void;
}) {
  const { picks, warning, emptyReason } = result;
  const visible = picks
    .map((pick, index) => ({ pick, color: palette[index % palette.length] }))
    .filter(
      ({ pick: { lowestAskingPrice } }) =>
        ceiling === null ||
        (lowestAskingPrice.currency === "USD" &&
          lowestAskingPrice.value <= ceiling),
    );
  const emptyMessages = {
    "no-matches":
      "No copies were listed for sale for the vinyl pressings checked.",
    "no-recent-plays":
      "No recent album listens to match. Imported plays can take time to appear.",
    "empty-collection":
      "Add records to your collection to get recommendations.",
  };
  return (
    <>
      {warning && <Feedback tone="warning">{warning}</Feedback>}
      {!visible.length ? (
        <Feedback>
          {picks.length
            ? "No loaded picks within your max price."
            : emptyMessages[emptyReason]}
        </Feedback>
      ) : (
        <section aria-label="Vinyl picks">
          <ul className={styles.picks}>
            {visible.map(({ pick, color }, index) => (
              <li key={pick.id} className={styles.pick}>
                <div className={styles.album}>
                  <div className={styles.sleeve}>
                    <RecordArtwork
                      title={pick.title}
                      artworkUrl={pick.artworkUrl ?? undefined}
                    />
                    <div
                      className={styles.priceSticker}
                      data-color={color}
                      ref={index === 0 ? stampFirstPrice : undefined}
                    >
                      <span>From</span>
                      <strong>{askingPrice(pick.lowestAskingPrice)}</strong>
                      <span>{pick.lowestAskingPrice.currency}</span>
                    </div>
                  </div>
                  <h4>{pick.title}</h4>
                  <p>{pick.artists.join(", ")}</p>
                </div>
                <div className={styles.details}>
                  <p>
                    {[pick.formats.join(", "), pick.country, pick.year]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  <p>
                    {pick.copiesForSale}{" "}
                    {pick.copiesForSale === 1 ? "copy" : "copies"} listed on
                    Discogs · price before shipping
                  </p>
                  <p className={styles.reason}>
                    {pick.reason.kind === "recent"
                      ? `Played ${pick.reason.count} ${pick.reason.count === 1 ? "time" : "times"} recently.`
                      : collectionReason(pick.reason)}
                  </p>
                  <a
                    className={styles.findCopy}
                    href={pick.discogsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Find a copy on Discogs{" "}
                    <ArrowUpRightIcon size={16} aria-hidden="true" />
                  </a>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

function askingPrice({
  value,
  currency,
}: ShopRecommendations["picks"][number]["lowestAskingPrice"]) {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
    minimumFractionDigits: Number.isInteger(value) ? 0 : undefined,
  }).format(value);
}

function collectionReason(
  reason: Extract<
    ShopRecommendations["picks"][number]["reason"],
    { kind: "collection" }
  >,
) {
  const { connection, shelfTitle } = reason;
  switch (connection.kind) {
    case "style":
      return `Shares ${connection.styles.slice(0, 3).join(", ")} with ${shelfTitle} on your shelf.`;
    case "genre-era":
      return `Shares ${connection.genres.join(", ")} and a release era with ${shelfTitle} on your shelf.`;
    case "artist":
      return `Shares an artist with ${shelfTitle} on your shelf.`;
  }
}
