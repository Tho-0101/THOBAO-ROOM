
import React, { useEffect, useState } from "react";
import { Button, Layout, message } from "antd";
import {
  Link,
  Outlet,
  useLocation,
  useNavigate,
} from "react-router-dom";

import GoBack from "../../GoBack";
import {
  getCurrentTenant,
  logoutTenant,
} from "../../../Services/userService";
import "./index.css";

const { Header, Content, Footer } = Layout;

/* CONTACT */

const CONTACT_ADDRESS =
  "51 Đỗ Tấn Phong, Phường Đức Nhuận, TP. Hồ Chí Minh";

const CONTACT_EMAIL = "tdtho0101@gmail.com";
const CONTACT_EMAIL_2 = "dinhgiabao2907@gmail.com";

/* GOOGLE MAPS */

const MAP_QUERY =
  "51 Đỗ Tấn Phong, Phường Đức Nhuận, Hồ Chí Minh";

const MAP_URL =
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(MAP_QUERY)}`;

const MAP_EMBED_URL =
  `https://maps.google.com/maps?q=${encodeURIComponent(MAP_QUERY)}&z=17&output=embed`;

/* LAYOUT DEFAULT */

function LayoutDefault() {

const location = useLocation();
const navigate = useNavigate();

const isHomePage = location.pathname === "/";

const [tenantUser, setTenantUser] = useState(null);
const [authChecking, setAuthChecking] = useState(true);
const [loggingOut, setLoggingOut] = useState(false);

/* CHECK LOGIN */

useEffect(() => {
  let active = true;

  const checkLogin = async () => {
    setAuthChecking(true);

    try {
      const result = await getCurrentTenant();

      if (active) {
        setTenantUser(
          result.success && result.data?.role === "tenant"
            ? result.data
            : null
        );
      }
    } catch (error) {
      if (active) {
        setTenantUser(null);
      }
    } finally {
      if (active) {
        setAuthChecking(false);
      }
    }
  };

  checkLogin();

  return () => {
    active = false;
  };
}, [location.pathname]);

/* LOGOUT */

const handleLogout = async () => {
  try {
    setLoggingOut(true);

    const result = await logoutTenant();

    if (!result.success) {
      throw new Error("Đăng xuất thất bại");
    }

    setTenantUser(null);
    message.success("Đăng xuất thành công");

    navigate("/login", {
      replace: true,
    });
  } catch (error) {
    message.error("Không thể đăng xuất. Vui lòng thử lại.");
  } finally {
    setLoggingOut(false);
  }
};


  
const backFallback = location.pathname.startsWith("/tenant/")
  ? "/tenant"
  : location.pathname.startsWith("/rooms/")
    ? "/rooms"
    : "/";


  return (
    <Layout className="site-layout">

      {/* HEADER */}

  
<Header className="site-header">
  <Link to="/" className="site-logo">
    THOBAO ROOM
  </Link>

  <div className="site-header-actions">
    {!authChecking && (
      tenantUser ? (
        <>
          <Link
            to="/tenant"
            className="site-header-tenant-link"
          >
            Trang của tôi
          </Link>

          <Button
            className="site-header-logout"
            onClick={handleLogout}
            loading={loggingOut}
          >
            Đăng xuất
          </Button>
        </>
      ) : (
        <Link
          to="/login"
          className="site-login-link"
        >
          Đăng nhập người thuê
        </Link>
      )
    )}
  </div>
</Header>


      {/* CONTENT */}

      <Content
        className={`site-content ${
          isHomePage ? "site-content-home" : ""
        }`}
      >
        {!isHomePage && (
          <div className="site-back-row">
            <GoBack fallback={backFallback} />
          </div>
        )}

        <Outlet />
      </Content>

      {/* FOOTER */}

      <Footer className="site-footer">
        <div className="footer-container">

          {/* FOOTER INTRO */}

          <div className="footer-info">
            <h3>THOBAO ROOM</h3>

            <p>
              Hệ thống xem và đăng ký thuê phòng trọ.
              Mang đến không gian sống tiện nghi,
              phù hợp với nhu cầu của bạn.
            </p>
          </div>

          {/* FOOTER CONTACT */}

          <div className="footer-contact">
            <h3>Thông tin liên hệ</h3>

            <p>
              <strong>Địa chỉ:</strong> {CONTACT_ADDRESS}
            </p>

            <p>
              <strong>Email:</strong>{" "}
              <a href={`mailto:${CONTACT_EMAIL}`}>
                {CONTACT_EMAIL}
              </a>
            </p>

            <p>
              <strong>Email:</strong>{" "}
              <a href={`mailto:${CONTACT_EMAIL_2}`}>
                {CONTACT_EMAIL_2}
              </a>
            </p>
          </div>

          {/* FOOTER GOOGLE MAPS */}

          <div className="footer-map">
            <h3>Vị trí nhà trọ</h3>

            <div className="footer-map-frame">
              <iframe
                title="Bản đồ vị trí THOBAO ROOM"
                src={MAP_EMBED_URL}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                allowFullScreen
              />
            </div>

            <a
              href={MAP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="footer-map-link"
            >
              Mở bản đồ lớn ↗
            </a>
          </div>
        </div>

        {/* COPYRIGHT */}

        <div className="footer-bottom">
          © 2026 THOBAO ROOM. All rights reserved.
        </div>
      </Footer>
    </Layout>
  );
}

export default LayoutDefault;
