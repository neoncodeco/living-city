import type { Role } from "./server";

export const canSetPrice = (role: Role) => role === "owner" || role === "editor";
export const canSetStatus = (role: Role) => role === "owner" || role === "editor" || role === "sales";
