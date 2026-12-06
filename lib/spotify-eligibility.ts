import { database } from "./db";
import { listeningUsername } from "./listening-account";
import { readDiscogsSession } from "./session";

// Spotify authorization is optional for account display. Explore accepts only ListenBrainz.
export function canConnectSpotify(discogsCookie: string | undefined) {
  const account = readDiscogsSession(discogsCookie);
  return !account || !listeningUsername(database(), account.userId);
}
