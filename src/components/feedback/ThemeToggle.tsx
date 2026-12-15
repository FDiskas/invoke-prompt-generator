import { MoonIcon, SunIcon } from "lucide-react";
import { useTheme } from "next-themes";
import type { ComponentProps } from "react";
import { translate as t } from "@/i18n/translate";
import { IconButton } from "./IconButton";

export function ThemeToggle({
  size = "icon",
}: Pick<ComponentProps<typeof IconButton>, "size">) {
  const { resolvedTheme, setTheme } = useTheme();
  const isDark = resolvedTheme === "dark";
  return (
    <IconButton
      label={isDark ? t.themeLight : t.themeDark}
      size={size}
      onClick={() => setTheme(isDark ? "light" : "dark")}
    >
      {isDark ? <SunIcon /> : <MoonIcon />}
    </IconButton>
  );
}
