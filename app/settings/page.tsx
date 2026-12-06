import styles from "./settings.module.css";
import Link from "next/link";
import { AppShell } from "../components/app-shell";
import { PublicCollectionForm } from "../components/public-collection-form";
import { collectionAccess } from "../../lib/session";
import { Preferences } from "./preferences";
export default async function Settings({
  searchParams,
}: {
  searchParams: Promise<{ publicCollection?: string }>;
}) {
  const [access, { publicCollection }] = await Promise.all([
    collectionAccess(),
    searchParams,
  ]);
  return (
    <AppShell active="settings">
      <section className={styles.page}>
        <h2>Settings</h2>
        <Link href="/settings/accounts">Connected Accounts</Link>
        {access?.purpose === "public-collection" && (
          <section
            className={styles.service}
            aria-labelledby="public-collection"
          >
            <h3 id="public-collection">Public collection</h3>
            <PublicCollectionForm
              key={access.username}
              username={access.username}
              result={publicCollection}
            />
          </section>
        )}
        <Preferences
          discogsUsername={
            access?.purpose === "session" ? access.username : undefined
          }
        />
      </section>
    </AppShell>
  );
}
