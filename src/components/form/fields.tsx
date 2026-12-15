import { CircleHelpIcon, EyeIcon, EyeOffIcon } from "lucide-react";
import { type ReactNode, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { translate as t, withParams } from "@/i18n/translate";
import { cn } from "@/lib/utils";

interface FieldProps {
  label: string;
  children: ReactNode;
  /** Help text, shown in the tooltip of a help icon next to the label. */
  hint?: string;
}

export function Field({ label, children, hint }: FieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-1">
        <Label className="text-xs text-muted-foreground">{label}</Label>
        {hint && <FieldInfo label={label} text={hint} />}
      </div>
      {children}
    </div>
  );
}

export function FieldInfo({ label, text }: { label: string; text: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={withParams(t.fieldInfo, { label })}
          className="rounded-full text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <CircleHelpIcon className="size-3.5" />
        </button>
      </TooltipTrigger>
      <TooltipContent className="max-w-72">{text}</TooltipContent>
    </Tooltip>
  );
}

interface TextFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: "text" | "url";
  placeholder?: string;
  /** Called when the field loses focus, after the last change. */
  onCommit?: () => void;
}

export function TextField({
  label,
  value,
  onChange,
  type = "text",
  placeholder,
  onCommit,
}: TextFieldProps) {
  return (
    <Field label={label}>
      <Input
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onCommit}
      />
    </Field>
  );
}

interface SecretFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
}

/**
 * A masked field for API keys and tokens. It is a text input masked by CSS, not
 * type="password": browsers fill password fields with saved site passwords and
 * offer to save every change, which replaced keys without the user seeing it.
 */
export function SecretField({ label, value, onChange }: SecretFieldProps) {
  const [visible, setVisible] = useState(false);
  return (
    <Field label={label}>
      <div className="relative">
        <Input
          type="text"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          data-1p-ignore=""
          data-lpignore="true"
          data-bwignore=""
          data-form-type="other"
          className={cn("pr-10", !visible && "[-webkit-text-security:disc]")}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="absolute top-1/2 right-0.5 -translate-y-1/2"
          aria-label={visible ? t.hideSecret : t.showSecret}
          aria-pressed={visible}
          onClick={() => setVisible((shown) => !shown)}
        >
          {visible ? <EyeOffIcon /> : <EyeIcon />}
        </Button>
      </div>
    </Field>
  );
}

interface NumberFieldProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  /** Called when the field loses focus, after the last change. */
  onCommit?: () => void;
  step?: number;
  min?: number;
}

export function NumberField({
  label,
  value,
  onChange,
  onCommit,
  step = 0.1,
  min = 0,
}: NumberFieldProps) {
  return (
    <Field label={label}>
      <Input
        type="number"
        step={step}
        min={min}
        value={Number.isFinite(value) ? value : 0}
        onChange={(event) => {
          const parsed = Number.parseFloat(event.target.value);
          if (Number.isFinite(parsed)) {
            onChange(parsed);
          }
        }}
        onBlur={onCommit}
      />
    </Field>
  );
}

interface TextAreaFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  rows?: number;
  action?: ReactNode;
  hint?: string;
}

export function TextAreaField({
  label,
  value,
  onChange,
  rows = 3,
  action,
  hint,
}: TextAreaFieldProps) {
  return (
    <Field label={label} hint={hint}>
      <Textarea
        rows={rows}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      {action}
    </Field>
  );
}

export interface Choice<T extends string> {
  value: T;
  label: string;
  /** Shown before the label, in the list and in the closed field. */
  icon?: ReactNode;
}

interface ChoiceFieldProps<T extends string> {
  label: string;
  value: T | undefined;
  choices: readonly Choice<T>[];
  onChange: (value: T) => void;
  placeholder?: string;
  hint?: string;
}

export function ChoiceField<T extends string>({
  label,
  value,
  choices,
  onChange,
  placeholder,
  hint,
}: ChoiceFieldProps<T>) {
  return (
    <Field label={label} hint={hint}>
      <Select value={value} onValueChange={(next) => onChange(next as T)}>
        <SelectTrigger className="w-full">
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {choices.map((choice) => (
            <SelectItem key={choice.value} value={choice.value}>
              {choice.icon}
              {choice.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}

export function choicesOf<T extends string>(values: readonly T[]): Choice<T>[] {
  return values.map((value) => ({ value, label: value }));
}

interface SwitchFieldProps {
  id: string;
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  hint?: string;
  disabled?: boolean;
}

export function SwitchField({
  id,
  label,
  checked,
  onChange,
  hint,
  disabled,
}: SwitchFieldProps) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-1">
        <Label htmlFor={id} className="text-sm">
          {label}
        </Label>
        {hint && <FieldInfo label={label} text={hint} />}
      </div>
      <Switch
        id={id}
        checked={checked}
        disabled={disabled}
        onCheckedChange={onChange}
      />
    </div>
  );
}
