"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SETTINGS_TABS, parseSettingsTab, type SettingsTab } from "@/lib/tabs";

const LABELS: Record<SettingsTab, string> = {
  profile: "Profile",
  preferences: "Preferences",
  appearance: "Appearance",
  integrations: "Integrations",
  account: "Account",
};

export function SettingsTabs({
  initialTab,
  panels,
}: {
  initialTab: SettingsTab;
  panels: Record<SettingsTab, React.ReactNode>;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const param = searchParams.get("tab");
  const value = param ? parseSettingsTab(param) : initialTab;

  return (
    <Tabs
      value={value}
      onValueChange={(v) => {
        const params = new URLSearchParams(searchParams.toString());
        params.set("tab", String(v));
        router.replace(`${pathname}?${params}`, { scroll: false });
      }}
      className="gap-6"
    >
      <TabsList
        variant="line"
        className="h-9 w-full justify-start gap-2 overflow-x-auto border-b pb-0"
      >
        {SETTINGS_TABS.map((t) => (
          <TabsTrigger key={t} value={t} className="h-8 flex-none px-2 pb-2.5">
            {LABELS[t]}
          </TabsTrigger>
        ))}
      </TabsList>
      {SETTINGS_TABS.map((t) => (
        <TabsContent key={t} value={t}>
          {panels[t]}
        </TabsContent>
      ))}
    </Tabs>
  );
}
