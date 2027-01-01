import React, { useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronDown, Copy, Hourglass, Plus, Ticket, Trash2, Wallet, X } from "lucide-react";
import type { CreateEventFormData, FieldErrors, TicketTierDraft } from "../types";
import { newTier } from "../lib/draft";
import { getEventWindow, getSalesWindow, toDateInput, toTimeInput } from "../lib/schedule";
import { MAX_PER_ORDER_LIMIT, TIER_DESCRIPTION_MAX, TIER_NAME_MAX, tierPrice } from "../lib/validation";
import { ChoiceCards, DateTimeField, Field, FieldError, Section, TextInput, Toggle, inputClass, stepMotion } from "./FormKit";
import { SalesTimeline } from "./SalesTimeline";
import { usePublicConfig } from "@/lib/publicConfig";
import { formatPercent, platformFeeFor } from "@/lib/fees";
const money = (n: number) => `$${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

interface Props {
  form: CreateEventFormData;
  update: (fields: Partial<CreateEventFormData>) => void;
  errors: FieldErrors;
  stripeReady: boolean;
}

export const TicketsStep: React.FC<Props> = ({ form, update, errors, stripeReady }) => {
  const { platformFeePercent } = usePublicConfig();
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const { start } = getEventWindow(form);

  const setTier = (id: string, fields: Partial<TicketTierDraft>) =>
    update({ tiers: form.tiers.map((t) => (t.id === id ? { ...t, ...fields } : t)) });

  const addTier = () => {
    const isFirstExtra = form.tiers.length === 1;
    update({
      tiers: [
        ...form.tiers,
        newTier({ name: isFirstExtra ? "VIP" : "", quantity: "50", maxPerOrder: "4" }),
      ],
    });
  };

  const duplicateTier = (t: TicketTierDraft) => {
    const idx = form.tiers.findIndex((x) => x.id === t.id);
    const copy: TicketTierDraft = { ...t, benefits: [...t.benefits], id: newTier().id, name: `${t.name} (copy)`.slice(0, TIER_NAME_MAX) };
    const next = [...form.tiers];
    next.splice(idx + 1, 0, copy);
    update({ tiers: next });
  };

  const removeTier = (id: string) => {
    if (form.tiers.length === 1) return;
    update({ tiers: form.tiers.filter((t) => t.id !== id) });
  };

  const toggleCollapsed = (id: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const setSalesStartMode = (mode: CreateEventFormData["salesStartMode"]) => {
    const fields: Partial<CreateEventFormData> = { salesStartMode: mode };
    if (mode === "scheduled" && !form.salesStartDate) {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      tomorrow.setHours(10, 0, 0, 0);
      fields.salesStartDate = toDateInput(tomorrow);
      fields.salesStartTime = toTimeInput(tomorrow);
    }
    update(fields);
  };

  const setSalesEndMode = (mode: CreateEventFormData["salesEndMode"]) => {
    const fields: Partial<CreateEventFormData> = { salesEndMode: mode };
    if (mode === "scheduled" && !form.salesEndDate && start) {
      const before = new Date(start.getTime() - 2 * 60 * 60 * 1000);
      fields.salesEndDate = toDateInput(before);
      fields.salesEndTime = toTimeInput(before);
    }
    update(fields);
  };

  const enableTierWindow = (t: TicketTierDraft, on: boolean) => {
    if (!on) return setTier(t.id, { customWindow: false });
    const { salesStart, salesEnd } = getSalesWindow(form);
    const s = salesStart ?? new Date();
    // Default to an early-bird style window: the first week of sales.
    const e = salesEnd ? new Date(Math.min(salesEnd.getTime(), s.getTime() + 7 * 86400000)) : null;
    setTier(t.id, {
      customWindow: true,
      salesStartDate: t.salesStartDate || toDateInput(s),
      salesStartTime: t.salesStartTime || toTimeInput(s),
      salesEndDate: t.salesEndDate || (e ? toDateInput(e) : ""),
      salesEndTime: t.salesEndTime || (e ? toTimeInput(e) : ""),
    });
  };

  const enableEarlyBird = (t: TicketTierDraft, on: boolean) => {
    if (!on) return setTier(t.id, { earlyBird: false });
    const qty = parseInt(t.quantity, 10) || 0;
    const regular = parseFloat(t.price);
    setTier(t.id, {
      earlyBird: true,
      earlyBirdEnd: t.earlyBirdEnd || "sold",
      earlyBirdCount: t.earlyBirdCount || (qty > 1 ? String(Math.max(1, Math.round(qty / 5))) : ""),
      earlyBirdPrice: t.earlyBirdPrice || (regular > 0 ? String(Math.round(regular * 0.8 * 100) / 100) : ""),
    });
  };

  const totalCapacity = form.tiers.reduce((s, t) => s + (parseInt(t.quantity, 10) || 0), 0);
  const grossPotential = form.tiers.reduce((s, t) => s + tierPrice(t) * (parseInt(t.quantity, 10) || 0), 0);
  const anyPaid = form.tiers.some((t) => tierPrice(t) > 0);

  return (
    <motion.div {...stepMotion} className="space-y-5">
      <Section
        title="When can people buy tickets?"
        description="This is separate from the event date. Sales must close by the time the event ends."
        icon={<Hourglass className="h-4 w-4" />}
      >
        {errors.salesWindow && <FieldError message={errors.salesWindow} />}
        <div className="space-y-3">
          <p className="text-[13px] font-medium text-neutral-200">Sales open</p>
          <ChoiceCards
            ariaLabel="When ticket sales open"
            value={form.salesStartMode}
            onChange={setSalesStartMode}
            options={[
              { value: "on-publish", label: "As soon as I publish", description: "Tickets go on sale right away." },
              { value: "scheduled", label: "On a specific date", description: "Build hype before a drop." },
            ]}
          />
          {form.salesStartMode === "scheduled" && (
            <DateTimeField
              label="Sales open on"
              required
              date={form.salesStartDate}
              time={form.salesStartTime}
              minDate={toDateInput(new Date())}
              onChange={({ date, time }) => update({ salesStartDate: date, salesStartTime: time })}
              error={errors.salesStart}
            />
          )}
        </div>

        <div className="space-y-3">
          <p className="text-[13px] font-medium text-neutral-200">Sales close</p>
          <ChoiceCards
            ariaLabel="When ticket sales close"
            columns={3}
            value={form.salesEndMode}
            onChange={setSalesEndMode}
            options={[
              { value: "event-start", label: "When the event starts", description: "Most common." },
              { value: "event-end", label: "When the event ends", description: "Allow door-time sales." },
              { value: "scheduled", label: "On a specific date", description: "Close early." },
            ]}
          />
          {form.salesEndMode === "scheduled" && (
            <DateTimeField
              label="Sales close on"
              required
              date={form.salesEndDate}
              time={form.salesEndTime}
              minDate={form.salesStartMode === "scheduled" ? form.salesStartDate : toDateInput(new Date())}
              onChange={({ date, time }) => update({ salesEndDate: date, salesEndTime: time })}
              error={errors.salesEnd}
            />
          )}
          {form.salesEndMode !== "scheduled" && errors.salesEnd && <FieldError message={errors.salesEnd} />}
        </div>

        <SalesTimeline form={form} />
      </Section>

      <Section
        title="Ticket types"
        description="Offer one general ticket, or several tiers like Early bird, Regular and VIP."
        icon={<Ticket className="h-4 w-4" />}
      >
        {anyPaid && !stripeReady && (
          <div className="flex flex-col gap-3 border border-amber-500/30 bg-amber-500/5 p-3.5 text-xs sm:flex-row sm:items-center sm:justify-between">
            <span className="flex items-start gap-2 text-amber-200">
              <Wallet className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              Paid tickets need a connected Stripe payout account. Free tickets work without it.
            </span>
            <Link to="/organizer/payouts" className="shrink-0 bg-amber-400 px-3 py-1.5 text-center font-semibold text-black hover:bg-amber-300">
              Set up payouts
            </Link>
          </div>
        )}
        {errors.stripe && <FieldError message={errors.stripe} />}
        {errors.tiers && <FieldError message={errors.tiers} />}

        <div className="space-y-3">
          <AnimatePresence initial={false}>
            {form.tiers.map((t, index) => {
              const err = (f: string) => errors[`tier.${t.id}.${f}`];
              const hasErr = Object.keys(errors).some((k) => k.startsWith(`tier.${t.id}.`));
              const isOpen = !collapsed.has(t.id) || hasErr;
              const price = tierPrice(t);
              // The fee is added on top for the buyer; the organizer keeps the full price.
              const fee = platformFeeFor(price, platformFeePercent);
              return (
                <motion.div
                  key={t.id}
                  layout
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, height: 0 }}
                  className={`overflow-hidden border bg-neutral-950/60 ${hasErr ? "border-[#E8202A]/40" : "border-neutral-800"}`}
                >
                  <div className="flex items-center gap-3 px-4 py-3">
                    <button
                      type="button"
                      onClick={() => toggleCollapsed(t.id)}
                      aria-expanded={isOpen}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center bg-neutral-900 text-xs font-semibold text-neutral-300">
                        {index + 1}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-white">{t.name.trim() || "Untitled ticket"}</span>
                        <span className="block text-xs text-neutral-500">
                          {t.isFree ? "Free" : price > 0 ? money(price) : "No price yet"} · {parseInt(t.quantity, 10) || 0} available
                          {t.customWindow ? " · own sales dates" : ""}
                        </span>
                      </span>
                      <ChevronDown className={`ml-auto h-4 w-4 shrink-0 text-neutral-500 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                    </button>
                    <button type="button" title="Duplicate" aria-label="Duplicate ticket type" onClick={() => duplicateTier(t)} className="p-2 text-neutral-500 hover:bg-neutral-900 hover:text-white cursor-pointer">
                      <Copy className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      title="Delete"
                      aria-label="Delete ticket type"
                      disabled={form.tiers.length === 1}
                      onClick={() => removeTier(t.id)}
                      className="p-2 text-neutral-500 hover:bg-[#E8202A]/10 hover:text-[#ff4d55] disabled:pointer-events-none disabled:opacity-30 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  {isOpen && (
                    <div className="space-y-4 border-t border-neutral-900 px-4 pb-4 pt-4">
                      <div className="grid gap-4 sm:grid-cols-[1fr_180px]">
                        <Field label="Ticket name" required error={err("name")}>
                          <TextInput
                            value={t.name}
                            maxLength={TIER_NAME_MAX}
                            onChange={(e) => setTier(t.id, { name: e.target.value })}
                            placeholder="General Admission, Early bird, VIP table…"
                            error={err("name")}
                          />
                        </Field>
                        <Field label="Price (USD)" required={!t.isFree} error={err("price")}>
                          <div className="relative">
                            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-neutral-500">$</span>
                            <TextInput
                              inputMode="decimal"
                              value={t.isFree ? "0" : t.price}
                              disabled={t.isFree}
                              onChange={(e) => setTier(t.id, { price: e.target.value.replace(/[^\d.]/g, "") })}
                              placeholder="25.00"
                              error={err("price")}
                              className="pl-7 tabular-nums"
                            />
                          </div>
                          <label className="mt-2 flex items-center gap-2 text-xs text-neutral-400 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={t.isFree}
                              onChange={(e) => setTier(t.id, { isFree: e.target.checked })}
                              className="h-3.5 w-3.5 accent-[#E8202A]"
                            />
                            Free ticket
                          </label>
                        </Field>
                      </div>

                      <div className="grid gap-4 sm:grid-cols-2">
                        <Field label="Quantity available" required error={err("quantity")} hint="Total tickets of this type.">
                          <TextInput
                            inputMode="numeric"
                            value={t.quantity}
                            onChange={(e) => setTier(t.id, { quantity: e.target.value.replace(/\D/g, "") })}
                            placeholder="100"
                            error={err("quantity")}
                            className="tabular-nums"
                          />
                        </Field>
                        <Field label="Max per order" required error={err("maxPerOrder")} hint={`How many one buyer can get at once (up to ${MAX_PER_ORDER_LIMIT}).`}>
                          <TextInput
                            inputMode="numeric"
                            value={t.maxPerOrder}
                            onChange={(e) => setTier(t.id, { maxPerOrder: e.target.value.replace(/\D/g, "") })}
                            placeholder="5"
                            error={err("maxPerOrder")}
                            className="tabular-nums"
                          />
                        </Field>
                      </div>

                      {price > 0 && (
                        <div className="grid grid-cols-3 divide-x divide-neutral-800 border border-neutral-800 bg-black/30 text-xs">
                          <div className="p-3">
                            <p className="text-neutral-500">You receive</p>
                            <p className="mt-0.5 font-semibold tabular-nums text-emerald-400">{money(price)}</p>
                          </div>
                          <div className="p-3">
                            <p className="text-neutral-500">Service fee ({formatPercent(platformFeePercent)}%, paid by buyer)</p>
                            <p className="mt-0.5 font-semibold tabular-nums text-neutral-300">+{money(fee)}</p>
                          </div>
                          <div className="p-3">
                            <p className="text-neutral-500">Buyer pays</p>
                            <p className="mt-0.5 font-semibold tabular-nums text-white">{money(price + fee)}</p>
                          </div>
                        </div>
                      )}

                      <Field label="Description" optional counter={`${t.description.length}/${TIER_DESCRIPTION_MAX}`}>
                        <TextInput
                          value={t.description}
                          maxLength={TIER_DESCRIPTION_MAX}
                          onChange={(e) => setTier(t.id, { description: e.target.value })}
                          placeholder="e.g. Includes entry before midnight"
                        />
                      </Field>

                      <BenefitsEditor benefits={t.benefits} onChange={(benefits) => setTier(t.id, { benefits })} />

                      <div className="border border-neutral-800/80 p-3.5">
                        <Toggle
                          checked={t.customWindow}
                          onChange={(on) => enableTierWindow(t, on)}
                          label="Different sales dates for this ticket"
                          description="For early bird or last-minute tickets. Must fall inside the event's sales window."
                        />
                        {t.customWindow && (
                          <div className="mt-4 grid gap-4 md:grid-cols-2">
                            <DateTimeField
                              label="On sale from"
                              date={t.salesStartDate}
                              time={t.salesStartTime}
                              onChange={({ date, time }) => setTier(t.id, { salesStartDate: date, salesStartTime: time })}
                              invalid={!!err("window")}
                            />
                            <DateTimeField
                              label="On sale until"
                              date={t.salesEndDate}
                              time={t.salesEndTime}
                              onChange={({ date, time }) => setTier(t.id, { salesEndDate: date, salesEndTime: time })}
                              invalid={!!err("window")}
                            />
                            <div className="md:col-span-2 -mt-2">
                              <FieldError message={err("window")} />
                            </div>
                          </div>
                        )}
                      </div>

                      {!t.isFree && (
                        <div className="border border-neutral-800/80 p-3.5">
                          <Toggle
                            checked={Boolean(t.earlyBird)}
                            onChange={(on) => enableEarlyBird(t, on)}
                            label="Early bird price"
                            description="A lower price for the first buyers. It switches to the regular price by itself. You can add more price steps later."
                          />
                          {t.earlyBird && (
                            <div className="mt-4 space-y-4">
                              <div className="grid gap-4 sm:grid-cols-[180px_1fr]">
                                <Field label="Early bird price" required error={err("earlyBird")}>
                                  <div className="relative">
                                    <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-neutral-500">$</span>
                                    <TextInput
                                      inputMode="decimal"
                                      value={t.earlyBirdPrice || ""}
                                      onChange={(e) => setTier(t.id, { earlyBirdPrice: e.target.value.replace(/[^\d.]/g, "") })}
                                      placeholder="15.00"
                                      className="pl-7"
                                      error={err("earlyBird")}
                                    />
                                  </div>
                                </Field>
                                <div>
                                  <p className="mb-2 text-[13px] font-medium text-neutral-200">Ends</p>
                                  <ChoiceCards
                                    ariaLabel="When the early bird price ends"
                                    value={t.earlyBirdEnd || "sold"}
                                    onChange={(v) => setTier(t.id, { earlyBirdEnd: v as "sold" | "date" })}
                                    options={[
                                      { value: "sold", label: "After some tickets sell", description: "Like the first 50." },
                                      { value: "date", label: "On a date", description: "Like one week before." },
                                    ]}
                                  />
                                </div>
                              </div>
                              {(t.earlyBirdEnd || "sold") === "sold" ? (
                                <label className="flex flex-wrap items-center gap-2 text-sm text-neutral-300">
                                  The first
                                  <input
                                    inputMode="numeric"
                                    aria-label="Tickets at the early bird price"
                                    value={t.earlyBirdCount || ""}
                                    onChange={(e) => setTier(t.id, { earlyBirdCount: e.target.value.replace(/\D/g, "") })}
                                    className={`${inputClass} w-24 text-center tabular-nums`}
                                  />
                                  of {parseInt(t.quantity, 10) || 0} tickets are early bird.
                                </label>
                              ) : (
                                <DateTimeField
                                  label="Early bird ends"
                                  date={t.earlyBirdDate || ""}
                                  time={t.earlyBirdTime || ""}
                                  minDate={toDateInput(new Date())}
                                  onChange={({ date, time }) => setTier(t.id, { earlyBirdDate: date, earlyBirdTime: time })}
                                  invalid={!!err("earlyBird")}
                                />
                              )}
                              {!err("earlyBird") && parseFloat(t.earlyBirdPrice || "") > 0 && parseFloat(t.price) > 0 && (
                                <p className="text-xs text-neutral-500">
                                  Buyers see {money(parseFloat(t.earlyBirdPrice || "0"))} with the regular {money(parseFloat(t.price))} crossed out, then{" "}
                                  {money(parseFloat(t.price))} after.
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>

        <button
          type="button"
          onClick={addTier}
          className="flex w-full items-center justify-center gap-2 border border-dashed border-neutral-700 py-3 text-sm font-medium text-neutral-300 hover:border-neutral-500 hover:text-white cursor-pointer"
        >
          <Plus className="h-4 w-4" /> Add ticket type
        </button>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-neutral-900 pt-4 text-xs text-neutral-400">
          <span>
            <span className="font-semibold tabular-nums text-white">{totalCapacity.toLocaleString()}</span> tickets across{" "}
            {form.tiers.length} type{form.tiers.length === 1 ? "" : "s"}
          </span>
          {grossPotential > 0 && (
            <span>
              Sell out and you receive about{" "}
              <span className="font-semibold tabular-nums text-emerald-400">{money(grossPotential)}</span>
            </span>
          )}
        </div>
      </Section>
    </motion.div>
  );
};

const BenefitsEditor: React.FC<{ benefits: string[]; onChange: (b: string[]) => void }> = ({ benefits, onChange }) => {
  const [value, setValue] = useState("");
  const add = () => {
    const v = value.trim().slice(0, 60);
    if (!v || benefits.includes(v) || benefits.length >= 10) return;
    onChange([...benefits, v]);
    setValue("");
  };
  return (
    <Field label="What's included" optional hint="Press Enter to add. Up to 10.">
      {benefits.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1.5">
          {benefits.map((b, i) => (
            <span key={`${b}-${i}`} className="inline-flex items-center gap-1.5 border border-neutral-800 bg-neutral-900 py-1 pl-2.5 pr-1.5 text-xs text-neutral-200">
              <Check className="h-3 w-3 text-emerald-400" />
              {b}
              <button type="button" aria-label={`Remove ${b}`} onClick={() => onChange(benefits.filter((_, j) => j !== i))} className="p-0.5 text-neutral-500 hover:text-white cursor-pointer">
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}
      <div className="flex gap-2">
        <input
          value={value}
          maxLength={60}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
          placeholder="e.g. Free drink, Fast-track entry"
          className={inputClass(undefined, "py-2 text-xs")}
        />
        <button type="button" onClick={add} className="shrink-0 border border-neutral-700 px-3.5 text-xs font-medium text-neutral-200 hover:border-neutral-500 cursor-pointer">
          Add
        </button>
      </div>
    </Field>
  );
};

export default TicketsStep;
