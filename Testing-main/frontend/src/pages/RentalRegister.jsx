import React from "react";
import Register from "@/components/Register";
import useResource from "@/hooks/useResource";
import { Receipt } from "lucide-react";

const FIELDS = [
  { key: "tenant_name", label: "Tenant Name", full: true },
  { key: "property_id", label: "Property ID" },
  { key: "unit_id", label: "Unit ID" },
  { key: "period", label: "Period (YYYY-MM)" },
  { key: "due_date", label: "Due Date", type: "date" },
  { key: "rental_amount", label: "Rental Amount", type: "number", numeric: true },
  { key: "amount_paid", label: "Amount Paid", type: "number", numeric: true },
  { key: "status", label: "Status", type: "select", options: ["Paid", "Pending", "Outstanding"] },
  { key: "receipt_no", label: "Receipt No" },
];

export default function RentalRegister() {
  const { items, create, update, remove } = useResource("rental_register");
  return (
    <Register
      title="Rental Register"
      rows={items}
      fields={FIELDS}
      emptyIcon={Receipt}
      emptyTitle="No rent records yet"
      onCreate={create}
      onUpdate={update}
      onDelete={remove}
      testId="rental-register"
      printKind="rent"
    />
  );
}
