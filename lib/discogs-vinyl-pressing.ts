import { z } from "zod";
import { albumTitle, matchesDiscogsAlbumTitle } from "./album-matching";
import { request } from "./discogs";

const searchResults = z.object({ results: z.array(z.unknown()) });
const release = z.object({
  id: z.number().int().positive(),
  type: z.literal("release"),
  title: z.string(),
  master_id: z.number().int().nonnegative().nullish(),
  format: z.array(z.string()),
  genre: z.array(z.string()).optional().catch(undefined),
  style: z.array(z.string()).optional().catch(undefined),
  country: z.string().optional(),
  cover_image: z.string().nullish().catch(null),
  thumb: z.string().nullish().catch(null),
  year: z.union([z.string(), z.number()]).optional(),
});

export async function findVinylPressings(
  title: string,
  artists: string[],
  signal: AbortSignal,
  fetcher?: typeof fetch,
) {
  const params = new URLSearchParams({
    type: "release",
    format: "Vinyl",
    artist: artists.join(" "),
    release_title: albumTitle(title),
    per_page: "15",
  });
  const matches = (await searchVinylPressings(params, signal, fetcher)).filter(
    (candidate) => matchesDiscogsAlbumTitle(candidate.title, title, artists),
  );
  // Search can return unrelated Discogs masters for the exact same credit/title.
  const masters = new Set(
    matches.flatMap(({ master_id }) => (master_id ? [master_id] : [])),
  );
  return masters.size <= 1 ? matches : [];
}

export type ShopCatalogFacet = { field: "style" | "genre"; value: string };

export async function findRelatedVinylAlbums(
  facet: ShopCatalogFacet,
  signal: AbortSignal,
  fetcher?: typeof fetch,
) {
  const params = new URLSearchParams({
    type: "release",
    format: "Vinyl, Album",
    [facet.field]: facet.value,
    per_page: "40",
  });
  return (await searchVinylPressings(params, signal, fetcher)).flatMap(
    (pressing) => {
      const split = pressing.title.indexOf(" - ");
      if (split < 1 || !pressing.format.includes("Album")) return [];
      return [
        {
          ...pressing,
          title: pressing.title.slice(split + 3),
          artist: pressing.title.slice(0, split),
        },
      ];
    },
  );
}

async function searchVinylPressings(
  params: URLSearchParams,
  signal: AbortSignal,
  fetcher?: typeof fetch,
) {
  const response = await request(
    "/database/search?" + params,
    undefined,
    "GET",
    {},
    fetcher,
    signal,
  );
  const { results } = searchResults.parse(await response.json());
  return results.flatMap((result) => {
    const { data } = release.safeParse(result);
    return data?.format.includes("Vinyl") ? [data] : [];
  });
}
