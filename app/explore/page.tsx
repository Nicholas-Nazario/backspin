import Link from "next/link";
import { collectionAccess } from "../../lib/session";
import { listeningSource } from "../../lib/listening-source";
import { AppShell } from "../components/app-shell";
import { ExplorePicks } from "./explore-picks";
import styles from "./explore-picks.module.css";

export const metadata = { title: "Explore · Backspin" };
export default async function ExplorePage() {
  const access = await collectionAccess();
  const username = access && (await listeningSource(access.userId));
  return (
    <AppShell active="explore">
      {username && access ? (
        <ExplorePicks
          key={JSON.stringify([access.userId, access.username, username])}
        />
      ) : (
        <section className={styles.setup}>
          <h2>Explore</h2>
          <p>
            Enter a public ListenBrainz username to find records in this
            collection based on recent listening.
          </p>
          <Link className={styles.connect} href="/?settings=listenbrainz">
            Connect ListenBrainz
          </Link>
        </section>
      )}
    </AppShell>
  );
}
