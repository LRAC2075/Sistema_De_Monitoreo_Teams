// frontend/src/types/auth.ts
export type UserRole = "admin" | "monitor" | "evaluador";

export interface User {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
}

export interface LoginResponse {
  access_token: string;
  token_type: "bearer";
  user: User;
}
