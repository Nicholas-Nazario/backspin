import { normalize } from "./album-matching";

const equivalentLabels = new Map([
  ["dnb", "drumandbass"],
  ["ethereal", "etherealwave"],
  ["gothrock", "gothicrock"],
  ["randb", "rhythmandblues"],
  ["rb", "rhythmandblues"],
]);

export function genreLabelKey(label: string) {
  const key = normalize(label.replaceAll("&", " and ")).replaceAll(" ", "");
  return equivalentLabels.get(key) ?? key;
}

export type GenrePrevalence = {
  albums: number;
  counts: Readonly<Record<string, number>>;
};

export function prevalenceTier(key: string, prevalence: GenrePrevalence) {
  const count = prevalence.counts[key];
  if (!count || !prevalence.albums) return 1;
  const share = count / prevalence.albums;
  if (share < 0.001) return 0;
  if (share < 0.01) return 1;
  return 2;
}

/** Preserve the first spelling and use source order for labels in the same tier. */
export function sharedGenreLabels(
  styles: readonly string[],
  musicBrainzGenres: readonly string[],
  genres: readonly string[],
  prevalence?: GenrePrevalence,
) {
  const labels = new Map<string, string>();
  for (const label of [...styles, ...musicBrainzGenres, ...genres]) {
    const key = genreLabelKey(label);
    if (key && !labels.has(key)) labels.set(key, label.trim());
  }
  const ordered = [...labels.entries()];
  if (prevalence) {
    ordered.sort(
      ([left], [right]) =>
        prevalenceTier(left, prevalence) - prevalenceTier(right, prevalence),
    );
  }
  return ordered.map(([, label]) => label);
}
