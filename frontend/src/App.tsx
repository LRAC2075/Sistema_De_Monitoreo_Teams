// frontend/src/App.tsx
import { useState } from "react";

import { AuthProvider } from "./context/AuthContext";
import { useAuth } from "./context/useAuth";
import { EventsStreamProvider } from "./context/EventsStreamProvider";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { MeetingGrid } from "./components/MeetingGrid";
import { DashboardPage } from "./components/dashboard/DashboardPage";
import { AlertsProvider } from "./context/AlertsProvider";
import { AlertToast } from "./components/alerts/AlertToast";

import "./App.css";

type View = "dashboard" | "grid";

function App() {
  return (
    <AuthProvider>
      <ProtectedRoute>
        <EventsStreamProvider>
          <AlertsProvider>
            <AppShell />
          </AlertsProvider>
        </EventsStreamProvider>
      </ProtectedRoute>
    </AuthProvider>
  );
}

function AppShell() {
  const { user, logout } = useAuth();
  const [view, setView] = useState<View>("dashboard");

  return (
    <div style={{ maxWidth: 1400, margin: "0 auto", padding: 24 }}>
      <header className="app-header">
        <div className="app-brand">
          <span className="app-brand-dot" />
          Sistema de Monitoreo
        </div>
        <nav className="app-nav">
          <button
            className={view === "dashboard" ? "active" : ""}
            onClick={() => setView("dashboard")}
          >
            Dashboard
          </button>
          <button
            className={view === "grid" ? "active" : ""}
            onClick={() => setView("grid")}
          >
            Reuniones
          </button>
        </nav>
        <div className="app-user">
          <span>
            {user?.full_name} <small>({user?.role})</small>
          </span>
          <button onClick={logout}>Salir</button>
        </div>
      </header>

      {view === "dashboard" ? <DashboardPage /> : <MeetingGrid />}
      <AlertToast />
    </div>
  );
}

export default App;
