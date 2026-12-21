import React, { useRef, useState } from "react";
import { motion } from "framer-motion";
import { ImagePlus, Loader2, Plus, RefreshCw, Sparkles, Trash2, Type, X } from "lucide-react";
import { DEFAULT_CATEGORIES, type CreateEventFormData, type FieldErrors } from "../types";
import { DESCRIPTION_MAX, TITLE_MAX } from "../lib/validation";
import { ACCEPTED_FLYER_TYPES, prepareFlyer } from "../lib/flyer";
import { Field, FieldError, Section, TextInput, inputClass, stepMotion } from "./FormKit";

interface Props {
  form: CreateEventFormData;
  update: (fields: Partial<CreateEventFormData>) => void;
  errors: FieldErrors;
}

export const DetailsStep: React.FC<Props> = ({ form, update, errors }) => {
  const [customOpen, setCustomOpen] = useState(false);
  const [customValue, setCustomValue] = useState("");
  const categories: string[] = [...DEFAULT_CATEGORIES];
  if (form.eventType && !categories.includes(form.eventType)) categories.push(form.eventType);

  const addCustom = () => {
    const v = customValue.trim().slice(0, 30);
    if (!v) return;
    update({ eventType: v });
    setCustomValue("");
    setCustomOpen(false);
  };

  return (
    <motion.div {...stepMotion} className="space-y-5">
      <Section title="Basics" description="What attendees see first when they find your event." icon={<Type className="h-4 w-4" />}>
        <Field label="Event name" required error={errors.title} counter={`${form.title.length}/${TITLE_MAX}`} htmlFor="ev-title">
          <TextInput
            id="ev-title"
            value={form.title}
            maxLength={TITLE_MAX}
            onChange={(e) => update({ title: e.target.value })}
            placeholder="e.g. Afro House Rooftop Sessions"
            error={errors.title}
            className="text-base font-medium"
          />
        </Field>

        <Field label="Category" required error={errors.eventType}>
          <div className="flex flex-wrap gap-2">
            {categories.map((c) => {
              const active = form.eventType === c;
              return (
                <button
                  key={c}
                  type="button"
                  aria-pressed={active}
                  onClick={() => update({ eventType: c })}
                  className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                    active
                      ? "border-transparent bg-brand-red text-white shadow-[0_0_18px_rgba(232,32,42,0.35)]"
                      : "border-neutral-800 bg-neutral-950/60 text-neutral-300 hover:border-neutral-600 hover:text-white"
                  }`}
                >
                  {c}
                </button>
              );
            })}
            {customOpen ? (
              <span className="inline-flex items-center gap-1.5">
                <input
                  autoFocus
                  value={customValue}
                  maxLength={30}
                  onChange={(e) => setCustomValue(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addCustom();
                    }
                    if (e.key === "Escape") setCustomOpen(false);
                  }}
                  placeholder="Your category"
                  className="w-36 rounded-full border border-neutral-700 bg-neutral-950 px-3.5 py-1.5 text-xs text-white outline-none focus:border-neutral-400"
                />
                <button type="button" onClick={addCustom} className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-black cursor-pointer">
                  Add
                </button>
                <button type="button" aria-label="Cancel" onClick={() => setCustomOpen(false)} className="p-1 text-neutral-500 hover:text-white cursor-pointer">
                  <X className="h-3.5 w-3.5" />
                </button>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setCustomOpen(true)}
                className="inline-flex items-center gap-1 rounded-full border border-dashed border-neutral-700 px-3.5 py-1.5 text-xs font-medium text-neutral-400 hover:border-neutral-500 hover:text-white cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> Other
              </button>
            )}
          </div>
        </Field>

        <Field
          label="Description"
          optional
          error={errors.description}
          counter={`${form.description.length}/${DESCRIPTION_MAX}`}
          hint="Line breaks are kept. Cover the lineup, dress code, age limits and anything guests should bring."
          htmlFor="ev-desc"
        >
          <textarea
            id="ev-desc"
            rows={6}
            maxLength={DESCRIPTION_MAX}
            value={form.description}
            onChange={(e) => update({ description: e.target.value })}
            placeholder="Tell people what makes this night worth showing up for…"
            className={inputClass(errors.description, "resize-y min-h-[140px] leading-relaxed")}
          />
        </Field>
      </Section>

      <FlyerSection flyerUrl={form.flyerUrl} onChange={(flyerUrl) => update({ flyerUrl })} />
    </motion.div>
  );
};

const FlyerSection: React.FC<{ flyerUrl: string | null; onChange: (v: string | null) => void }> = ({ flyerUrl, onChange }) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const handleFile = async (file?: File | null) => {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const { dataUrl } = await prepareFlyer(file);
      onChange(dataUrl);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't use that image.");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <Section
      title="Flyer"
      description="Shown on your event page, in search and on tickets. Portrait (4:5) or square works best."
      icon={<Sparkles className="h-4 w-4" />}
    >
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED_FLYER_TYPES.join(",")}
        className="hidden"
        onChange={(e) => void handleFile(e.target.files?.[0])}
      />

      {flyerUrl ? (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
          <div className="relative aspect-[4/5] w-full max-w-[220px] overflow-hidden rounded-xl border border-neutral-800 bg-neutral-950">
            <img src={flyerUrl} alt="Event flyer" className="h-full w-full object-cover" />
            {busy && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/60">
                <Loader2 className="h-6 w-6 animate-spin text-white" />
              </div>
            )}
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-700 px-3 py-2 text-xs font-medium text-neutral-200 hover:border-neutral-500 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Replace
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => onChange(null)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-800 px-3 py-2 text-xs font-medium text-neutral-400 hover:border-rose-500/50 hover:text-rose-300 disabled:opacity-50 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" /> Remove
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            void handleFile(e.dataTransfer.files?.[0]);
          }}
          className={`flex w-full flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors cursor-pointer ${
            dragging ? "border-white/60 bg-white/[0.04]" : "border-neutral-800 bg-neutral-950/40 hover:border-neutral-600"
          }`}
        >
          {busy ? (
            <Loader2 className="h-8 w-8 animate-spin text-neutral-300" />
          ) : (
            <span className="flex h-12 w-12 items-center justify-center rounded-full border border-neutral-800 bg-neutral-900 text-neutral-300">
              <ImagePlus className="h-5 w-5" />
            </span>
          )}
          <span className="mt-3 text-sm font-medium text-white">{busy ? "Optimising image…" : "Drag a flyer here or click to upload"}</span>
          <span className="mt-1 text-xs text-neutral-500">JPEG, PNG or WebP, up to 15 MB. We resize it for fast loading.</span>
        </button>
      )}
      <FieldError message={error ?? undefined} />
    </Section>
  );
};

export default DetailsStep;
