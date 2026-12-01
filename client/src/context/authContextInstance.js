import { createContext, useContext } from "react";

export const defaultAuthValue = {
  user: null,
  token: null,
  ready: false,
  isAuthenticated: false,
  login: async () => {},
  signup: async () => {},
  register: async () => {},
  forgotPassword: async () => {},
  resetPassword: async () => {},
  loginAsDemo: async () => {},
  logout: async () => {},
};

export const AuthContext = createContext(defaultAuthValue);

export function useAuth() {
  const context = useContext(AuthContext);
  return context || defaultAuthValue;
}

export default AuthContext;
