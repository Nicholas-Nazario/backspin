import styles from "./shop-crate-loader.module.css";

export function ShopCrateLoader({ compact }: { compact: boolean }) {
  return (
    <div className={styles.loader} data-compact={compact} role="status">
      <span className={styles.scene} aria-hidden="true">
        <span className={styles.bin} />
        <span className={styles.sleeves}>
          <span />
          <span />
          <span />
        </span>
        <span className={styles.front} />
      </span>
      <span>
        {compact ? "Checking more pressings…" : "Checking vinyl pressings…"}
      </span>
    </div>
  );
}
