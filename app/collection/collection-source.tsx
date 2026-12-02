"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

const storageKey = "backspin.collectionUsername";

const CollectionSourceContext = createContext<{
  username: string;
  setUsername: (username: string) => void;
} | null>(null);

export function CollectionSourceProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [username, setSourceUsername] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      setSourceUsername(sessionStorage.getItem(storageKey) ?? "");
    } catch {
      // The connected account remains usable when browser storage is blocked.
    } finally {
      setReady(true);
    }
  }, []);

  function setUsername(value: string) {
    setSourceUsername(value);
    try {
      if (value) sessionStorage.setItem(storageKey, value);
      else sessionStorage.removeItem(storageKey);
    } catch {
      // Source changes still apply for this visit without browser storage.
    }
  }
  return (
    <CollectionSourceContext.Provider value={{ username, setUsername }}>
      {ready ? children : <p role="status">Opening your crates…</p>}
    </CollectionSourceContext.Provider>
  );
}

export function useCollectionSource() {
  return useContext(CollectionSourceContext);
}
