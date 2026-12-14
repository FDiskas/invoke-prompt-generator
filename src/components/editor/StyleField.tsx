import { useState } from "react";
import { ChoiceField } from "@/components/form/fields";
import { Input } from "@/components/ui/input";
import { isStylePreset, STYLE_PRESETS } from "@/domain/filmStyle";
import { translate as t, withParams } from "@/i18n/translate";

const SAME_AS_FILM = "__sameAsFilm";
const NO_STYLE = "__noStyle";
const CUSTOM = "__custom";

interface StyleFieldProps {
  value: string | undefined;
  onChange: (style: string | undefined) => void;
  /** The Film Style a Scene keeps when it sets none; give it only for a Scene. */
  filmStyle?: string;
  hint: string;
}

/** Picks a Style: none, a preset, or custom text. For a Scene it can also keep the Film Style. */
export function StyleField({
  value,
  onChange,
  filmStyle,
  hint,
}: StyleFieldProps) {
  const isScene = filmStyle !== undefined;
  const [isCustom, setIsCustom] = useState(
    Boolean(value) && !isStylePreset(value ?? ""),
  );
  const choices = [
    ...(isScene
      ? [
          {
            value: SAME_AS_FILM,
            label: filmStyle
              ? withParams(t.styleSameAsFilmNamed, { style: filmStyle })
              : t.styleSameAsFilm,
          },
        ]
      : []),
    { value: NO_STYLE, label: t.styleNone },
    ...STYLE_PRESETS.map((preset) => ({ value: preset, label: preset })),
    { value: CUSTOM, label: t.styleCustom },
  ];

  function selected(): string {
    if (isCustom) {
      return CUSTOM;
    }
    if (value === undefined) {
      return isScene ? SAME_AS_FILM : NO_STYLE;
    }
    if (value === "") {
      return NO_STYLE;
    }
    return isStylePreset(value) ? value : CUSTOM;
  }

  function choose(choice: string) {
    setIsCustom(choice === CUSTOM);
    switch (choice) {
      case SAME_AS_FILM:
        return onChange(undefined);
      case NO_STYLE:
        return onChange(isScene ? "" : undefined);
      case CUSTOM:
        return onChange(value ?? filmStyle ?? "");
      default:
        return onChange(choice);
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      <ChoiceField
        label={t.style}
        value={selected()}
        choices={choices}
        onChange={choose}
      />
      {isCustom && (
        <Input
          value={value ?? ""}
          placeholder={t.styleCustomPlaceholder}
          aria-label={t.styleCustom}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
      <p className="text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}
