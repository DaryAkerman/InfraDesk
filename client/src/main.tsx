import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./index.css";
import { MsalProvider } from "@azure/msal-react";
import { msalInstance } from "./auth/msalInstance";

// Let MsalProvider handle initialize() and handleRedirectPromise() internally.
// Pre-initializing the instance here causes MsalProvider to start with
// inProgress=None, creating a race where ProtectedRoute calls loginRedirect
// before handleRedirectPromise has run — triggering interaction_in_progress.
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <MsalProvider instance={msalInstance}>
      <App />
    </MsalProvider>
  </React.StrictMode>
);