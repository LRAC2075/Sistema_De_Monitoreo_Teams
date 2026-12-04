// frontend/src/components/ProtectedRoute.tsx
import { useAuth } from "../context/useAuth";
import { LoginPage } from "./LoginPage";

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) {
    return <div style={{ textAlign: "center", padding: 48, color: "#64748b" }}>Cargando...</div>;
  }
  if (!user) return <LoginPage />;
  return <>{children}</>;
}
