import React from "react";
import { motion } from "framer-motion";
import { AlertTriangle, CheckCircle2, Pencil, Rocket } from "lucide-react";
import type { CreateEventFormData, FieldErrors, StepId } from "../types";
import { formatDateTime, getEventWindow, getTierWindow, toLocalDate } from "../lib/schedule";
import { tierPrice } from "../lib/validation";
import { stepMotion } from "./FormKit";
import { SalesTimeline } from "./SalesTimeline";
import { locationLabel } from "./EventPreview";

interface Props {
  form: CreateEventFormData;
  errors: FieldErrors;
  issuesByStep: Partial<Record<StepId, number>>;
  goTo: (step: StepId) => void;
}

const STEP_NAMES: Record<StepId, string> = {
  details: "Details",
  schedule: "Date & venue",
  tickets: "Tickets & sales",
  team: "Door staff",
  review: "Review",
};

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[120px_1fr] gap-3 py-2 text-sm">
      <dt className="text-neutral-500">{label}</dt>
      <dd className="min-w-0 break-words text-neutral-100">{children}</dd>
    </div>
  );
}

function Card({ title, step, goTo, children, issues }: { title: string; step: StepId; goTo: (s: StepId) => void; children: React.ReactNode; issues?: number }) {
  return (
    <section className={` border bg-neutral-900/30 p-5 ${issues ? "border-[#E8202A]/40" : "border-neutral-800/80"}`}>
      <header className="mb-2 flex items-center justify-between">
        <h3 className="flex items-center gap-2 text-[15px] font-semibold text-white">
          {issues ? <AlertTriangle className="h-4 w-4 text-[#ff4d55]" /> : <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
          {title}
        </h3>
        <button type="button" onClick={() => goTo(step)} className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-neutral-400 hover:bg-neutral-900 hover:text-white cursor-pointer">
          <Pencil className="h-3 w-3" /> Edit
        </button>
      </header>
      <dl className="divide-y divide-neutral-900">{children}</dl>
    </section>
  );
}

export const ReviewStep: React.FC<Props> = ({ form, errors, issuesByStep, goTo }) => {
  const { start, end } = getEventWindow(form);
  const totalIssues = Object.values(issuesByStep).reduce((a, b) => a + (b || 0), 0);
  const staffWithPin = form.collaborators.filter((c) => c.accessPin);

  return (
    <motion.div {...stepMotion} className="space-y-4">
      {totalIssues > 0 ? (
        <div className="border border-[#E8202A]/30 bg-[#E8202A]/5 p-4 text-sm">
          <p className="flex items-center gap-2 font-medium text-[#ff4d55]">
            <AlertTriangle className="h-4 w-4" /> {totalIssues} thing{totalIssues === 1 ? "" : "s"} to fix before publishing
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {(Object.keys(issuesByStep) as StepId[])
              .filter((s) => issuesByStep[s])
              .map((s) => (
                <button key={s} type="button" onClick={() => goTo(s)} className="border border-[#E8202A]/30 px-2.5 py-1 text-xs text-[#ff4d55] hover:bg-[#E8202A]/10 cursor-pointer">
                  {STEP_NAMES[s]} · {issuesByStep[s]}
                </button>
              ))}
          </div>
          {errors.stripe && <p className="mt-2 text-xs text-[#ff4d55]">{errors.stripe}</p>}
        </div>
      ) : (
        <div className="flex items-start gap-3 border border-emerald-500/25 bg-emerald-500/5 p-4">
          <Rocket className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          <div className="text-sm">
            <p className="font-medium text-emerald-200">Ready to publish</p>
            <p className="mt-0.5 text-xs text-neutral-400">
              Your event goes live on Randevu as soon as you publish.
              {form.salesStartMode === "scheduled" ? " Tickets can't be bought until sales open." : " Tickets go on sale immediately."}
            </p>
          </div>
        </div>
      )}

      <Card title="Details" step="details" goTo={goTo} issues={issuesByStep.details}>
        <Row label="Name">{form.title.trim() || <span className="text-neutral-500">Missing</span>}</Row>
        <Row label="Category">{form.eventType || <span className="text-neutral-500">Missing</span>}</Row>
        <Row label="Description">
          {form.description.trim() ? <span className="line-clamp-3 whitespace-pre-line text-neutral-300">{form.description}</span> : <span className="text-neutral-500">None</span>}
        </Row>
        <Row label="Flyer">{form.flyerUrl ? "Added" : <span className="text-neutral-500">None (a default image is used)</span>}</Row>
      </Card>

      <Card title="Date & venue" step="schedule" goTo={goTo} issues={issuesByStep.schedule}>
        <Row label="Starts">{formatDateTime(start, { withYear: true })}</Row>
        <Row label="Ends">{formatDateTime(end, { withYear: true })}</Row>
        <Row label="Schedule">{form.scheduleType === "recurring" ? "Recurring" : "Single date"}</Row>
        <Row label="Location">
          {locationLabel(form)}
          {!form.isVirtual && form.streetAddress.trim() && form.venueName.trim() && (
            <span className="block text-xs text-neutral-500">{form.streetAddress}{form.stateCountry ? `, ${form.stateCountry}` : ""}</span>
          )}
        </Row>
      </Card>

      <Card title="Tickets & sales" step="tickets" goTo={goTo} issues={issuesByStep.tickets}>
        <div className="py-3">
          <SalesTimeline form={form} compact />
        </div>
        {form.tiers.map((t) => {
          const w = getTierWindow(t, form);
          const price = tierPrice(t);
          return (
            <Row key={t.id} label={t.name.trim() || "Untitled"}>
              <span className="tabular-nums">{price > 0 ? `$${price.toFixed(2)}` : "Free"}</span>
              <span className="text-neutral-500"> · {parseInt(t.quantity, 10) || 0} available · max {parseInt(t.maxPerOrder, 10) || 0} per order</span>
              {t.customWindow && (
                <span className="block text-xs text-neutral-500">
                  On sale {formatDateTime(w.salesStart)} → {formatDateTime(w.salesEnd)}
                </span>
              )}
              {t.earlyBird && !t.isFree && (
                <span className="block text-xs text-amber-300">
                  Early bird ${(parseFloat(t.earlyBirdPrice || "0") || 0).toFixed(2)}
                  {t.earlyBirdEnd === "date"
                    ? ` until ${formatDateTime(toLocalDate(t.earlyBirdDate || "", t.earlyBirdTime || ""))}`
                    : ` for the first ${parseInt(t.earlyBirdCount || "0", 10) || 0}`}
                </span>
              )}
            </Row>
          );
        })}
      </Card>

      <Card title="Door staff" step="team" goTo={goTo}>
        {form.collaborators.length === 0 ? (
          <Row label="Staff">None yet. You can add them from the event page later.</Row>
        ) : (
          <Row label="Staff">
            {staffWithPin.length} with a PIN
            {form.collaborators.length > staffWithPin.length && (
              <span className="block text-xs text-amber-300">{form.collaborators.length - staffWithPin.length} without a PIN will be skipped</span>
            )}
          </Row>
        )}
      </Card>
    </motion.div>
  );
};

export default ReviewStep;
