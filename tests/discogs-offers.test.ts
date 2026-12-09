import assert from "node:assert/strict";
import test from "node:test";
import { resetScheduler } from "../lib/discogs";
import {
  discogsPressingAvailability,
  discogsSellerVinylOffers,
  discogsVinylOffer,
} from "../lib/discogs-offers";

test("Discogs offers keep vinyl grades, skip non-vinyl and sold items, and leave delivery unverified", async (t) => {
  for (const name of ["DISCOGS_CONSUMER_KEY", "DISCOGS_CONSUMER_SECRET"]) {
    const previous = process.env[name];
    process.env[name] = "fixture";
    t.after(() => {
      if (previous === undefined) delete process.env[name];
      else process.env[name] = previous;
    });
  }
  t.after(resetScheduler);
  const { signal } = new AbortController();
  const offer = {
    id: 23,
    status: "For Sale",
    condition: "Very Good Plus (VG+)",
    price: { value: 12, currency: "USD" },
    shipping_price: {},
    shipping_is_blocked: true,
    seller: { username: "fixture-seller" },
    release: {
      id: 11,
      title: "Fixture",
      artist: "Fixture Artist",
      format: "LP, Album",
    },
  };
  const cd = {
    ...offer,
    id: 24,
    release: { ...offer.release, format: "CD, Album" },
  };
  const sold = { ...offer, id: 25, status: "Sold" };
  const inventoryFetch: typeof fetch = async (input) => {
    const url = new URL(String(input));
    assert.equal(url.pathname, "/users/fixture-seller/inventory");
    assert.equal(url.searchParams.get("status"), "For Sale");
    const page = Number(url.searchParams.get("page"));
    return Response.json({
      pagination: { page, pages: 3 },
      listings: page === 1 ? [cd, sold] : [offer, cd, sold],
    });
  };

  const empty = await discogsSellerVinylOffers(
    "fixture-seller",
    1,
    signal,
    inventoryFetch,
  );
  assert.deepEqual(empty, { offers: [], nextPage: 2 });
  resetScheduler();
  const page = await discogsSellerVinylOffers(
    "fixture-seller",
    3,
    signal,
    inventoryFetch,
  );
  assert.equal(page.nextPage, null);
  assert.deepEqual(
    page.offers.map(({ id }) => id),
    [23],
  );
  assert.deepEqual(page.offers[0].shipping, {
    reportedPrice: null,
    reportedBlocked: true,
    destinationVerified: false,
  });

  resetScheduler();
  const detail = await discogsVinylOffer(23, signal, async (input) => {
    assert.equal(new URL(String(input)).pathname, "/marketplace/listings/23");
    return Response.json({
      ...offer,
      shipping_price: { value: 4, currency: "USD" },
    });
  });
  assert.equal(detail?.mediaCondition, "Very Good Plus (VG+)");
  assert.deepEqual(detail?.shipping.reportedPrice, {
    value: 4,
    currency: "USD",
  });
  assert.equal(detail?.shipping.destinationVerified, false);

  resetScheduler();
  const available = await discogsPressingAvailability(
    11,
    signal,
    async (input) => {
      const url = new URL(String(input));
      assert.equal(url.pathname, "/marketplace/stats/11");
      assert.equal(url.searchParams.get("curr_abbr"), "USD");
      return Response.json({
        num_for_sale: 1,
        lowest_price: { value: 57, currency: "USD" },
        blocked_from_sale: false,
      });
    },
  );
  assert.deepEqual(available, {
    copiesForSale: 1,
    lowestAskingPrice: { value: 57, currency: "USD" },
  });

  resetScheduler();
  assert.equal(
    await discogsPressingAvailability(12, signal, async () =>
      Response.json({
        num_for_sale: null,
        lowest_price: null,
        blocked_from_sale: false,
      }),
    ),
    null,
  );
});
