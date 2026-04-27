import React from "react";
import Register from "@/components/Register";
import useResource from "@/hooks/useResource";
import { Wrench } from "lucide-react";

const FIELDS = [
  { key: "job_id", label: "Job ID" },
  { key: "property_id", label: "Property ID" },
  { key: "unit_id", label: "Unit ID" },
  { key: "description", label: "Description", full: true },
  { key: "category", label: "Category", type: "select", options: ["Plumbing", "Electrical", "Painting", "Pest Control", "Cleaning", "Other"] },
  { key: "priority", label: "Priority", type: "select", options: ["Low", "Medium", "High", "Urgent"] },
  { key: "status", label: "Status", type: "select", options: ["Open", "In Progress", "Done"] },
  { key: "assigned_to", label: "Assigned To" },
  { key: "estimated_cost", label: "Estimated Cost", type: "number", numeric: true },
  { key: "actual_cost", label: "Actual Cost", type: "number", numeric: true },
  { key: "reported_at", label: "Reported At", type: "date" },
];

export default function Maintenance() {
  const { items, create, update, remove } = useResource("maintenance");
  return (
    <Register
      title="Maintenance Register"
      rows={items}
      fields={FIELDS}
      emptyIcon={Wrench}
      emptyTitle="No maintenance jobs"
      onCreate={create}
      onUpdate={update}
      onDelete={remove}
      testId="maintenance"
      printKind="maintenance"
    />
  );
}
