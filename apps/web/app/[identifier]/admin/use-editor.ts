"use client";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import type { Kind } from "@pharmora/types";
import { FieldError } from "../../(auth)/client";
import type { Values } from "./controls";

function editorSchema(kind: Kind | "profile") {
  return z.record(z.string(), z.string()).superRefine((v, ctx) => {
    const issue = (key: string, message: string) =>
      ctx.addIssue({ code: "custom", path: [key], message });
    if ((v.name ?? "").trim().length < 2)
      issue("name", "Enter at least two characters.");
    for (const key of [
      "phone",
      "businessPhone",
      "alternatePhone",
      "whatsapp",
      "hospitalPhone",
    ]) {
      if (
        v[key] &&
        !/^(?:\+91)?[1-9]\d{9}$/.test(v[key].replace(/[ ()-]/g, ""))
      )
        issue(key, "Enter a 10-digit Indian phone number.");
    }
    if (kind === "profile") {
      if (!/^[1-9]\d{5}$/.test(v.pinCode))
        issue("pinCode", "Enter a six-digit Indian PIN.");
      if (
        v.website &&
        !z.url({ protocol: /^https?$/ }).safeParse(v.website).success
      )
        issue("website", "Use an HTTP or HTTPS address.");
      if (v.descriptionHi?.length > 500)
        issue("descriptionHi", "Use at most 500 characters.");
      if (v.description?.length > 500)
        issue("description", "Use at most 500 characters.");
      return;
    }
    if (!v.number?.trim() || v.number.length > 100)
      issue("number", "Enter a number of up to 100 characters.");
    if (kind === "pharmacists" && !v.authority?.trim())
      issue("authority", "Enter the registration authority.");
    if (kind === "licences" && !v.category?.trim())
      issue("category", "Enter the licence category.");
    if (
      ["EXPIRY", "RENEWAL"].includes(v.validity) &&
      (!v.due || v.due < v.issued)
    )
      issue("due", "Enter a date on or after the issue or registration date.");
    if (v.end && v.start > v.end) issue("end", "End cannot precede the start.");
    if (v.notes?.length > 1500) issue("notes", "Use at most 1500 characters.");
  });
}

export function useEditor(kind: Kind | "profile", initial: Values) {
  const { control, setValue, reset, handleSubmit, getValues } = useForm<Values>(
    { defaultValues: initial, resolver: zodResolver(editorSchema(kind)) },
  );
  useWatch({ control });
  function change(key: string, v: string) {
    if (
      (key === "whatsapp" || key === "businessPhone") &&
      /^91[1-9]\d{9}$/.test(v.replace(/[ ()-]/g, ""))
    )
      v = "+" + v;
    setValue(key, v, { shouldDirty: true });
    if (key === "validity") setValue("due", "", { shouldDirty: true });
  }
  function validate(save: () => Promise<void>, fail: (err: unknown) => void) {
    return handleSubmit(save, (errors) => {
      const key = Object.keys(errors)[0];
      fail(new FieldError(key, errors[key]?.message ?? "Check this field."));
      document.getElementById(key)?.focus();
    });
  }
  return { getValues, values: getValues(), change, reset, validate };
}
