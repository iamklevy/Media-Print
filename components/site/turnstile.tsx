"use client";

import Script from "next/script";
import { useEffect, useRef, useState } from "react";
import { useLocale } from "next-intl";
import type { Challenge } from "@/lib/turnstile";

const sitekey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
type Turnstile = {
  render: (target: HTMLElement, options: Record<string, unknown>) => string;
  remove: (id: string) => void;
};

// Render on demand so long forms and uploads never reuse an expired token.
export function useTurnstile() {
  const language = useLocale();
  const container = useRef<HTMLDivElement>(null);
  const cancel = useRef<(() => void) | null>(null);
  const [ready, setReady] = useState(!sitekey);
  const [failed, setFailed] = useState(false);
  useEffect(() => () => cancel.current?.(), []);
  useEffect(() => {
    if (ready) return;
    const timer = setTimeout(() => setFailed(true), 15000);
    return () => clearTimeout(timer);
  }, [ready]);

  function challenge(action: Challenge): Promise<string | null> {
    if (!sitekey) return Promise.resolve("");
    const api = (window as Window & { turnstile?: Turnstile }).turnstile;
    const target = container.current;
    if (!api || !target || cancel.current) return Promise.resolve(null);
    setFailed(false);
    return new Promise(resolve => {
      let id: string | undefined;
      let done = false;
      function finish(token: string | null) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        cancel.current = null;
        if (!token) setFailed(true);
        resolve(token);
        if (id) api?.remove(id);
      }
      const fail = () => finish(null);
      const timer = setTimeout(fail, 120000);
      cancel.current = fail;
      try {
        id = api.render(target, {
          sitekey, action, language, appearance: "interaction-only", size: "flexible",
          "response-field": false, retry: "never", callback: finish,
          "before-interactive-callback": () => target.scrollIntoView({ block: "nearest" }),
          "error-callback": fail, "timeout-callback": fail, "expired-callback": fail,
        });
        if (done && id) api.remove(id);
      } catch {
        fail();
      }
    });
  }

  const widget = sitekey ? (
    <div>
      <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        onReady={() => { setReady(true); setFailed(false); }} onError={() => setFailed(true)} />
      <div ref={container} />
      {failed && <p role="alert" className="text-sm text-danger">
        {language === "ar" ? "تعذر التحقق. حاول مرة أخرى أو أعد تحميل الصفحة." : "Verification failed. Please retry or reload the page."}
      </p>}
    </div>
  ) : null;
  return { challenge, widget, ready };
}
