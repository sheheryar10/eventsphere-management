import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { PageLoader } from "./ui";

export default function ProtectedRoute({ children, roles }) {
  const { user, initializing } = useAuth();

  // While the cookie session is being restored on first load, don't flash the
  // login page for an already signed-in visitor.
  if (initializing) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <PageLoader label="Restoring your session…" />
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/app" replace />;

  return children;
}
