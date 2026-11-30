"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

const storageKey = "backspin.fetchCatalogOnline";
const CatalogPreferenceContext = createContext<{
  fetchCatalogOnline: boolean;
  setFetchCatalogOnline: (enabled: boolean) => void;
} | null>(null);

export function CatalogPreferenceProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [fetchCatalogOnline, setEnabled] = useState(true);

  useEffect(() => {
    try {
      setEnabled(localStorage.getItem(storageKey) !== "0");
    } catch {
      // The preference still works for this visit if storage is unavailable.
    }
  }, []);

  function setFetchCatalogOnline(enabled: boolean) {
    setEnabled(enabled);
    try {
      localStorage.setItem(storageKey, enabled ? "1" : "0");
    } catch {
      // Keep the in-memory choice.
    }
  }

  return (
    <CatalogPreferenceContext.Provider
      value={{ fetchCatalogOnline, setFetchCatalogOnline }}
    >
      {children}
    </CatalogPreferenceContext.Provider>
  );
}

export function useCatalogPreference() {
  const preference = useContext(CatalogPreferenceContext);
  if (!preference) throw new Error("Missing catalog preference provider");
  return preference;
}
