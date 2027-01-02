"use client";
import { message, presented, problemCode } from "./errors";
import { captureSuccess } from "@/app/burst";

import { SuccessTick } from "@/app/action-motion";
import { toast, ToastContainer, Slide } from "react-toastify";
import { useEffect, useRef } from "react";
import { useLocale } from "next-intl";
type Level = "success" | "warning" | "error" | "info";
export function Feedback() {
  return (
    <ToastContainer
      position="bottom-right"
      autoClose={3500}
      transition={Slide}

      pauseOnFocusLoss={false}
      theme="colored"
      role="status"
    />
  );
}
export function notify(level: Level, text: string) {
  toast[level](text, {
    ...(level === "success" ? { icon: <SuccessTick /> } : {}),
    toastId: level + text,
    autoClose: level === "success" ? 2800 : 3500,
    role: level === "error" ? "alert" : "status",
  });
}
export function useImportFeedback(
  id: string,
  status: string | undefined,
  ongoing: boolean,
  label: string,
  started: boolean,
) {
  const pendingStage = useRef<"REVIEW_REQUIRED" | "COMPLETED" | undefined>(
    started ? "REVIEW_REQUIRED" : undefined,
  );
  const previous = useRef(""),
    hi = useLocale() === "hi";
  useEffect(() => {
    if (!status) return;
    const completed = pendingStage.current === status;
    const inline =
      document
        .querySelector("dialog[open] [data-import-confirm]")
        ?.getAttribute("data-import-confirm") === id;
    if (!ongoing) {
      if (completed && !inline)
        captureSuccess(document.querySelector("[data-import-stage]"))(
          status === "COMPLETED" ? "celebration" : "standard",
        );
      pendingStage.current = undefined;
    }
    if (
      (previous.current === id || completed) &&
      !ongoing &&
      !(status === "COMPLETED" && inline)
    )
      notify(
        status.includes("FAIL")
          ? "error"
          : status.includes("PARTIAL")
            ? "warning"
            : status === "COMPLETED"
              ? "success"
              : "info",
        (hi ? "आयात · " : "Import · ") + label,
      );
    previous.current = ongoing ? id : "";
  }, [id, status, ongoing, label, hi]);
  return () => {
    pendingStage.current = "COMPLETED";
  };
}
const recent = new Map<string, number>();
export async function withFeedback<T>(
  path: string,
  method: string,
  task: Promise<T>,
  signal?: AbortSignal,
  _upload = false,
  accepted = () => false,
) {
  if (
    typeof document === "undefined" ||
    method === "GET" ||
    path === "activity" ||
    /\/(licences|pharmacists)\/[^/]+\/media\//.test(path) ||
    path.endsWith("/website/image-preview") ||
    /slug-availability|qr\/preview|notifications\/|logout|\/search/.test(path)
  )
    return task;
  const hi = document.documentElement.lang === "hi";
  const draft = path === "onboarding/draft";
  try {
    const result = await task;
    if (
      accepted() &&
      !draft &&
      !path.includes("/imports/") &&
      !["register", "forgot-password", "resend-verification"].includes(path) &&
      !document.querySelector('[data-action-state="busy"]')
    )
      notify("info", hi ? "अनुरोध स्वीकार हुआ" : "Request accepted");
    return result;
  } catch (error) {
    // Let a form, dialog or inline alert take ownership before falling back to a toast.
    if (
      !signal?.aborted &&
      problemCode(error) !== "SESSION" &&
      !(error instanceof Error && error.name === "VerificationRequired")
    ) {
      setTimeout(() => {
        if (presented(error) || signal?.aborted) return;
        if (draft && Date.now() - (recent.get(path) ?? 0) < 30000) return;
        if (draft) recent.set(path, Date.now());
        notify("error", message(error));
      }, 0);
    }
    throw error;
  }
}
