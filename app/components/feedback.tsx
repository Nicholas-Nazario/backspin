import type { ReactNode } from "react";
import { ArrowClockwiseIcon } from "@phosphor-icons/react";
import interaction from "./interaction.module.css";
import styles from "./feedback.module.css";

export function Feedback({
  tone = "info",
  children,
}: {
  tone?: "info" | "success" | "warning" | "error";
  children: ReactNode;
}) {
  return (
    <div
      className={styles.feedback}
      data-tone={tone}
      role={tone === "error" ? "alert" : "status"}
    >
      {children}
    </div>
  );
}

export function LoadingIndicator({ children }: { children?: ReactNode }) {
  return (
    <span className={styles.loading}>
      <ArrowClockwiseIcon
        className={styles.spinner}
        size={18}
        aria-hidden="true"
      />
      {children}
    </span>
  );
}

export function CollectionFeedback({
  loading,
  refreshing,
  error,
  lastUpdated,
  entries,
  refresh,
  progressive = false,
  showInitialLoading = true,
}: {
  loading: boolean;
  refreshing: boolean;
  error: string;
  lastUpdated: number | null;
  entries: readonly unknown[];
  refresh: () => void;
  progressive?: boolean;
  showInitialLoading?: boolean;
}) {
  return (
    <div
      className={styles.collectionStatus}
      data-compact={!showInitialLoading && !refreshing}
      data-progressive={progressive}
    >
      <div className={styles.statusLine} role="status" aria-atomic="true">
        {refreshing ? (
          <LoadingIndicator>Refreshing collection…</LoadingIndicator>
        ) : loading && showInitialLoading ? (
          <LoadingIndicator>
            {progressive && entries.length
              ? "Importing collection… Filters apply to the records loaded so far."
              : "Importing collection…"}
          </LoadingIndicator>
        ) : !loading && !error && lastUpdated !== null ? (
          <span className={styles.visuallyHidden} key={lastUpdated}>
            Collection loaded. {entries.length}{" "}
            {entries.length === 1 ? "record" : "records"}.
          </span>
        ) : null}
      </div>
      {error && (
        <Feedback tone="error">
          <p>
            {lastUpdated !== null
              ? "Couldn’t refresh the collection. Showing the previous import."
              : entries.length
                ? "Couldn’t finish importing the collection. Showing the records loaded so far."
                : "Couldn’t open the collection."}{" "}
            {error}
          </p>
          <button className={interaction.filled} onClick={refresh}>
            Retry collection
          </button>
        </Feedback>
      )}
    </div>
  );
}
