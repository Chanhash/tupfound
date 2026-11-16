import type { Role } from "../types";

export const MIN_PASSWORD_LENGTH = 8;

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export const MAX_DISPLAY_NAME_LENGTH = 50;

// Keep in sync with the backend's register schema and the profiles_username_format check.
export function isValidUsername(username: string): boolean {
  return /^[a-z0-9_]{3,20}$/.test(username);
}

export function homePathFor(role: Role): string {
  return role === "admin" ? "/admin" : "/home";
}
