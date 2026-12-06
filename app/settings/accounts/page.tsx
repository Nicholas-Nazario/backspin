import styles from "../settings.module.css";
import Link from "next/link";
import { AppShell } from "../../components/app-shell";
import { session } from "../../../lib/session";
import { database } from "../../../lib/db";
import { listeningUsername } from "../../../lib/listening-account";
import { spotifySession } from "../../../lib/spotify-session";
import { spotifyConfiguration } from "../../../lib/spotify";
import { Connections } from "./connections";
export default async function Accounts({
  searchParams,
}: {
  searchParams: Promise<{
    discogs?: string;
    spotify?: string;
    listening?: string;
  }>;
}) {
  const [account, spotify, params] = await Promise.all([
    session(),
    spotifySession(),
    searchParams,
  ]);
  return (
    <AppShell active="settings">
      <section className={styles.page}>
        <Link href="/settings">Settings</Link>
        <h2>Connected Accounts</h2>
        <Connections
          discogsUsername={account?.username}
          listener={
            account ? listeningUsername(database(), account.userId) : undefined
          }
          spotifyDisplayName={spotify?.displayName}
          spotifyConfigured={!!spotifyConfiguration()}
          discogsConfigured={
            !!(
              process.env.DISCOGS_CONSUMER_KEY &&
              process.env.DISCOGS_CONSUMER_SECRET &&
              process.env.SESSION_KEY
            )
          }
          discogsResult={params.discogs}
          spotifyResult={params.spotify}
          listeningResult={params.listening}
        />
      </section>
    </AppShell>
  );
}
