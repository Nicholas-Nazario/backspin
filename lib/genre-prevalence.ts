import { readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { masterIndexPath, masterSnapshotDate } from "./discogs-master-index";
import type { GenrePrevalence } from "./genre-labels";
import { musicBrainzSnapshotDate } from "./musicbrainz-index";

type Snapshot = GenrePrevalence & {
  discogs: string | null;
  musicBrainz: string | null;
};
let cached: { identity: string; snapshot?: Snapshot } | undefined;

export function genrePrevalence() {
  const file = join(dirname(masterIndexPath()), "genre-prevalence.json");
  try {
    const stat = statSync(/* turbopackIgnore: true */ file);
    const identity = JSON.stringify([file, stat.ino, stat.size, stat.mtimeMs]);
    if (cached?.identity !== identity) {
      const snapshot = JSON.parse(
        readFileSync(/* turbopackIgnore: true */ file, "utf8"),
      ) as Snapshot;
      cached = { identity, snapshot };
    }
  } catch (error) {
    if (
      (error as NodeJS.ErrnoException).code !== "ENOENT" &&
      !(error instanceof SyntaxError)
    )
      throw error;
    cached = undefined;
    return;
  }
  const snapshot = cached.snapshot;
  if (
    snapshot?.discogs === (masterSnapshotDate() ?? null) &&
    snapshot?.musicBrainz === (musicBrainzSnapshotDate() ?? null)
  ) {
    return snapshot;
  }
}
