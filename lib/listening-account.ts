import type Database from "better-sqlite3";

export function listeningUsername(db: Database.Database, userId: number) {
  const row = db
    .prepare("SELECT username FROM listening_accounts WHERE user_id = ?")
    .get(userId) as { username: string } | undefined;
  return row?.username;
}

export function setListeningUsername(
  db: Database.Database,
  userId: number,
  username: string | null,
) {
  if (username === null)
    db.prepare("DELETE FROM listening_accounts WHERE user_id = ?").run(userId);
  else
    db.prepare(
      "INSERT INTO listening_accounts(user_id, username) VALUES (?, ?) ON CONFLICT(user_id) DO UPDATE SET username = excluded.username",
    ).run(userId, username);
}
