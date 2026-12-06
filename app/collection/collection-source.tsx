"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

const CollectionSourceContext = createContext<{
  username: string | undefined;
  revision: number;
  setUsername: (username: string) => void;
} | null>(null);

export function CollectionSourceProvider({
  children,
  account,
}: {
  children: ReactNode;
  account?: number;
}) {
  const storageKey = "backspin.collectionUsername" + "." + (account ?? "guest");
  const [source, setSource] = useState<{
    username: string | undefined;
    revision: number;
  }>({ username: undefined, revision: 0 });

  // Restore before fetching while keeping the initial screen mounted.
  useEffect(() => {
    try {
      setSource({
        username: sessionStorage.getItem(storageKey) ?? "",
        revision: 0,
      });
    } catch {
      // The connected account remains usable when browser storage is blocked.
      setSource({ username: "", revision: 0 });
    }
  }, [storageKey]);

  function setUsername(value: string) {
    setSource((current) =>
      current.username === value
        ? current
        : { username: value, revision: current.revision + 1 },
    );
    try {
      if (value) sessionStorage.setItem(storageKey, value);
      else sessionStorage.removeItem(storageKey);
    } catch {
      // Source changes still apply for this visit without browser storage.
    }
  }
  return (
    <CollectionSourceContext.Provider value={{ ...source, setUsername }}>
      {children}
    </CollectionSourceContext.Provider>
  );
}

export function PublicCollectionSource({
  children,
  username,
}: {
  children: ReactNode;
  username: string;
}) {
  return (
    <CollectionSourceContext.Provider
      value={{ username, revision: 0, setUsername: () => {} }}
    >
      {children}
    </CollectionSourceContext.Provider>
  );
}

export function useCollectionSource() {
  return useContext(CollectionSourceContext);
}
