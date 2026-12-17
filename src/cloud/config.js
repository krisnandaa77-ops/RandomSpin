// The same app runs in two ways: with a server (accounts, shared events, see server/api), or
// entirely inside one browser.
export const CLOUD = import.meta.env.VITE_CLOUD === '1';

export const SITE = 'spinthewinner.site';
