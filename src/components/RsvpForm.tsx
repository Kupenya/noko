"use client";
import { useEffect, useState } from "react";

export default function RsvpForm({ initialCode }: { initialCode?: string }) {
  // One RSVP is one person; on a shared invitation each guest registers in turn.
  const blank = { name: "", email: "", attending: true, dietary: "", message: "" };
  const [f, setF] = useState<any>(blank);
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [err, setErr] = useState("");
  const [code, setCode] = useState("");
  const [personal, setPersonal] = useState(true);
  const [invitationName, setInvitationName] = useState("");
  const [validated, setValidated] = useState(false);
  const [checking, setChecking] = useState(false);
  const set = (k: string, v: any) => setF({ ...f, [k]: v });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!validated) {
      setErr("Enter and validate your invitation code first.");
      return;
    }
    setState("sending");
    setErr("");
    const r = await fetch("/api/rsvp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...f, code }),
    });
    if (r.ok) setState("done");
    else {
      setErr(
        (await r.json()).error || "Something went wrong. Please try again.",
      );
      setState("idle");
    }
  }

  useEffect(() => {
    const urlCode =
      new URLSearchParams(window.location.search).get("code") ||
      new URLSearchParams(window.location.hash.replace(/^#[^?]*\??/, "")).get(
        "code",
      );
    // Invited guests arrive via /i/CODE; the server passes their code in.
    const startCode = urlCode || initialCode;
    if (startCode) {
      setCode(startCode.toUpperCase());
      validate(startCode.toUpperCase());
    }
  }, []);

  async function validate(invitationCode = code) {
    setChecking(true);
    setErr("");
    const r = await fetch("/api/invitations/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: invitationCode }),
    });
    const body = await r.json();
    setChecking(false);
    if (!r.ok) {
      setValidated(false);
      setCode("");
      setErr(body.error || "This invitation could not be validated.");
      return;
    }
    setValidated(true);
    try {
      localStorage.setItem("invite-code", invitationCode.toUpperCase());
    } catch {}
    setInvitationName(body.householdName || "");
    setPersonal(!!body.personal);
    setF((current: any) => ({
      ...current,
      // A shared code (e.g. from a parent) shouldn't prefill the sharer's name as the guest's.
      name: current.name || (body.personal ? body.householdName || "" : ""),
    }));
  }

  if (state === "done")
    return (
      <div className="max-w-2xl mx-auto bg-paper border border-primary/10 p-10 md:p-14 text-center shadow-[0_20px_60px_rgb(var(--c-primary)/.08)]">
        <div className="w-14 h-14 mx-auto rounded-full border border-accent-light flex items-center justify-center text-primary text-2xl">
          ✓
        </div>
        <p className="mt-6 text-[10px] uppercase tracking-[0.28em] text-accent-dark">
          Response received
        </p>
        <h3 className="mt-3 font-display text-4xl text-primary">
          Thank you, {f.name}
        </h3>
        <p className="mt-4 text-sm text-muted">
          We have recorded your response and sent a confirmation to {f.email}.
        </p>
        {!personal && (
          <div className="mt-8 pt-8 border-t border-primary/10">
            <p className="text-sm text-muted">
              Registering for others on this invitation? Each guest needs their own name and email, so they get their own entry pass.
            </p>
            <button
              type="button"
              className="btn mt-5"
              onClick={() => {
                setF(blank);
                setErr("");
                setState("idle");
                validate(code);
              }}
            >
              Register another guest
            </button>
          </div>
        )}
      </div>
    );

  return (
    <form
      onSubmit={submit}
      className="max-w-3xl mx-auto bg-paper border border-primary/10 p-6 md:p-10 shadow-[0_20px_60px_rgb(var(--c-primary)/.07)]"
    >
      {!validated && (
        <div className="mb-7 bg-soft border border-primary/10 p-5 rounded-[4px]">
          <p className="text-[10px] uppercase tracking-[0.16em] text-muted">
            Private RSVP
          </p>
          <p className="mt-2 font-display text-2xl text-primary">
            Enter your invitation code
          </p>
          <div className="mt-4 flex flex-col sm:flex-row gap-3">
            <input
              className="inp !mt-0 uppercase tracking-[0.18em]"
              placeholder="ABCD-1234"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
            />
            <button
              type="button"
              className="btn !min-h-[48px] sm:min-w-36"
              disabled={checking}
              onClick={() => validate()}
            >
              {checking ? "Checking…" : "Validate"}
            </button>
          </div>
          {invitationName && (
            <p className="mt-3 text-sm text-muted">
              Invitation {personal ? "for" : "from"} {invitationName}
            </p>
          )}
        </div>
      )}
      {validated && (
        <div className="mb-7 flex items-center justify-between gap-3 bg-soft border border-primary/10 p-4 rounded-[4px]">
          <div>
            <p className="text-[10px] uppercase tracking-[0.16em] text-muted">
              {personal ? "Invitation for" : "Invitation from"}
            </p>
            <p className="mt-1 font-display text-xl text-primary">
              {invitationName}
            </p>
          </div>
          <button
            type="button"
            className="text-xs text-muted underline"
            onClick={() => {
              setValidated(false);
              setCode("");
              setInvitationName("");
            }}
          >
            Change code
          </button>
        </div>
      )}
      <div className="grid md:grid-cols-2 gap-5">
        <label>
          <span className="text-[10px] uppercase tracking-[0.16em] text-muted">
            Full name
          </span>
          <input
            className="inp mt-2"
            placeholder="Your name"
            required
            value={f.name}
            onChange={(e) => set("name", e.target.value)}
          />
        </label>
        <label>
          <span className="text-[10px] uppercase tracking-[0.16em] text-muted">
            Email address
          </span>
          <input
            className="inp mt-2"
            type="email"
            placeholder="you@example.com"
            required
            value={f.email}
            onChange={(e) => set("email", e.target.value)}
          />
        </label>
      </div>

      <div className="mt-7">
        <p className="text-[10px] uppercase tracking-[0.16em] text-muted mb-3">
          Will you join us?
        </p>
        <div className="grid sm:grid-cols-2 gap-3">
          {[true, false].map((v) => (
            <button
              type="button"
              key={String(v)}
              onClick={() => set("attending", v)}
              className={`py-4 px-5 rounded-[3px] border text-sm transition-all ${
                f.attending === v
                  ? "bg-primary text-white border-primary shadow-lg"
                  : "bg-cream text-muted border-primary/10 hover:border-primary/30"
              }`}
            >
              {v ? "Joyfully accept" : "Regretfully decline"}
            </button>
          ))}
        </div>
      </div>

      {f.attending && (
        <div className="mt-7">
          <label className="block">
            <span className="text-[10px] uppercase tracking-[0.16em] text-muted">
              Dietary notes
            </span>
            <input
              className="inp mt-2"
              placeholder="Allergies or preferences"
              value={f.dietary}
              onChange={(e) => set("dietary", e.target.value)}
            />
          </label>
        </div>
      )}

      <label className="block mt-7">
        <span className="text-[10px] uppercase tracking-[0.16em] text-muted">
          A note for the couple
        </span>
        <textarea
          className="inp mt-2"
          rows={4}
          placeholder="Share your wishes…"
          value={f.message}
          onChange={(e) => set("message", e.target.value)}
        />
      </label>
      {err && <p className="text-red-700 text-sm mt-4">{err}</p>}
      <button className="btn w-full mt-7" disabled={state === "sending"}>
        {state === "sending" ? "Sending your response…" : "Send RSVP"}
      </button>
    </form>
  );
}
