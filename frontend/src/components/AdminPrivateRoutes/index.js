import React, { useEffect, useState } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { Spin } from "antd";

import { getCurrentAdmin } from "../../Services/adminAuthService";

const ALLOWED_ADMIN_ROLES = ["admin", "staff"];

function AdminPrivateRoutes() {
  const location = useLocation();

  const [loading, setLoading] = useState(true);
  const [adminUser, setAdminUser] = useState(null);

  useEffect(() => {
    let active = true;

    const checkAdminAuth = async () => {
      try {
        setLoading(true);

        const result = await getCurrentAdmin();

        if (active) {
          setAdminUser(
            result.success &&
            ALLOWED_ADMIN_ROLES.includes(result.data?.role)
              ? result.data
              : null
          );
        }
      } catch {
        if (active) {
          setAdminUser(null);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    checkAdminAuth();

    return () => {
      active = false;
    };
  }, [location.pathname]);

  if (loading) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          background: "#f5f7fb",
        }}
      >
        <Spin size="large" />
      </div>
    );
  }

  if (!adminUser) {
    return (
      <Navigate
        to="/admin/login"
        replace
        state={{ from: location.pathname }}
      />
    );
  }

  return <Outlet context={{ adminUser }} />;
}

export default AdminPrivateRoutes;
