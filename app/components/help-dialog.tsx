"use client";

import { LightbulbIcon, XIcon } from "@phosphor-icons/react";
import { useId, useRef, type ReactNode } from "react";
import interaction from "./interaction.module.css";
import styles from "./help-dialog.module.css";

export function HelpDialog({
  title,
  closeLabel,
  children,
}: {
  title: string;
  closeLabel: string;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const iconButton = `${interaction.quiet} ${interaction.icon}`;

  return (
    <>
      <button
        className={iconButton}
        type="button"
        aria-label={title}
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        <LightbulbIcon size={23} aria-hidden="true" />
      </button>
      <dialog
        className={styles.dialog}
        ref={dialog}
        aria-labelledby={titleId}
        onClick={(event) => {
          if (event.target !== event.currentTarget) return;
          const { left, right, top, bottom } =
            event.currentTarget.getBoundingClientRect();
          if (
            event.clientX < left ||
            event.clientX > right ||
            event.clientY < top ||
            event.clientY > bottom
          )
            event.currentTarget.close();
        }}
      >
        <div className={styles.heading}>
          <h3 id={titleId}>{title}</h3>
          <button
            className={iconButton}
            type="button"
            aria-label={closeLabel}
            onClick={() => dialog.current?.close()}
          >
            <XIcon size={19} aria-hidden="true" />
          </button>
        </div>
        {children}
      </dialog>
    </>
  );
}
