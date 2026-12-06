import { session } from "../lib/session";
import { blockedAlbumKeys } from "../lib/blocked-albums";
import { database } from "../lib/db";
import { randomInt } from "node:crypto";
import { taglines } from "./recommendation/taglines";
import type { SettingsResults } from "./settings/settings-content";
import { AppShell } from "./components/app-shell";
import Recommendation from "./recommendation/recommendation";
export const dynamic = "force-dynamic";
export default async function Home({
  searchParams,
}: {
  searchParams: Promise<SettingsResults & { settings?: string }>;
}) {
  const { settings, ...results } = await searchParams;
  const tagline = taglines[randomInt(taglines.length)];
  const account = await session();
  const blockedKeys = account
    ? blockedAlbumKeys(database(), account.userId)
    : [];
  return (
    <AppShell
      active="discover"
      tagline={tagline}
      publicCollectionResult={settings ? undefined : results.publicCollection}
      settingsSection={settings}
      settingsResults={settings ? results : undefined}
    >
      <Recommendation tagline={tagline} blockedKeys={blockedKeys} />
    </AppShell>
  );
}
