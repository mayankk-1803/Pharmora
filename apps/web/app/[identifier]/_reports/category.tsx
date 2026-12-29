"use client";
import { useCopy } from "@/i18n/copy";
export function Category() {
  const ui = useCopy();
  return (
    <label className="text-sm min-w-36">
      {ui("Event category")}
      <select
        name="category"
        className="block mt-1 min-h-11 border rounded-xl px-3 bg-background w-full"
      >
        <option value="">{ui("All")}</option>
        {[
          "Staff",
          "Inventory",
          "Imports",
          "Compliance",
          "Website",
          "Administration",
          "Account",
          "Profile",
          "Other",
        ].map((k) => (
          <option key={k} value={k}>
            {ui(k)}
          </option>
        ))}
      </select>
    </label>
  );
}
