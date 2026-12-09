import {
  albumConnection,
  connectionSources,
  supportedConnectionScore,
} from "./album-connections";
import { albumKey, albumTitle, artistKeys, normalize } from "./album-matching";
import { originalYear, workKey, type Entry } from "./collection";
import { snapshotMasterYears } from "./discogs-master-index";
import {
  findRelatedVinylAlbums,
  type ShopCatalogFacet,
} from "./discogs-vinyl-pressing";

const facetLimit = 3;

export function shopOwnership(entries: Entry[]) {
  const ids = new Set(entries.map(({ id }) => id));
  const masters = new Set(
    entries.map(({ basic_information }) => basic_information.master_id),
  );
  const titles = new Set(
    entries.map(({ basic_information }) =>
      normalize(albumTitle(basic_information.title)),
    ),
  );
  return {
    // Conservatively exclude titles with potentially ambiguous artist credits.
    hasTitle: (title: string) => titles.has(normalize(albumTitle(title))),
    hasPressing: ({
      id,
      master_id,
    }: {
      id: number;
      master_id?: number | null;
    }) => ids.has(id) || (!!master_id && masters.has(master_id)),
  };
}

function catalogFacets(shelf: Entry[]): ShopCatalogFacet[] {
  function popular(field: ShopCatalogFacet["field"]) {
    const counts = new Map<string, { value: string; count: number }>();
    for (const { basic_information: record } of shelf) {
      const tags = field === "style" ? record.styles : record.genres;
      for (const value of new Set(tags)) {
        const key = normalize(value);
        const tag = counts.get(key) ?? { value, count: 0 };
        tag.count++;
        counts.set(key, tag);
      }
    }
    return [...counts.values()]
      .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value))
      .slice(0, facetLimit)
      .map(({ value }) => ({ field, value }));
  }

  const styles = popular("style");
  return styles.length ? styles : popular("genre");
}

export async function collectionShopCandidates(
  entries: Entry[],
  signal: AbortSignal,
  findAlbums = findRelatedVinylAlbums,
  readYears = snapshotMasterYears,
) {
  const shelf = [
    ...new Map(entries.map((entry) => [workKey(entry), entry])).values(),
  ];
  const owned = shopOwnership(entries);
  const albums = new Map<string, Awaited<ReturnType<typeof findAlbums>>>();
  for (const facet of catalogFacets(shelf)) {
    signal.throwIfAborted();
    for (const pressing of await findAlbums(facet, signal)) {
      if (!artistKeys([pressing.artist]).length) continue;
      const key = albumKey(pressing.title, [pressing.artist]);
      const editions = albums.get(key) ?? [];
      if (!editions.some(({ id }) => id === pressing.id))
        editions.push(pressing);
      albums.set(key, editions);
    }
  }

  if (!albums.size) return [];

  const masters = Object.fromEntries(
    readYears([
      ...new Set(
        [
          ...shelf.map(({ basic_information }) => basic_information.master_id),
          ...[...albums.values()].flatMap((editions) =>
            editions.map(({ master_id }) => master_id),
          ),
        ].filter((id): id is number => !!id),
      ),
    ]).map(({ masterId, year }) => [masterId, year]),
  );
  const seeds = shelf.map((entry) => {
    const { basic_information: record } = entry;
    return {
      title: record.title,
      artists: artistKeys(record.artists.map(({ name }) => name)),
      source: connectionSources([
        {
          styles: record.styles ?? [],
          genres: record.genres ?? [],
          year: originalYear(entry, masters).year,
        },
      ]),
    };
  });

  const ranked = [...albums.values()]
    .flatMap((pressings) => {
      const ids = new Set(
        pressings.flatMap(({ master_id }) => (master_id ? [master_id] : [])),
      );
      if (ids.size > 1 || pressings.some(owned.hasPressing)) return [];
      const [pressing] = pressings;
      if (owned.hasTitle(pressing.title)) return [];
      const [artist] = artistKeys([pressing.artist]);
      const metadata = {
        styles: [...new Set(pressings.flatMap(({ style }) => style ?? []))],
        genres: [...new Set(pressings.flatMap(({ genre }) => genre ?? []))],
        year: masters[[...ids][0]] ?? null,
      };
      const matches = seeds
        .flatMap((seed) => {
          const match = albumConnection(
            metadata,
            seed.source,
            seed.artists.includes(artist) ? [pressing.artist] : [],
          );
          return match && match.connection.kind !== "album"
            ? [
                {
                  score: match.score,
                  connection: match.connection,
                  shelfTitle: seed.title,
                },
              ]
            : [];
        })
        .sort((a, b) => b.score - a.score);
      const [best, ...supporting] = matches;
      if (!best) return [];

      return [
        {
          artist,
          score: supportedConnectionScore(
            best.score,
            supporting.reduce((total, match) => total + match.score, 0),
          ),
          candidate: {
            title: pressing.title,
            artists: [pressing.artist],
            reason: {
              kind: "collection" as const,
              connection: best.connection,
              shelfTitle: best.shelfTitle,
            },
            resolvePressings: () => pressings,
          },
        },
      ];
    })
    .sort((a, b) => b.score - a.score);

  const seen = new Set<string>();
  const first = [];
  const alternates = [];
  for (const { artist, candidate } of ranked) {
    (seen.has(artist) ? alternates : first).push(candidate);
    seen.add(artist);
  }
  return [...first, ...alternates];
}
