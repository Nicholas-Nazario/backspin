import styles from "./settings.module.css";
import Link from "next/link";
import { AppShell } from "../components/app-shell";
import { session } from "../../lib/session";
import { Preferences } from "./preferences";
export default async function Settings() {
  const account = await session();
  return (
    <AppShell active="settings">
      <section className={styles.page}>
        <h2>Settings</h2>
        <Link href="/settings/accounts">Connected Accounts</Link>
        <Preferences discogsUsername={account?.username} />
      </section>
    </AppShell>
  );
}
