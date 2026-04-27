import React from "react";
import Register from "@/components/Register";
import useResource from "@/hooks/useResource";
import { Wallet } from "lucide-react";

const FIELDS = [
  { key: "expense_id", label: "Expense ID" },
  { key: "description", label: "Description", full: true },
  { key: "category", label: "Category", type: "select", options: ["Maintenance", "Utilities", "Rates", "Insurance", "Admin", "Marketing", "Legal", "Other"] },
  { key: "tax_category", label: "Tax Category" },
  { key: "property_id", label: "Property ID" },
  { key: "property_name", label: "Property Name" },
  { key: "invoice_no", label: "Invoice No" },
  { key: "paid_to", label: "Paid To" },
  { key: "date", label: "Date", type: "date" },
  { key: "amount", label: "Amount", type: "number", numeric: true },
];

export default function Expenses() {
  const { items, create, update, remove } = useResource("expenses");
  return (
    <Register
      title="Expense Register"
      rows={items}
      fields={FIELDS}
      emptyIcon={Wallet}
      emptyTitle="No expenses recorded"
      onCreate={create}
      onUpdate={update}
      onDelete={remove}
      testId="expenses"
    />
  );
}
