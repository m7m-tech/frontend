# Auth screen images

Export these frames from the Figma file ("RouteX For TaQat") and drop them
here with exactly these names (`.png`, `.jpg`, `.webp` or `.svg`). They are
picked up automatically by `src/components/auth/authAssets.js` — no code
change needed. Until a file exists, the screen falls back to the image noted.

| File name                  | Used on                                   | Fallback today            |
| -------------------------- | ----------------------------------------- | ------------------------- |
| `login-delivery-company`   | Login, "Delivery company" selected (man)  | `loginHero.png` (woman)   |
| `login-business`           | Login, "Business owner" selected (woman)  | `loginHero.png`           |
| `signup`                   | Sign-up steps (courier + RouteX van)      | `signupImg.png`           |
| `reset-password`           | Forgot / check email / new password       | `verifyEmail.png`         |
| `check-email`              | Envelope above the 6-digit code boxes     | drawn envelope icon       |
