import { cookies } from "next/headers";
import { z } from "zod";
import { database } from "./db";
import { listeningUsername } from "./listening-account";
import { unseal } from "./session";

export const guestListeningCookie = "backspin_guest_listening";
export const guestListeningMaxAge = 8 * 3600;

export function isListeningUsername(username: string) {
  return (
    username.length > 0 &&
    username.length <= 64 &&
    !/[\p{Cc}/\\?#]/u.test(username) &&
    !/^\.{1,2}$/.test(username)
  );
}

const guestListeningSchema = z.object({
  purpose: z.literal("guest-listening"),
  username: z.string().refine(isListeningUsername),
  expires: z.number(),
});

export function readListeningSource(
  userId: number | undefined,
  guestCookie: string | undefined,
) {
  if (userId !== undefined) return listeningUsername(database(), userId);
  const result = guestListeningSchema.safeParse(
    guestCookie ? unseal(guestCookie) : null,
  );
  if (result.success && result.data.expires > Date.now())
    return result.data.username;
}

export async function listeningSource(userId?: number) {
  return readListeningSource(
    userId,
    (await cookies()).get(guestListeningCookie)?.value,
  );
}
