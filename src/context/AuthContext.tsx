import { createContext, useContext } from 'react';

type AuthContextType = {
  isAuthenticated: boolean;
  isAuthResolved: boolean;
  handleLoginSuccess: () => void;
  handleLogout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType>({
  isAuthenticated: false,
  isAuthResolved: false,
  handleLoginSuccess: () => {},
  handleLogout: async () => {},
});

export const useAuth = () => useContext(AuthContext);

export default AuthContext;
