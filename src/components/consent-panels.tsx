"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "./storefront";
import { Dialog } from "./dialog";
export type Consent = {
  essential: true;
  analytics: boolean;
  marketing: boolean;
  version: 1;
  timestamp: string;
};
// No analytics or advertising SDK is loaded. Future integrations must use this gate,
// including on consent withdrawal. A checked box alone never triggers tracking.
export function trackingAllowed(kind: "analytics" | "marketing") {
  try {
    const value = JSON.parse(localStorage.getItem("gte-consent-v1") || "null");
    return (
      value?.version === 1 &&
      Date.now() - Date.parse(value.timestamp) < 180 * 86400000 &&
      value[kind] === true
    );
  } catch {
    return false;
  }
}
export function ConsentPanels({
  forceOpen,
  onClose,
  suppressed,
}: {
  forceOpen: boolean;
  onClose: () => void;
  suppressed: boolean;
}) {
  const [loaded, setLoaded] = useState(false),
    [consent, setConsent] = useState<Consent | null>(null),
    [manage, setManage] = useState(false),
    [analytics, setAnalytics] = useState(false),
    [marketing, setMarketing] = useState(false),
    [newsletter, setNewsletter] = useState(false),
    [email, setEmail] = useState(""),
    [next, setNext] = useState(false),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    try {
      const c = JSON.parse(localStorage.getItem("gte-consent-v1") || "null");
      if (
        c?.version === 1 &&
        Date.now() - Date.parse(c.timestamp) < 180 * 86400000
      ) {
        setConsent(c);
        setAnalytics(c.analytics);
        setMarketing(c.marketing);
      }
      setNewsletter(!localStorage.getItem("gte-newsletter-dismissed"));
    } catch {}
    setLoaded(true);
  }, []);
  function save(a: boolean, m: boolean) {
    const c: Consent = {
      essential: true,
      analytics: a,
      marketing: m,
      version: 1,
      timestamp: new Date().toISOString(),
    };
    localStorage.setItem("gte-consent-v1", JSON.stringify(c));
    document.cookie = `gte_consent=${encodeURIComponent(JSON.stringify(c))}; Path=/; Max-Age=15552000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
    setConsent(c);
    setAnalytics(a);
    setMarketing(m);
    setManage(false);
    onClose();
    window.dispatchEvent(new CustomEvent("gte-consent-change", { detail: c }));
  }
  function dismiss() {
    localStorage.setItem("gte-newsletter-dismissed", new Date().toISOString());
    setNewsletter(false);
  }
  if (!loaded) return null;
  return (
    <>
      {(!consent || forceOpen) && !suppressed && (
        <section className="cookie-panel" aria-label="Cookie consent">
          <h2>WE USE COOKIES</h2>
          <p>
            WE USE COOKIES TO IMPROVE YOUR EXPERIENCE. YOU CAN MANAGE YOUR
            PREFERENCES AT ANY TIME.
          </p>
          <div className="consent-actions">
            <button className="primary" onClick={() => save(true, true)}>
              ACCEPT ALL
            </button>
            <button onClick={() => save(false, false)}>REJECT ALL</button>
          </div>
          <button className="text-button" onClick={() => setManage(true)}>
            MANAGE PREFERENCES
          </button>
          <Link href="/policies/privacy">PRIVACY</Link>
        </section>
      )}
      {manage && (
        <Dialog label="COOKIE PREFERENCES" onClose={() => setManage(false)}>
          <p>
            No analytics or marketing trackers run before consent. You can
            withdraw permission at any time.
          </p>
          <label className="check">
            <input type="checkbox" checked disabled />
            ESSENTIAL · ALWAYS ON
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={analytics}
              onChange={(e) => setAnalytics(e.target.checked)}
            />
            ANALYTICS
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={marketing}
              onChange={(e) => setMarketing(e.target.checked)}
            />
            MARKETING
          </label>
          <button
            className="primary wide"
            onClick={() => save(analytics, marketing)}
          >
            SAVE PREFERENCES
          </button>
        </Dialog>
      )}
      {newsletter && !!consent && !suppressed && !forceOpen && (
        <section className="newsletter-panel" aria-label="Website updates">
          <button
            className="newsletter-close icon-button"
            aria-label="Dismiss website updates"
            onClick={dismiss}
          >
            ×
          </button>
          <h2>RECEIVE WEBSITE UPDATES</h2>
          {message ? (
            <p role="status">{message}</p>
          ) : (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!next) {
                  setNext(true);
                  return;
                }
                setBusy(true);
                try {
                  const data = await api("newsletter", {
                    email,
                    consent: true,
                  });
                  setMessage(data.message);
                } catch (e) {
                  setMessage((e as Error).message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              <div className="newsletter-entry">
                <input
                  type="email"
                  placeholder="EMAIL ADDRESS"
                  aria-label="Email address for updates"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                <button disabled={busy}>
                  {busy ? "SENDING…" : next ? "SUBSCRIBE" : "NEXT"}
                </button>
              </div>
              {next && (
                <label className="check">
                  <input type="checkbox" required />I AGREE TO RECEIVE GTE HAIR
                  NEWS AND OFFERS BY EMAIL. I CAN UNSUBSCRIBE AT ANY TIME.{" "}
                  <Link href="/policies/privacy">PRIVACY</Link>
                </label>
              )}
            </form>
          )}
        </section>
      )}
      <button
        className="cookie-settings"
        onClick={() => {
          onClose();
          setManage(true);
        }}
      >
        COOKIE PREFERENCES
      </button>
    </>
  );
}
