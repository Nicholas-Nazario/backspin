import { artistKey } from "./album-matching";
import { genreLabelKey } from "./genre-labels";
import type { RecentPick } from "./recent-recommendation";

export type ExploreMode = "close" | "branch" | "further";
export const featuredPickCount = 5;

function candidate(pick: RecentPick, rank: number, further: boolean) {
  const artists = pick.entry.basic_information.artists.map(({ name }) =>
    artistKey(name),
  );
  const sharesArtist = (match: RecentPick["matches"][number]) =>
    match.play.artists.some((name) => artists.includes(artistKey(name)));
  const bridge = further
    ? pick.matches
        .filter((match) => match.sharedStyles.length && !sharesArtist(match))
        .sort((a, b) => (a.styleTier ?? 1) - (b.styleTier ?? 1))[0]
    : undefined;
  const match = bridge ?? pick.matches[0];
  return {
    pick,
    rank,
    bridge,
    hasSameArtistMatch: further && pick.matches.some(sharesArtist),
    artists,
    match,
    styles: match.sharedStyles.map(genreLabelKey),
    decade: pick.year == null ? null : Math.floor(pick.year / 10),
    gap:
      bridge && pick.year != null && match.sourceYear != null
        ? Math.abs(pick.year - match.sourceYear)
        : 0,
  };
}

export function rankExplorePicks(picks: RecentPick[], mode: ExploreMode) {
  if (mode === "close") return picks;

  const pool = picks.map((pick, rank) =>
    candidate(pick, rank, mode === "further"),
  );
  const selected: typeof pool = [];
  while (selected.length < featuredPickCount && pool.length) {
    const score = (item: (typeof pool)[number]) => {
      const overlap = selected.reduce(
        (sum, other) =>
          sum +
          (item.artists.some((artist) => other.artists.includes(artist))
            ? 2
            : 0) +
          (item.match.play.albumId === other.match.play.albumId ? 1 : 0) +
          (item.styles.some((style) => other.styles.includes(style))
            ? 0.75
            : 0) +
          (item.decade !== null && item.decade === other.decade ? 0.25 : 0),
        0,
      );
      const discovery = item.bridge
        ? 2.5 - (item.bridge.styleTier ?? 1) * 0.75
        : 0;
      const familiar = item.hasSameArtistMatch ? 1.5 : 0;
      return discovery - familiar - item.rank * 0.16 - overlap;
    };
    pool.sort(
      (a, b) => score(b) - score(a) || b.gap - a.gap || a.rank - b.rank,
    );
    selected.push(...pool.splice(0, 1));
  }
  return [
    ...selected.map(({ pick, bridge }) =>
      bridge
        ? {
            ...pick,
            matches: [
              bridge,
              ...pick.matches.filter((match) => match !== bridge),
            ],
          }
        : pick,
    ),
    ...pool.sort((a, b) => a.rank - b.rank).map(({ pick }) => pick),
  ];
}
