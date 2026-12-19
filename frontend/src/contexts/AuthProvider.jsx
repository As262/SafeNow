import { useEffect, useState } from "react";
import { logoutUser } from "../utils/api";
import { AuthContext } from "./AuthContext";

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem("safeNowUser"));
    } catch {
      return null;
    }
  });

  useEffect(() => {
    if (!user) sessionStorage.removeItem("safeNowUser");
  }, [user]);

  const login = (userData, token, refresh) => {
    // Store user data along with tokens
    const userWithToken = {
      ...userData,
      token,
      refresh,
    };
    setUser(userWithToken);
    sessionStorage.setItem("safeNowUser", JSON.stringify(userWithToken));
  };

  const updateUser = (updatedFields) => {
    setUser((prev) => {
      const updated = { ...prev, ...updatedFields };
      sessionStorage.setItem("safeNowUser", JSON.stringify(updated));
      return updated;
    });
  };

  const logout = async () => {
    try {
      await logoutUser();
    } catch {
      // Continue logout even if API call fails
    }
    setUser(null);
    sessionStorage.removeItem("safeNowUser");
  };

  const value = {
    user,
    login,
    logout,
    updateUser,
    isAuthenticated: !!user,
    isAdmin: user?.role === "admin",
    isHospital: user?.role === "hospital",
    isFire: user?.role === "fire",
    isNGO: user?.role === "ngo",
    isPolice: user?.role === "police",
    isServiceProvider: ["admin", "hospital", "fire", "ngo", "police"].includes(
      user?.role,
    ),
    loading: false,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
