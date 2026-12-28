"use client";
import { useCopy } from "@/i18n/copy";

import { useState, useEffect, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button, Input } from "@pharmora/ui";
import { Eye, EyeOff, ArrowRight } from "lucide-react";
import Link from "next/link";
import { api, destination } from "./client";
const modes = {
  login: [
    "Welcome back",
    "Sign in to your Pharmora account.",
    "Sign in",
    "email password",
  ],
  register: [
    "Create your account",
    "Start with your personal details.",
    "Create account",
    "fullName email phoneNumber password confirmPassword",
  ],
  "forgot-password": [
    "Forgot password?",
    "Enter your email to request a reset link.",
    "Send reset link",
    "email",
  ],
  "reset-password": [
    "Reset password",
    "Use the link from your email to set a new password.",
    "Reset password",
    "password confirmPassword",
  ],
  "verify-email": [
    "Verify your email",
    "Open the link from your email and confirm below.",
    "Verify email",
    "",
  ],
  "resend-verification": [
    "Request a new link",
    "Enter your registration email.",
    "Resend verification",
    "email",
  ],
  "change-password": [
    "Change password",
    "Changing your password signs you out everywhere.",
    "Change password",
    "currentPassword password confirmPassword",
  ],
};
type Mode = keyof typeof modes;
const labels: Record<string, string> = {
  email: "Email address",
  fullName: "Full name",
  phoneNumber: "Phone number (optional)",
  password: "Password",
  currentPassword: "Current password",
  confirmPassword: "Confirm password",
};
const link = "text-blue-700 dark:text-blue-300 font-semibold hover:underline";
export function Form({ mode }: { mode: Mode }) {
  const [resend, setResend] = useState(false);
  return (
    <Fields
      key={resend ? "resend" : mode}
      mode={resend ? "resend-verification" : mode}
      resend={() => setResend(true)}
    />
  );
}
function Fields({ mode, resend }: { mode: Mode; resend: () => void }) {
  const ui = useCopy();

  const [title, description, action, keys] = modes[mode],
    login = mode === "login",
    registering = mode === "register";
  const fields = keys.split(" ").filter(Boolean);
  const [shown, show] = useState<Record<string, boolean>>({}),
    [message, setMessage] = useState(""),
    [done, finish] = useState(false);
  const token = useRef("");
  useEffect(() => {
    if (location.hash) {
      token.current = location.hash.slice(1);
      history.replaceState(null, "", location.pathname);
    }
  }, []);
  const rules: Record<string, z.ZodString> = {
    fullName: z.string().trim().min(2, "Enter your full name.").max(100),
    email: z.string().trim().email("Enter a valid email address."),
    phoneNumber: z
      .string()
      .regex(/^(\+?\d{7,15})?$/, "Enter 7 to 15 digits with an optional +."),
    password: z
      .string()
      .min(
        login ? 1 : 12,
        login ? "Enter your password." : "Use at least 12 characters.",
      )
      .max(128),
    currentPassword: z.string().min(1).max(128),
    confirmPassword: z.string().min(1, "Confirm your password.").max(128),
  };
  const schema = z
    .object(Object.fromEntries(fields.map((k) => [k, rules[k]])))
    .refine(
      (d) =>
        !fields.includes("confirmPassword") || d.password === d.confirmPassword,
      { message: "Passwords must match.", path: ["confirmPassword"] },
    );
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema) });
  const submit = async (values: Record<string, string>) => {
    setMessage("");
    const body = { ...values };
    if (!body.phoneNumber) delete body.phoneNumber;
    if (["verify-email", "reset-password"].includes(mode)) {
      if (!token.current) {
        setMessage(ui("Please open the link in your email."));
        return;
      }
      body.token = token.current;
    }
    try {
      const user = await api(mode, "POST", body, mode === "change-password");
      if (login) {
        location.replace(destination(user));
        return;
      }
      if (mode === "change-password") {
        location.replace("/login");
        return;
      }
      finish(true);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : ui("Please try again."));
    }
  };
  if (done)
    return (
      <div role="status">
        <h1 className="font-bold text-3xl mb-4">
          {mode === "verify-email"
            ? ui("Email verified")
            : mode === "reset-password"
              ? ui("Password updated")
              : ui("Check your email")}
        </h1>
        <p className="mb-6 text-secondary">
          {["verify-email", "reset-password"].includes(mode)
            ? ui("You can now sign in.")
            : ui(
                "If your address is eligible, look for a link in your inbox. If it doesn’t arrive, try again in a few minutes.",
              )}
        </p>
        <Link className={link} href="/login">
          {ui("Back to sign in")}
        </Link>
      </div>
    );
  return (
    <>
      <h1 className="font-bold text-3xl sm:text-4xl tracking-tight">
        {ui(title)}
      </h1>
      <p className="text-secondary mt-2 mb-6">{ui(description)}</p>
      <form
        noValidate
        onSubmit={(event) => void handleSubmit(submit)(event)}
        className="space-y-4"
      >
        {fields.map((k) => {
          const secret = k.toLowerCase().includes("password");
          const label =
            k === "password" && !login && !registering
              ? "New password"
              : labels[k];
          return (
            <div key={k}>
              <label className="block mb-1.5 font-semibold text-sm" htmlFor={k}>
                {ui(label)}
              </label>
              <div className="relative">
                <Input
                  {...register(k)}
                  className={secret ? "pr-12" : ""}
                  id={k}
                  type={
                    secret && !shown[k]
                      ? "password"
                      : k === "email"
                        ? "email"
                        : k === "phoneNumber"
                          ? "tel"
                          : "text"
                  }
                  autoComplete={
                    secret
                      ? login || k === "currentPassword"
                        ? "current-password"
                        : "new-password"
                      : k === "fullName"
                        ? "name"
                        : k === "phoneNumber"
                          ? "tel"
                          : "email"
                  }
                  aria-invalid={!!errors[k]}
                  aria-describedby={k + "-hint"}
                />
                {secret && (
                  <button
                    type="button"
                    aria-label={
                      (shown[k] ? ui("Hide ") : ui("Show ")) + ui(label)
                    }
                    className="absolute right-0 inset-y-0 px-4 text-secondary"
                    onClick={() => show({ ...shown, [k]: !shown[k] })}
                  >
                    {shown[k] ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                )}
              </div>
              <p
                id={k + "-hint"}
                role={errors[k] ? "alert" : undefined}
                className={
                  "text-sm mt-1 " +
                  (errors[k]
                    ? "text-red-700 dark:text-red-300"
                    : "text-secondary")
                }
              >
                {ui(
                  errors[k]?.message ||
                    (k === "password" && !login
                      ? "Use 12–128 characters."
                      : ""),
                )}
              </p>
            </div>
          );
        })}
        {login && (
          <div className="text-right text-sm">
            <Link className={link} href="/forgot-password">
              {ui("Forgot password?")}
            </Link>
          </div>
        )}
        {message && (
          <p className="text-red-700 dark:text-red-300" role="alert">
            {ui(message)}
          </p>
        )}
        <Button className="w-full" disabled={isSubmitting}>
          {isSubmitting ? ui("Please wait…") : ui(action)}
          <ArrowRight size={17} />
        </Button>
      </form>
      {mode !== "change-password" && (
        <div className="text-sm mt-6 text-center space-y-4">
          {login ? (
            <>
              <p>
                {ui("New to Pharmora?")}{" "}
                <Link className={link} href="/register">
                  {ui("Create account")}
                </Link>
              </p>
              <Link className={link} href="/verify-email">
                {ui("Verify email")}
              </Link>
            </>
          ) : (
            <Link className={link} href="/login">
              {ui("Back to sign in")}
            </Link>
          )}
          {mode === "verify-email" && (
            <div>
              <button className={link} onClick={resend}>
                {ui("Resend verification")}
              </button>
            </div>
          )}
        </div>
      )}
    </>
  );
}
