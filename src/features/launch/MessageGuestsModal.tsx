import React, { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, CheckCircle2, Loader2, Mail, MessageSquare, Send, Users } from "lucide-react";
import { Modal, FormError, fieldInput, fieldLabel, primaryButton, ghostButton } from "@/components/ui/Modal";
import { getAudienceSize, listBroadcasts, sendBroadcast, type Audience, type Broadcast } from "./api";

const AUDIENCES: Record<Audience, { label: string; hint: string }> = {
  guests: { label: "Everyone with a ticket", hint: "All current ticket holders" },
  checked_in: { label: "Checked in", hint: "People who've arrived" },
  not_checked_in: { label: "Not here yet", hint: "Ticket holders who haven't arrived" },
  followers: { label: "Your followers", hint: "People who follow you on Randevu" },
};

const ago = (iso: string) => {
  const d = new Date(iso);
  const mins = Math.round((Date.now() - d.getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} h ago`;
  return d.toLocaleDateString(undefined, { day: "numeric", month: "short" });
};

const Toggle: React.FC<{ on: boolean; disabled?: boolean; onChange: (v: boolean) => void; icon: React.ReactNode; label: string; sub: string }> = ({
  on,
  disabled,
  onChange,
  icon,
  label,
  sub,
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={on}
    disabled={disabled}
    onClick={() => onChange(!on)}
    className={`flex w-full cursor-pointer items-center gap-3 border p-3 text-left transition disabled:cursor-not-allowed disabled:opacity-40 ${
      on ? "border-white/40 bg-white/[0.05]" : "border-white/10 hover:border-white/25"
    }`}
  >
    <span className="text-neutral-300">{icon}</span>
    <span className="min-w-0 flex-1">
      <span className="block text-[13px] font-semibold text-white">{label}</span>
      <span className="block truncate text-[12px] text-neutral-500">{sub}</span>
    </span>
    <span className={`relative h-5 w-9 shrink-0 rounded-full transition ${on ? "bg-[#E8202A]" : "bg-white/15"}`}>
      <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all ${on ? "left-[18px]" : "left-0.5"}`} />
    </span>
  </button>
);

/**
 * Sends one message to an event's guests (or to the host's followers). Everyone gets it in
 * their Randevu inbox and as a phone notification; email and text are optional.
 */
export const MessageGuestsModal: React.FC<{
  open: boolean;
  onClose: () => void;
  eventId?: string;
  eventTitle?: string;
  followers?: boolean;
}> = ({ open, onClose, eventId, eventTitle, followers }) => {
  const options: Audience[] = followers ? ["followers"] : ["guests", "not_checked_in", "checked_in"];
  const [audience, setAudience] = useState<Audience>(options[0]);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [email, setEmail] = useState(true);
  const [sms, setSms] = useState(false);
  const [step, setStep] = useState<"write" | "confirm" | "sent">("write");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState(0);
  const queryClient = useQueryClient();

  useEffect(() => {
    if (open) {
      setStep("write");
      setError(null);
      setAudience(followers ? "followers" : "guests");
    }
  }, [open, followers]);

  const size = useQuery({
    queryKey: ["broadcast-audience", audience, eventId],
    queryFn: () => getAudienceSize(audience, followers ? undefined : eventId),
    enabled: open,
    staleTime: 20_000,
  });
  const history = useQuery({
    queryKey: ["broadcasts", followers ? "followers" : eventId],
    queryFn: () => listBroadcasts(followers ? undefined : eventId),
    enabled: open,
  });
  const past: Broadcast[] = (history.data || []).filter((b) => (followers ? b.audience === "followers" : true));

  const recipients = size.data?.recipients ?? 0;
  const smsReach = size.data?.sms ?? 0;
  const smsUsable = Boolean(size.data?.smsAvailable) && smsReach > 0;
  useEffect(() => {
    if (!smsUsable) setSms(false);
  }, [smsUsable]);

  const subjectOk = subject.trim().length >= 3;
  const bodyOk = body.trim().length >= 5;
  const canContinue = subjectOk && bodyOk && recipients > 0 && !size.isLoading;

  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await sendBroadcast({
        audience,
        eventId: followers ? undefined : eventId,
        subject: subject.trim(),
        body: body.trim(),
        email,
        sms: sms && smsUsable,
      });
      setSentTo(res.recipients);
      setStep("sent");
      setSubject("");
      setBody("");
      setSms(false);
      queryClient.invalidateQueries({ queryKey: ["broadcasts"] });
    } catch (err) {
      setError((err as Error)?.message || "We couldn't send this message. Please try again.");
      setStep("write");
    } finally {
      setBusy(false);
    }
  };

  const channelsLabel = ["Randevu inbox", "phone notification", ...(email ? ["email"] : []), ...(sms && smsUsable ? ["text"] : [])].join(", ");

  return (
    <Modal
      open={open}
      onClose={onClose}
      busy={busy}
      wide
      title={step === "sent" ? "Message sent" : followers ? "Message your followers" : "Message guests"}
      subtitle={step === "sent" ? undefined : followers ? "Tell the people who follow you about what's coming up." : eventTitle}
    >
      {step === "sent" ? (
        <div className="mt-6">
          <div className="flex items-start gap-3 border border-emerald-400/25 bg-emerald-400/[0.06] p-4">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
            <p className="text-[14px] leading-relaxed text-neutral-200">
              Your message is on its way to {sentTo.toLocaleString()} {sentTo === 1 ? "person" : "people"}. Emails and texts can take a few
              minutes to arrive.
            </p>
          </div>
          <div className="mt-6 grid grid-cols-2 gap-3">
            <button type="button" onClick={() => setStep("write")} className={ghostButton}>
              Write another
            </button>
            <button type="button" onClick={onClose} className={primaryButton}>
              Done
            </button>
          </div>
        </div>
      ) : step === "confirm" ? (
        <div className="mt-6">
          <div className="border border-white/10 p-4">
            <p className={fieldLabel}>To</p>
            <p className="mt-1 text-[14px] text-white">
              {AUDIENCES[audience].label} · {recipients.toLocaleString()} {recipients === 1 ? "person" : "people"}
            </p>
            <p className={`${fieldLabel} mt-4`}>By</p>
            <p className="mt-1 text-[14px] text-white first-letter:uppercase">{channelsLabel}</p>
            <p className={`${fieldLabel} mt-4`}>Message</p>
            <p className="mt-1 text-[14px] font-semibold text-white">{subject.trim()}</p>
            <p className="mt-1 whitespace-pre-wrap text-[14px] leading-relaxed text-neutral-300">{body.trim()}</p>
          </div>
          <p className="mt-4 text-[13px] text-neutral-400">Messages can't be unsent once they go out.</p>
          <FormError text={error} />
          <div className="mt-6 grid grid-cols-2 gap-3">
            <button type="button" disabled={busy} onClick={() => setStep("write")} className={ghostButton}>
              Back
            </button>
            <button type="button" disabled={busy} onClick={send} className={primaryButton}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Send to {recipients.toLocaleString()}
            </button>
          </div>
        </div>
      ) : (
        <form
          className="mt-6"
          onSubmit={(e) => {
            e.preventDefault();
            if (canContinue) setStep("confirm");
          }}
        >
          {options.length > 1 && (
            <div role="radiogroup" aria-label="Who gets this" className="grid gap-2 sm:grid-cols-3">
              {options.map((a) => (
                <button
                  key={a}
                  type="button"
                  role="radio"
                  aria-checked={audience === a}
                  onClick={() => setAudience(a)}
                  className={`cursor-pointer border p-3 text-left transition ${
                    audience === a ? "border-white bg-white text-black" : "border-white/10 text-white hover:border-white/30"
                  }`}
                >
                  <span className="block text-[13px] font-bold">{AUDIENCES[a].label}</span>
                  <span className={`block text-[12px] ${audience === a ? "text-black/60" : "text-neutral-500"}`}>{AUDIENCES[a].hint}</span>
                </button>
              ))}
            </div>
          )}
          <p className="mt-3 flex items-center gap-2 text-[13px] text-neutral-400">
            <Users className="h-4 w-4" />
            {size.isLoading ? (
              "Counting…"
            ) : size.isError ? (
              <span className="text-[#ff4d55]">{(size.error as Error)?.message || "Couldn't count recipients"}</span>
            ) : recipients === 0 ? (
              followers ? "You don't have any followers yet." : "Nobody in this group yet."
            ) : (
              <>
                <span className="font-semibold text-white">{recipients.toLocaleString()}</span> {recipients === 1 ? "person" : "people"} will get
                this
              </>
            )}
          </p>

          <label className="mt-5 block">
            <span className={fieldLabel}>Subject</span>
            <input
              value={subject}
              maxLength={120}
              onChange={(e) => setSubject(e.target.value)}
              placeholder={followers ? "New event this Saturday" : "Doors open at 7 PM"}
              className={`${fieldInput} mt-2`}
            />
          </label>
          <label className="mt-4 block">
            <span className={fieldLabel}>Message</span>
            <textarea
              value={body}
              maxLength={2000}
              rows={5}
              onChange={(e) => setBody(e.target.value)}
              placeholder={followers ? "Tickets are live now..." : "Parking is at the back. Bring your ticket on your phone."}
              className={`${fieldInput} mt-2 resize-y`}
            />
            <span className="mt-1 block text-right text-[11px] text-neutral-600">{body.length}/2000</span>
          </label>

          <div className="mt-2 grid gap-2 sm:grid-cols-3">
            <div className="flex items-center gap-3 border border-white/10 p-3 opacity-80">
              <Bell className="h-4 w-4 text-neutral-300" />
              <span className="min-w-0">
                <span className="block text-[13px] font-semibold text-white">Inbox and push</span>
                <span className="block text-[12px] text-neutral-500">Always included</span>
              </span>
            </div>
            <Toggle
              on={email}
              onChange={setEmail}
              disabled={size.data ? !size.data.emailAvailable : false}
              icon={<Mail className="h-4 w-4" />}
              label="Email"
              sub={size.data ? `${size.data.email.toLocaleString()} can get email` : "Also send by email"}
            />
            {!followers && (
              <Toggle
                on={sms}
                onChange={setSms}
                disabled={!smsUsable}
                icon={<MessageSquare className="h-4 w-4" />}
                label="Text message"
                sub={size.data ? (size.data.smsAvailable ? `${smsReach.toLocaleString()} opted in to texts` : "Texts aren't set up") : "For urgent news"}
              />
            )}
          </div>
          {sms && <p className="mt-2 text-[12px] text-neutral-500">Texts are kept short: long messages are cut and link to the event page.</p>}

          <FormError text={error} />
          <button type="submit" disabled={!canContinue} className={`${primaryButton} mt-6 w-full`}>
            Review message
          </button>

          {past.length > 0 && (
            <div className="mt-8 border-t border-white/10 pt-5">
              <p className={fieldLabel}>Sent before</p>
              <ul className="mt-3 space-y-3">
                {past.slice(0, 5).map((b) => (
                  <li key={b.id} className="border border-white/5 p-3">
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="truncate text-[13px] font-semibold text-white">{b.subject}</p>
                      <p className="shrink-0 text-[11px] text-neutral-500">{ago(b.createdAt)}</p>
                    </div>
                    <p className="mt-1 line-clamp-2 text-[12px] text-neutral-400">{b.body}</p>
                    <p className="mt-1.5 text-[11px] text-neutral-600">
                      {AUDIENCES[b.audience]?.label || b.audience} · {b.recipients} {b.recipients === 1 ? "person" : "people"}
                      {b.emailed ? ` · ${b.emailed} emailed` : ""}
                      {b.texted ? ` · ${b.texted} texted` : ""}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </form>
      )}
    </Modal>
  );
};

export default MessageGuestsModal;
