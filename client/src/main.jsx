import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { HashRouter } from "react-router-dom";
import "./index.css";
import App from "./App.jsx";
import { ToastProvider } from "./context/ToastContext.jsx";
import { AuthProvider } from "./context/AuthContext.jsx";
import ServerWakeGate from "./components/ServerWakeGate.jsx";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <HashRouter>
      <ToastProvider>
        <ServerWakeGate>
          <AuthProvider>
            <App />
          </AuthProvider>
        </ServerWakeGate>
      </ToastProvider>
    </HashRouter>
  </StrictMode>
);
