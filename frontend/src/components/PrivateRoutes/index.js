
import React, { useEffect, useState } from "react";
import {
  Navigate,
  Outlet,
  useLocation,
} from "react-router-dom";
import { Spin } from "antd";

import { getCurrentTenant } from "../../Services/userService";

function PrivateRoutes() {
  const location = useLocation();

  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState(null);

  useEffect(() => {
    let active = true;

    const checkLogin = async () => {
      try {
        setLoading(true);

        const result = await getCurrentTenant();

        if (active) {
          setUser(
            result.success &&
            result.data?.role === "tenant"
              ? result.data
              : null
          );
        }
      } catch (error) {
        if (active) {
          setUser(null);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    checkLogin();

    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div
        style={{
          minHeight: 300,
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <Spin size="large" />
      </div>
    );
  }

  if (!user) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: location.pathname }}
      />
    );
  }

  return <Outlet context={{ user }} />;
}

export default PrivateRoutes;
