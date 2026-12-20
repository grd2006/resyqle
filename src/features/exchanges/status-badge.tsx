import {
  Ban,
  CheckCircle2,
  Clock,
  Lock,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  EXCHANGE_REQUEST_STATUS_LABELS,
  RESERVATION_STATUS_LABELS,
  type ExchangeRequestStatus,
} from "@/lib/validation/exchanges";

export function ExchangeStatusBadge({
  status,
}: {
  status: ExchangeRequestStatus;
}) {
  switch (status) {
    case "pending":
      return (
        <Badge variant="warning">
          <Clock className="size-3" />
          {EXCHANGE_REQUEST_STATUS_LABELS.pending}
        </Badge>
      );
    case "accepted":
      return (
        <Badge variant="info">
          <Lock className="size-3" />
          {EXCHANGE_REQUEST_STATUS_LABELS.accepted}
        </Badge>
      );
    case "completed":
      return (
        <Badge variant="success">
          <CheckCircle2 className="size-3" />
          {EXCHANGE_REQUEST_STATUS_LABELS.completed}
        </Badge>
      );
    case "rejected":
      return (
        <Badge variant="error">
          <XCircle className="size-3" />
          {EXCHANGE_REQUEST_STATUS_LABELS.rejected}
        </Badge>
      );
    case "cancelled":
      return (
        <Badge variant="neutral">
          <Ban className="size-3" />
          {EXCHANGE_REQUEST_STATUS_LABELS.cancelled}
        </Badge>
      );
  }
}

export function ReservationStatusBadge({
  status,
}: {
  status: "active" | "released" | "consumed";
}) {
  const variant =
    status === "active"
      ? "info"
      : status === "consumed"
        ? "success"
        : "neutral";
  return (
    <Badge variant={variant}>
      <ShieldCheck className="size-3" />
      {RESERVATION_STATUS_LABELS[status]}
    </Badge>
  );
}
