'use strict';

const { pool } = require('../db');
const { sendEmailMessage, orderEmailFrom, orderReplyTo } = require('./mailTransport');

const EXPO_ORDER_LABEL = '2027 Expo - Energizer Order';
const DEFAULT_DROP_MONTH = 'March';

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function formatPublicOrderCode(orderId) {
  return `TTHG27${Number.parseInt(String(orderId), 10) || 0}`;
}

function escapeHtmlAttr(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function buildOrderEmailHtml({
  orderId,
  storeName,
  banner,
  userName,
  purchaseOrder,
  items,
  totalValue,
  spinPrizeLine,
}) {
  const orderCode = formatPublicOrderCode(orderId);
  const bundleSections = [];
  const bundleIndex = new Map();
  const getBundleLabel = (item) => {
    const offerGroup = String(item.offerGroup || '').trim();
    if (offerGroup) return offerGroup;
    const offerId = String(item.offerId || '').trim();
    if (!offerId) return 'Order bundle';
    return offerId
      .replace(/[_-]+/g, ' ')
      .trim()
      .replace(/\b\w/g, (c) => c.toUpperCase());
  };

  (items || []).forEach((item) => {
    const qty = Math.max(1, Number(item.quantity) || 1);
    const drops = Array.isArray(item.dropMonths)
      ? item.dropMonths
      : Array(qty).fill(item.dropMonth || DEFAULT_DROP_MONTH);
    const cost = Number.parseFloat(String(item.cost || '0')) || 0;
    const groupedByDrop = drops.reduce((acc, d) => {
      const key = String(d || DEFAULT_DROP_MONTH).trim();
      acc[key] = (acc[key] || 0) + 1;
      return acc;
    }, {});
    const dropText = Object.entries(groupedByDrop)
      .map(([m, n]) => `${m}: ${n}`)
      .join(' | ');
    const bundleLabel = getBundleLabel(item);
    if (!bundleIndex.has(bundleLabel)) {
      bundleIndex.set(bundleLabel, bundleSections.length);
      bundleSections.push({ label: bundleLabel, lines: [] });
    }
    const idx = bundleIndex.get(bundleLabel);
    bundleSections[idx].lines.push({
      description: String(item.description || '').trim() || String(item.offerId || 'Item'),
      qty,
      dropText,
      lineTotal: (cost * qty).toFixed(2),
    });
  });

  const rowHtml = bundleSections
    .map((section) => {
      const lineRows = section.lines
        .map((r) => `
          <tr>
            <td style="padding:8px 10px 8px 18px;border-bottom:1px solid #e5e7eb;">${r.description}</td>
            <td style="padding:8px 10px;border-bottom:1px solid #e5e7eb;text-align:right;">${r.qty}</td>
            <td style="padding:8px 10px;border-bottom:1px solid #e5e7eb;">${r.dropText}</td>
            <td style="padding:8px 10px;border-bottom:1px solid #e5e7eb;text-align:right;">$${r.lineTotal}</td>
          </tr>`)
        .join('');
      return `
        <tr>
          <td style="padding:10px;border-bottom:1px solid #cbd5e1;background:#f8fafc;font-weight:700;">Bundle: ${section.label}</td>
          <td style="padding:10px;border-bottom:1px solid #cbd5e1;background:#f8fafc;"></td>
          <td style="padding:10px;border-bottom:1px solid #cbd5e1;background:#f8fafc;"></td>
          <td style="padding:10px;border-bottom:1px solid #cbd5e1;background:#f8fafc;"></td>
        </tr>
        ${lineRows}
      `;
    })
    .join('');

  return `
  <div style="font-family:Arial,sans-serif;max-width:860px;margin:0 auto;background:#f8fafc;padding:18px;color:#0f172a;">
    <div style="background:#ffffff;border:1px solid #e5e7eb;border-radius:12px;padding:16px;">
      <h2 style="margin:0 0 4px;">${EXPO_ORDER_LABEL}</h2>
      <p style="margin:0 0 10px;color:#475569;">Order ${orderCode} · ${new Date().toLocaleString('en-AU')}</p>
      <p style="margin:0 0 4px;"><strong>Store:</strong> ${storeName}${banner ? ` / ${banner}` : ''}</p>
      <p style="margin:0 0 4px;"><strong>Submitted by:</strong> ${userName || 'Unknown'}</p>
      ${purchaseOrder ? `<p style="margin:0 0 10px;"><strong>PO / Notes:</strong> ${purchaseOrder}</p>` : ''}
      <table style="width:100%;border-collapse:collapse;font-size:13px;">
        <thead>
          <tr style="background:#f1f5f9;">
            <th style="text-align:left;padding:8px 10px;">Item</th>
            <th style="text-align:right;padding:8px 10px;">Qty</th>
            <th style="text-align:left;padding:8px 10px;">Drop</th>
            <th style="text-align:right;padding:8px 10px;">Line Total</th>
          </tr>
        </thead>
        <tbody>${rowHtml}</tbody>
      </table>
      <p style="margin:12px 0 0;text-align:right;font-size:14px;"><strong>Total: $${(Number(totalValue) || 0).toFixed(2)}</strong></p>
      ${spinPrizeLine ? `<p style="margin:8px 0 0;text-align:right;font-size:13px;color:#0f172a;"><strong>Energizer Spin to Win Prize : (${String(spinPrizeLine).trim()})</strong></p>` : ''}
    </div>
  </div>`;
}

function buildRepForwardEmailHtml({ orderHtml, forwardUrl, customerEmail }) {
  const c = String(customerEmail || '').trim();
  const cHtml = c ? `<p style="margin:0 0 12px;color:#334155;">Customer recipient: <strong>${c}</strong></p>` : '';
  const href = escapeHtmlAttr(forwardUrl);
  const action = forwardUrl
    ? `<div style="margin:14px 0 0;">
         <a href="${href}" style="display:inline-block;background:#0f766e;color:#fff;text-decoration:none;padding:10px 16px;border-radius:8px;font-weight:600;">
           Confirm & Forward to Customer
         </a>
         <p style="margin:8px 0 0;font-size:12px;color:#475569;">This opens your email app with a prefilled draft. Send from your mailbox so it appears in Sent items. Nothing is sent from dble until you press Send in your mail app.</p>
       </div>`
    : '';
  return `
    <div style="font-family:Arial,sans-serif;max-width:900px;margin:0 auto;">
      <div style="background:#ecfeff;border:1px solid #99f6e4;border-radius:12px;padding:14px 16px;margin:0 0 14px;">
        <h3 style="margin:0 0 8px;color:#0f172a;">Internal confirmation</h3>
        <p style="margin:0 0 8px;color:#0f172a;">Please review this order, then forward to the customer.</p>
        ${cHtml}
        ${action}
      </div>
      ${orderHtml}
    </div>
  `;
}

function buildOrderForwardMailtoHref({ model, customerEmail }) {
  const to = normalizeEmail(customerEmail || '');
  const orderCode = formatPublicOrderCode(model?.orderId);
  const subject = `${EXPO_ORDER_LABEL} - ${model?.storeName || ''} - ${orderCode}`;
  const lines = [];
  lines.push(`Hello, ${String(model?.userName || '').trim() || 'Sales Team'} just wanted to share your order confirmation below.`);
  lines.push('');
  lines.push(`Order: ${orderCode}`);
  lines.push(`Store: ${String(model?.storeName || '').trim()}${model?.banner ? ` / ${String(model.banner).trim()}` : ''}`);
  if (model?.purchaseOrder) lines.push(`PO / Notes: ${String(model.purchaseOrder).trim()}`);
  lines.push('');
  lines.push('Order Details:');
  const grouped = new Map();
  (model?.items || []).forEach((item) => {
    const key = String(item.offerGroup || item.offerId || 'Order bundle').trim();
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(item);
  });
  grouped.forEach((arr, label) => {
    lines.push(`- Bundle: ${label}`);
    arr.forEach((item) => {
      const qty = Math.max(1, Number(item.quantity) || 1);
      const drops = Array.isArray(item.dropMonths) ? item.dropMonths : [];
      const dropCounts = drops.reduce((acc, d) => {
        const k = String(d || DEFAULT_DROP_MONTH).trim();
        acc[k] = (acc[k] || 0) + 1;
        return acc;
      }, {});
      const dropText = Object.entries(dropCounts).map(([m, n]) => `${m}: ${n}`).join(', ');
      const lineTotal = ((Number(item.cost) || 0) * qty).toFixed(2);
      lines.push(`  • ${String(item.description || item.offerId || 'Item').trim()} | Qty ${qty}${dropText ? ` | Drop ${dropText}` : ''} | $${lineTotal}`);
    });
    lines.push('');
  });
  lines.push(`Total: $${(Number(model?.totalValue) || 0).toFixed(2)}`);
  if (model?.spinPrizeLine) lines.push(`Energizer Spin to Win Prize : (${String(model.spinPrizeLine).trim()})`);
  lines.push('');
  lines.push('Regards,');
  lines.push(String(model?.userName || 'Sales Team').trim());
  const body = lines.join('\n');
  return `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

async function getOrderEmailModel(orderId) {
  const orderIdNum = Number.parseInt(String(orderId), 10);
  if (!Number.isFinite(orderIdNum)) return null;
  const { rows: orderRows } = await pool.query(
    `SELECT id, store_name, banner, user_name, purchase_order, total_value, email, rep_email, store_code
     FROM orders
     WHERE id = $1
     LIMIT 1`,
    [orderIdNum],
  );
  const order = orderRows[0];
  if (!order) return null;
  const { rows: itemRows } = await pool.query(
    `SELECT offer_id, offer_tier, description, cost, drop_month
     FROM order_items
     WHERE order_id = $1
     ORDER BY id ASC`,
    [orderIdNum],
  );
  const offerIds = Array.from(new Set(itemRows.map((r) => String(r.offer_id || '').trim()).filter(Boolean)));
  let offerToName = new Map();
  if (offerIds.length > 0) {
    const { rows: offerRows } = await pool.query(
      `SELECT offer_key,
              MAX(COALESCE(NULLIF(TRIM(range_name), ''), NULLIF(TRIM(offer_group), ''))) AS label
       FROM offers
       WHERE offer_key = ANY($1)
       GROUP BY offer_key`,
      [offerIds],
    );
    offerToName = new Map(
      offerRows.map((r) => [
        String(r.offer_key || '').trim(),
        String(r.label || '').trim(),
      ]),
    );
  }
  const grouped = new Map();
  itemRows.forEach((row) => {
    const key = `${String(row.description || '').trim()}||${String(row.cost || '0')}||${String(row.offer_id || '')}||${String(row.offer_tier || '')}`;
    if (!grouped.has(key)) {
      grouped.set(key, {
        offerId: row.offer_id || '',
        offerTier: row.offer_tier || '',
        description: String(row.description || '').trim(),
        cost: Number.parseFloat(String(row.cost || '0')) || 0,
        offerGroup: offerToName.get(String(row.offer_id || '').trim()) || '',
        quantity: 0,
        dropMonths: [],
      });
    }
    const g = grouped.get(key);
    g.quantity += 1;
    g.dropMonths.push(String(row.drop_month || DEFAULT_DROP_MONTH));
  });
  return {
    orderId: order.id,
    storeName: order.store_name || '',
    banner: order.banner || '',
    userName: order.user_name || '',
    purchaseOrder: order.purchase_order || '',
    totalValue: Number.parseFloat(String(order.total_value || '0')) || 0,
    customerEmail: normalizeEmail(order.email || ''),
    items: Array.from(grouped.values()),
    spinPrizeLine: null,
  };
}

/**
 * Same flow as Metcash POST /api/save-order: internal email to rep (+ mailto forward block when customer email set).
 */
async function sendTthg27OrderConfirmationEmail({ orderId, body, authEmail }) {
  const repRecipient = normalizeEmail(body?.repEmail || authEmail || '');
  const capturedRecipient = normalizeEmail(body?.email || '');
  if (!repRecipient) {
    console.warn('TTHG27 order email skipped: no rep email on payload or auth session.');
    return { skipped: true, reason: 'no_rep_email' };
  }

  const model = await getOrderEmailModel(orderId);
  if (!model) throw new Error(`Order model not found for #${orderId}`);

  const orderHtml = buildOrderEmailHtml(model);
  let repHtml = orderHtml;
  if (capturedRecipient) {
    const forwardUrl = buildOrderForwardMailtoHref({
      model,
      customerEmail: capturedRecipient,
    });
    repHtml = buildRepForwardEmailHtml({
      orderHtml,
      forwardUrl,
      customerEmail: capturedRecipient,
    });
  }
  const sendResult = await sendEmailMessage({
    to: repRecipient,
    subject: `${EXPO_ORDER_LABEL} - ${model.storeName} - ${formatPublicOrderCode(model.orderId)}`,
    html: repHtml,
    text: `Order ${formatPublicOrderCode(model.orderId)} for ${model.storeName}. Total $${(Number(model.totalValue) || 0).toFixed(2)}`,
    from: orderEmailFrom,
    replyTo: orderReplyTo || undefined,
  });
  if (sendResult?.skipped) {
    console.warn('TTHG27 order email skipped: SMTP/EMAIL_FROM not configured.');
    return { skipped: true, reason: 'mail_transport' };
  }
  return { ok: true };
}

module.exports = {
  sendTthg27OrderConfirmationEmail,
  formatPublicOrderCode,
  normalizeEmail,
};