import React, { useEffect, useState } from "react";
import {
  Alert,
  Button,
  Card,
  Form,
  Input,
  Spin,
  Typography,
  message,
} from "antd";
import {
  ArrowLeftOutlined,
  LockOutlined,
  UserOutlined,
} from "@ant-design/icons";
import { Link, useLocation, useNavigate } from "react-router-dom";

import { getCurrentAdmin, loginAdmin } from "../../Services/adminAuthService";
import "./index.css";

const { Title, Paragraph } = Typography;

function AdminLogin() {
  const navigate = useNavigate();
  const location = useLocation();

  const [checking, setChecking] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const redirectTo =
    location.state?.from && location.state.from.startsWith("/admin")
      ? location.state.from
      : "/admin";

  useEffect(() => {
    let active = true;

    const checkSession = async () => {
      try {
        const result = await getCurrentAdmin();

        if (
          active &&
          result.success &&
          ["admin", "staff"].includes(result.data?.role)
        ) {
          navigate(redirectTo, { replace: true });
          return;
        }
      } catch {
        // Ignore unauthenticated error on login page
      } finally {
        if (active) {
          setChecking(false);
        }
      }
    };

    checkSession();

    return () => {
      active = false;
    };
  }, [navigate, redirectTo]);

  const handleLogin = async (values) => {
    try {
      setLoading(true);
      setError("");

      const result = await loginAdmin({
        username: values.username.trim(),
        password: values.password,
      });

      if (result.success) {
        message.success("Đăng nhập quản trị thành công!");
        navigate(redirectTo, { replace: true });
      } else {
        setError(result.message || "Đăng nhập thất bại");
      }
    } catch (err) {
      setError(
        err.response?.data?.message || "Không thể kết nối đến máy chủ"
      );
    } finally {
      setLoading(false);
    }
  };

  if (checking) {
    return (
      <div className="admin-login-page">
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div className="admin-login-page">
      <Card className="admin-login-card" variant="borderless">
        <div className="admin-login-heading">
          <span className="admin-login-label">THOBAO ROOM • QUẢN TRỊ</span>
          <Title level={2}>Đăng nhập Admin / Staff</Title>
          <Paragraph>
            Khu vực dành riêng cho chủ trọ và nhân viên quản lý hệ thống.
          </Paragraph>
        </div>

        {error && (
          <Alert
            type="error"
            showIcon
            message={error}
            className="admin-login-alert"
          />
        )}

        <Form layout="vertical" onFinish={handleLogin} autoComplete="off">
          <Form.Item
            label="Tên đăng nhập hoặc Email"
            name="username"
            rules={[
              {
                required: true,
                message: "Vui lòng nhập tên đăng nhập hoặc email",
              },
            ]}
          >
            <Input
              prefix={<UserOutlined />}
              placeholder="Nhập tài khoản quản trị"
              size="large"
            />
          </Form.Item>

          <Form.Item
            label="Mật khẩu"
            name="password"
            rules={[
              {
                required: true,
                message: "Vui lòng nhập mật khẩu",
              },
            ]}
          >
            <Input.Password
              prefix={<LockOutlined />}
              placeholder="Nhập mật khẩu"
              size="large"
            />
          </Form.Item>

          <Form.Item className="admin-login-submit-item">
            <Button
              type="primary"
              htmlType="submit"
              size="large"
              block
              loading={loading}
              className="admin-login-submit-btn"
            >
              Đăng nhập quản trị
            </Button>
          </Form.Item>
        </Form>

        <div className="admin-login-footer">
          <Link to="/" className="admin-login-back-link">
            <ArrowLeftOutlined /> Về trang chủ khách hàng
          </Link>
        </div>
      </Card>
    </div>
  );
}

export default AdminLogin;
