/** Runtime configuration resolved from Vite env variables at build time. */
export const env = {
  apiBaseUrl:
    (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') || '/api/v1',
};
