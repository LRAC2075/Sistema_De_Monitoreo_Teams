import { AuthProvider } from "./context/AuthContext";
import { EventsStreamProvider } from "./context/EventsStreamProvider";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { MeetingGrid } from "./components/MeetingGrid";
import { useAuth } from "./context/useAuth";
import "./App.css";

function App() {
  return (
    <AuthProvider>
      <ProtectedRoute>
        <EventsStreamProvider>
          <div style={{ maxWidth: 1400, margin: "0 auto", padding: 24 }}>
            <AppHeader />
            <MeetingGrid />
          </div>
        </EventsStreamProvider>
      </ProtectedRoute>
    </AuthProvider>
  );
}

function AppHeader() {
  const { user, logout } = useAuth();
  return (
    <header style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", gap: 12, marginBottom: 16 }}>
      <span style={{ fontSize: 13, color: "#64748b" }}>
        {user?.full_name} <span style={{ opacity: 0.6 }}>({user?.role})</span>
      </span>
      <button onClick={logout} style={{ padding: "6px 12px", fontSize: 12 }}>Cerrar sesión</button>
    </header>
  );
}

export default App;
