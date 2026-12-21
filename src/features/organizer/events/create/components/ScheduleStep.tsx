import React from "react";
import { motion } from "framer-motion";
import { CalendarClock, Globe2, MapPin, Video } from "lucide-react";
import type { CreateEventFormData, FieldErrors } from "../types";
import { formatDuration, getEventWindow, getTimeZoneLabel, toDateInput, toLocalDate, toTimeInput } from "../lib/schedule";
import { ChoiceCards, DateTimeField, Field, Section, Segmented, TextInput, stepMotion } from "./FormKit";

interface Props {
  form: CreateEventFormData;
  update: (fields: Partial<CreateEventFormData>) => void;
  errors: FieldErrors;
}

const DEFAULT_LENGTH_MS = 4 * 60 * 60 * 1000;

export const ScheduleStep: React.FC<Props> = ({ form, update, errors }) => {
  const { start, end } = getEventWindow(form);
  const duration = start && end && end > start ? formatDuration(end.getTime() - start.getTime()) : "";
  const today = toDateInput(new Date());

  const setStart = ({ date, time }: { date: string; time: string }) => {
    const fields: Partial<CreateEventFormData> = { startDate: date, startTime: time };
    const nextStart = toLocalDate(date, time);
    const prevStart = toLocalDate(form.startDate, form.startTime);
    const prevEnd = toLocalDate(form.endDate, form.endTime);
    if (nextStart) {
      if (!prevEnd) {
        // First time both are set: suggest a 4-hour event.
        const suggested = new Date(nextStart.getTime() + DEFAULT_LENGTH_MS);
        fields.endDate = toDateInput(suggested);
        fields.endTime = toTimeInput(suggested);
      } else if (prevStart && prevEnd > prevStart) {
        // Moving the start keeps the same length.
        const moved = new Date(nextStart.getTime() + (prevEnd.getTime() - prevStart.getTime()));
        fields.endDate = toDateInput(moved);
        fields.endTime = toTimeInput(moved);
      }
    } else if (date && !form.endDate) {
      fields.endDate = date;
    }
    update(fields);
  };

  return (
    <motion.div {...stepMotion} className="space-y-5">
      <Section
        title="When is the event?"
        description={
          <>
            The doors-open and finish time of the event itself. You set when tickets go on sale in the next step.
            <span className="mt-1 flex items-center gap-1 text-neutral-500">
              <Globe2 className="h-3 w-3" /> Times are in {getTimeZoneLabel()}
            </span>
          </>
        }
        icon={<CalendarClock className="h-4 w-4" />}
        action={
          <Segmented
            ariaLabel="Schedule type"
            value={form.scheduleType}
            onChange={(v) => update({ scheduleType: v })}
            options={[
              { value: "one-time", label: "Single" },
              { value: "recurring", label: "Recurring" },
            ]}
          />
        }
      >
        <div className="grid gap-4 md:grid-cols-2">
          <DateTimeField
            label="Event starts"
            required
            date={form.startDate}
            time={form.startTime}
            minDate={today}
            onChange={setStart}
            error={errors.start}
          />
          <DateTimeField
            label="Event ends"
            required
            date={form.endDate}
            time={form.endTime}
            minDate={form.startDate || today}
            onChange={({ date, time }) => update({ endDate: date, endTime: time })}
            error={errors.end}
            hint={duration ? `Runs for ${duration}` : "Overnight? Set the end on the next day."}
          />
        </div>
        {form.scheduleType === "recurring" && (
          <p className="rounded-xl border border-amber-500/25 bg-amber-500/5 px-3.5 py-2.5 text-xs text-amber-200/90">
            Recurring is shown as a label on your event page. Tickets are sold for the dates above, so create a separate
            event for each date you want to sell tickets for.
          </p>
        )}
      </Section>

      <Section title="Where is it happening?" description="Attendees see the full address on their ticket." icon={<MapPin className="h-4 w-4" />}>
        <ChoiceCards
          ariaLabel="Event format"
          value={form.isVirtual ? "online" : "venue"}
          onChange={(v) => update({ isVirtual: v === "online" })}
          options={[
            { value: "venue", label: "In person", description: "A physical venue with a door check-in.", icon: <MapPin className="h-3.5 w-3.5" /> },
            { value: "online", label: "Online", description: "Livestream or video call.", icon: <Video className="h-3.5 w-3.5" /> },
          ]}
        />

        {form.isVirtual ? (
          <p className="text-xs leading-relaxed text-neutral-400">
            Your event is listed as <span className="text-white">Online</span>. Send the stream or meeting link to ticket
            holders before the event starts.
          </p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Field label="Venue name" error={errors.venue} htmlFor="ev-venue">
                <TextInput
                  id="ev-venue"
                  value={form.venueName}
                  onChange={(e) => update({ venueName: e.target.value })}
                  placeholder="e.g. The Warehouse"
                  error={errors.venue}
                />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field label="Street address" htmlFor="ev-street">
                <TextInput
                  id="ev-street"
                  value={form.streetAddress}
                  onChange={(e) => update({ streetAddress: e.target.value })}
                  placeholder="12 Admiralty Way, Lekki Phase 1"
                  autoComplete="street-address"
                />
              </Field>
            </div>
            <Field label="City" required error={errors.city} htmlFor="ev-city">
              <TextInput
                id="ev-city"
                value={form.city}
                onChange={(e) => update({ city: e.target.value })}
                placeholder="Lagos"
                autoComplete="address-level2"
                error={errors.city}
              />
            </Field>
            <Field label="State / country" optional htmlFor="ev-region">
              <TextInput
                id="ev-region"
                value={form.stateCountry}
                onChange={(e) => update({ stateCountry: e.target.value })}
                placeholder="Lagos, Nigeria"
              />
            </Field>
          </div>
        )}
      </Section>
    </motion.div>
  );
};

export default ScheduleStep;
