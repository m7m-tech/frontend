import api from "../api/axios";
import { unwrap } from "../api/envelope";

// Postman "1. Auth":
//   PATCH /auth/profile          multipart/form-data — all fields optional;
//                                companyName / registrationNumber / tga* are FLEET_OWNER only.
//                                profileImage: JPEG/PNG/WebP, max 5MB.
//   PATCH /auth/change-password  { currentPassword, newPassword, confirmNewPassword }

const PROFILE_FIELDS = [
  "firstName",
  "lastName",
  "phone",
  "country",
  "hearAboutUs",
  "companyName",
  "registrationNumber",
  "tgaLicenseNumber",
  "tgaLicenseExpiryDate",
];

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

export const validateImage = (file) => {
  if (!file) return null;
  if (!IMAGE_TYPES.includes(file.type)) return "Use a JPEG, PNG or WebP image.";
  if (file.size > MAX_IMAGE_BYTES) return "The image must be 5 MB or smaller.";
  return null;
};

// Sends only the fields present in `changes`, so untouched values are never
// overwritten with whatever a form happened to hold.
export const updateProfile = async (changes) => {
  const body = new FormData();
  for (const key of PROFILE_FIELDS) {
    if (changes[key] !== undefined && changes[key] !== null) body.append(key, changes[key]);
  }
  if (changes.profileImage instanceof File) body.append("profileImage", changes.profileImage);
  const { data } = await api.patch("/auth/profile", body);
  return unwrap(data);
};

export const changePassword = async ({ currentPassword, newPassword, confirmNewPassword }) => {
  const { data } = await api.patch("/auth/change-password", { currentPassword, newPassword, confirmNewPassword });
  return unwrap(data);
};
