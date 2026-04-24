import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { AuthProvider } from "./auth/AuthProvider";
import { ProtectedRoute } from "./auth/ProtectedRoute";
import { DashboardPage } from "./pages/DashboardPage";
import { AppGwPage } from "./pages/AppGwPage";
import { IpGroupPage } from "./pages/IpGroupPage";
import { SettingsPage } from "./pages/SettingsPage";
import { SpokePage } from "./pages/SpokePage";
import { HomePage } from "./pages/HomePage";

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <HomePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/firewall"
            element={
              <ProtectedRoute>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/appgw"
            element={
              <ProtectedRoute>
                <AppGwPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/ipgroups"
            element={
              <ProtectedRoute>
                <IpGroupPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/settings"
            element={
              <ProtectedRoute>
                <SettingsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/spokes"
            element={
              <ProtectedRoute>
                <SpokePage />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>

      <Toaster
        position="bottom-right"
        toastOptions={{
          style: {
            background: "#1f2937",
            color: "#f3f4f6",
            border: "1px solid #374151",
            fontSize: "13px",
          },
        }}
      />
    </AuthProvider>
  );
}
