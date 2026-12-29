"use client";
import { useOwner } from "../controls";
import dynamic from "next/dynamic";
const Analytics = dynamic(
  () => import("../../_reports/analytics").then((m) => m.Analytics),
  { loading: () => <progress aria-label="Loading / लोड हो रहा है" /> },
);
export default function Page() {
  const { request, data } = useOwner();
  return <Analytics call={request} reduce={data.preferences?.reduce} />;
}
