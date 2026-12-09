import { UpstreamError } from "../../../../lib/discogs";
import { isDiscogsCollectionUsername } from "../../../../lib/discogs-collection";
import {
  discogsSellerVinylOffers,
  discogsVinylOffer,
} from "../../../../lib/discogs-offers";
import { collectionAccess } from "../../../../lib/session";

function reply(body: object, status = 200, retryAfter?: number) {
  const headers = new Headers({
    "Cache-Control": "private, no-store",
    Vary: "Cookie",
  });
  if (retryAfter) headers.set("Retry-After", String(retryAfter));
  return Response.json(body, { status, headers });
}

export async function GET(req: Request) {
  if (!(await collectionAccess())) {
    return reply(
      { error: "Connect Discogs or choose a public collection first." },
      401,
    );
  }

  const params = new URL(req.url).searchParams;
  const listing = params.get("listing");
  const seller = params.get("seller");
  const page = params.get("page");
  const id = Number(listing);
  const pageNumber = Number(page ?? "1");

  const isListing =
    listing !== null &&
    /^\d+$/.test(listing) &&
    Number.isSafeInteger(id) &&
    id > 0 &&
    seller === null &&
    page === null;
  const isInventory =
    listing === null &&
    seller !== null &&
    isDiscogsCollectionUsername(seller) &&
    (page === null || /^\d+$/.test(page)) &&
    Number.isSafeInteger(pageNumber) &&
    pageNumber > 0 &&
    pageNumber <= 100000;
  if (!isListing && !isInventory) {
    return reply(
      { error: "Enter a listing ID or a seller and valid page." },
      400,
    );
  }

  try {
    if (isListing) {
      const offer = await discogsVinylOffer(id, req.signal);
      return offer
        ? reply({ offer })
        : reply(
            { error: "This listing is unavailable as a vinyl offer." },
            404,
          );
    }
    return reply(
      await discogsSellerVinylOffers(seller, pageNumber, req.signal),
    );
  } catch (error) {
    req.signal.throwIfAborted();
    if (error instanceof UpstreamError) {
      if (error.status === 404) {
        return reply(
          { error: "Discogs couldn’t find that seller or listing." },
          404,
        );
      }
      if (error.status === 429) {
        return reply(
          { error: "Discogs is rate limiting requests. Please retry shortly." },
          429,
          error.retryAfter,
        );
      }
    }
    return reply(
      { error: "Discogs offers are unavailable. Please retry." },
      502,
    );
  }
}
