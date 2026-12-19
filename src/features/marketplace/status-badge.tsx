import { Badge } from "@/components/ui/badge";
import { Select } from "@/components/ui/select";
import {
  MEASUREMENT_UNITS,
  UNIT_DEFINITIONS,
  type MeasurementUnit,
} from "@/lib/domain/units";
import type {
  ListingStatus,
  RequirementStatus,
} from "@/lib/validation/marketplace";

const LISTING_META: Record<
  ListingStatus,
  { label: string; variant: "success" | "neutral" | "warning" | "soft" }
> = {
  active: { label: "Published", variant: "success" },
  draft: { label: "Draft", variant: "neutral" },
  paused: { label: "Paused", variant: "warning" },
  fulfilled: { label: "Fulfilled", variant: "soft" },
  archived: { label: "Archived", variant: "neutral" },
};

const REQUIREMENT_META: Record<
  RequirementStatus,
  { label: string; variant: "success" | "neutral" | "warning" | "soft" }
> = {
  active: { label: "Published", variant: "success" },
  draft: { label: "Draft", variant: "neutral" },
  paused: { label: "Paused", variant: "warning" },
  fulfilled: { label: "Fulfilled", variant: "soft" },
  closed: { label: "Closed", variant: "neutral" },
  archived: { label: "Archived", variant: "neutral" },
};

export function ListingStatusBadge({ status }: { status: ListingStatus }) {
  const meta = LISTING_META[status];
  return <Badge variant={meta.variant}>{meta.label}</Badge>;
}

export function RequirementStatusBadge({
  status,
}: {
  status: RequirementStatus;
}) {
  const meta = REQUIREMENT_META[status];
  return <Badge variant={meta.variant}>{meta.label}</Badge>;
}

export function MeasurementUnitSelect({
  id,
  name,
  value,
  defaultValue,
  onChange,
  disabled,
  includeEmpty = false,
  emptyLabel = "All units",
  ariaInvalid,
  ariaDescribedBy,
}: {
  id: string;
  name?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  disabled?: boolean;
  includeEmpty?: boolean;
  emptyLabel?: string;
  ariaInvalid?: boolean;
  ariaDescribedBy?: string;
}) {
  return (
    <Select
      id={id}
      name={name}
      value={value}
      defaultValue={defaultValue}
      disabled={disabled}
      onChange={onChange ? (e) => onChange(e.target.value) : undefined}
      aria-invalid={ariaInvalid}
      aria-describedby={ariaDescribedBy}
    >
      {includeEmpty ? <option value="">{emptyLabel}</option> : null}
      {MEASUREMENT_UNITS.map((code: MeasurementUnit) => {
        const def = UNIT_DEFINITIONS[code];
        return (
          <option key={code} value={code}>
            {def.label} ({def.shortLabel})
          </option>
        );
      })}
    </Select>
  );
}
