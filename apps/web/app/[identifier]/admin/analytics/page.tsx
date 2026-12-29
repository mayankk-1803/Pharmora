"use client";
import { useOwner } from "../controls";
import { Analytics } from "../../_reports/analytics";
export default function Page() {
  const { request } = useOwner();
  return <Analytics call={request} />;
}
