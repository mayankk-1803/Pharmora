"use client";
import { message, presented, problemCode } from "./errors";
import { captureSuccess } from "@/app/burst";

import { SuccessTick } from "@/app/action-motion";
import { toast, ToastContainer, Slide } from "react-toastify";
import { useEffect, useRef } from "react";
import { useLocale } from "next-intl";
type Level = "success" | "warning" | "error" | "info";
export function Feedback() {
  const locale = useLocale();
  useEffect(() => {
    try {
      const time = Number(sessionStorage.getItem("pharmora:signin-feedback"));
      sessionStorage.removeItem("pharmora:signin-feedback");
      if (time > 0 && Date.now() - time < 15000)
        notify("success", locale === "hi" ? "साइन इन हुआ" : "Signed in");
    } catch {
      /* Storage can be disabled. */
    }
  }, [locale]);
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
    if (!ongoing) {
      if (completed)
        captureSuccess(document.querySelector("[data-import-stage]"))(
          status === "COMPLETED" ? "celebration" : "standard",
        );
      pendingStage.current = undefined;
    }
    if ((previous.current === id || completed) && !ongoing)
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
  upload = false,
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
  const [pending, done] =
    path.includes("/publishing/") && !path.endsWith("/unpublish")
      ? [
          hi ? "वेबसाइट अपडेट हो रही है…" : "Updating website…",
          hi ? "वेबसाइट अपडेट हुई" : "Website updated",
        ]
      : path.includes("/qr/download")
        ? [
            hi ? "क्यूआर बन रहा है…" : "Generating QR…",
            hi ? "क्यूआर तैयार है" : "QR ready",
          ]
        : path.endsWith("/compliance/assess")
          ? [
              hi ? "जाँच चल रही है…" : "Running assessment…",
              hi ? "जाँच पूरी हुई" : "Assessment complete",
            ]
          : path.endsWith("/profile")
            ? [
                hi ? "प्रोफ़ाइल सहेज रहे हैं…" : "Saving profile…",
                hi ? "प्रोफ़ाइल सहेजी गई" : "Profile saved",
              ]
            : path.endsWith("/publishing/unpublish")
              ? [
                  hi ? "वेबसाइट हटा रहे हैं…" : "Unpublishing…",
                  hi ? "वेबसाइट का प्रकाशन बंद हुआ" : "Website unpublished",
                ]
              : upload
                ? [
                    hi ? "अपलोड हो रहा है…" : "Uploading…",
                    hi ? "फ़ाइल अपलोड हुई" : "File uploaded",
                  ]
                : path === "login"
                  ? [
                      hi ? "साइन इन हो रहा है…" : "Signing in…",
                      hi ? "साइन इन हुआ" : "Signed in",
                    ]
                  : path.startsWith("pharmacies/") &&
                      !path.includes("/imports/")
                    ? [
                        hi ? "सहेज रहे हैं…" : "Saving…",
                        hi ? "अपडेट पूरा हुआ" : "Update complete",
                      ]
                    : [
                        hi ? "अनुरोध भेज रहे हैं…" : "Submitting…",
                        hi ? "अनुरोध स्वीकार हुआ" : "Request accepted",
                      ];
  let id: ReturnType<typeof toast.loading> | undefined;
  const timer = setTimeout(() => {
    const inline =
      path.startsWith("pharmacies/") &&
      (upload ||
        document.querySelector(
          'dialog[open] [data-action-state="busy"],main [data-action-state="busy"]',
        ));
    if (!draft && !inline) id = toast.loading(pending);
  }, 400);
  function finish(type: Level, message: string) {
    if (id !== undefined)
      toast.update(id, {
        render: message,
        ...(type === "success" ? { icon: <SuccessTick /> } : {}),
        type,
        isLoading: false,
        autoClose: type === "success" ? 2800 : 3500,
        closeButton: true,
        role: type === "error" ? "alert" : "status",
      });
    else notify(type, message);
  }
  try {
    const result = await task;
    if (path === "login") {
      try {
        sessionStorage.setItem("pharmora:signin-feedback", String(Date.now()));
        if (id !== undefined) toast.dismiss(id);
        return result;
      } catch {
        /* Fall back to immediate feedback. */
      }
    }
    if (path === "verify-email")
      finish("success", hi ? "ईमेल की पुष्टि हुई" : "Email verified");
    else if (path === "reset-password")
      finish("success", hi ? "पासवर्ड अपडेट हुआ" : "Password updated");
    else if (accepted())
      finish("info", hi ? "अनुरोध स्वीकार हुआ" : "Request accepted");
    else if (!draft)
      finish(path.includes("/imports/") ? "info" : "success", done);
    return result;
  } catch (error) {
    if (id !== undefined) toast.dismiss(id);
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
  } finally {
    clearTimeout(timer);
  }
}
