import { blockedAlbumKeys } from "../../lib/blocked-albums";
import { database } from "../../lib/db";
import { collectionAccess } from "../../lib/session";
import {
  spotifyConnectionScope,
  spotifySession,
} from "../../lib/spotify-session";
import { AppShell } from "../components/app-shell";
import { SpotifyPicks } from "./spotify-picks";

export const metadata = { title: "Explore · Backspin" };

export default async function SpotifyPage({
  searchParams,
}: {
  searchParams: Promise<{ spotify?: string }>;
}) {
  const [{ spotify }, discogs, listening] = await Promise.all([
    searchParams,
    collectionAccess(),
    spotifySession(),
  ]);
  const scope =
    discogs && listening ? spotifyConnectionScope(discogs, listening) : null;
  const connection =
    scope && discogs
      ? {
          ...scope,
          key: JSON.stringify([
            scope.key,
            discogs.userId === undefined
              ? []
              : blockedAlbumKeys(database(), discogs.userId),
          ]),
        }
      : null;
  return (
    <AppShell active="spotify" spotifyResult={spotify}>
      <SpotifyPicks key={connection?.key} connection={connection} />
    </AppShell>
  );
}
