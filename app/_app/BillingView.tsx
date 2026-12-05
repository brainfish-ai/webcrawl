"use client";

import posthog from "posthog-js";
import { useCallback, useEffect, useId, useState, type FormEvent } from "react";
import { PRO_TIERS, tierBonusPercent, tierRatePer1k, type ProTier } from "../../src/billing/plans";
import { api, fmtNum, type Json } from "./types";
import ViewHead from "./ViewHead";

const usd = (cents: number) =>
  (cents / 100).toLocaleString("en", { style: "currency", currency: "USD", minimumFractionDigits: cents % 100 ? 2 : 0 });
const day = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" }) : "-";

const STATUS_COPY: Record<string, string> = {
  past_due: "Your last payment failed. Update your card to keep Pro.",
  unpaid: "Your subscription is unpaid. Update your card to keep Pro.",
  incomplete: "Your first payment hasn't gone through yet.",
};

/** Plan, overage and the controls to upgrade, manage, or cap extra usage. */
export function BillingView({ refreshUser }: { refreshUser: () => Promise<void> }) {
  const [b, setB] = useState<Json | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data } = await api("/v1/billing/status");
    if (data.success === false) setError(data.error || "Couldn't load billing.");
    else setB(data);
  }, []);

  useEffect(() => {
    void load();
    // Back from Stripe Checkout: the webhook may land a moment after the redirect.
    const q = new URLSearchParams(window.location.search);
    if (q.get("checkout") === "success") {
      setNotice("Thanks! Your Pro plan is being set up. This page updates in a few seconds.");
      const t = [2000, 5000, 10000].map((ms) => setTimeout(() => void load().then(refreshUser), ms));
      history.replaceState(null, "", "/app/billing");
      return () => t.forEach(clearTimeout);
    }
    if (q.get("checkout") === "cancel") {
      setNotice("Checkout was cancelled. You haven't been charged.");
      history.replaceState(null, "", "/app/billing");
    }
  }, [load, refreshUser]);

  const go = async (path: string, body: unknown, key: string) => {
    setBusy(key);
    setError(null);
    try {
      const { data } = await api(path, { method: "POST", body });
      if (data.url) {
        if (path === "/v1/billing/checkout") {
          const tier = (body as { tier?: unknown }).tier;
          posthog.capture("checkout_started", {
            ...(typeof tier === "string" ? { subscription_tier: tier } : {}),
          });
        }
        window.location.assign(data.url);
      } else setError(data.error || "Something went wrong. Try again.");
    } finally {
      setBusy(null);
    }
  };

  const isPro = b?.plan === "pro" && b?.tier;
  const isEnterprise = b?.plan === "enterprise";

  return (
    <>
      <ViewHead
        fig="usage"
        title="Billing"
        text={
          isEnterprise
            ? "Your account is on Enterprise with unlimited credits and no Stripe billing."
            : isPro
              ? "Your plan, extra usage this period, and how to change either."
              : "You're on Free. Upgrade when you need more than 1,000 credits a month."
        }
      />
      {error && <div className="alert alert-bad">{error}</div>}
      {notice && <div className="alert alert-ok">{notice}</div>}
      {b && STATUS_COPY[b.subscriptionStatus] && <div className="alert alert-bad">{STATUS_COPY[b.subscriptionStatus]}</div>}
      {!b ? (
        <section className="card">
          <div className="card-body help">Loading…</div>
        </section>
      ) : (
        <div className="stack">
          <section className="card">
            <div className="stats">
              <div className="stat">
                <span>Plan</span>
                <b>{isEnterprise ? "Enterprise" : isPro ? `Pro · ${usd(b.tier.priceCents)}/mo` : "Free"}</b>
              </div>
              <div className="stat">
                <span>{isEnterprise ? "Credits" : "Credits left"}</span>
                <b>
                  {isEnterprise ? (
                    "Unlimited"
                  ) : (
                    <>
                      {fmtNum(b.creditsRemaining)}{" "}
                      <small className="muted">
                        {b.bonusCredits > 0
                          ? `(${fmtNum(Math.max(0, b.creditsLimit - b.creditsUsed))} plan + ${fmtNum(b.bonusCredits)} bonus)`
                          : `of ${fmtNum(b.creditsLimit)}`}
                      </small>
                    </>
                  )}
                </b>
              </div>
              <div className="stat">
                <span>{isEnterprise ? "Usage this period" : isPro ? "Renews" : "Resets"}</span>
                <b className="stat-sm">{isEnterprise ? `${fmtNum(b.creditsUsed)} credits` : day(b.currentPeriodEnd)}</b>
              </div>
            </div>
            {isPro && (
              <div className="card-foot billing-overage">
                <span>
                  Extra credits this period: <b>{fmtNum(b.overageUsed)}</b>
                  {b.overageUsed > 0 && <> · {usd(b.overageCostCents)} on your next bill</>}
                </span>
                <span className="note">
                  {b.overageEnabled
                    ? `Cap: ${fmtNum(b.overageCap)} extra credits (${usd(b.overageCap * 0.2)})`
                    : "Extra usage is off. Requests stop when your included credits run out."}
                </span>
              </div>
            )}
          </section>

          {isEnterprise ? (
            <section className="card" style={{ maxWidth: 560 }}>
              <div className="card-head">
                <h2>Enterprise plan</h2>
              </div>
              <div className="card-body stack">
                <p className="help">
                  Billing is bypassed on this account. API requests never hit credit limits or incur Stripe overage charges, while usage continues to be tracked in the Usage tab.
                </p>
              </div>
            </section>
          ) : isPro ? (
            <div className="split">
              <section className="card">
                <div className="card-head">
                  <h2>Plan and payment</h2>
                </div>
                <div className="card-body stack">
                  <ChangeTier b={b} onChanged={(next) => setB({ ...b, ...next })} onDone={refreshUser} />
                  <p className="help">Update your card, download invoices, or cancel.</p>
                  <div>
                    <button type="button" className="btn" disabled={busy !== null || !b.billingEnabled} onClick={() => go("/v1/billing/portal", {}, "portal")}>
                      {busy === "portal" ? "Opening…" : "Manage subscription"}
                    </button>
                  </div>
                </div>
              </section>
              <CapForm b={b} onSaved={(next) => setB({ ...b, ...next })} />
            </div>
          ) : (
            <UpgradeCard
              disabled={!b.billingEnabled}
              busy={busy === "checkout"}
              onPick={(t) => go("/v1/billing/checkout", { tier: t.id }, "checkout")}
            />
          )}

          <RedeemCodeCard
            onRedeemed={async (next) => {
              setB({ ...b, ...next });
              await refreshUser();
            }}
          />
        </div>
      )}
    </>
  );
}

function RedeemCodeCard({ onRedeemed }: { onRedeemed: (next: Json) => Promise<void> }) {
  const id = useId();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setOk(null);
    const { data } = await api("/v1/credits/redeem", { method: "POST", body: { code } });
    setBusy(false);
    if (!data.success) {
      setError(data.error || "Couldn't redeem that code.");
      return;
    }
    setOk(`Added ${fmtNum(data.creditsGranted)} bonus credits. You now have ${fmtNum(data.creditsRemaining)} credits left.`);
    setCode("");
    await onRedeemed({
      bonusCredits: data.bonusCredits,
      creditsRemaining: data.creditsRemaining,
    });
  };

  return (
    <form className="card" style={{ maxWidth: 560 }} onSubmit={submit}>
      <div className="card-head">
        <h2>Have a code?</h2>
      </div>
      <div className="card-body stack">
        <div className="field">
          <label htmlFor={id}>Coupon code</label>
          <input
            id={id}
            className="input"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="ENTER-CODE"
            autoComplete="off"
            spellCheck={false}
          />
          <span className="help">Bonus credits stay on your account after the monthly free reset.</span>
        </div>
        {error && <div className="alert alert-bad">{error}</div>}
        {ok && <div className="alert alert-ok">{ok}</div>}
      </div>
      <div className="card-foot">
        <button type="submit" className="btn" disabled={busy || !code.trim()}>
          {busy ? "Redeeming…" : "Redeem"}
        </button>
      </div>
    </form>
  );
}

function UpgradeCard({ onPick, busy, disabled }: { onPick: (t: ProTier) => void; busy: boolean; disabled: boolean }) {
  const [i, setI] = useState(0);
  const id = useId();
  const t = PRO_TIERS[i];
  return (
    <section className="card" style={{ maxWidth: 560 }}>
      <div className="card-head">
        <h2>Upgrade to Pro</h2>
      </div>
      <div className="card-body stack">
        <div className="field">
          <label htmlFor={id}>
            {usd(t.priceCents)} a month for {fmtNum(t.includedCredits)} credits
          </label>
          <input
            id={id}
            type="range"
            className="range"
            min={0}
            max={PRO_TIERS.length - 1}
            value={i}
            onChange={(e) => setI(Number(e.target.value))}
            aria-valuetext={`${usd(t.priceCents)} a month for ${fmtNum(t.includedCredits)} credits`}
          />
          <span className="help">
            {tierRatePer1k(t)} per 1,000 credits on this plan
            {tierBonusPercent(t) > 0 ? `, including ${tierBonusPercent(t)}% bonus credits` : ""}. Past your credits, extra usage
            is $2 per 1,000 and is billed next month, up to a cap you set.
          </span>
        </div>
      </div>
      <div className="card-foot">
        <button type="button" className="btn btn-primary" disabled={busy || disabled} onClick={() => onPick(t)}>
          {busy ? "Opening checkout…" : `Continue with ${usd(t.priceCents)}/mo`}
        </button>
        {disabled && <span className="note">Billing isn't available right now.</span>}
      </div>
    </section>
  );
}

function ChangeTier({ b, onChanged, onDone }: { b: Json; onChanged: (next: Json) => void; onDone: () => Promise<void> }) {
  const current = Math.max(0, PRO_TIERS.findIndex((t) => t.id === b.tier?.id));
  const [i, setI] = useState(current);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const id = useId();
  const t = PRO_TIERS[i];
  const up = i > current;

  const apply = async () => {
    setSaving(true);
    setMsg(null);
    const { data } = await api("/v1/billing/change-tier", { method: "POST", body: { tier: t.id } });
    setSaving(false);
    if (data.success) {
      onChanged(data);
      posthog.capture("subscription_tier_changed", { subscription_tier: t.id });
      await onDone();
      setMsg(`You're now on ${usd(t.priceCents)}/mo.`);
    } else setMsg(data.error || "Couldn't change plan.");
  };

  return (
    <div className="field">
      <label htmlFor={id}>
        {usd(t.priceCents)} a month for {fmtNum(t.includedCredits)} credits
      </label>
      <input
        id={id}
        type="range"
        className="range"
        min={0}
        max={PRO_TIERS.length - 1}
        value={i}
        onChange={(e) => setI(Number(e.target.value))}
        aria-valuetext={`${usd(t.priceCents)} a month for ${fmtNum(t.includedCredits)} credits`}
      />
      {i !== current && (
        <span className="help">
          {up
            ? "You'll be charged the prorated difference now, and your credit limit goes up right away."
            : "You'll get a prorated credit on your next bill, and your credit limit goes down right away."}
        </span>
      )}
      <div>
        <button type="button" className="btn btn-primary" disabled={saving || i === current} onClick={apply}>
          {saving ? "Changing…" : i === current ? "Current plan" : `Switch to ${usd(t.priceCents)}/mo`}
        </button>
        {msg && <span className="note"> {msg}</span>}
      </div>
    </div>
  );
}

function CapForm({ b, onSaved }: { b: Json; onSaved: (next: Json) => void }) {
  const [mode, setMode] = useState<"default" | "custom" | "off">(
    b.overageCapSetting === null ? "default" : b.overageCapSetting === 0 ? "off" : "custom"
  );
  const [value, setValue] = useState(String(b.overageCapSetting ?? b.overageCap ?? ""));
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const id = useId();

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    const cap = mode === "default" ? null : mode === "off" ? 0 : Number(value);
    const { data } = await api("/v1/billing/overage-cap", { method: "POST", body: { cap } });
    setSaving(false);
    if (data.success) {
      onSaved(data);
      posthog.capture("overage_cap_saved", { cap_mode: mode });
      setMsg("Saved.");
    } else setMsg(data.error || "Couldn't save.");
  };

  return (
    <form className="card" onSubmit={save}>
      <div className="card-head">
        <h2>Extra usage cap</h2>
      </div>
      <div className="card-body stack">
        <div className="field">
          <label htmlFor={`${id}-mode`}>When included credits run out</label>
          <select id={`${id}-mode`} className="select" value={mode} onChange={(e) => setMode(e.target.value as typeof mode)}>
            <option value="default">Keep going, up to {fmtNum((b.tier?.includedCredits ?? 0) * 2)} extra credits</option>
            <option value="custom">Keep going, up to a cap I choose</option>
            <option value="off">Stop requests</option>
          </select>
        </div>
        {mode === "custom" && (
          <div className="field">
            <label htmlFor={`${id}-cap`}>Cap in extra credits</label>
            <input id={`${id}-cap`} className="input" type="number" min={1} step={1000} value={value} onChange={(e) => setValue(e.target.value)} />
            <span className="help">{Number(value) > 0 ? `Up to ${usd(Number(value) * 0.2)} a month.` : "Enter a number of credits."}</span>
          </div>
        )}
      </div>
      <div className="card-foot">
        <button type="submit" className="btn" disabled={saving || (mode === "custom" && !(Number(value) > 0))}>
          {saving ? "Saving…" : "Save"}
        </button>
        {msg && <span className="note">{msg}</span>}
      </div>
    </form>
  );
}
