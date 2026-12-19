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
import type { ListingStatus } from "@/lib/validation/marketplace";
import { deleteListingAction, setListingStatusAction } from "./actions";

export function ListingRowActions({
  listingId,
  title,
  status,
  reservedQuantity,
  canDelete,
  redirectAfterDelete = false,
}: {
  listingId: string;
  title: string;
  status: ListingStatus;
  reservedQuantity: number;
  canDelete: boolean;
  redirectAfterDelete?: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [isPending, setIsPending] = React.useState(false);
  const [confirmKind, setConfirmKind] = React.useState<
    "archive" | "delete" | null
  >(null);

  async function handleStatus(nextStatus: ListingStatus) {
    if (isPending) return;
    setIsPending(true);
    try {
      const res = await setListingStatusAction(listingId, nextStatus);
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
      const res = await deleteListingAction(listingId);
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

  const allowDelete =
    canDelete &&
    reservedQuantity === 0 &&
    (status === "draft" || status === "archived");

  return (
    <>
      <div className="flex flex-wrap items-center gap-1.5">
        <Button
          size="sm"
          variant="ghost"
          nativeButton={false}
          render={<Link href={`/marketplace/listings/${listingId}`} />}
          aria-label={`View ${title}`}
        >
          <Eye className="size-3.5" />
          View
        </Button>

        <Button
          size="sm"
          variant="outline"
          nativeButton={false}
          render={<Link href={`/listings/${listingId}/edit`} />}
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
        title="Archive this listing?"
        description={`"${title}" will be removed from the marketplace while preserving historical records. You can restore it later if needed.`}
        confirmLabel="Archive listing"
        isPending={isPending}
        onConfirm={() => void handleStatus("archived")}
      />

      <ConfirmDialog
        open={confirmKind === "delete"}
        onOpenChange={(open) => !open && setConfirmKind(null)}
        title="Delete draft listing?"
        description={`Permanently delete "${title}"? This cannot be undone. Listings referenced by exchange history cannot be deleted.`}
        confirmLabel="Delete permanently"
        destructive
        isPending={isPending}
        onConfirm={() => void handleDelete()}
      />
    </>
  );
}
