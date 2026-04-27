import React from "react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import Register from "@/components/Register";
import useResource from "@/hooks/useResource";
import { Droplets, Landmark, Trash2 } from "lucide-react";

const utilityFields = (kind) => [
  { key: "biller", label: `${kind} Provider` },
  { key: "property_id", label: "Property ID" },
  { key: "unit_id", label: "Unit ID" },
  { key: "invoice_no", label: "Invoice No" },
  { key: "period", label: "Period (YYYY-MM)" },
  { key: "invoice_date", label: "Invoice Date", type: "date" },
  { key: "due_date", label: "Due Date", type: "date" },
  { key: "invoice_amount", label: "Invoice Amount", type: "number", numeric: true },
  { key: "payment_amount", label: "Payment Amount", type: "number", numeric: true },
  { key: "receipt_no", label: "Receipt No" },
  { key: "status", label: "Status", type: "select", options: ["Paid", "Pending", "Overdue"] },
];

const Section = ({ path, title, icon, kind }) => {
  const r = useResource(path);
  return (
    <Register
      title={title}
      rows={r.items}
      fields={utilityFields(kind)}
      emptyIcon={icon}
      emptyTitle={`No ${kind.toLowerCase()} bills yet`}
      onCreate={r.create}
      onUpdate={r.update}
      onDelete={r.remove}
      testId={`utility-${path}`}
    />
  );
};

export default function Utilities() {
  return (
    <div className="space-y-5" data-testid="utilities">
      <h2 className="section-title">Utilities</h2>
      <Tabs defaultValue="water">
        <TabsList>
          <TabsTrigger value="water" data-testid="util-tab-water">Water Bills</TabsTrigger>
          <TabsTrigger value="landrates" data-testid="util-tab-landrates">Land Rates</TabsTrigger>
          <TabsTrigger value="garbage" data-testid="util-tab-garbage">Garbage / Sewer</TabsTrigger>
        </TabsList>
        <TabsContent value="water" className="pt-5">
          <Section path="water" title="Water Bills" icon={Droplets} kind="Water" />
        </TabsContent>
        <TabsContent value="landrates" className="pt-5">
          <Section path="landrates" title="Land Rates" icon={Landmark} kind="Land Rates" />
        </TabsContent>
        <TabsContent value="garbage" className="pt-5">
          <Section path="garbage" title="Garbage & Sewer" icon={Trash2} kind="Garbage" />
        </TabsContent>
      </Tabs>
    </div>
  );
}
