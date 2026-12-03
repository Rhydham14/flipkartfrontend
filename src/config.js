// All client settings come from Vite env vars (.env locally, Vercel project settings in production).
const env = import.meta.env;

export const FLIPKART_SITE_URL = env.VITE_FLIPKART_SITE_URL || 'https://www.flipkart.com';
export const SELLER_HUB_URL = (env.VITE_FLIPKART_SELLER_HUB_URL || 'https://seller.flipkart.com').replace(/\/$/, '');
export const GEMINI_KEY_URL = env.VITE_GEMINI_KEY_URL || 'https://aistudio.google.com/apikey';
