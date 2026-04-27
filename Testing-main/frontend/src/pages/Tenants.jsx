import React from "react";
import Register from "@/components/Register";
import useResource from "@/hooks/useResource";
import { Users } from "lucide-react";

const FIELDS = [
  { key: "tenant_id", label: "Tenant ID" },
  { key: "full_name", label: "Full Name", full: true },
  { key: "phone", label: "Phone" },
  { key: "email", label: "Email" },
  { key: "id_no", label: "ID No" },
  { key: "emergency_contact", label: "Emergency Contact" },
  { key: "employer", label: "Employer" },
  { key: "property_id", label: "Property ID" },
  { key: "unit_id", label: "Unit ID" },
  { key: "move_in_date", label: "Move In Date", type: "date" },
  { key: "lease_start", label: "Lease Start", type: "date" },
  { key: "lease_end", label: "Lease End", type: "date" },
  { key: "rental_amount", label: "Rental Amount", type: "number", numeric: true },
  { key: "bond_payment", label: "Bond Payment", type: "number", numeric: true },
  { key: "lease_status", label: "Lease Status", type: "select", options: ["Current", "Expired", "Ended"] },
  { key: "avatar_url", label: "Avatar URL", full: true },
];

export default function Tenants() {
  const { items, create, update, remove } = useResource("tenants");
  return (
    <Register
      title="Tenant Register"
      rows={items}
      fields={FIELDS}
      emptyIcon={Users}
      emptyTitle="No tenants yet"
      onCreate={create}
      onUpdate={update}
      onDelete={remove}
      testId="tenants"
    />
  );
}
