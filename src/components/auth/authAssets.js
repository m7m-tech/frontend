import loginHero from "../../assets/loginHero.png";
import signupHero from "../../assets/signupImg.png";
import verifyHero from "../../assets/verifyEmail.png";

// Design images that aren't in the repo yet are picked up automatically from
// src/assets/auth/ when exported there under these names (any of png / jpg /
// webp / svg). Until then each slot falls back to the closest existing image.
// See src/assets/auth/README.md.
const files = import.meta.glob("../../assets/auth/*.{png,jpg,jpeg,webp,svg}", { eager: true, import: "default" });

const pick = (name) =>
  Object.entries(files).find(([path]) => path.split("/").pop().replace(/\.[^.]+$/, "") === name)?.[1] || null;

export const AUTH_IMAGES = {
  loginBusiness: pick("login-business") || loginHero,
  loginCompany: pick("login-delivery-company") || loginHero,
  signup: pick("signup") || signupHero,
  resetPassword: pick("reset-password") || verifyHero,
  checkEmail: pick("check-email"), // null → drawn envelope icon
};
