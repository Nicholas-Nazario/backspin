import Database from "better-sqlite3";
import { statSync } from "node:fs";

export function catalogSnapshot(path: () => string) {
  let current:
    { db: Database.Database; identity: string; date: string } | undefined;

  return () => {
    const file = path();
    let stat;
    try {
      stat = statSync(/* turbopackIgnore: true */ file);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      current?.db.close();
      current = undefined;
      return;
    }
    const identity = JSON.stringify([
      file,
      stat.dev,
      stat.ino,
      stat.size,
      stat.mtimeMs,
    ]);
    if (current?.identity === identity) return current;

    const db = new Database(file, { readonly: true, fileMustExist: true });
    try {
      const { date } = db.prepare("SELECT date FROM snapshot").get() as {
        date: string;
      };
      current?.db.close();
      return (current = { db, identity, date });
    } catch (error) {
      db.close();
      throw error;
    }
  };
}
