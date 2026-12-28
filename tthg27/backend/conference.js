'use strict';

/** Approved business rules — TTHG 27 (Feb 2027). */
const CONFERENCE = {
  id: 'tthg27',
  name: 'Energizer TTHG 27',
  monthYear: '2027-02',
  orderDeadlineLabel: 'End of July 2027',
};

const MIN_ORDER_EX_GST_AUD = 500;

const DROP_MONTHS = ['March', 'May', 'July'];

const ORDER_CHANNEL = {
  IPAD: 'tthg27_ipad',
  KIOSK: 'tthg27_kiosk',
};

const OFFERS_CSV_DEV = 'offers.csv';

module.exports = {
  CONFERENCE,
  MIN_ORDER_EX_GST_AUD,
  DROP_MONTHS,
  ORDER_CHANNEL,
  OFFERS_CSV_DEV,
};