import Link from "next/link";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { notFound } from "next/navigation";
import { localPlaytestAvailable } from "../../lib/local-playtest";
import { AppShell } from "../components/app-shell";
import { Playtest, type Study } from "./playtest";

export const dynamic = "force-dynamic";

export default async function DebugPage({
  searchParams,
}: {
  searchParams: Promise<{ study?: string }>;
}) {
  if (!(await localPlaytestAvailable())) notFound();
  const selected = (await searchParams).study;
  const original = selected === "original";
  if (!original && selected !== "context") {
    return (
      <AppShell active="debug">
        <section>
          <h2>Playlist playtests</h2>
          <p>No active study.</p>
          <h3>Completed studies</h3>
          <ul>
            <li>
              <Link href="/debug?study=original">
                Playback and saved tracks
              </Link>
            </li>
            <li>
              <Link href="/debug?study=context">Playlist context</Link>
            </li>
          </ul>
        </section>
      </AppShell>
    );
  }
  let study: Study | undefined;
  try {
    study = JSON.parse(
      await readFile(
        join(
          process.cwd(),
          "data/playtests",
          original ? "current.json" : "context.json",
        ),
        "utf8",
      ),
    );
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
  return (
    <AppShell active="debug">
      <Link href="/debug">All playtests</Link>
      {study ? (
        <Playtest key={study.id} study={study} archived />
      ) : (
        <p>The archived study file is unavailable.</p>
      )}
    </AppShell>
  );
}
