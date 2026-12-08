
import React from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";

import LayoutDefault from "../components/Layout/LayoutDefault";
import Home from "../pages/Home";
import Rooms from "../pages/Rooms";
import RoomDetail from "../pages/RoomDetail";
import RequestStatus from "../pages/RequestStatus";
import Login from "../pages/Login";
import TenantHome from "../pages/TenantHome";
import PrivateRoutes from "../components/PrivateRoutes";
import TenantContract from "../pages/TenantContract";
import TenantInvoices from "../pages/TenantInvoices";
import TenantRepairs from "../pages/TenantRepairs";
import TenantNotifications from "../pages/TenantNotifications";
import TenantProfile from "../pages/TenantProfile";
import AdminPrivateRoutes from "../components/AdminPrivateRoutes";
import AdminLayout from "../components/Layout/AdminLayout";
import AdminLogin from "../pages/AdminLogin";
import AdminDashboard from "../pages/AdminDashboard";
import AdminRooms from "../pages/AdminRooms";
import AdminRentalRequests from "../pages/AdminRentalRequests";
import AdminTenants from "../pages/AdminTenants";
import AdminContracts from "../pages/AdminContracts";
import AdminInvoices from "../pages/AdminInvoices";
import AdminRepairs from "../pages/AdminRepairs";
import AdminNotifications from "../pages/AdminNotifications";
import AdminPasswordResets from "../pages/AdminPasswordResets";


function Router() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<LayoutDefault />}>
          <Route
            path="/"
            element={<Home />}
          />

          <Route
            path="/rooms"
            element={<Rooms />}
          />

          <Route
            path="/rooms/:id"
            element={<RoomDetail />}
          />
            <Route
          path="/request-status"
          element={<RequestStatus />}
        />
        
          <Route
            path="/login"
            element={<Login />}
          />

          <Route element={<PrivateRoutes />}>
            <Route
              path="/tenant"
              element={<TenantHome />}
              
            />
            <Route
              path="/tenant/contracts"
              element={<TenantContract />}
            />

            <Route
              path="/tenant/invoices"
              element={<TenantInvoices />}
            />
            <Route
              path="/tenant/repairs"
              element={<TenantRepairs />}
            />
          </Route>
             <Route
              path="/tenant/notifications"
                element={<TenantNotifications />}
              />

            <Route
              path="/tenant/profile"
              element={<TenantProfile />}
            />

        </Route>

        <Route path="/admin/login" element={<AdminLogin />} />

        <Route element={<AdminPrivateRoutes />}>
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminDashboard />} />
            <Route
              path="rooms"
              element={<AdminRooms />}
            />
            <Route
              path="rental-requests"
              element={<AdminRentalRequests />}
            />
            <Route
              path="tenants"
              element={<AdminTenants />}
            />
            <Route
              path="contracts"
              element={<AdminContracts />}
            />
            <Route
              path="invoices"
              element={<AdminInvoices />}
            />
            <Route
              path="repairs"
              element={<AdminRepairs />}
            />
            <Route
              path="notifications"
              element={<AdminNotifications />}
            />
            <Route
              path="password-resets"
              element={<AdminPasswordResets />}
            />
          </Route>
        </Route>

        <Route
          path="*"
          element={<Navigate to="/" replace />}
        />
       
      </Routes>
    </BrowserRouter>
  );
}

export default Router;
