import Link from "next/link";
import { ArtworkCredits } from "../listening/artwork-credits";

import styles from "../components/reading-page.module.css";

export default function ArtworkCreditsPage() {
  return (
    <main className={styles.page}>
      <Link href="/">Back to Backspin</Link>
      <ArtworkCredits standalone />
    </main>
  );
}
