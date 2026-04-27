import React from "react";
import Register from "@/components/Register";
import useResource from "@/hooks/useResource";
import { FileText } from "lucide-react";

const FIELDS = [
  { key: "doc_no", label: "Doc No" },
  { key: "type", label: "Type", type: "select", options: ["Invoice", "Receipt"] },
  { key: "tenant_name", label: "Tenant" },
  { key: "property_id", label: "Property ID" },
  { key: "unit_id", label: "Unit ID" },
  { key: "issue_date", label: "Issue Date", type: "date" },
  { key: "due_date", label: "Due Date", type: "date" },
  { key: "amount", label: "Amount", type: "number", numeric: true },
  { key: "status", label: "Status", type: "select", options: ["Issued", "Paid", "Cancelled"] },
  { key: "notes", label: "Notes", type: "textarea", full: true },
];

export default function Invoices() {
  const { items, create, update, remove } = useResource("invoices");
  return (
    <Register
      title="Invoice & Receipt Log"
      rows={items}
      fields={FIELDS}
      emptyIcon={FileText}
      emptyTitle="No documents yet"
      onCreate={create}
      onUpdate={update}
      onDelete={remove}
      testId="invoices"
      printKind="invoice"
    />
  );
}
