import "@/App.css";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { Loading } from "@/components/shared";
import Layout from "@/components/Layout";

import Landing from "@/pages/Landing";
import Login from "@/pages/Login";
import Notifications from "@/pages/Notifications";
import Messages from "@/pages/Messages";
import ConsultationRoom from "@/pages/ConsultationRoom";
import CaseDetail from "@/pages/CaseDetail";

import CustomerHome from "@/pages/customer/Home";
import Search from "@/pages/customer/Search";
import ProfileCA from "@/pages/customer/ProfileCA";
import CustomerConsultations from "@/pages/customer/Consultations";
import CustomerCases from "@/pages/customer/Cases";
import CaseNew from "@/pages/customer/CaseNew";

import ProDashboard from "@/pages/pro/Dashboard";
import ProConsultations from "@/pages/pro/Consultations";
import ProCases from "@/pages/pro/Cases";
import ProServices from "@/pages/pro/Services";
import ProAvailability from "@/pages/pro/Availability";
import ProEarnings from "@/pages/pro/Earnings";
import ProProfile from "@/pages/pro/ProfileEdit";

import AdminOverview from "@/pages/admin/Overview";
import AdminVerifications from "@/pages/admin/Verifications";
import AdminUsers from "@/pages/admin/Users";
import AdminTransactions from "@/pages/admin/Transactions";
import AdminConsole from "@/pages/admin/Console";

function homeFor(role) {
  return role === "admin" ? "/admin" : role === "professional" ? "/pro" : "/app";
}

function Protected({ children, roles }) {
  const { user, booting } = useAuth();
  if (booting || user === undefined) return <Loading label="Starting CAConnect" />;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to={homeFor(user.role)} replace />;
  return children;
}

function PublicOnly({ children }) {
  const { user, booting } = useAuth();
  if (booting || user === undefined) return <Loading />;
  if (user) return <Navigate to={homeFor(user.role)} replace />;
  return children;
}

export default function App() {
  return (
    <div className="App">
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<PublicOnly><Landing /></PublicOnly>} />
          <Route path="/login" element={<PublicOnly><Login /></PublicOnly>} />

          <Route element={<Protected><Layout /></Protected>}>
            {/* Shared */}
            <Route path="/notifications" element={<Notifications />} />
            <Route path="/messages" element={<Messages />} />
            <Route path="/messages/:id" element={<Messages />} />
            <Route path="/room/:id" element={<ConsultationRoom />} />
            <Route path="/cases/:id" element={<CaseDetail />} />

            {/* Customer */}
            <Route path="/app" element={<Protected roles={["customer"]}><CustomerHome /></Protected>} />
            <Route path="/search" element={<Protected roles={["customer"]}><Search /></Protected>} />
            <Route path="/ca/:id" element={<Protected roles={["customer"]}><ProfileCA /></Protected>} />
            <Route path="/consultations" element={<Protected roles={["customer"]}><CustomerConsultations /></Protected>} />
            <Route path="/cases" element={<Protected roles={["customer"]}><CustomerCases /></Protected>} />
            <Route path="/cases/new/:proId" element={<Protected roles={["customer"]}><CaseNew /></Protected>} />

            {/* Professional */}
            <Route path="/pro" element={<Protected roles={["professional"]}><ProDashboard /></Protected>} />
            <Route path="/pro/consultations" element={<Protected roles={["professional"]}><ProConsultations /></Protected>} />
            <Route path="/pro/cases" element={<Protected roles={["professional"]}><ProCases /></Protected>} />
            <Route path="/pro/services" element={<Protected roles={["professional"]}><ProServices /></Protected>} />
            <Route path="/pro/availability" element={<Protected roles={["professional"]}><ProAvailability /></Protected>} />
            <Route path="/pro/earnings" element={<Protected roles={["professional"]}><ProEarnings /></Protected>} />
            <Route path="/pro/profile" element={<Protected roles={["professional"]}><ProProfile /></Protected>} />

            {/* Admin */}
            <Route path="/admin" element={<Protected roles={["admin"]}><AdminOverview /></Protected>} />
            <Route path="/admin/verifications" element={<Protected roles={["admin"]}><AdminVerifications /></Protected>} />
            <Route path="/admin/users" element={<Protected roles={["admin"]}><AdminUsers /></Protected>} />
            <Route path="/admin/transactions" element={<Protected roles={["admin"]}><AdminTransactions /></Protected>} />
            <Route path="/admin/console" element={<Protected roles={["admin"]}><AdminConsole /></Protected>} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </div>
  );
}
