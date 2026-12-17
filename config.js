// Edit this file to change hours, slots, closed days and prices, then redeploy.
export default {
  open: '09:00',
  close: '19:00',
  slotMin: 60,          // minutes per slot
  capacity: 2,          // cars per slot
  daysAhead: 14,
  closedDays: [],       // 0 = Sunday ... 6 = Saturday, e.g. [0] to close on Sundays
  blockedDates: [],     // e.g. ['2026-12-25']
  prices: {             // leave '' to show "Ask for price"
    wash: '', deep: '', ppf: '', ceramic: '', denting: '', painting: ''
  }
};
