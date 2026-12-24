export const CATEGORIES = [
  { id: 'food', label: 'Food & Drinks', color: '#C4552D', soft: '#F9EBE4' },
  { id: 'stay', label: 'Stay', color: '#2F6673', soft: '#E6F0F2' },
  { id: 'transport', label: 'Transport', color: '#4B6B46', soft: '#EAF1E8' },
  { id: 'activities', label: 'Activities', color: '#B37317', soft: '#FBF2E1' },
  { id: 'shopping', label: 'Shopping', color: '#7D546B', soft: '#F3ECF0' },
  { id: 'other', label: 'Other', color: '#606B66', soft: '#ECEFED' },
];

export const CATEGORY_MAP = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));

export const CURRENCIES = [
  { code: 'INR', symbol: '₹', name: 'Indian Rupee', decimals: 2, locale: 'en-IN' },
  { code: 'USD', symbol: '$', name: 'US Dollar', decimals: 2, locale: 'en-US' },
  { code: 'EUR', symbol: '€', name: 'Euro', decimals: 2, locale: 'en-IE' },
  { code: 'GBP', symbol: '£', name: 'British Pound', decimals: 2, locale: 'en-GB' },
  { code: 'JPY', symbol: '¥', name: 'Japanese Yen', decimals: 0, locale: 'ja-JP' },
  { code: 'THB', symbol: '฿', name: 'Thai Baht', decimals: 2, locale: 'th-TH' },
  { code: 'AED', symbol: 'د.إ', name: 'UAE Dirham', decimals: 2, locale: 'en-AE' },
  { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar', decimals: 2, locale: 'en-SG' },
  { code: 'AUD', symbol: 'A$', name: 'Australian Dollar', decimals: 2, locale: 'en-AU' },
  { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar', decimals: 2, locale: 'en-CA' },
];

export const CURRENCY_MAP = Object.fromEntries(CURRENCIES.map((c) => [c.code, c]));

export const PAYMENT_METHODS = ['UPI', 'Card', 'Cash', 'Bank Transfer'];

export const COVER_OPTIONS = [
  { id: 'goa', label: 'Coastal Sunset', src: '/covers/goa.jpg' },
  { id: 'kyoto', label: 'Autumn Alley', src: '/covers/kyoto.jpg' },
  { id: 'mountains', label: 'Mountain Pass', src: '/covers/mountains.jpg' },
];

export const MEMBER_COLORS = [
  '#C4552D',
  '#1D6A52',
  '#2F6673',
  '#9C6615',
  '#6E4C5E',
  '#4B6B46',
  '#8E3B46',
  '#3D5A80',
];
