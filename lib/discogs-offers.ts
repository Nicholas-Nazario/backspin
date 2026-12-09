import { z } from "zod";
import { request } from "./discogs";

const money = z.object({
  value: z.number().nonnegative(),
  currency: z.string().regex(/^[A-Z]{3}$/),
});

const marketplaceStats = z.object({
  num_for_sale: z.number().int().nonnegative().nullable(),
  lowest_price: money.nullable(),
  blocked_from_sale: z.boolean(),
});

const listing = z.object({
  id: z.number().int().positive(),
  status: z.string(),
  condition: z.string(),
  sleeve_condition: z.string().nullish(),
  ships_from: z.string().nullish(),
  price: money,
  shipping_price: money.nullish().catch(null),
  shipping_is_blocked: z.boolean().nullish(),
  seller: z.object({ username: z.string() }),
  release: z.object({
    id: z.number().int().positive(),
    title: z.string(),
    artist: z.string(),
    format: z.string(),
  }),
});

const inventory = z.object({
  pagination: z.object({
    page: z.number().int().positive(),
    pages: z.number().int().nonnegative(),
  }),
  listings: z.array(z.unknown()),
});

// Marketplace format summaries may use an LP or single-size shorthand.
const vinylFormat = /^(?:Vinyl|LP|7"|10"|12")$/i;

function vinylOffer(offer: z.infer<typeof listing>) {
  if (
    offer.status !== "For Sale" ||
    !offer.release.format
      .split(",")
      .some((format) => vinylFormat.test(format.trim()))
  )
    return null;

  return {
    id: offer.id,
    url: `https://www.discogs.com/sell/item/${offer.id}`,
    pressing: {
      ...offer.release,
      url: `https://www.discogs.com/release/${offer.release.id}`,
    },
    seller: offer.seller.username,
    mediaCondition: offer.condition,
    sleeveCondition: offer.sleeve_condition ?? null,
    itemPrice: offer.price,
    shipsFrom: offer.ships_from || null,
    // An app-authenticated read has no buyer destination.
    shipping: {
      reportedPrice: offer.shipping_price ?? null,
      reportedBlocked: offer.shipping_is_blocked ?? null,
      destinationVerified: false as const,
    },
  };
}

export async function discogsVinylOffer(
  id: number,
  signal: AbortSignal,
  fetcher?: typeof fetch,
) {
  const response = await request(
    `/marketplace/listings/${id}?curr_abbr=USD`,
    undefined,
    "GET",
    {},
    fetcher,
    signal,
  );
  return vinylOffer(listing.parse(await response.json()));
}

export async function discogsSellerVinylOffers(
  seller: string,
  page: number,
  signal: AbortSignal,
  fetcher?: typeof fetch,
) {
  const query = new URLSearchParams({
    status: "For Sale",
    per_page: "25",
    page: String(page),
  });
  const response = await request(
    `/users/${encodeURIComponent(seller)}/inventory?${query}`,
    undefined,
    "GET",
    {},
    fetcher,
    signal,
  );
  const { pagination, listings } = inventory.parse(await response.json());
  // Pagination belongs to seller inventory, so a page can contain zero vinyl.
  return {
    offers: listings
      .map((input) => {
        const parsed = listing.safeParse(input);
        return parsed.success ? vinylOffer(parsed.data) : null;
      })
      .filter((offer) => offer !== null),
    nextPage: pagination.page < pagination.pages ? pagination.page + 1 : null,
  };
}

export async function discogsPressingAvailability(
  id: number,
  signal: AbortSignal,
  fetcher?: typeof fetch,
) {
  const response = await request(
    `/marketplace/stats/${id}?curr_abbr=USD`,
    undefined,
    "GET",
    {},
    fetcher,
    signal,
  );
  const stats = marketplaceStats.parse(await response.json());
  if (stats.blocked_from_sale || !stats.num_for_sale || !stats.lowest_price)
    return null;
  return {
    copiesForSale: stats.num_for_sale,
    lowestAskingPrice: stats.lowest_price,
  };
}
