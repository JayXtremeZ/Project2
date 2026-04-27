import React from "react";
import Register from "@/components/Register";
import useResource from "@/hooks/useResource";
import { DoorOpen } from "lucide-react";

const FIELDS = [
  { key: "unit_id", label: "Unit ID" },
  { key: "property_name", label: "Property Name" },
  { key: "address", label: "Address", full: true },
  { key: "description", label: "Description", full: true },
  { key: "tenancy_status", label: "Status", type: "select", options: ["Occupied", "Vacant", "Maintenance"] },
  { key: "monthly_rental", label: "Monthly Rental", type: "number", numeric: true },
  { key: "floor_area", label: "Floor Area (sqm)", type: "number" },
  { key: "water_meter_no", label: "Water Meter No" },
  { key: "power_meter_no", label: "Power Meter No" },
];

export default function Units() {
  const { items, create, update, remove } = useResource("units");
  return (
    <Register
      title="Rental Units"
      rows={items}
      fields={FIELDS}
      emptyIcon={DoorOpen}
      emptyTitle="No units recorded"
      onCreate={create}
      onUpdate={update}
      onDelete={remove}
      testId="units"
    />
  );
}
