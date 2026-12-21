import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import { useAuth } from "./context/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";
import Layout from "./components/Layout";
import { PageLoader } from "./components/ui";

// Route-level code splitting keeps the first paint light: each page (and the
// charting library used by dashboards) is downloaded only when it is visited.
const Landing = lazy(() => import("./pages/Landing"));
const Login = lazy(() => import("./pages/Login"));
const Register = lazy(() => import("./pages/Register"));
const VerifyEmail = lazy(() => import("./pages/VerifyEmail"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const NotFound = lazy(() => import("./pages/NotFound"));

const AttendeeDashboard = lazy(() => import("./pages/attendee/Dashboard"));
const BrowseExpos = lazy(() => import("./pages/attendee/BrowseExpos"));
const ExpoDetail = lazy(() => import("./pages/attendee/ExpoDetail"));
const Exhibitors = lazy(() => import("./pages/attendee/Exhibitors"));
const ExhibitorDetail = lazy(() => import("./pages/attendee/ExhibitorDetail"));
const MySchedule = lazy(() => import("./pages/attendee/MySchedule"));

const ExhibitorDashboard = lazy(() => import("./pages/exhibitor/Dashboard"));
const ExhibitorProfile = lazy(() => import("./pages/exhibitor/Profile"));

const AdminDashboard = lazy(() => import("./pages/admin/Dashboard"));
const AdminExpos = lazy(() => import("./pages/admin/Expos"));
const AdminExpoManage = lazy(() => import("./pages/admin/ExpoManage"));
const AdminUsers = lazy(() => import("./pages/admin/Users"));

const Messages = lazy(() => import("./pages/shared/Messages"));
const Feedback = lazy(() => import("./pages/shared/Feedback"));

// The public home page is always shown at "/" (even for logged-in users),
// so visitors always land on the landing page with Login / Sign up options.
const RoleHome = () => {
  const { user } = useAuth();
  if (user.role === "admin") return <AdminDashboard />;
  if (user.role === "exhibitor") return <ExhibitorDashboard />;
  return <AttendeeDashboard />;
};

const ExposIndex = () => {
  const { user } = useAuth();
  return user.role === "admin" ? <AdminExpos /> : <BrowseExpos />;
};

const ExpoPage = () => {
  const { user } = useAuth();
  return user.role === "admin" ? <AdminExpoManage /> : <ExpoDetail />;
};

const FullPageLoader = () => (
  <div className="flex min-h-screen items-center justify-center bg-slate-50">
    <PageLoader label="Loading EventSphere…" />
  </div>
);

export default function App() {
  return (
    <Suspense fallback={<FullPageLoader />}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/verify-email/:token" element={<VerifyEmail />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password/:token" element={<ResetPassword />} />

        <Route
          path="/app"
          element={
            <ProtectedRoute>
              <Layout />
            </ProtectedRoute>
          }
        >
          <Route index element={<RoleHome />} />
          <Route path="expos" element={<ExposIndex />} />
          <Route path="expos/:id" element={<ExpoPage />} />
          <Route path="messages" element={<Messages />} />
          <Route path="feedback" element={<Feedback />} />

          <Route
            path="exhibitors"
            element={
              <ProtectedRoute roles={["attendee"]}>
                <Exhibitors />
              </ProtectedRoute>
            }
          />
          <Route
            path="exhibitors/:id"
            element={
              <ProtectedRoute roles={["attendee"]}>
                <ExhibitorDetail />
              </ProtectedRoute>
            }
          />
          <Route
            path="schedule"
            element={
              <ProtectedRoute roles={["attendee"]}>
                <MySchedule />
              </ProtectedRoute>
            }
          />
          <Route
            path="profile"
            element={
              <ProtectedRoute roles={["exhibitor"]}>
                <ExhibitorProfile />
              </ProtectedRoute>
            }
          />
          <Route
            path="users"
            element={
              <ProtectedRoute roles={["admin"]}>
                <AdminUsers />
              </ProtectedRoute>
            }
          />
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
}
