import { database } from "../../lib/db";
import { listeningUsername } from "../../lib/listening-account";
import type { CollectionAccess } from "../../lib/session";
import { spotifyConfiguration } from "../../lib/spotify";
import { spotifySession } from "../../lib/spotify-session";
import { PublicCollectionForm } from "../components/public-collection-form";
import { Connections } from "./accounts/connections";
import { CatalogPreference, CollectionPreference } from "./preferences";

export type SettingsResults = {
  discogs?: string;
  listening?: string;
  spotify?: string;
  publicCollection?: string;
};

export async function SettingsContent({
  access,
  discogsConfigured,
  results,
}: {
  access: CollectionAccess | null;
  discogsConfigured: boolean;
  results?: SettingsResults;
}) {
  const spotify = await spotifySession();
  const account = access?.purpose === "session" ? access : null;
  return (
    <>
      <CatalogPreference />
      <Connections
        discogsUsername={account?.username}
        discogsConfigured={discogsConfigured}
        listener={
          account ? listeningUsername(database(), account.userId) : undefined
        }
        spotifyDisplayName={spotify?.displayName}
        spotifyConfigured={!!spotifyConfiguration()}
        discogsResult={results?.discogs}
        spotifyResult={results?.spotify}
        listeningResult={results?.listening}
        collectionSource={
          account ? (
            <CollectionPreference />
          ) : access?.purpose === "public-collection" ? (
            <PublicCollectionForm
              key={access.username}
              username={access.username}
              result={results?.publicCollection}
            />
          ) : undefined
        }
      />
    </>
  );
}
