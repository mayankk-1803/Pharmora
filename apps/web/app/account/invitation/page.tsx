"use client";
import { useEffect, useRef, useState } from "react";
import { api, type Profile } from "../../(auth)/client";
import { AnimatedButton, useSuccess } from "@/app/action-motion";
import { redirectAfterAction } from "@/app/transitions";
import { useIndia } from "@/i18n/copy";
export default function Invitation() {
  const tick = useSuccess(),
    { hindi: h } = useIndia(),
    token = useRef(""),
    [profile, set] = useState<Profile>(),
    [busy, work] = useState(true),
    [error, fail] = useState(false);
  useEffect(() => {
    if (location.hash) {
      token.current = location.hash.slice(1);
      history.replaceState(null, "", location.pathname);
    }
    if (!/^[\w-]{43}$/.test(token.current)) {
      fail(true);
      work(false);
      return;
    }
    let live = true;
    const refresh = () => {
      if (document.hidden) return;
      api("me", "GET", undefined, false)
        .then((p) => {
          if (live) set(p);
        })
        .catch(() => {
          if (live) set(undefined);
        })
        .finally(() => {
          if (live) work(false);
        });
    };
    refresh();
    document.addEventListener("visibilitychange", refresh);
    return () => {
      live = false;
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  async function accept() {
    if (!profile || busy) return;
    work(true);
    try {
      const r = await api(
        "staff/accept",
        "POST",
        { token: token.current },
        true,
        profile.id,
      );
      token.current = "";
      await tick.complete();
      redirectAfterAction(
        document.querySelector("[data-invite]"),
        "/" + r.adminCode + "/admin",
      );
    } catch {
      fail(true);
      work(false);
    }
  }
  return (
    <main className="max-w-lg mx-auto px-6 py-16 grid gap-6">
      <strong>Pharmora</strong>
      <h1 className="font-bold text-3xl">
        {h ? "टीम का आमंत्रण" : "Join a pharmacy team"}
      </h1>
      {error ? (
        <p role="alert">
          {h
            ? "सही खाते से ईमेल में लिंक दोबारा खोलें या नया आमंत्रण माँगें।"
            : "Reopen the email link with the invited account or ask the owner for a new invitation."}
        </p>
      ) : busy && !profile ? (
        <progress />
      ) : profile ? (
        <>
          <p>{profile.email}</p>
          <AnimatedButton
            data-invite=""
            busy={busy && !tick.success}
            success={tick.success}
            onClick={accept}
          >
            {h ? "स्वीकार करें" : "Accept invitation"}
          </AnimatedButton>
        </>
      ) : (
        <>
          <p>
            {h
              ? "आमंत्रित ईमेल से पंजीकरण और पुष्टि करें या साइन इन करें। फिर इस टैब में वापस आएँ।"
              : "Sign in with the invited email or register and verify it first. Return to this tab after signing in."}
          </p>
          {["login", "register"].map((path, i) => (
            <a
              key={path}
              className="underline"
              target="_blank"
              rel="noopener noreferrer"
              href={"/" + path}
            >
              {h ? ["साइन इन", "पंजीकरण"][i] : ["Sign in", "Register"][i]}
            </a>
          ))}
        </>
      )}
    </main>
  );
}
