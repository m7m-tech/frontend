// Sign-up answers the API has no fields for yet (what the business sells,
// where it sells, weekly volume, delivery cities, fleet size, national
// address). They're kept on this device, keyed by email, so the app can
// show them (e.g. "What you sell" in Settings and the Home subtitle) — they
// are NOT sent to the backend.
const KEY = "routex-onboarding";

const readAll = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "{}");
  } catch {
    return {};
  }
};

export const saveOnboarding = (email, answers) => {
  if (!email) return;
  try {
    const all = readAll();
    all[email.toLowerCase()] = { ...(all[email.toLowerCase()] || {}), ...answers };
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    /* storage unavailable */
  }
};

export const readOnboarding = (email) => (email ? readAll()[email.toLowerCase()] || {} : {});
