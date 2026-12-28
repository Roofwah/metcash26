import React, { useState, useEffect, useCallback, useLayoutEffect, useRef } from 'react';
import { offersUrl } from '../api';
import { publicAsset } from '../config/channel';
import axios from 'axios';
import './TthgLegacyOffersListing.css';
import TthgLegacyOfferDetailModal from './TthgLegacyOfferDetailModal';
import { cartTotalExGst, formatExGstAud, validateMinOrderPerDrop } from '../utils/minOrderByDrop';

interface DescriptionItem {
  description: string;
  qty: string;
  unitExGst?: string;
  lineTotalExGst?: string;
  save?: string;
}

const normalizeDescriptionItem = (item: unknown): DescriptionItem => {
  if (typeof item === 'string') {
    return { description: item, qty: '' };
  }
  if (!item || typeof item !== 'object') {
    return { description: '', qty: '' };
  }
  const d = item as Record<string, unknown>;
  return {
    description: String(d.description || ''),
    qty: String(d.qty || ''),
    unitExGst: d.unitExGst != null ? String(d.unitExGst) : undefined,
    lineTotalExGst: d.lineTotalExGst != null ? String(d.lineTotalExGst) : undefined,
    save: d.save != null ? String(d.save) : undefined,
  };
};

interface Offer {
  offerId: string;
  offerGroup: string;
  brand: string;
  range: string;
  minOrderValue: string;
  save: string;
  totalCost: string;
  offerTier: string;
  descriptions: DescriptionItem[];
  expoChargeBackCost: string;
}

const normalizeOffers = (data: any): Offer[] => {
  if (!Array.isArray(data)) return [];
  return data
    .filter((item: any) => item && typeof item === 'object')
    .map((item: any) => ({
      offerId: String(item.offerId || ''),
      offerGroup: String(item.offerGroup || ''),
      brand: String(item.brand || ''),
      range: String(item.range || ''),
      minOrderValue: String(item.minOrderValue || ''),
      save: String(item.save || ''),
      totalCost: String(item.totalCost || ''),
      offerTier: String(item.offerTier || ''),
      descriptions: Array.isArray(item.descriptions)
        ? item.descriptions
            .map(normalizeDescriptionItem)
            .filter((d: DescriptionItem) => d.description.length > 0)
        : [],
      expoChargeBackCost: String(item.expoChargeBackCost || ''),
    }))
    .filter((offer: Offer) => offer.offerId.length > 0);
};

/** TTHG 27 iPad — fixed expo hierarchy (see product brief). */
const TTHG27_OFFER_DISPLAY_ORDER: string[] = [
  'Eveready 1',
  'Eveready 2',
  'Energizer 1',
  'ArmorAll 1',
  'ArmorAll 2',
  'ArmorAll 3',
  'Energizer 2',
  'Energizer 3',
];

/** Pallet offers ship as a single fixed bundle (all SKUs), not pick-one lines. */
const isFixedPalletOffer = (offer: Pick<Offer, 'offerTier'>): boolean =>
  /pallet/i.test(offer.offerTier || '');

/** Client: hide “Save 0%” on Energizer Specialty — not shown on card. */
const showSaveOnOfferCard = (offer: Pick<Offer, 'offerId' | 'save'>, lineSave?: string): boolean => {
  if (offer.offerId === 'Energizer 3') return false;
  const s = (lineSave ?? offer.save ?? '').trim();
  return s.length > 0 && s !== '-';
};

const TTHG27_NAV_PILLS: { label: string; offerId: string }[] = [
  { label: 'Pallet', offerId: 'Eveready 1' },
  { label: 'Pallet 2', offerId: 'Eveready 2' },
  { label: 'Max 10', offerId: 'Energizer 1' },
  { label: 'Wash', offerId: 'ArmorAll 1' },
  { label: 'Jelly Belly', offerId: 'ArmorAll 2' },
  { label: 'Wipes', offerId: 'ArmorAll 3' },
  { label: 'Torch', offerId: 'Energizer 2' },
  { label: 'Specialty', offerId: 'Energizer 3' },
];

interface CartItem {
  offerId: string;
  offerTier?: string;
  quantity: number;
  description: string;
  cost: string;
  dropMonth?: string;
  fixedBundle?: boolean;
  lockQuantity?: boolean;
  minQuantity?: number;
}

interface TthgLegacyOffersListingProps {
  userData: { fullName: string; storeNo: string; position: string };
  storeData: { storeName: string; banner: string };
  onSelectOffer: (offerId: string) => void;
  onBack: () => void;
  onGoToCart: () => void;
  cartItemCount: number;
  cartItems: CartItem[];
  onAddToCart: (items: CartItem[]) => void;
  onUpdateCartLineQuantity?: (offerId: string, description: string, quantity: number, minQuantity?: number) => void;
  onRemoveCartLine?: (offerId: string, description: string) => void;
}

const TthgLegacyOffersListing: React.FC<TthgLegacyOffersListingProps> = ({
  userData,
  storeData,
  onSelectOffer: _onSelectOffer,
  onBack,
  onGoToCart,
  cartItemCount,
  cartItems,
  onAddToCart,
  onUpdateCartLineQuantity,
  onRemoveCartLine,
}) => {
  const listingRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);

  const onUpdateCartQuantity = useCallback(
    (offerId: string, quantity: number, offerTier?: string) => {
      const line = cartItems.find(
        (i) =>
          i.offerId === offerId &&
          (offerTier ? (i.offerTier || '') === offerTier : true),
      );
      const description = line?.description;
      if (!description) return;
      if (quantity <= 0 && onRemoveCartLine) {
        onRemoveCartLine(offerId, description);
      } else if (onUpdateCartLineQuantity) {
        onUpdateCartLineQuantity(offerId, description, quantity);
      }
    },
    [cartItems, onRemoveCartLine, onUpdateCartLineQuantity],
  );
  const [orderedOffers, setOrderedOffers] = useState<Offer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [quantities, setQuantities] = useState<{ [offerId: string]: number }>({});
  /** Multi-SKU range offers: order complete bundle or pick individual lines. */
  const [offerOrderModeByOffer, setOfferOrderModeByOffer] = useState<Record<string, 'full' | 'split'>>({});
  const [selectedOfferForModal, setSelectedOfferForModal] = useState<string | null>(null);

  const getBrandLogo = (brand: string): string => {
    const brandLower = brand.toLowerCase();
    if (brandLower.includes('eveready')) {
      return publicAsset('products/eready.png');
    } else if (brandLower.includes('energizer')) {
      return publicAsset('products/energizer.png');
    } else if (brandLower.includes('armor')) {
      return publicAsset('products/aall.png');
    }
    return '';
  };

  const getOfferCardImage = (offerId: string): string | null => {
    const offerKey = offerId.toLowerCase();
    // Map offer IDs to their card images
    if (offerKey === 'energizer 7') {
      return publicAsset('products/maxmod.png');
    } else if (offerKey === 'energizer 8') {
      return publicAsset('products/hl.png');
    } else if (offerKey === 'energizer 9') {
      return publicAsset('products/torch.png');
    } else if (offerKey === 'armorall 3') {
      return publicAsset('products/wipes.png');
    } else if (offerKey === 'armorall 2') {
      return publicAsset('products/jbelly.png');
    } else if (offerKey === 'armorall 1') {
      return publicAsset('products/wash.png');
    } else if (offerKey === 'armorall 4') {
      return publicAsset('products/slr.png');
    } else if (offerKey === 'armorall 5') {
      return publicAsset('products/fragrances.png');
    } else if (offerKey === 'energizer 1') {
      return publicAsset('products/max10.png');
    } else if (offerKey === 'energizer 2') {
      return publicAsset('products/dolph.png');
    } else if (offerKey === 'energizer 3') {
      return publicAsset('products/special.png');
    } else if (offerKey === 'energizer 4' || offerKey === 'energizer 5' || offerKey === 'energizer 6') {
      return publicAsset('products/1614.png');
    } else if (offerKey === 'eveready 1' || offerKey === 'eveready 2' || offerKey === 'eveready 3') {
      return publicAsset('products/hd50.png');
    }
    // Add more mappings here as needed
    return null;
  };

  useEffect(() => {
    fetchOffers();
  }, []);

  const fetchOffers = async () => {
    try {
      setLoading(true);
      const response = await axios.get(offersUrl());
      const allOffers: Offer[] = normalizeOffers(response.data);
      if (allOffers.length === 0) {
        throw new Error('Offers payload empty or invalid');
      }

      const byId = new Map(allOffers.map((o) => [o.offerId, o]));
      const ordered: Offer[] = [];
      for (const id of TTHG27_OFFER_DISPLAY_ORDER) {
        const offer = byId.get(id);
        if (offer) ordered.push(offer);
      }
      for (const offer of allOffers) {
        if (!TTHG27_OFFER_DISPLAY_ORDER.includes(offer.offerId)) {
          ordered.push(offer);
        }
      }
      setOrderedOffers(ordered);
      setError('');
    } catch (err) {
      console.error('Error fetching offers:', err);
      setError('Failed to load offers. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const formatTotalCost = (cost: string): string => {
    if (!cost || cost === '-' || cost.trim() === '') return 'N/A';
    const num = parseFloat(cost);
    return isNaN(num) ? cost : `$${num.toFixed(2)}`;
  };

  const linePackCostExGst = (line: DescriptionItem, offer: Offer): number => {
    const lineTotal = parseFloat(line.lineTotalExGst || '');
    if (!Number.isNaN(lineTotal) && lineTotal > 0) return lineTotal;
    const unit = parseFloat(line.unitExGst || '');
    if (!Number.isNaN(unit) && unit > 0) return unit;
    const fallback = parseFloat(offer.expoChargeBackCost || '');
    return Number.isNaN(fallback) ? 0 : fallback;
  };

  const getLineCartQuantity = (offerId: string, description: string): number => {
    const line = cartItems.find((i) => i.offerId === offerId && i.description === description);
    return line?.quantity ?? 0;
  };

  const getFixedBundleCartQuantity = (offer: Offer): number => {
    const row = cartItems.find((i) => i.offerId === offer.offerId && i.fixedBundle);
    if (row) return row.quantity;
    const legacy = cartItems.find(
      (i) => i.offerId === offer.offerId && i.description === offer.offerGroup,
    );
    return legacy?.quantity ?? 0;
  };

  const clearLooseLinesForOffer = (offerId: string) => {
    if (!onRemoveCartLine) return;
    cartItems
      .filter((i) => i.offerId === offerId && !i.fixedBundle)
      .forEach((i) => onRemoveCartLine(offerId, i.description));
  };

  const clearFullBundleForOffer = (offer: Offer) => {
    if (!onRemoveCartLine) return;
    if (getFixedBundleCartQuantity(offer) <= 0) return;
    onRemoveCartLine(offer.offerId, offer.offerGroup);
  };

  const getOfferOrderMode = (offer: Offer): 'full' | 'split' => {
    const fromUi = offerOrderModeByOffer[offer.offerId];
    if (fromUi) return fromUi;
    if (getFixedBundleCartQuantity(offer) > 0) return 'full';
    const hasSplitLines = cartItems.some(
      (i) =>
        i.offerId === offer.offerId &&
        !i.fixedBundle &&
        offer.descriptions.some((d) => d.description === i.description),
    );
    if (hasSplitLines) return 'split';
    return 'full';
  };

  const setOfferOrderMode = (offer: Offer, mode: 'full' | 'split') => {
    const current = getOfferOrderMode(offer);
    setOfferOrderModeByOffer((prev) => ({ ...prev, [offer.offerId]: mode }));
    if (current === mode) return;
    if (mode === 'full') clearLooseLinesForOffer(offer.offerId);
    else clearFullBundleForOffer(offer);
  };

  const handleSplitLineQuantityChange = (offer: Offer, line: DescriptionItem, delta: number) => {
    const description = line.description;
    if (!description) return;

    const orderedQuantity = getLineCartQuantity(offer.offerId, description);
    const newQuantity = Math.max(0, orderedQuantity + delta);
    const offerTier = offer.offerTier !== 'Range Offer' ? offer.offerTier : undefined;
    const packCost = linePackCostExGst(line, offer);

    if (newQuantity === 0) {
      if (onRemoveCartLine) onRemoveCartLine(offer.offerId, description);
      return;
    }

    if (orderedQuantity > 0 && onUpdateCartLineQuantity) {
      onUpdateCartLineQuantity(offer.offerId, description, newQuantity);
      return;
    }

    clearFullBundleForOffer(offer);
    onAddToCart([
      {
        offerId: offer.offerId,
        offerTier,
        quantity: newQuantity,
        description,
        cost: packCost.toFixed(2),
      },
    ]);
  };

  const handleFullBundleQuantityChange = (offer: Offer, delta: number) => {
    const description = offer.offerGroup;
    const orderedQuantity = getFixedBundleCartQuantity(offer);
    const newQuantity = Math.max(0, orderedQuantity + delta);
    const offerTier = offer.offerTier !== 'Range Offer' ? offer.offerTier : undefined;
    const packCost = parseFloat(offer.expoChargeBackCost) || 0;

    if (newQuantity === 0) {
      if (onRemoveCartLine) onRemoveCartLine(offer.offerId, description);
      return;
    }
    if (orderedQuantity > 0 && onUpdateCartLineQuantity) {
      onUpdateCartLineQuantity(offer.offerId, description, newQuantity);
      return;
    }
    clearLooseLinesForOffer(offer.offerId);
    onAddToCart([
      {
        offerId: offer.offerId,
        offerTier,
        quantity: newQuantity,
        description,
        cost: packCost.toFixed(2),
        minQuantity: 1,
        lockQuantity: true,
        fixedBundle: true,
      },
    ]);
  };

  /** Offers with no SKU rows in the list API — whole-offer add (legacy). */
  const handleLegacyOfferQuantityChange = (offer: Offer, delta: number) => {
    const description = offer.offerGroup;
    const orderedQuantity = getLineCartQuantity(offer.offerId, description);
    const newQuantity = Math.max(0, orderedQuantity + delta);
    const offerTier = offer.offerTier !== 'Range Offer' ? offer.offerTier : undefined;
    const packCost = parseFloat(offer.expoChargeBackCost) || 0;

    if (newQuantity === 0) {
      if (onRemoveCartLine) onRemoveCartLine(offer.offerId, description);
      return;
    }
    if (orderedQuantity > 0 && onUpdateCartLineQuantity) {
      onUpdateCartLineQuantity(offer.offerId, description, newQuantity);
      return;
    }
    onAddToCart([
      {
        offerId: offer.offerId,
        offerTier,
        quantity: newQuantity,
        description,
        cost: packCost.toFixed(2),
      },
    ]);
  };

  const handleAddToCart = (offer: Offer) => {
    const quantity = quantities[offer.offerId] || 0;
    if (quantity <= 0) return;

    const costPerUnit = parseFloat(offer.expoChargeBackCost) || 0;

    onAddToCart([{
      offerId: offer.offerId,
      offerTier: offer.offerTier !== 'Range Offer' ? offer.offerTier : undefined,
      quantity: quantity,
      description: offer.offerGroup,
      cost: costPerUnit.toFixed(2)
    }]);

    // Reset quantity after adding
    setQuantities(prev => ({ ...prev, [offer.offerId]: 0 }));
  };

  const handleViewDetails = (offerId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedOfferForModal(offerId);
  };

  const scrollToOffer = (offerId: string) => {
    const element = document.getElementById(`offer-${offerId.replace(/\s+/g, '-')}`);
    const header = headerRef.current;
    if (!element) return;
    const headerBottom = header ? header.getBoundingClientRect().bottom : 120;
    const elementPosition = element.getBoundingClientRect().top + window.pageYOffset;
    window.scrollTo({
      top: elementPosition - headerBottom - 12,
      behavior: 'smooth',
    });
  };

  const renderBundleLinesTable = (offer: Offer, showLineTotals: boolean) => (
    <table className="offer-descriptions-table tthg-offer-lines-table">
      <thead>
        <tr>
          <th>Product</th>
          <th>Min qty</th>
          {showLineTotals && <th className="tthg-offer-lines-table-money">Line (ex GST)</th>}
        </tr>
      </thead>
      <tbody>
        {offer.descriptions.map((line, idx) => (
          <tr key={`${line.description}-${idx}`}>
            <td>{line.description}</td>
            <td>{line.qty || '—'}</td>
            {showLineTotals && (
              <td className="tthg-offer-lines-table-money">
                {line.lineTotalExGst && line.lineTotalExGst !== '-'
                  ? formatTotalCost(line.lineTotalExGst)
                  : '—'}
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );

  const renderQtyControls = (
    orderedQuantity: number,
    onDelta: (delta: number) => void,
    compact?: boolean,
  ) => (
    <div
      className={`offer-quantity-controls ${orderedQuantity > 0 ? 'ordered' : ''} ${compact ? 'tthg-offer-inline-qty' : ''}`}
    >
      <button
        type="button"
        className="qty-btn qty-minus"
        aria-label="Decrease quantity"
        onClick={(e) => {
          e.stopPropagation();
          onDelta(-1);
        }}
      >
        -
      </button>
      <span className={`qty-display ${orderedQuantity > 0 ? 'qty-locked' : ''}`}>{orderedQuantity}</span>
      <button
        type="button"
        className="qty-btn qty-plus"
        aria-label="Increase quantity"
        onClick={(e) => {
          e.stopPropagation();
          onDelta(1);
        }}
      >
        +
      </button>
    </div>
  );

  const renderOfferCard = (offer: Offer) => {
    const brandLogo = getBrandLogo(offer.brand);
    const fixedPallet = isFixedPalletOffer(offer);
    const multiSkuRange = offer.descriptions.length > 1 && !fixedPallet;
    const orderMode = multiSkuRange ? getOfferOrderMode(offer) : 'full';
    const singleLine = offer.descriptions.length === 1 ? offer.descriptions[0] : null;
    const fullBundleQty = getFixedBundleCartQuantity(offer);
    const singleLineQty = singleLine
      ? getLineCartQuantity(offer.offerId, singleLine.description)
      : getLineCartQuantity(offer.offerId, offer.offerGroup);

    return (
      <div
        key={offer.offerId}
        id={`offer-${offer.offerId.replace(/\s+/g, '-')}`}
        className="offer-card tthg-legacy-offer-card"
      >
        <div className="offer-card-top">
          {brandLogo && (
            <img
              src={brandLogo}
              alt={`${offer.brand} Logo`}
              className={`offer-brand-logo ${offer.brand.toLowerCase().includes('armor') ? 'armor-logo' : ''}`}
            />
          )}
          <div className="offer-group">{offer.offerGroup}</div>
        </div>
        {offer.offerId === 'Energizer 7' ? (
          <div className="offer-tier-badge tier-display-component">Display Pre-Pack</div>
        ) : (
          offer.offerTier &&
          offer.offerTier !== 'Range Offer' && (
            <div
              className={`offer-tier-badge tier-${offer.offerTier.toLowerCase().replace(/\s+/g, '-').replace(/\//g, '-')}`}
            >
              {offer.offerTier}
            </div>
          )
        )}
        {getOfferCardImage(offer.offerId) && (
          <div className="offer-product-image-container tthg-legacy-hero-slot">
            <img
              src={getOfferCardImage(offer.offerId)!}
              alt={`${offer.offerGroup} Product`}
              className="offer-product-image tthg-legacy-hero-img"
            />
          </div>
        )}
        {fixedPallet && offer.descriptions.length > 0 && (
          <>
            {renderBundleLinesTable(offer, true)}
            <div className="offer-highlights tthg-offer-bundle-total">
              {offer.expoChargeBackCost && offer.expoChargeBackCost !== '-' && (
                <div className="offer-cost">
                  <span className="highlight-label">Pallet total (ex GST)</span>
                  <span className="highlight-value">{formatTotalCost(offer.expoChargeBackCost)}</span>
                </div>
              )}
              {showSaveOnOfferCard(offer) && <div className="offer-save">Save: {offer.save}</div>}
            </div>
            {renderQtyControls(fullBundleQty, (d) => handleFullBundleQuantityChange(offer, d))}
          </>
        )}
        {multiSkuRange && (
          <>
            <div className="tthg-offer-mode-toggle" role="tablist" aria-label={`Order mode for ${offer.offerGroup}`}>
              <button
                type="button"
                role="tab"
                aria-selected={orderMode === 'full'}
                className={`tthg-offer-mode-btn ${orderMode === 'full' ? 'is-active' : ''}`}
                onClick={() => setOfferOrderMode(offer, 'full')}
              >
                Full offer
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={orderMode === 'split'}
                className={`tthg-offer-mode-btn ${orderMode === 'split' ? 'is-active' : ''}`}
                onClick={() => setOfferOrderMode(offer, 'split')}
              >
                Split offer
              </button>
            </div>
            {orderMode === 'full' ? (
              <>
                {renderBundleLinesTable(offer, true)}
                <div className="offer-highlights tthg-offer-bundle-total">
                  {offer.expoChargeBackCost && offer.expoChargeBackCost !== '-' && (
                    <div className="offer-cost">
                      <span className="highlight-label">Offer total (ex GST)</span>
                      <span className="highlight-value">{formatTotalCost(offer.expoChargeBackCost)}</span>
                    </div>
                  )}
                  {showSaveOnOfferCard(offer) && <div className="offer-save">Save: {offer.save}</div>}
                </div>
                {renderQtyControls(fullBundleQty, (d) => handleFullBundleQuantityChange(offer, d))}
              </>
            ) : (
              <>
                <p className="tthg-offer-split-hint">Add only the lines you want — leave others out.</p>
                <table className="offer-descriptions-table tthg-offer-lines-table tthg-offer-split-table">
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th>Min qty</th>
                      <th className="tthg-offer-lines-table-money">Line (ex GST)</th>
                      <th className="tthg-offer-lines-table-qty">Order</th>
                    </tr>
                  </thead>
                  <tbody>
                    {offer.descriptions.map((line, idx) => {
                      const lineQty = getLineCartQuantity(offer.offerId, line.description);
                      return (
                        <tr key={`${line.description}-${idx}`}>
                          <td>{line.description}</td>
                          <td>{line.qty || '—'}</td>
                          <td className="tthg-offer-lines-table-money">
                            {line.lineTotalExGst && line.lineTotalExGst !== '-'
                              ? formatTotalCost(line.lineTotalExGst)
                              : '—'}
                          </td>
                          <td className="tthg-offer-lines-table-qty">
                            {renderQtyControls(lineQty, (delta) =>
                              handleSplitLineQuantityChange(offer, line, delta),
                              true,
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </>
            )}
          </>
        )}
        {!fixedPallet && !multiSkuRange && offer.descriptions.length > 0 && singleLine && (
          <>
            <table className="offer-descriptions-table tthg-offer-lines-table">
              <tbody>
                <tr>
                  <td>{singleLine.description}</td>
                  <td>{singleLine.qty || '—'}</td>
                  <td className="tthg-offer-lines-table-money">
                    {singleLine.lineTotalExGst && singleLine.lineTotalExGst !== '-'
                      ? formatTotalCost(singleLine.lineTotalExGst)
                      : '—'}
                  </td>
                </tr>
              </tbody>
            </table>
            {showSaveOnOfferCard(offer, singleLine.save) && (
              <div className="offer-save">Save: {singleLine.save || offer.save}</div>
            )}
            {renderQtyControls(singleLineQty, (delta) =>
              handleSplitLineQuantityChange(offer, singleLine, delta),
            )}
          </>
        )}
        {!fixedPallet && !multiSkuRange && offer.descriptions.length === 0 && (
          <>
            {showSaveOnOfferCard(offer) && <div className="offer-save">Save: {offer.save}</div>}
            <div className="offer-highlights">
              {offer.expoChargeBackCost && offer.expoChargeBackCost !== '-' && (
                <div className="offer-cost">
                  <span className="highlight-label">Expo Charge Back:</span>
                  <span className="highlight-value">{formatTotalCost(offer.expoChargeBackCost)}</span>
                </div>
              )}
            </div>
          </>
        )}
        {!fixedPallet && !multiSkuRange && offer.descriptions.length === 0 &&
          renderQtyControls(singleLineQty, (delta) => handleLegacyOfferQuantityChange(offer, delta))}
        <button
          type="button"
          className="tthg-view-offer-btn"
          onClick={(e) => handleViewDetails(offer.offerId, e)}
        >
          View offer
        </button>
      </div>
    );
  };

  const cartTotal = cartTotalExGst(cartItems);
  const minDropCheck = validateMinOrderPerDrop(cartItems);
  const cartMinBlockMessage = minDropCheck.ok ? '' : minDropCheck.message;
  const canOpenOrderSummary = cartItemCount === 0 || minDropCheck.ok;

  useLayoutEffect(() => {
    const measure = () => {
      const header = headerRef.current;
      const root = listingRef.current;
      if (!header || !root) return;
      const bottom = header.getBoundingClientRect().bottom;
      root.style.setProperty('--tthg-fixed-header-clearance', `${Math.ceil(bottom) + 14}px`);
    };
    measure();
    const headerEl = headerRef.current;
    const ro = headerEl ? new ResizeObserver(measure) : null;
    if (headerEl && ro) ro.observe(headerEl);
    window.addEventListener('resize', measure);
    window.addEventListener('orientationchange', measure);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', measure);
      window.removeEventListener('orientationchange', measure);
    };
  }, [storeData.storeName, cartItemCount, cartTotal, orderedOffers.length]);

  if (loading) {
    return (
      <div className="offers-listing-container tthg-page-bg-fixed tthg-legacy-offers-listing">
        <div className="loading-message">Loading offers...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="offers-listing-container tthg-page-bg-fixed tthg-legacy-offers-listing">
        <div className="error-message">{error}</div>
      </div>
    );
  }

  return (
    <div
      ref={listingRef}
      className="offers-listing-container tthg-page-bg-fixed tthg-legacy-offers-listing"
    >
      <div ref={headerRef} className="offers-header tthg-legacy-offers-header">
        <button onClick={onBack} className="back-button">‹</button>
        <div className="store-info-container">
          <div className="store-info">
            <h2>{storeData.storeName}</h2>
          </div>
          <div className="offers-navigation">
            {TTHG27_NAV_PILLS.map((pill) => (
              <button
                key={pill.offerId}
                type="button"
                onClick={() => scrollToOffer(pill.offerId)}
                className="nav-button"
              >
                {pill.label}
              </button>
            ))}
          </div>
        </div>
        <button
          type="button"
          onClick={onGoToCart}
          disabled={!canOpenOrderSummary}
          className={`next-button tthg-cart-button ${cartItemCount > 0 ? 'has-items' : ''} ${
            cartItemCount > 0 && !canOpenOrderSummary ? 'below-min-order' : ''
          }`}
          title={cartItemCount > 0 && cartMinBlockMessage ? cartMinBlockMessage : undefined}
        >
          {cartItemCount > 0 ? (
            <span className="tthg-cart-lines">
              <span className="tthg-cart-line">
                <span className="tthg-cart-label">Cart</span>
                <span className="tthg-cart-num">{cartItemCount}</span>
              </span>
              <span className="tthg-cart-line">
                <span className="tthg-cart-label">{formatExGstAud(cartTotal)}</span>
              </span>
            </span>
          ) : (
            <span className="tthg-cart-empty">Cart</span>
          )}
        </button>
      </div>

      <div className="offers-content tthg-legacy-offers-content">
        <div className="offers-grid tthg-legacy-offers-grid">
          {orderedOffers.map((offer) => renderOfferCard(offer))}
        </div>
      </div>
      {selectedOfferForModal && (
        <TthgLegacyOfferDetailModal
          offerId={selectedOfferForModal}
          onClose={() => setSelectedOfferForModal(null)}
        />
      )}
    </div>
  );
};

export default TthgLegacyOffersListing;
