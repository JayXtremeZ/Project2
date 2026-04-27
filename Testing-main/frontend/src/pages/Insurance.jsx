import React from "react";
import Register from "@/components/Register";
import useResource from "@/hooks/useResource";
import { Shield } from "lucide-react";

const FIELDS = [
  { key: "property_id", label: "Property ID" },
  { key: "property_name", label: "Property Name", full: true },
  { key: "insurer", label: "Insurer" },
  { key: "policy_no", label: "Policy No" },
  { key: "type", label: "Type", type: "select", options: ["Building", "Contents", "Liability", "Comprehensive"] },
  { key: "cover_amount", label: "Cover Amount", type: "number", numeric: true },
  { key: "premium", label: "Premium", type: "number", numeric: true },
  { key: "start_date", label: "Start Date", type: "date" },
  { key: "end_date", label: "End Date", type: "date" },
  { key: "status", label: "Status", type: "select", options: ["Active", "Expired", "Cancelled"] },
];

export default function Insurance() {
  const { items, create, update, remove } = useResource("insurance");
  return (
    <Register
      title="Insurance Register"
      rows={items}
      fields={FIELDS}
      emptyIcon={Shield}
      emptyTitle="No policies recorded"
      onCreate={create}
      onUpdate={update}
      onDelete={remove}
      testId="insurance"
    />
  );
}
