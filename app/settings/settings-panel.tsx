"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { GearSixIcon, XIcon } from "@phosphor-icons/react";
import shell from "../page.module.css";
import styles from "./settings.module.css";

export function SettingsPanel({
  children,
  initialSection,
}: {
  children: ReactNode;
  initialSection?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(!!initialSection);

  useEffect(() => {
    if (initialSection) setOpen(true);
  }, [initialSection]);

  useEffect(() => {
    const panel = dialog.current;
    if (!open || !panel || panel.open) return;
    panel.showModal();
    if (initialSection) {
      const target =
        panel.querySelector("[data-settings-feedback]") ??
        (initialSection === "listenbrainz" || location.hash === "#listenbrainz"
          ? panel.querySelector("#listenbrainz")
          : initialSection === "accounts"
            ? panel.querySelector("#connected-accounts")
            : null);
      target?.scrollIntoView({ block: "nearest" });
    }
  }, [open, initialSection]);

  function close() {
    setOpen(false);
    trigger.current?.focus();
    const url = new URL(location.href);
    if (!url.searchParams.has("settings")) return;
    for (const key of [
      "settings",
      "discogs",
      "listening",
      "spotify",
      "publicCollection",
    ])
      url.searchParams.delete(key);
    if (url.hash === "#listenbrainz") url.hash = "";
    history.replaceState(null, "", url);
  }

  return (
    <>
      <button
        ref={trigger}
        className={shell.settingsLink}
        type="button"
        aria-label="Settings"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <GearSixIcon size={20} aria-hidden="true" />
      </button>
      <dialog
        ref={dialog}
        className={styles.panel}
        aria-labelledby="settings-title"
        onClose={close}
        onClick={(event) => {
          const panel = event.currentTarget;
          if (
            event.target === panel &&
            event.clientX < panel.getBoundingClientRect().left
          )
            panel.close();
        }}
      >
        {open && (
          <>
            <header className={styles.panelHeader}>
              <h2 id="settings-title">Settings</h2>
              <button
                className={styles.closePanel}
                type="button"
                aria-label="Close Settings"
                onClick={() => dialog.current?.close()}
              >
                <XIcon size={20} aria-hidden="true" />
              </button>
            </header>
            <div className={styles.panelBody}>{children}</div>
          </>
        )}
      </dialog>
    </>
  );
}
