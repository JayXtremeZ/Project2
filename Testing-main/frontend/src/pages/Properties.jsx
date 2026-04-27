import React from "react";
import Register from "@/components/Register";
import useResource from "@/hooks/useResource";
import { Building2 } from "lucide-react";

const FIELDS = [
  { key: "property_id", label: "Property ID" },
  { key: "name", label: "Property Name", full: true },
  { key: "owner", label: "Owner" },
  { key: "manager", label: "Manager" },
  { key: "type", label: "Type", type: "select", options: ["Residential", "Commercial", "Mixed"] },
  { key: "category", label: "Category", type: "select", options: ["Apartment", "House", "Townhouse", "Office", "Retail", "Industrial"] },
  { key: "suburb", label: "Suburb" },
  { key: "province", label: "Province" },
  { key: "street", label: "Street", full: true },
  { key: "total_units", label: "Total Units", type: "number", numeric: true },
  { key: "monthly_rent", label: "Monthly Rent", type: "number", numeric: true },
  { key: "image_url", label: "Cover Image URL", full: true },
];

export default function Properties() {
  const { items, create, update, remove } = useResource("properties");
  return (
    <Register
      title="Property Register"
      rows={items}
      fields={FIELDS}
      emptyIcon={Building2}
      emptyTitle="No properties yet"
      onCreate={create}
      onUpdate={update}
      onDelete={remove}
      testId="properties"
    />
  );
}
