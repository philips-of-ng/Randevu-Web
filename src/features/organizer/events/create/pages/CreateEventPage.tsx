import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, ArrowLeft, ArrowRight, Check, CloudOff, Eye, History, Loader2, ShieldAlert, X } from "lucide-react";

import type { CreateEventFormData, FieldErrors, StepId } from "../types";
import { DetailsStep } from "../components/DetailsStep";
import { ScheduleStep } from "../components/ScheduleStep";
import { TicketsStep } from "../components/TicketsStep";
import { DoorStaffStep } from "../components/DoorStaffStep";
import { ReviewStep } from "../components/ReviewStep";
import { EventPreview } from "../components/EventPreview";
import { clearDraft, emptyForm, isFormDirty, loadDraft, saveDraft } from "../lib/draft";
import { validateStep } from "../lib/validation";
import { saveDoorStaff, type RevealedPin } from "@/features/organizer/door-staff/doorStaffApi";
import { apiClient } from "@/lib/api-client";
import { formatEventPayload } from "../../utils/formatPayload";
import { useAuth } from "@/context/AuthContext";

const STEPS: { id: StepId; label: string; caption: string }[] = [
  { id: "details", label: "Details", caption: "Name, category, flyer" },
  { id: "schedule", label: "Date & venue", caption: "When and where" },
  { id: "tickets", label: "Tickets & sales", caption: "Prices and sale dates" },
  { id: "team", label: "Door staff", caption: "Optional" },
  { id: "review", label: "Review & publish", caption: "Check and go live" },
];
const VALIDATED_STEPS: StepId[] = ["details", "schedule", "tickets"];

export const CreateEventPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const userId = user?.id ? String(user.id) : undefined;
  const stripeReady = !!user?.stripeAdded;
  const isVerified = user?.isVerified === "verified" || user?.isVerified === true;

  const [restored] = useState(() => loadDraft(userId));
  const [form, setForm] = useState<CreateEventFormData>(() => restored?.form ?? emptyForm());
  const [showRestored, setShowRestored] = useState(() => !!restored && isFormDirty(restored.form));
  const [step, setStep] = useState<StepId>("details");
  const [attempted, setAttempted] = useState<Set<StepId>>(new Set());
  const [visited, setVisited] = useState<Set<StepId>>(new Set(["details"]));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<{ at: number; partial: boolean } | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const topRef = useRef<HTMLDivElement>(null);
  const publishedRef = useRef(false);

  const update = useCallback((fields: Partial<CreateEventFormData>) => {
    setForm((prev) => ({ ...prev, ...fields }));
    setSubmitError(null);
  }, []);

  // Autosave the draft (debounced). Door PINs are never written to storage.
  useEffect(() => {
    if (publishedRef.current || !isFormDirty(form)) return;
    const t = window.setTimeout(() => {
      const ok = saveDraft(userId, form);
      setSaveState({ at: Date.now(), partial: !ok });
    }, 700);
    return () => window.clearTimeout(t);
  }, [form, userId]);

  // Warn before closing the tab with unpublished work (the draft is saved, but PINs aren't).
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (publishedRef.current || !isFormDirty(form) || form.collaborators.length === 0) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [form]);

  const allErrors = useMemo(() => {
    const out = {} as Record<StepId, FieldErrors>;
    for (const s of STEPS) out[s.id] = s.id === "review" ? {} : validateStep(s.id, form, { stripeReady });
    return out;
  }, [form, stripeReady]);

  const issuesByStep = useMemo(() => {
    const out: Partial<Record<StepId, number>> = {};
    for (const s of VALIDATED_STEPS) {
      const n = Object.keys(allErrors[s]).length;
      if (n) out[s] = n;
    }
    return out;
  }, [allErrors]);

  // Errors only show once the organizer has tried to move past a step.
  const visibleErrors: FieldErrors = step === "review" ? {} : attempted.has(step) ? allErrors[step] : {};
  const stepIndex = STEPS.findIndex((s) => s.id === step);

  const goTo = (next: StepId) => {
    setStep(next);
    setVisited((v) => new Set(v).add(next));
    setSubmitError(null);
    topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleContinue = () => {
    setAttempted((a) => new Set(a).add(step));
    if (Object.keys(allErrors[step]).length > 0) {
      window.setTimeout(() => {
        document.querySelector<HTMLElement>("[aria-invalid='true'], [role='alert']")?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 50);
      return;
    }
    goTo(STEPS[stepIndex + 1].id);
  };

  const handleBack = () => {
    if (stepIndex === 0) navigate("/organizer/events");
    else goTo(STEPS[stepIndex - 1].id);
  };

  const discardDraft = () => {
    clearDraft(userId);
    setForm(emptyForm());
    setAttempted(new Set());
    setVisited(new Set(["details"]));
    setShowRestored(false);
    setSaveState(null);
    goTo("details");
  };

  const handlePublish = async () => {
    setAttempted(new Set(VALIDATED_STEPS));
    const firstBad = VALIDATED_STEPS.find((s) => issuesByStep[s]);
    if (firstBad) {
      goTo(firstBad);
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const payload = formatEventPayload(form);
      const response = await apiClient.post("/events", payload);
      const createdId: string | undefined = response.data?.data?.id || response.data?.event?.id || response.data?.id;

      publishedRef.current = true;
      clearDraft(userId);

      const scanners = form.collaborators.filter((c) => c.accessPin);
      if (!createdId) {
        navigate("/organizer/events");
        return;
      }

      // Door staff need the event to exist first; there's no batch endpoint.
      const doorStaffPins: RevealedPin[] = [];
      const failures: string[] = [];
      for (const member of scanners) {
        try {
          await saveDoorStaff(createdId, member.username, member.accessPin!);
          doorStaffPins.push({ email: member.username, pin: member.accessPin! });
        } catch (scannerErr: unknown) {
          failures.push(`${member.username}: ${scannerErr instanceof Error ? scannerErr.message : "could not be added"}`);
        }
      }
      const skipped = form.collaborators.length - scanners.length;
      if (skipped > 0) failures.push(`${skipped} without a PIN ${skipped === 1 ? "was" : "were"} skipped`);

      navigate(`/organizer/events/${createdId}`, {
        state: {
          doorStaffPins,
          doorStaffError: failures.length ? `Event published, but some door staff weren't added. ${failures.join(" · ")}` : undefined,
        },
      });
    } catch (err: unknown) {
      setSubmitError(err instanceof Error && err.message ? err.message : "We couldn't publish your event. Check the details and try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const stepState = (id: StepId): "current" | "error" | "done" | "todo" => {
    if (id === step) return "current";
    if (VALIDATED_STEPS.includes(id) && attempted.has(id) && issuesByStep[id]) return "error";
    if (visited.has(id) && (!VALIDATED_STEPS.includes(id) || !issuesByStep[id])) return "done";
    return "todo";
  };

  const progress = ((stepIndex + 1) / STEPS.length) * 100;

  return (
    <div ref={topRef} className="mx-auto w-full max-w-[1280px] scroll-mt-6">
      {/* Header */}
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link to="/organizer/events" className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-500 hover:text-white">
            <ArrowLeft className="h-3.5 w-3.5" /> Events
          </Link>
          <h1 className="mt-2 font-serif text-3xl font-normal tracking-tight text-white">Create an event</h1>
        </div>
        <div className="flex items-center gap-3 text-xs text-neutral-500">
          {saveState && (
            <span className="inline-flex items-center gap-1.5" aria-live="polite">
              {saveState.partial ? <CloudOff className="h-3.5 w-3.5 text-amber-400" /> : <Check className="h-3.5 w-3.5 text-emerald-400" />}
              {saveState.partial ? "Draft saved without the flyer" : "Draft saved"}
            </span>
          )}
          <button type="button" onClick={() => setPreviewOpen(true)} className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-800 px-3 py-1.5 font-medium text-neutral-300 hover:border-neutral-600 hover:text-white xl:hidden cursor-pointer">
            <Eye className="h-3.5 w-3.5" /> Preview
          </button>
        </div>
      </div>

      {showRestored && restored && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-800 bg-neutral-900/50 px-4 py-3 text-xs">
          <span className="flex items-center gap-2 text-neutral-300">
            <History className="h-4 w-4 text-neutral-400" />
            We restored the draft you were working on ({new Date(restored.savedAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}).
          </span>
          <span className="flex gap-2">
            <button type="button" onClick={discardDraft} className="rounded-lg px-3 py-1.5 font-medium text-neutral-400 hover:text-white cursor-pointer">
              Start over
            </button>
            <button type="button" onClick={() => setShowRestored(false)} className="rounded-lg bg-white px-3 py-1.5 font-semibold text-black cursor-pointer">
              Keep editing
            </button>
          </span>
        </div>
      )}

      {!isVerified && (
        <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/5 px-4 py-3 text-xs text-amber-200">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          Your organizer verification isn&apos;t approved yet. You can prepare your event now, but publishing only works once
          your ID has been approved.
        </div>
      )}

      {/* Mobile progress */}
      <div className="mb-5 lg:hidden">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-white">{STEPS[stepIndex].label}</span>
          <span className="text-neutral-500">
            Step {stepIndex + 1} of {STEPS.length}
          </span>
        </div>
        <div className="mt-2 h-1 overflow-hidden rounded-full bg-neutral-900">
          <motion.div className="h-full rounded-full bg-brand-red" animate={{ width: `${progress}%` }} />
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-[210px_minmax(0,1fr)] xl:grid-cols-[210px_minmax(0,1fr)_300px]">
        {/* Stepper */}
        <nav aria-label="Event setup steps" className="hidden lg:block">
          <ol className="sticky top-0 space-y-1">
            {STEPS.map((s, i) => {
              const state = stepState(s.id);
              return (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => goTo(s.id)}
                    aria-current={state === "current" ? "step" : undefined}
                    className={`group flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition-colors cursor-pointer ${
                      state === "current" ? "bg-neutral-900" : "hover:bg-neutral-900/50"
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[11px] font-semibold ${
                        state === "current"
                          ? "border-white bg-white text-black"
                          : state === "error"
                          ? "border-rose-500/60 bg-rose-500/10 text-rose-300"
                          : state === "done"
                          ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                          : "border-neutral-700 text-neutral-500"
                      }`}
                    >
                      {state === "done" ? <Check className="h-3.5 w-3.5" /> : state === "error" ? <AlertTriangle className="h-3 w-3" /> : i + 1}
                    </span>
                    <span>
                      <span className={`block text-sm font-medium ${state === "current" ? "text-white" : "text-neutral-300"}`}>{s.label}</span>
                      <span className="block text-xs text-neutral-500">{state === "error" ? `${issuesByStep[s.id]} to fix` : s.caption}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>

        {/* Form */}
        <div className="min-w-0">
          <AnimatePresence mode="wait">
            {step === "details" && <DetailsStep key="details" form={form} update={update} errors={visibleErrors} />}
            {step === "schedule" && <ScheduleStep key="schedule" form={form} update={update} errors={visibleErrors} />}
            {step === "tickets" && <TicketsStep key="tickets" form={form} update={update} errors={visibleErrors} stripeReady={stripeReady} />}
            {step === "team" && <DoorStaffStep key="team" form={form} update={update} />}
            {step === "review" && (
              <ReviewStep key="review" form={form} errors={allErrors.tickets} issuesByStep={issuesByStep} goTo={goTo} />
            )}
          </AnimatePresence>

          {submitError && (
            <div role="alert" className="mt-5 flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/5 px-4 py-3 text-sm text-rose-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              {submitError}
            </div>
          )}

          {/* Action bar */}
          <div className="sticky bottom-0 z-10 -mx-1 mt-6 bg-gradient-to-t from-black via-black/95 to-transparent px-1 pb-2 pt-6">
            <div className="flex items-center gap-3 rounded-2xl border border-neutral-800 bg-neutral-950/90 p-2 backdrop-blur">
              <button
                type="button"
                onClick={handleBack}
                className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-medium text-neutral-300 hover:bg-neutral-900 hover:text-white cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" />
                {stepIndex === 0 ? "Cancel" : "Back"}
              </button>
              <span className="ml-auto hidden text-xs text-neutral-500 sm:block">
                Step {stepIndex + 1} of {STEPS.length}
              </span>
              {step === "review" ? (
                <button
                  type="button"
                  onClick={() => void handlePublish()}
                  disabled={isSubmitting}
                  className="ml-auto inline-flex items-center gap-2 rounded-xl bg-brand-red px-5 py-2.5 text-sm font-semibold text-white shadow-[0_0_24px_rgba(232,32,42,0.35)] hover:bg-[#ff2d38] disabled:opacity-60 sm:ml-0 cursor-pointer"
                >
                  {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  {isSubmitting ? "Publishing…" : "Publish event"}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleContinue}
                  className="ml-auto inline-flex items-center gap-1.5 rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-black hover:bg-neutral-200 sm:ml-0 cursor-pointer"
                >
                  {step === "team" && form.collaborators.length === 0 ? "Skip" : "Continue"}
                  <ArrowRight className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Live preview */}
        <aside className="hidden xl:block">
          <div className="sticky top-0 space-y-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-neutral-500">Live preview</p>
            <EventPreview form={form} />
            <p className="text-xs leading-relaxed text-neutral-500">This is roughly how your event appears in Explore.</p>
          </div>
        </aside>
      </div>

      <AnimatePresence>
        {previewOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-4 backdrop-blur-sm sm:items-center xl:hidden"
            onClick={() => setPreviewOpen(false)}
          >
            <motion.div
              initial={{ y: 24 }}
              animate={{ y: 0 }}
              exit={{ y: 24 }}
              className="w-full max-w-sm"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-3 flex items-center justify-between">
                <p className="text-sm font-medium text-white">Preview</p>
                <button type="button" aria-label="Close preview" onClick={() => setPreviewOpen(false)} className="rounded-full p-1.5 text-neutral-400 hover:text-white cursor-pointer">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <EventPreview form={form} />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default CreateEventPage;
