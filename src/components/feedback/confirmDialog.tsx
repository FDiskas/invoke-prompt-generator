import { create } from "zustand";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { buttonVariants } from "@/components/ui/button";

export interface ConfirmRequest {
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel: string;
  destructive?: boolean;
}

interface PendingConfirm extends ConfirmRequest {
  resolve: (confirmed: boolean) => void;
}

const useConfirmStore = create<{ pending: PendingConfirm | undefined }>(() => ({
  pending: undefined,
}));

/** Shows an accessible confirmation dialog and resolves with the user's choice. */
export function askConfirm(request: ConfirmRequest): Promise<boolean> {
  return new Promise((resolve) => {
    useConfirmStore.setState({ pending: { ...request, resolve } });
  });
}

function answer(confirmed: boolean): void {
  useConfirmStore.getState().pending?.resolve(confirmed);
  useConfirmStore.setState({ pending: undefined });
}

/** Renders the dialog that `askConfirm` opens; mount it once near the app root. */
export function ConfirmDialogHost() {
  const pending = useConfirmStore((state) => state.pending);
  return (
    <AlertDialog
      open={pending !== undefined}
      onOpenChange={(open) => !open && answer(false)}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{pending?.title}</AlertDialogTitle>
          <AlertDialogDescription>
            {pending?.description}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={() => answer(false)}>
            {pending?.cancelLabel}
          </AlertDialogCancel>
          <AlertDialogAction
            className={
              pending?.destructive
                ? buttonVariants({ variant: "destructive" })
                : undefined
            }
            onClick={() => answer(true)}
          >
            {pending?.confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
