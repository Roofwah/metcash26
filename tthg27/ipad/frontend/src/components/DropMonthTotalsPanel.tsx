import React from 'react';
import { CHANNEL } from '../config/channel';
import {
  dropMonthShortLabel,
  formatExGstAud,
  sortedDropMonthKeys,
  totalsExGstByDropMonth,
  type MinOrderCartLine,
} from '../utils/minOrderByDrop';

import './DropMonthTotalsPanel.css';

type Props = {
  cartItems: MinOrderCartLine[];
  minExGst?: number;
};

const DropMonthTotalsPanel: React.FC<Props> = ({
  cartItems,
  minExGst = CHANNEL.minOrderExGstAud,
}) => {
  const byMonth = totalsExGstByDropMonth(cartItems);
  const months = sortedDropMonthKeys(byMonth);
  if (months.length === 0) return null;

  return (
    <section className="drop-month-totals" aria-label="Minimum order by delivery month">
      <h2 className="drop-month-totals-heading">
        Delivery month totals <span className="drop-month-totals-hint">(min {formatExGstAud(minExGst)} ex GST each)</span>
      </h2>
      <ul className="drop-month-totals-list">
        {months.map((month) => {
          const value = byMonth[month] ?? 0;
          const met = value >= minExGst;
          const shortfall = Math.max(0, minExGst - value);
          return (
            <li
              key={month}
              className={`drop-month-totals-row ${met ? 'drop-month-totals-row--met' : 'drop-month-totals-row--short'}`}
            >
              <span className="drop-month-totals-month">{dropMonthShortLabel(month)}</span>
              <span className="drop-month-totals-value">{formatExGstAud(value)} ex GST</span>
              <span className="drop-month-totals-status">
                {met ? 'OK' : `Add ${formatExGstAud(shortfall)}`}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
};

export default DropMonthTotalsPanel;