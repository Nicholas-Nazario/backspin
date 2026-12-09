"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { albumKey, artistKeys } from "../../lib/album-matching";
import { apiFetch } from "../../lib/api-debug";
import { shopPickLimit } from "../../lib/shop-limits";
import type {
  ShopMode,
  ShopRecommendations,
} from "../../lib/shop-recommendations";

type Status = { result?: ShopRecommendations } & (
  | { phase: "ready"; result: ShopRecommendations }
  | { phase: "loading" | "cancelled"; offset: number }
  | { phase: "error"; offset: number; message: string }
);

function appendPage(
  prior: ShopRecommendations | undefined,
  page: ShopRecommendations,
) {
  const picks = [...(prior?.picks ?? [])];
  const pressingIds = new Set(picks.map(({ id }) => id));
  const albums = new Set(
    picks.map(({ title, artists }) => albumKey(title, artists)),
  );
  const artistsSeen = new Set(
    picks.flatMap(({ artists }) => artistKeys(artists)),
  );
  for (const pick of page.picks) {
    const key = albumKey(pick.title, pick.artists);
    const artists = artistKeys(pick.artists);
    if (
      pressingIds.has(pick.id) ||
      albums.has(key) ||
      (pick.reason.kind === "collection" &&
        artists.some((artist) => artistsSeen.has(artist)))
    )
      continue;
    picks.push(pick);
    pressingIds.add(pick.id);
    albums.add(key);
    for (const artist of artists) artistsSeen.add(artist);
  }
  return { ...page, picks };
}

export function useShopPicks(username: string | undefined, connected: boolean) {
  const [statuses, setStatuses] = useState<Partial<Record<ShopMode, Status>>>(
    {},
  );
  const requests = useRef(new Map<ShopMode, AbortController>());

  const load = useCallback(
    async (mode: ShopMode, offset = 0) => {
      if (
        username === undefined ||
        (mode === "recent" && !connected) ||
        requests.current.has(mode)
      )
        return;

      const controller = new AbortController();
      requests.current.set(mode, controller);
      setStatuses((current) => ({
        ...current,
        [mode]: {
          phase: "loading",
          offset,
          result: offset ? current[mode]?.result : undefined,
        },
      }));
      const fillFirstPage = mode === "recent" && offset === 0;
      let next = offset;
      let batch: ShopRecommendations | undefined;

      try {
        for (;;) {
          const params = new URLSearchParams({ mode });
          if (username) params.set("username", username);
          if (next) params.set("offset", String(next));
          if (fillFirstPage && batch?.picks.length)
            params.set("limit", String(shopPickLimit - batch.picks.length));

          const response = await apiFetch(`/api/shop?${params}`, {
            signal: controller.signal,
          });
          const data = await response.json();
          if (controller.signal.aborted) return;
          if (!response.ok)
            throw new Error(data.error || "Couldn’t load album picks.");

          batch = appendPage(batch, data);
          const continuation = batch.nextOffset;
          if (
            !fillFirstPage ||
            batch.picks.length >= shopPickLimit ||
            batch.warning ||
            typeof continuation !== "number" ||
            continuation <= next
          ) {
            const page = batch;
            setStatuses((current) => ({
              ...current,
              [mode]: {
                phase: "ready",
                result: offset ? appendPage(current[mode]?.result, page) : page,
              },
            }));
            return;
          }

          next = continuation;
          const partial = batch.picks.length ? batch : undefined;
          setStatuses((current) => ({
            ...current,
            [mode]: { phase: "loading", offset: continuation, result: partial },
          }));
        }
      } catch (error) {
        if (!controller.signal.aborted)
          setStatuses((current) => ({
            ...current,
            [mode]: {
              phase: "error",
              offset: next,
              result: current[mode]?.result,
              message:
                error instanceof Error
                  ? error.message
                  : "Couldn’t load album picks.",
            },
          }));
      } finally {
        if (requests.current.get(mode) === controller)
          requests.current.delete(mode);
      }
    },
    [username, connected],
  );

  useEffect(() => {
    const active = requests.current;
    let disposed = false;
    // A discarded effect should never start a provider request.
    queueMicrotask(() => {
      if (disposed) return;
      void load("recommendations");
      if (connected) void load("recent");
    });

    return () => {
      disposed = true;
      for (const controller of active.values()) controller.abort();
      active.clear();
    };
  }, [load, connected]);

  function stop(mode: ShopMode) {
    const controller = requests.current.get(mode);
    if (!controller) return;
    controller.abort();
    requests.current.delete(mode);
    setStatuses((current) => {
      const status = current[mode];
      if (status?.phase !== "loading") return current;
      return { ...current, [mode]: { ...status, phase: "cancelled" } };
    });
  }

  return { statuses, load, stop };
}
