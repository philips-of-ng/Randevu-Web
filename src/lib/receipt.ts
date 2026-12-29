/** Printable receipts, opened in a new window; the print dialog can also save them as PDF. */

export interface ReceiptOrder {
  id: string;
  createdAt: string;
  total: number;
  currency: string;
  refunded: boolean;
  lines: Array<{ name: string; quantity: number; unitPrice: number; subtotal: number }>;
  /** Service fee paid on top of the tickets. Left out: whatever the total adds beyond the ticket lines. */
  serviceFee?: number;
  event: { id: string; title: string; venue?: string; city?: string; startDate?: string };
}

export const money = (n: number, currency: string) =>
  new Intl.NumberFormat(undefined, { style: "currency", currency }).format(n);

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** The platform fee added on top of the tickets (0 for older orders and free tickets). */
export function serviceFeeOf(o: Pick<ReceiptOrder, "total" | "lines" | "serviceFee">): number {
  if (typeof o.serviceFee === "number") return Math.max(0, o.serviceFee);
  const tickets = o.lines.reduce((sum, l) => sum + Math.round((Number(l.subtotal) || 0) * 100), 0);
  return Math.max(0, Math.round((Number(o.total) || 0) * 100) - tickets) / 100;
}

/** Opens a printable receipt; the browser's print dialog can also save it as PDF. */
export function printReceipt(o: ReceiptOrder, buyer: { name: string; email: string }) {
  const w = window.open("", "_blank", "width=720,height=900");
  if (!w) return;
  const when = o.event.startDate
    ? new Date(o.event.startDate).toLocaleString(undefined, { dateStyle: "full", timeStyle: "short" })
    : "";
  const rows = o.lines
    .map(
      (l) =>
        `<tr><td>${l.quantity} × ${esc(l.name)}</td><td class="r">${money(l.unitPrice, o.currency)}</td><td class="r">${money(l.subtotal, o.currency)}</td></tr>`,
    )
    .join("");
  const fee = serviceFeeOf(o);
  const feeRow = fee > 0
    ? `<tr><td>Service fee</td><td></td><td class="r">${money(fee, o.currency)}</td></tr>`
    : "";
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Receipt ${esc(o.id.slice(0, 8))}</title>
<style>
body{font-family:Manrope,Arial,sans-serif;color:#111;max-width:620px;margin:40px auto;padding:0 24px}
.brand{font:700 22px Georgia,serif;letter-spacing:.02em}.brand span{color:#E8202A}
h1{font:400 34px Georgia,serif;margin:28px 0 4px}.muted{color:#666;font-size:13px}
table{width:100%;border-collapse:collapse;margin-top:24px;font-size:14px}
th{text-align:left;font-size:11px;letter-spacing:.15em;text-transform:uppercase;color:#777;border-bottom:1px solid #ddd;padding:8px 0}
td{padding:10px 0;border-bottom:1px solid #eee}.r{text-align:right}
.total td{font-weight:700;font-size:16px;border-bottom:0;padding-top:16px}
.box{margin-top:24px;padding:16px;background:#f4efe6;font-size:14px;line-height:1.6}
.stamp{display:inline-block;margin-top:12px;border:2px solid #E8202A;color:#E8202A;padding:2px 10px;font-weight:700;letter-spacing:.1em}
@media print{button{display:none}}
</style></head><body>
<div class="brand">Randévu<span>.</span></div>
<h1>Receipt</h1>
<div class="muted">Order ${esc(o.id)}<br>Paid ${new Date(o.createdAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</div>
${o.refunded ? '<div class="stamp">REFUNDED</div>' : ""}
<div class="box"><strong>${esc(o.event.title)}</strong><br>${esc(when)}<br>${esc([o.event.venue, o.event.city].filter(Boolean).join(", "))}</div>
<table><thead><tr><th>Item</th><th class="r">Price</th><th class="r">Amount</th></tr></thead>
<tbody>${rows}${feeRow}<tr class="total"><td>Total</td><td></td><td class="r">${money(o.total, o.currency)}</td></tr></tbody></table>
<p class="muted" style="margin-top:28px">Billed to ${esc(buyer.name)} (${esc(buyer.email)}). Card payments are processed by Stripe.</p>
<button onclick="window.print()" style="margin-top:20px;padding:12px 20px;background:#E8202A;color:#fff;border:0;font-weight:700;cursor:pointer">Print or save as PDF</button>
</body></html>`);
  w.document.close();
}

