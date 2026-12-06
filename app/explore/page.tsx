import Link from "next/link";
import { database } from "../../lib/db";
import { session } from "../../lib/session";
import { listeningUsername } from "../../lib/listening-account";
import { AppShell } from "../components/app-shell";
import { ExplorePicks } from "./explore-picks";
export const metadata = { title: "Explore · Backspin" };
export default async function ExplorePage() {
  const account = await session();
  const username = account && listeningUsername(database(), account.userId);
  return (
    <AppShell active="explore">
      {username && account ? (
        <ExplorePicks key={JSON.stringify([account.userId, username])} />
      ) : (
        <section>
          <h2>Explore</h2>
          <p>
            Connect ListenBrainz to find records on your shelf from recent
            listening. Spotify’s data-use restrictions limit personalized picks.
          </p>
          <Link href="/settings/accounts#listenbrainz">
            Connect ListenBrainz
          </Link>
        </section>
      )}
    </AppShell>
  );
}
