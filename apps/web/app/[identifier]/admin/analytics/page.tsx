"use client";
import { LoadingLayout } from "@/app/loading-layout";

import { useOwner } from "../controls";
import dynamic from "next/dynamic";
const Analytics = dynamic(
  () => import("../../_reports/analytics").then((m) => m.Analytics),
  { loading: () => <LoadingLayout path="analytics" /> },
);
export default function Page() {
  const { request, data } = useOwner();
  return <Analytics call={request} reduce={data.preferences?.reduce} />;
}
