import { snapshotDiscogsMaster } from "./discogs-master-index";
import { snapshotMusicBrainzAlbum } from "./musicbrainz-index";
import type { CatalogAlbum } from "./recent-recommendation";

type AlbumIdentity = {
  title: string;
  artists: string[];
  discogsMasterId?: number;
  spotifyAlbumId?: string;
  releaseGroupId?: string;
};

export function unifiedCatalogAlbum(
  identity: AlbumIdentity,
  discogs?: CatalogAlbum | null,
) {
  const { title, artists } = identity;
  const indexed =
    discogs === undefined
      ? snapshotDiscogsMaster(title, artists, identity.discogsMasterId)
      : undefined;
  const masterId = identity.discogsMasterId ?? indexed?.masterId;
  const musicBrainz = snapshotMusicBrainzAlbum({
    ...identity,
    discogsMasterId: masterId,
  });
  const linkedMasterId = musicBrainz?.discogsMasterId;
  const linkedMaster =
    !masterId && linkedMasterId
      ? snapshotDiscogsMaster(title, artists, linkedMasterId)
      : undefined;
  const discogsMetadata = discogs ?? indexed ?? linkedMaster ?? null;
  const discogsMasterId = masterId ?? linkedMasterId;
  const discogsYear = discogsMetadata?.year ?? null;
  const musicBrainzYear = musicBrainz?.year ?? null;
  return {
    identity: musicBrainz
      ? `musicbrainz:${musicBrainz.id}`
      : discogsMasterId
        ? `discogs:${discogsMasterId}`
        : null,
    discogsMasterId,
    discogs: discogsMetadata,
    musicBrainz: musicBrainz ?? null,
    year: discogsYear ?? musicBrainzYear,
    yearSource:
      discogsYear !== null
        ? ("discogs" as const)
        : musicBrainzYear !== null
          ? ("musicbrainz" as const)
          : null,
  };
}
