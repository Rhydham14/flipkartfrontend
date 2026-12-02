// Plain-language names for Flipkart's technical order statuses.
export const STATUS = {
  APPROVED: ['New order – pack it', 'todo'],
  PACKING_IN_PROGRESS: ['Being packed', 'todo'],
  PACKED: ['Packed – waiting for pickup', 'todo'],
  READY_TO_DISPATCH: ['Ready for pickup', 'todo'],
  FORM_FAILED: ['Needs your attention', 'todo'],
  SHIPPED: ['Shipped', 'shipped'],
  DELIVERED: ['Delivered', 'delivered'],
  CANCELLED: ['Cancelled', 'cancelled'],
};

export const statusText = (s) => STATUS[s]?.[0] || (s ? s.replace(/_/g, ' ').toLowerCase() : '—');

export const GROUPS = [
  ['todo', 'To pack & send'],
  ['shipped', 'Shipped'],
  ['delivered', 'Delivered'],
  ['cancelled', 'Cancelled'],
];

export const STATES_IN = (group) => Object.entries(STATUS).filter(([, v]) => v[1] === group).map(([k]) => k);

export const COURIER = { ekl: 'Ekart Logistics' };

// "Send by" text: late / today / upcoming
export function sendBy(dispatchBy, state) {
  if (!dispatchBy || !STATUS[state] || STATUS[state][1] !== 'todo') return null;
  const ms = new Date(dispatchBy) - Date.now();
  const days = Math.ceil(Math.abs(ms) / 864e5);
  if (ms < 0) return { text: `Late by ${days} day${days > 1 ? 's' : ''}`, tone: 'late' };
  if (ms < 864e5) return { text: 'Send today', tone: 'soon' };
  return { text: `Send within ${days} days`, tone: 'ok' };
}

export const ago = (d) => {
  if (!d) return 'never';
  const m = Math.round((Date.now() - new Date(d)) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h} hr ago` : `${Math.round(h / 24)} days ago`;
};
