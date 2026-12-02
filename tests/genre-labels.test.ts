import assert from "node:assert/strict";
import test from "node:test";
import { sharedGenreLabels } from "../lib/genre-labels";

test("shared labels keep provider order and deduplicate equivalent spellings", () => {
  assert.deepEqual(
    sharedGenreLabels(
      ["Jazz-Funk", "R&B", "Neó Soul", "Darkwave"],
      ["jazz funk", "Rhythm and Blues", "neo-soul", "dark wave", "post-punk"],
      ["Rock", "post punk", " rock ", "Hard Rock", "—"],
    ),
    [
      "Jazz-Funk",
      "R&B",
      "Neó Soul",
      "Darkwave",
      "post-punk",
      "Rock",
      "Hard Rock",
    ],
  );
});

test("rarer shared labels come first, with source order retained within a tier", () => {
  assert.deepEqual(
    sharedGenreLabels(
      ["Alternative Rock", "Jazz-Funk"],
      ["garage rock revival", "jazz funk", "post-punk revival"],
      ["Rock"],
      {
        albums: 10000,
        counts: {
          alternativerock: 150,
          jazzfunk: 25,
          garagerockrevival: 4,
          postpunkrevival: 1,
          rock: 1800,
        },
      },
    ),
    [
      "garage rock revival",
      "post-punk revival",
      "Jazz-Funk",
      "Alternative Rock",
      "Rock",
    ],
  );
});
