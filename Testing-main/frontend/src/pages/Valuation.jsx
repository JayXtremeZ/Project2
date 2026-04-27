import React from "react";
import Register from "@/components/Register";
import useResource from "@/hooks/useResource";
import { TrendingUp } from "lucide-react";

const FIELDS = [
  { key: "property_id", label: "Property ID" },
  { key: "property_name", label: "Property Name", full: true },
  { key: "valuation_date", label: "Valuation Date", type: "date" },
  { key: "valuer", label: "Valuer" },
  { key: "type", label: "Type", type: "select", options: ["Market", "Insurance", "Tax", "Sale"] },
  { key: "market_value", label: "Market Value", type: "number", numeric: true },
  { key: "insured_value", label: "Insured Value", type: "number", numeric: true },
  { key: "land_value", label: "Land Value", type: "number", numeric: true },
  { key: "report_no", label: "Report No" },
  { key: "next_review", label: "Next Review", type: "date" },
];

export default function Valuation() {
  const { items, create, update, remove } = useResource("valuation");
  return (
    <Register
      title="Valuation Register"
      rows={items}
      fields={FIELDS}
      emptyIcon={TrendingUp}
      emptyTitle="No valuations recorded"
      onCreate={create}
      onUpdate={update}
      onDelete={remove}
      testId="valuation"
    />
  );
}
