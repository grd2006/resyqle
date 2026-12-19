"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Archive,
  Eye,
  Pencil,
  PauseCircle,
  PlayCircle,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { useToast } from "@/components/shared/toast";
import type { RequirementStatus } from "@/lib/validation/marketplace";
import {
  deleteRequirementAction,
  setRequirementStatusAction,
} from "./actions";

export function RequirementRowActions({
  requirementId,
  title,
  status,
  canDelete,
  redirectAfterDelete = false,
}: {
  requirementId: string;
  title: string;
  status: RequirementStatus;
  canDelete: boolean;
  redirectAfterDelete?: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [isPending, setIsPending] = React.useState(false);
  const [confirmKind, setConfirmKind] = React.useState<
    "archive" | "delete" | null
  >(null);

  async function handleStatus(nextStatus: RequirementStatus) {
    if (isPending) return;
    setIsPending(true);
    try {
      const res = await setRequirementStatusAction(requirementId, nextStatus);
      toast({
        title: res.message,
        variant: res.status === "success" ? "success" : "error",
      });
      if (res.status === "success") {
        setConfirmKind(null);
        router.refresh();
      }
    } finally {
      setIsPending(false);
    }
  }

  async function handleDelete() {
    if (isPending) return;
    setIsPending(true);
    try {
      const res = await deleteRequirementAction(requirementId);
      toast({
        title: res.message,
        variant: res.status === "success" ? "success" : "error",
      });
      if (res.status === "success") {
        setConfirmKind(null);
        if (redirectAfterDelete && res.redirectTo) {
          router.replace(res.redirectTo);
        }
        router.refresh();
      }
    } finally {
      setIsPending(false);
    }
  }

  const allowDelete = canDelete && (status === "draft" || status === "archived");

  return (
    <>
      <div className="flex flex-wrap items-center gap-1.5">
        <Button
          size="sm"
          variant="ghost"
          nativeButton={false}
          render={<Link href={`/marketplace/requirements/${requirementId}`} />}
          aria-label={`View ${title}`}
        >
          <Eye className="size-3.5" />
          View
        </Button>

        <Button
          size="sm"
          variant="outline"
          nativeButton={false}
          render={<Link href={`/requirements/${requirementId}/edit`} />}
          aria-label={`Edit ${title}`}
        >
          <Pencil className="size-3.5" />
          Edit
        </Button>

        {status === "active" ? (
          <Button
            size="sm"
            variant="ghost"
            disabled={isPending}
            onClick={() => void handleStatus("paused")}
          >
            <PauseCircle className="size-3.5" />
            Pause
          </Button>
        ) : status === "draft" || status === "paused" ? (
          <Button
            size="sm"
            variant="secondary"
            disabled={isPending}
            onClick={() => void handleStatus("active")}
          >
            <PlayCircle className="size-3.5" />
            Publish
          </Button>
        ) : null}

        {status !== "archived" ? (
          <Button
            size="sm"
            variant="ghost"
            disabled={isPending}
            onClick={() => setConfirmKind("archive")}
          >
            <Archive className="size-3.5" />
            Archive
          </Button>
        ) : null}

        {allowDelete ? (
          <Button
            size="sm"
            variant="destructive-soft"
            disabled={isPending}
            onClick={() => setConfirmKind("delete")}
          >
            <Trash2 className="size-3.5" />
            Delete
          </Button>
        ) : null}
      </div>

      <ConfirmDialog
        open={confirmKind === "archive"}
        onOpenChange={(open) => !open && setConfirmKind(null)}
        title="Archive this requirement?"
        description={`"${title}" will be removed from the reverse marketplace. You can keep it archived for reference.`}
        confirmLabel="Archive requirement"
        isPending={isPending}
        onConfirm={() => void handleStatus("archived")}
      />

      <ConfirmDialog
        open={confirmKind === "delete"}
        onOpenChange={(open) => !open && setConfirmKind(null)}
        title="Delete draft requirement?"
        description={`Permanently delete "${title}"? This cannot be undone.`}
        confirmLabel="Delete permanently"
        destructive
        isPending={isPending}
        onConfirm={() => void handleDelete()}
      />
    </>
  );
}
