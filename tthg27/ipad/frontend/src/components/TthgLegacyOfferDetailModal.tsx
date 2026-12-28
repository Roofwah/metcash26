import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { offersUrl } from '../api';
import { publicAsset } from '../config/channel';
import './TthgLegacyOfferDetailModal.css';

interface OfferItem {
  OFFER: string;
  'Offer Group': string;
  'Offer Tier': string;
  Description: string;
  Save: string;
  '$ GM': string;
  '% GM': string;
  Qty: string;
  'Expo Total Cost': string;
  Brand: string;
}

interface OfferDetailData {
  offerId: string;
  offerGroup: string;
  brand: string;
  range: string;
  hasTiers: boolean;
  tiers?: { [key: string]: OfferItem[] };
  items?: OfferItem[];
}

interface OfferDetailModalProps {
  offerId: string;
  onClose: () => void;
}

const TthgLegacyOfferDetailModal: React.FC<OfferDetailModalProps> = ({ offerId, onClose }) => {
  const [offerData, setOfferData] = useState<OfferDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    fetchOfferDetails();
  }, [offerId]);

  const fetchOfferDetails = async () => {
    try {
      setLoading(true);
      const response = await axios.get(offersUrl(offerId));
      setOfferData(response.data);
      setError('');
    } catch (err) {
      console.error('Error fetching offer details:', err);
      setError('Failed to load offer details. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="offer-detail-modal-overlay" onClick={onClose}>
        <div className="offer-detail-modal-content" onClick={(e) => e.stopPropagation()}>
          <div className="modal-loading">Loading...</div>
        </div>
      </div>
    );
  }

  if (error || !offerData) {
    return (
      <div className="offer-detail-modal-overlay" onClick={onClose}>
        <div className="offer-detail-modal-content" onClick={(e) => e.stopPropagation()}>
          <div className="modal-error">{error || 'Offer not found'}</div>
          <button className="modal-close-btn" onClick={onClose}>Close</button>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="offer-detail-modal-overlay" onClick={onClose}>
        <div className="offer-detail-modal-content" onClick={(e) => e.stopPropagation()}>
          <div className="modal-header">
            <h2>{offerData.offerGroup}</h2>
            <button className="close-button" onClick={onClose}>×</button>
          </div>
          
          <div className="modal-body">
            {/* Eveready Brand Card */}
            {(offerId.toLowerCase().includes('eveready 1') || offerId.toLowerCase().includes('eveready 2') || offerId.toLowerCase().includes('eveready 3')) && (
              <div className="eveready-brand-card">
                <div className="eveready-brand-content">
                  <img src={publicAsset('products/eready.png')} alt="Eveready Logo" className="eveready-logo" />
                  <div className="eveready-brand-text">
                    <h3 className="eveready-brand-headline">Always Trusted, Always Ready…EVEREADY</h3>
                    <p className="eveready-brand-description">Families with children seeking affordable, quality solutions in step with their ever-changing needs.</p>
                  </div>
                </div>
                <div className="eveready-brand-images">
                  <img src={publicAsset('products/hd50.png')} alt="Eveready Product" className="eveready-product-image" />
                </div>
              </div>
            )}

            {/* Energizer Brand Card */}
            {(offerId.toLowerCase().includes('energizer 1') || offerId.toLowerCase().includes('energizer 2') || offerId.toLowerCase().includes('energizer 3') || offerId.toLowerCase().includes('energizer 4') || offerId.toLowerCase().includes('energizer 5') || offerId.toLowerCase().includes('energizer 6')) && (
              <div className="energizer-brand-card">
                <div className="energizer-brand-content">
                  <img src={publicAsset('products/energizer.png')} alt="Energizer Logo" className="energizer-logo" />
                  <div className="energizer-brand-text">
                    <ul className="energizer-brand-bullets">
                      <li>Top Selling Skus</li>
                      <li>With Powerseal Technology</li>
                      <li>Hold power for up to 10 years</li>
                    </ul>
                    <p className="energizer-brand-description">Batteries value and volume growth is outpacing total store, based on shoppers buying into bigger pack sizes and looking for greater value via product quality, promotions and a wide selection.</p>
                  </div>
                </div>
                <div className="energizer-brand-images">
                  {offerId.toLowerCase().includes('energizer 3') ? (
                    <img src={publicAsset('products/special.png')} alt="Energizer Specialty Batteries" className="energizer-product-image" />
                  ) : offerId.toLowerCase().includes('energizer 2') ? (
                    <img src={publicAsset('products/dolph.png')} alt="Energizer & Dolphin Lights" className="energizer-product-image" />
                  ) : offerId.toLowerCase().includes('energizer 1') ? (
                    <img src={publicAsset('products/max10.png')} alt="Energizer Max AA & AAA" className="energizer-product-image" />
                  ) : (
                    <img src={publicAsset('products/1614.png')} alt="Energizer Product" className="energizer-product-image" />
                  )}
                </div>
              </div>
            )}

            {/* ArmorAll Brand Card */}
            {(offerId.toLowerCase().includes('armorall 1') || offerId.toLowerCase().includes('armorall 2') || offerId.toLowerCase().includes('armorall 3')) && (
              <div className="armorall-brand-card">
                <div className="armorall-brand-content">
                  <img src={publicAsset('products/aall.png')} alt="ArmorAll Logo" className="armorall-logo" />
                  <div className="armorall-brand-text">
                    <ul className="armorall-brand-bullets">
                      <li>Delivers Incredible Shine</li>
                      <li>Gently lifts away dirt that can cause scratches and swirls</li>
                      <li>Helps water beading on your paint</li>
                      <li>Delivers mirror-like shine as you wash</li>
                      <li>Reveals your paint's deep, radiant colour</li>
                    </ul>
                  </div>
                </div>
                <div className="armorall-brand-images">
                  <img
                    src={publicAsset(
                      offerId.toLowerCase().includes('armorall 3')
                        ? 'products/wipes.png'
                        : offerId.toLowerCase().includes('armorall 2')
                          ? 'products/jbelly.png'
                          : 'products/wash.png',
                    )}
                    alt="ArmorAll Product"
                    className="armorall-product-image"
                  />
                </div>
              </div>
            )}

            {/* Product Images for offers without brand cards */}
            {(() => {
              const offerKey = offerId.toLowerCase();
              let productImage: string | null = null;
              
              if (offerKey === 'energizer 7') {
                productImage = publicAsset('products/maxmod.png');
              } else if (offerKey === 'energizer 8') {
                productImage = publicAsset('products/hl.png');
              } else if (offerKey === 'energizer 9') {
                productImage = publicAsset('products/torch.png');
              } else if (offerKey === 'armorall 4') {
                productImage = publicAsset('products/slr.png');
              } else if (offerKey === 'armorall 5') {
                productImage = publicAsset('products/fragrances.png');
              }
              
              if (productImage) {
                return (
                  <div className="modal-product-image-section">
                    <img src={productImage} alt="Product" className="modal-product-image" />
                  </div>
                );
              }
              return null;
            })()}

            <div className="offer-info">
              <p><strong>Brand:</strong> {offerData.brand}</p>
              {offerData.range && <p><strong>Range:</strong> {offerData.range}</p>}
            </div>

            {offerData.hasTiers && offerData.tiers ? (
              <div className="offer-tiers">
                {Object.keys(offerData.tiers).map(tier => (
                  <div key={tier} className="tier-section">
                    <h3>{tier}</h3>
                    <table className="offer-items-table">
                      <thead>
                        <tr>
                          <th>Description</th>
                          <th>Qty</th>
                          <th>Save</th>
                          <th>Expo Total Cost</th>
                        </tr>
                      </thead>
                      <tbody>
                        {offerData.tiers?.[tier]?.map((item, idx) => (
                          <tr key={idx}>
                            <td>{item.Description}</td>
                            <td>{item.Qty}</td>
                            <td>{item.Save}</td>
                            <td>${parseFloat(item['Expo Total Cost'] || '0').toFixed(2)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ))}
              </div>
            ) : offerData.items ? (
              <div className="offer-items">
                <table className="offer-items-table">
                  <thead>
                    <tr>
                      <th>Description</th>
                      <th>Qty</th>
                      <th>Save</th>
                      <th>Expo Total Cost</th>
                    </tr>
                  </thead>
                  <tbody>
                    {offerData.items.map((item, idx) => (
                      <tr key={idx}>
                        <td>{item.Description}</td>
                        <td>{item.Qty}</td>
                        <td>{item.Save}</td>
                        <td>${parseFloat(item['Expo Total Cost'] || '0').toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </>
  );
};

export default TthgLegacyOfferDetailModal;

