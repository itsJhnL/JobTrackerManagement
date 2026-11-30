"use client";

import { createContext, useContext } from "react";

import { DEFAULT_UI_PREFERENCES, type UiPreferences } from "@/lib/ui-preferences";

const UiPreferencesContext = createContext<UiPreferences>(DEFAULT_UI_PREFERENCES);

/** Makes the account's logo and celebration settings available to client components. */
export function UiPreferencesProvider({
  value,
  children,
}: {
  value: UiPreferences;
  children: React.ReactNode;
}) {
  return (
    <UiPreferencesContext.Provider value={value}>
      {children}
    </UiPreferencesContext.Provider>
  );
}

export function useUiPreferences() {
  return useContext(UiPreferencesContext);
}
