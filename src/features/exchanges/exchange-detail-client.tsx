"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Lock,
  Ban,
  XCircle,
  Save,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import {
  acceptExchangeRequestAction,
  cancelExchangeRequestAction,
  completeExchangeAction,
  rejectExchangeRequestAction,
  updateBuyerBenchmarkAction,
} from "./actions";

export function ExchangeLifecycleControls({
  requestId,
  grossQuantityLabel,
  materialName,
  unreservedStockLabel,
  purchaseValueLabel,
  canAccept,
  canReject,
  canCancel,
  canComplete,
  isAccepted,
}: {
  requestId: string;
  grossQuantityLabel: string;
  materialName: string;
  unreservedStockLabel: string;
  purchaseValueLabel: string;
  canAccept: boolean;
  canReject: boolean;
  canCancel: boolean;
  canComplete: boolean;
  isAccepted: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState<string | null>(null);
  const [reason, setReason] = React.useState("");
  const [dialog, setDialog] = React.useState<
    "accept" | "reject" | "cancel" | "complete" | null
  >(null);

  if (!canAccept && !canReject && !canCancel && !canComplete) {
    return null;
  }

  async function runAction(type: "accept" | "reject" | "cancel" | "complete") {
    if (busy) return;
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const res =
        type === "accept"
          ? await acceptExchangeRequestAction(requestId)
          : type === "reject"
            ? await rejectExchangeRequestAction(requestId, reason)
            : type === "cancel"
              ? await cancelExchangeRequestAction(requestId, reason)
              : await completeExchangeAction(requestId);
      if (res.status === "error") {
        setError(res.message);
      } else {
        setSuccess(res.message);
        setDialog(null);
        setReason("");
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Available actions</CardTitle>
        <CardDescription>
          All state transitions and inventory updates run atomically inside
          PostgreSQL.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {error ? (
          <Alert variant="error">
            <AlertCircle />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}
        {success ? (
          <Alert variant="success">
            <CheckCircle2 />
            <AlertDescription>{success}</AlertDescription>
          </Alert>
        ) : null}

        {canReject || canCancel ? (
          <div className="space-y-1.5">
            <Label htmlFor="ex-reason" className="text-xs text-muted-foreground">
              Optional reason (used if rejecting or cancelling)
            </Label>
            <Input
              id="ex-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Optional note for the counterparty..."
              maxLength={500}
            />
          </div>
        ) : null}

        <div className="flex flex-wrap items-center gap-2">
          {canAccept ? (
            <Button disabled={busy} onClick={() => setDialog("accept")}>
              {busy ? (
                <Loader2 className="animate-spin" />
              ) : (
                <Lock className="size-4" />
              )}
              Accept &amp; reserve stock
            </Button>
          ) : null}

          {canComplete ? (
            <Button disabled={busy} onClick={() => setDialog("complete")}>
              {busy ? (
                <Loader2 className="animate-spin" />
              ) : (
                <CheckCircle2 className="size-4" />
              )}
              Mark completed
            </Button>
          ) : null}

          {canReject ? (
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => setDialog("reject")}
            >
              <XCircle className="size-4" />
              Reject request
            </Button>
          ) : null}

          {canCancel ? (
            <Button
              variant="ghost"
              disabled={busy}
              onClick={() => setDialog("cancel")}
            >
              <Ban className="size-4" />
              Cancel request
            </Button>
          ) : null}
        </div>

        <ConfirmDialog
          open={dialog === "accept"}
          onOpenChange={(open) => !open && setDialog(null)}
          title="Accept request & reserve inventory?"
          description={`Accepting reserves ${grossQuantityLabel} of ${materialName} atomically (current unreserved stock: ${unreservedStockLabel}; agreed purchase value: ${purchaseValueLabel}). Physical stock is not deducted until completion.`}
          confirmLabel="Accept & reserve"
          isPending={busy}
          onConfirm={() => runAction("accept")}
        />
        <ConfirmDialog
          open={dialog === "reject"}
          onOpenChange={(open) => !open && setDialog(null)}
          title="Reject this exchange request?"
          description={`Rejecting records this decision permanently in exchange history. No inventory will be reserved or deducted.`}
          confirmLabel="Reject request"
          destructive
          isPending={busy}
          onConfirm={() => runAction("reject")}
        />
        <ConfirmDialog
          open={dialog === "cancel"}
          onOpenChange={(open) => !open && setDialog(null)}
          title="Cancel this exchange request?"
          description={
            isAccepted
              ? `Cancelling releases the active inventory reservation of ${grossQuantityLabel} back to unreserved stock. Physical stock is not deducted.`
              : "Cancelling closes this pending request in exchange history without affecting inventory."
          }
          confirmLabel="Cancel request"
          destructive
          isPending={busy}
          onConfirm={() => runAction("cancel")}
        />
        <ConfirmDialog
          open={dialog === "complete"}
          onOpenChange={(open) => !open && setDialog(null)}
          title="Confirm exchange completion?"
          description={`This records the real-world completion of ${grossQuantityLabel} of ${materialName} (${purchaseValueLabel}), permanently deducts physical stock once, consumes the reservation, and updates impact metrics. Resyqle does not independently verify delivery or payment.`}
          confirmLabel="Confirm completion"
          isPending={busy}
          onConfirm={() => runAction("complete")}
        />
      </CardContent>
    </Card>
  );
}

export function BuyerBenchmarkEditor({
  requestId,
  currency,
  listingUnit,
  initialBaselinePrice,
  initialActualTransport,
  initialActualProcessing,
}: {
  requestId: string;
  currency: string;
  listingUnit: string;
  initialBaselinePrice: number | null;
  initialActualTransport: number | null;
  initialActualProcessing: number | null;
}) {
  const router = useRouter();
  const [baseline, setBaseline] = React.useState(
    initialBaselinePrice !== null ? String(initialBaselinePrice) : ""
  );
  const [transport, setTransport] = React.useState(
    initialActualTransport !== null ? String(initialActualTransport) : ""
  );
  const [processing, setProcessing] = React.useState(
    initialActualProcessing !== null ? String(initialActualProcessing) : ""
  );
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [saved, setSaved] = React.useState<string | null>(null);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setError(null);
    setSaved(null);
    try {
      const res = await updateBuyerBenchmarkAction({
        exchangeRequestId: requestId,
        conventionalBaselinePricePerUnit: baseline,
        actualTransportCost: transport,
        actualProcessingCost: processing,
      });
      if (res.status === "error") setError(res.message);
      else {
        setSaved(res.message);
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card className="border-primary/20 bg-surface-soft/30">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Lock className="size-4 text-primary" />
          Buyer-private procurement benchmark
        </CardTitle>
        <CardDescription>
          Strictly private to your buyer business. Producers never see these
          inputs or your estimated savings.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSave} className="space-y-4">
          {error ? (
            <Alert variant="error">
              <AlertCircle />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}
          {saved ? (
            <Alert variant="success">
              <CheckCircle2 />
              <AlertDescription>{saved}</AlertDescription>
            </Alert>
          ) : null}
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <Label htmlFor="bm-base" className="text-xs">
                Baseline / usable {listingUnit} ({currency})
              </Label>
              <Input
                id="bm-base"
                type="text"
                inputMode="decimal"
                value={baseline}
                onChange={(e) => setBaseline(e.target.value)}
                placeholder="Optional"
                className="tabular-nums"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="bm-trans" className="text-xs">
                Actual transport ({currency} total)
              </Label>
              <Input
                id="bm-trans"
                type="text"
                inputMode="decimal"
                value={transport}
                onChange={(e) => setTransport(e.target.value)}
                placeholder="0"
                className="tabular-nums"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="bm-proc" className="text-xs">
                Actual processing ({currency} total)
              </Label>
              <Input
                id="bm-proc"
                type="text"
                inputMode="decimal"
                value={processing}
                onChange={(e) => setProcessing(e.target.value)}
                placeholder="0"
                className="tabular-nums"
              />
            </div>
          </div>
          <Button type="submit" size="sm" disabled={saving}>
            {saving ? (
              <Loader2 className="animate-spin" />
            ) : (
              <Save className="size-3.5" />
            )}
            Save private benchmark
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
