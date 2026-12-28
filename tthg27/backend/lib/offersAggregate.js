'use strict';

/**
 * IHG27-compatible offer list + detail shapes for kiosk/iPad forks.
 * @param {Record<string, string>[]} rows
 */
function buildOffersList(rows) {
  const groupedOffers = {};

  rows.forEach((row) => {
    const offerKey = row.OFFER || row['Offer Group'];
    if (!offerKey) return;

    if (!groupedOffers[offerKey]) {
      groupedOffers[offerKey] = {
        offerId: offerKey,
        offerGroup: row['Offer Group'],
        brand: row.Brand,
        range: row.Range,
        minOrderValue: row['Min Order Value (ex GST)'],
        save: row.Save || '',
        totalCost: row['Expo Total Cost'] || '',
        offerTier: row['Offer Tier'] || '',
        descriptions: [],
        expoChargeBackCost: 0,
      };
    }

    if (row.Save && String(row.Save).trim() !== '' && row.Save !== '-') {
      const current = groupedOffers[offerKey].save;
      if (!current || String(current).trim() === '' || current === '-') {
        groupedOffers[offerKey].save = row.Save;
      }
    }

    if (row.Description) {
      groupedOffers[offerKey].descriptions.push({
        description: row.Description,
        qty: row.Qty || '',
        unitExGst: row['Expo Charge Back Cost'] || '',
        lineTotalExGst: row['Expo Total Cost'] || '',
        save: row.Save || '',
      });
    }

    const cost = parseFloat(row['Expo Charge Back Cost']) || 0;
    const qty = parseFloat(row.Qty) || 0;
    groupedOffers[offerKey].expoChargeBackCost += cost * qty;
  });

  return Object.values(groupedOffers).map((offer) => ({
    ...offer,
    expoChargeBackCost: Number(offer.expoChargeBackCost).toFixed(2),
  }));
}

function buildOfferDetail(offerId, rows) {
  const matching = rows.filter(
    (row) => row.OFFER === offerId || row['Offer Group'] === offerId,
  );
  if (matching.length === 0) return null;

  const firstRow = matching[0];
  const tier = firstRow['Offer Tier'] || '';
  const hasTiers =
    tier &&
    tier !== 'Range Offer' &&
    tier !== 'Display Pre-Pack' &&
    tier !== 'Display Component';

  if (hasTiers) {
    const tiers = {};
    matching.forEach((row) => {
      const t = row['Offer Tier'];
      if (!tiers[t]) tiers[t] = [];
      tiers[t].push(row);
    });
    return {
      offerId,
      offerGroup: firstRow['Offer Group'],
      brand: firstRow.Brand,
      range: firstRow.Range,
      hasTiers: true,
      tiers,
      allItems: matching,
    };
  }

  return {
    offerId,
    offerGroup: firstRow['Offer Group'],
    brand: firstRow.Brand,
    range: firstRow.Range,
    hasTiers: false,
    items: matching,
  };
}

module.exports = { buildOffersList, buildOfferDetail };