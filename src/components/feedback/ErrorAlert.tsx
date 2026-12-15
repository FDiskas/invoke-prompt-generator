import { CircleAlertIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

/** A red Alert with the error icon; long words such as URLs wrap inside it. */
export function ErrorAlert({
  title,
  children,
}: {
  title?: string;
  children: ReactNode;
}) {
  return (
    <Alert variant="destructive">
      <CircleAlertIcon />
      {title && <AlertTitle>{title}</AlertTitle>}
      <AlertDescription className="wrap-anywhere">{children}</AlertDescription>
    </Alert>
  );
}
