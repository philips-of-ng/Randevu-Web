import React, { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { SOCIAL_KEYS, SOCIAL_META, normalizeSocial, safeSocials, socialDisplay, type SocialKey, type Socials } from "@/lib/socials";
import { SocialIcon } from "@/components/ui/SocialLinks";

/**
 * Add, change or remove social links. Saves only the networks that changed;
 * a cleared field is sent as null so the API removes it.
 */
export const SocialLinksEditor: React.FC<{
  value: unknown;
  onSave: (changes: Socials) => Promise<void>;
}> =({ value, onSave }) => {
  const current = Object.fromEntries(safeSocials(value).map(({ key, url }) => [key, url])) as Partial<Record<SocialKey, string>>;
  const toInput = (key: SocialKey) => (current[key] ? (key === "website" ? current[key]! : socialDisplay(key, current[key]!)) : "");

  const [draft, setDraft] = useState<Record<SocialKey, string>>(() =>
    Object.fromEntries(SOCIAL_KEYS.map((k) => [k, toInput(k)])) as Record<SocialKey, string>,
  );
  const [errors, setErrors] = useState<Partial<Record<SocialKey, string>>>({});
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const serialized = JSON.stringify(value ?? null);
  useEffect(() => {
    setDraft(Object.fromEntries(SOCIAL_KEYS.map((k) => [k, toInput(k)])) as Record<SocialKey, string>);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serialized]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: Partial<Record<SocialKey, string>> = {};
    const changes: Socials = {};
    for (const key of SOCIAL_KEYS) {
      try {
        const normalized = normalizeSocial(key, draft[key]);
        if ((normalized || null) !== (current[key] || null)) changes[key] = normalized;
      } catch (err) {
        nextErrors[key] = err instanceof Error ? err.message : "Check this link.";
      }
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    if (!Object.keys(changes).length) {
      setSaved(true);
      setTimeout(() => setSaved(false), 1800);
      return;
    }
    try {
      setSaving(true);
      setFormError(null);
      await onSave(changes);
      setSaved(true);
      setTimeout(() => setSaved(false), 1800);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Your links didn't save. Try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-3">
      <div className="grid gap-px border border-white/10 bg-white/10 sm:grid-cols-2">
        {SOCIAL_KEYS.map((key) => (
          <label key={key} className="flex flex-col gap-1.5 bg-[#0f0f10] p-4">
            <span className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-500">
              <SocialIcon network={key} className="h-3.5 w-3.5 text-neutral-300" />
              {SOCIAL_META[key].label}
            </span>
            <input
              value={draft[key]}
              onChange={(e) => {
                setDraft((d) => ({ ...d, [key]: e.target.value }));
                if (errors[key]) setErrors((x) => ({ ...x, [key]: undefined }));
              }}
              placeholder={SOCIAL_META[key].placeholder}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              inputMode="url"
              maxLength={200}
              aria-invalid={Boolean(errors[key])}
              className={`w-full border bg-white/[0.04] px-3 py-2 text-[14px] text-white outline-none placeholder:text-neutral-600 focus:border-white ${
                errors[key] ? "border-[#E8202A]" : "border-white/15"
              }`}
            />
            {errors[key] && <span className="text-[12px] text-[#ff4d55]">{errors[key]}</span>}
          </label>
        ))}
      </div>
      <p className="text-[12px] text-neutral-500">Type a username or paste a link. Clear a box to remove that link.</p>
      {formError && (
        <p role="alert" className="text-[13px] text-[#ff4d55]">
          {formError}
        </p>
      )}
      <button
        type="submit"
        disabled={saving}
        className="inline-flex cursor-pointer items-center gap-2 bg-white px-4 py-2.5 text-[13px] font-bold text-black transition hover:bg-[#E8202A] hover:text-white disabled:opacity-50"
      >
        {saved ? <Check className="h-4 w-4" /> : null}
        {saving ? "Saving…" : saved ? "Saved" : "Save links"}
      </button>
    </form>
  );
};

export default SocialLinksEditor;
