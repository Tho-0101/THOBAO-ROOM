import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Badge,
  Button,
  Dropdown,
  Layout,
  Menu,
  Tag,
  Typography,
  message,
  notification,
} from "antd";
import {
  BellOutlined,
  DashboardOutlined,
  DollarOutlined,
  FileTextOutlined,
  HomeOutlined,
  KeyOutlined,
  LogoutOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  SolutionOutlined,
  TeamOutlined,
  ToolOutlined,
} from "@ant-design/icons";
import {
  Link,
  Outlet,
  useLocation,
  useNavigate,
  useOutletContext,
} from "react-router-dom";

import { logoutAdmin } from "../../../Services/adminAuthService";
import { getAdminDashboardStats } from "../../../Services/adminDashboardService";
import "./index.css";

const { Header, Sider, Content } = Layout;
const { Text } = Typography;

const ROLE_LABELS = {
  admin: { text: "Quản trị viên", color: "gold" },
  staff: { text: "Nhân viên", color: "blue" },
};

const ROUTE_KEYS = [
  "/admin",
  "/admin/rooms",
  "/admin/rental-requests",
  "/admin/tenants",
  "/admin/contracts",
  "/admin/invoices",
  "/admin/repairs",
  "/admin/notifications",
  "/admin/password-resets",
];

function AdminLayout() {
  const { adminUser } = useOutletContext() || {};
  const location = useLocation();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [pendingCounts, setPendingCounts] = useState({
    rentalRequests: 0,
    repairs: 0,
    passwordResets: 0,
  });

  const prevCountsRef = useRef(null);

  useEffect(() => {
    let active = true;

    const fetchPendingCounts = async () => {
      try {
        const result = await getAdminDashboardStats();
        if (!active || !result.success || !result.data) return;

        const nextCounts = {
          rentalRequests: Number(result.data.rental_requests?.pending || 0),
          repairs: Number(result.data.repairs?.pending || 0),
          passwordResets: Number(result.data.password_resets?.pending || 0),
        };

        const prev = prevCountsRef.current;
        if (prev !== null) {
          if (nextCounts.rentalRequests > prev.rentalRequests) {
            notification.info({
              title: "Có yêu cầu thuê phòng mới",
              description: `Hiện có ${nextCounts.rentalRequests} yêu cầu thuê phòng đang chờ xử lý.`,
              placement: "topRight",
              onClick: () => navigate("/admin/rental-requests"),
            });
          }
          if (nextCounts.repairs > prev.repairs) {
            notification.info({
              title: "Có yêu cầu sửa chữa mới",
              description: `Hiện có ${nextCounts.repairs} yêu cầu sửa chữa đang chờ xử lý.`,
              placement: "topRight",
              onClick: () => navigate("/admin/repairs"),
            });
          }
          if (nextCounts.passwordResets > prev.passwordResets) {
            notification.info({
              title: "Có yêu cầu quên mật khẩu mới",
              description: `Hiện có ${nextCounts.passwordResets} yêu cầu quên mật khẩu chờ duyệt.`,
              placement: "topRight",
              onClick: () => navigate("/admin/password-resets"),
            });
          }
        }

        prevCountsRef.current = nextCounts;
        setPendingCounts(nextCounts);
      } catch {
        // Silent fail for background badge polling
      }
    };

    fetchPendingCounts();
    const timer = setInterval(fetchPendingCounts, 15000);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [location.pathname, navigate]);

  const menuItems = useMemo(
    () => [
      {
        key: "/admin",
        icon: <DashboardOutlined />,
        label: "Tổng quan",
      },
      {
        key: "/admin/rooms",
        icon: <HomeOutlined />,
        label: "Quản lý phòng trọ",
      },
      {
        key: "/admin/rental-requests",
        icon: <SolutionOutlined />,
        label: (
          <div className="admin-menu-label-row">
            <span>Yêu cầu thuê phòng</span>
            {!collapsed && pendingCounts.rentalRequests > 0 && (
              <Badge count={pendingCounts.rentalRequests} size="small" />
            )}
          </div>
        ),
      },
      {
        key: "/admin/tenants",
        icon: <TeamOutlined />,
        label: "Người thuê & Tài khoản",
      },
      {
        key: "/admin/contracts",
        icon: <FileTextOutlined />,
        label: "Quản lý hợp đồng",
      },
      {
        key: "/admin/invoices",
        icon: <DollarOutlined />,
        label: "Hóa đơn & Thanh toán",
      },
      {
        key: "/admin/repairs",
        icon: <ToolOutlined />,
        label: (
          <div className="admin-menu-label-row">
            <span>Yêu cầu sửa chữa</span>
            {!collapsed && pendingCounts.repairs > 0 && (
              <Badge count={pendingCounts.repairs} size="small" />
            )}
          </div>
        ),
      },
      {
        key: "/admin/notifications",
        icon: <BellOutlined />,
        label: "Quản lý thông báo",
      },
      {
        key: "/admin/password-resets",
        icon: <KeyOutlined />,
        label: (
          <div className="admin-menu-label-row">
            <span>Quên mật khẩu</span>
            {!collapsed && pendingCounts.passwordResets > 0 && (
              <Badge count={pendingCounts.passwordResets} size="small" />
            )}
          </div>
        ),
      },
    ],
    [collapsed, pendingCounts]
  );

  const selectedKey = useMemo(() => {
    if (location.pathname === "/admin") {
      return "/admin";
    }

    const match = ROUTE_KEYS.find(
      (key) => key !== "/admin" && location.pathname.startsWith(key)
    );

    return match || "/admin";
  }, [location.pathname]);

  const totalPending =
    pendingCounts.rentalRequests +
    pendingCounts.repairs +
    pendingCounts.passwordResets;

  const bellMenuItems = [
    {
      key: "rental-requests",
      label: (
        <div className="admin-bell-item">
          <span>Yêu cầu thuê phòng chờ xử lý</span>
          <Tag color={pendingCounts.rentalRequests > 0 ? "red" : "default"}>
            {pendingCounts.rentalRequests}
          </Tag>
        </div>
      ),
      onClick: () => navigate("/admin/rental-requests"),
    },
    {
      key: "repairs",
      label: (
        <div className="admin-bell-item">
          <span>Yêu cầu sửa chữa chờ xử lý</span>
          <Tag color={pendingCounts.repairs > 0 ? "orange" : "default"}>
            {pendingCounts.repairs}
          </Tag>
        </div>
      ),
      onClick: () => navigate("/admin/repairs"),
    },
    {
      key: "password-resets",
      label: (
        <div className="admin-bell-item">
          <span>Yêu cầu quên mật khẩu chờ</span>
          <Tag color={pendingCounts.passwordResets > 0 ? "red" : "default"}>
            {pendingCounts.passwordResets}
          </Tag>
        </div>
      ),
      onClick: () => navigate("/admin/password-resets"),
    },
  ];

  const roleBadge = ROLE_LABELS[adminUser?.role] || {
    text: adminUser?.role || "Admin",
    color: "default",
  };

  const handleLogout = async () => {
    try {
      setLoggingOut(true);

      const result = await logoutAdmin();

      if (!result.success) {
        throw new Error(result.message || "Đăng xuất thất bại");
      }

      message.success("Đã đăng xuất khỏi trang quản trị");
      navigate("/admin/login", { replace: true });
    } catch {
      message.error("Không thể đăng xuất. Vui lòng thử lại.");
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <Layout className="admin-layout">
      <Sider
        className="admin-sider"
        collapsible
        collapsed={collapsed}
        onCollapse={setCollapsed}
        breakpoint="lg"
        width={250}
        trigger={null}
      >
        <div className="admin-brand">
          <Link to="/admin" className="admin-brand-link">
            {collapsed ? "TB" : "THOBAO ADMIN"}
          </Link>
        </div>

        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[selectedKey]}
          items={menuItems}
          onClick={({ key }) => navigate(key)}
          className="admin-menu"
        />
      </Sider>

      <Layout className="admin-main">
        <Header className="admin-header">
          <div className="admin-header-left">
            <Button
              type="text"
              icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
              onClick={() => setCollapsed((prev) => !prev)}
              className="admin-collapse-btn"
              aria-label="Thu gọn hoặc mở rộng menu"
            />
            <span className="admin-header-title">
              Hệ thống quản lý phòng trọ THOBAO ROOM
            </span>
          </div>

          <div className="admin-header-right">
            <Dropdown
              menu={{ items: bellMenuItems }}
              trigger={["click"]}
              placement="bottomRight"
            >
              <Badge count={totalPending} size="small" offset={[-2, 4]}>
                <Button
                  type="text"
                  icon={<BellOutlined className="admin-bell-icon" />}
                  aria-label="Thông báo việc chờ xử lý"
                />
              </Badge>
            </Dropdown>

            <Link to="/" className="admin-public-link">
              Trang khách
            </Link>

            <div className="admin-user-info">
              <Text className="admin-user-name">
                {adminUser?.full_name || adminUser?.username}
              </Text>
              <Tag color={roleBadge.color}>{roleBadge.text}</Tag>
            </div>

            <Button
              icon={<LogoutOutlined />}
              onClick={handleLogout}
              loading={loggingOut}
            >
              Đăng xuất
            </Button>
          </div>
        </Header>

        <Content className="admin-content">
          <Outlet context={{ adminUser }} />
        </Content>
      </Layout>
    </Layout>
  );
}

export default AdminLayout;
