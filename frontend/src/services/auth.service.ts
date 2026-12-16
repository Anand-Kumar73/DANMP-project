import api from "./api";

export interface User {
  id: string;
  name: string;
  email: string;
  role: "END_USER" | "PROVIDER" | "MODERATOR" | "SUPER_ADMIN";
  is_active: boolean;
  is_email_verified: boolean;
}

export const authService = {
  async register(name: string, email: string, password: string): Promise<User> {
    const { data } = await api.post("/auth/register", { name, email, password });
    return data;
  },

  async login(email: string, password: string): Promise<string> {
    const { data } = await api.post("/auth/login", { email, password });
    sessionStorage.setItem("access_token", data.access_token);
    return data.access_token;
  },

  async getMe(): Promise<User> {
    const { data } = await api.get("/auth/me");
    return data;
  },

  async logout(): Promise<void> {
    await api.post("/auth/logout").catch(() => {});
    sessionStorage.removeItem("access_token");
  },
};
