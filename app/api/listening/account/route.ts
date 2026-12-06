import { type NextRequest, NextResponse } from "next/server";
import { database } from "../../../../lib/db";
import {
  checkListeningUsername,
  ListeningError,
} from "../../../../lib/listenbrainz";
import { setListeningUsername } from "../../../../lib/listening-account";
import {
  guestListeningCookie,
  guestListeningMaxAge,
  isListeningUsername,
} from "../../../../lib/listening-source";
import {
  cookieOptions,
  origin,
  readDiscogsSession,
  sameOrigin,
  seal,
} from "../../../../lib/session";

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return new NextResponse("Forbidden", { status: 403 });
  const account = readDiscogsSession(req.cookies.get("mdj_session")?.value);
  const form = await req.formData().catch(() => null);
  const disconnect = form?.get("action") === "disconnect";
  const value = form?.get("username");
  const username = typeof value === "string" ? value.trim() : "";
  const target = new URL("/settings/accounts", origin());

  function redirect(result: string) {
    target.searchParams.set("listening", result);
    const response = NextResponse.redirect(target, 303);
    response.headers.set("Cache-Control", "no-store");
    return response;
  }

  if (!disconnect && !isListeningUsername(username)) return redirect("invalid");

  const result = disconnect ? "disconnected" : "connected";
  if (account) {
    setListeningUsername(
      database(),
      account.userId,
      disconnect ? null : username,
    );
    return redirect(result);
  }

  if (!disconnect) {
    try {
      await checkListeningUsername(username, req.signal);
    } catch (error) {
      req.signal.throwIfAborted();
      return redirect(
        error instanceof ListeningError && error.status === 404
          ? "missing"
          : "unavailable",
      );
    }
  }

  const response = redirect(result);
  response.cookies.set(
    guestListeningCookie,
    disconnect
      ? ""
      : seal({
          purpose: "guest-listening",
          username,
          expires: Date.now() + guestListeningMaxAge * 1000,
        }),
    { ...cookieOptions, maxAge: disconnect ? 0 : guestListeningMaxAge },
  );
  return response;
}
