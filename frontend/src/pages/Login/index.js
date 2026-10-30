
import React, { useState } from "react";
import {
  Alert,
  Button,
  Card,
  Form,
  Input,
  Modal,
  Typography,
  message,
} from "antd";

import {
  UserOutlined,
  LockOutlined,
} from "@ant-design/icons";

import { Link, useNavigate } from "react-router-dom";

import {
  getPasswordResetToken,
  sendPasswordResetRequest,
} from "../../Services/passwordResetService";

import { loginTenant } from "../../Services/userService";

import "./index.css";

const { Title, Paragraph } = Typography;

function Login() {
  const navigate = useNavigate();

  /* LOGIN STATE */

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  /* PASSWORD RESET STATE */

  const [resetForm] = Form.useForm();

  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [resetToken, setResetToken] = useState("");
  const [resetLoading, setResetLoading] = useState(false);
  const [resetSubmitting, setResetSubmitting] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [resetError, setResetError] = useState("");

  /* LOGIN */

  const handleLogin = async (values) => {
    try {
      setLoading(true);
      setError("");

      const result = await loginTenant({
        username: values.username.trim(),
        password: values.password,
      });

      if (result.success) {
        message.success("Đăng nhập thành công!");

        navigate("/tenant", {
          replace: true,
        });
      } else {
        setError(
          result.message || "Đăng nhập thất bại"
        );
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Không thể kết nối đến máy chủ"
      );
    } finally {
      setLoading(false);
    }
  };

  /* OPEN PASSWORD RESET MODAL */

  const openResetModal = async () => {
    setResetModalOpen(true);
    setResetToken("");
    setResetSent(false);
    setResetError("");
    resetForm.resetFields();

    try {
      setResetLoading(true);

      const result = await getPasswordResetToken();

      if (result.success && result.csrf_token) {
        setResetToken(result.csrf_token);
      } else {
        setResetError(
          "Không thể mở chức năng cấp lại mật khẩu."
        );
      }
    } catch (err) {
      setResetError(
        "Không thể kết nối đến máy chủ. Vui lòng thử lại."
      );
    } finally {
      setResetLoading(false);
    }
  };

  /* SEND PASSWORD RESET REQUEST */

  const handleSendResetRequest = async (values) => {
    if (!resetToken) {
      message.error(
        "Vui lòng tải lại chức năng quên mật khẩu"
      );

      return;
    }

    try {
      setResetSubmitting(true);
      setResetError("");

      const result = await sendPasswordResetRequest(
        {
          username: values.username.trim(),
          phone: values.phone.trim(),
        },
        resetToken
      );

      if (result.success) {
        setResetSent(true);
        resetForm.resetFields();
      } else {
        setResetError(
          result.message || "Không thể gửi yêu cầu"
        );
      }
    } catch (err) {
      setResetError(
        err.response?.data?.message ||
          "Không thể gửi yêu cầu. Vui lòng thử lại."
      );
    } finally {
      setResetSubmitting(false);
    }
  };

  /* CLOSE PASSWORD RESET MODAL */

  const closeResetModal = () => {
    if (resetSubmitting) {
      return;
    }

    setResetModalOpen(false);
    setResetSent(false);
    setResetError("");
    setResetToken("");

    resetForm.resetFields();
  };

  /* PAGE */

  return (
    <div className="login-page">
      <Card className="login-card">
        {/* LOGIN HEADER */}

        <div className="login-heading">
          <span className="login-label">
            THOBAO ROOM
          </span>

          <Title level={2}>
            Đăng nhập người thuê
          </Title>

          <Paragraph>
            Đăng nhập bằng tài khoản được chủ nhà cấp
            sau khi hoàn tất thủ tục thuê phòng.
          </Paragraph>
        </div>

        {/* LOGIN ERROR */}

        {error && (
          <Alert
            type="error"
            showIcon
            message={error}
            className="login-error"
          />
        )}

        {/* LOGIN FORM */}

        <Form
          layout="vertical"
          onFinish={handleLogin}
        >
          {/* USERNAME */}

          <Form.Item
            label="Tên đăng nhập hoặc email"
            name="username"
            rules={[
              {
                required: true,
                whitespace: true,
                message: "Vui lòng nhập tên đăng nhập",
              },
            ]}
          >
            <Input
              size="large"
              prefix={<UserOutlined />}
              placeholder="Tên đăng nhập hoặc email"
              autoComplete="username"
            />
          </Form.Item>

          {/* PASSWORD */}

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
              size="large"
              prefix={<LockOutlined />}
              placeholder="Nhập mật khẩu"
              autoComplete="current-password"
            />
          </Form.Item>

          {/* FORGOT PASSWORD */}

          <div className="login-forgot-password">
            <Button
              type="link"
              htmlType="button"
              onClick={openResetModal}
            >
              Quên mật khẩu?
            </Button>
          </div>

          {/* LOGIN BUTTON */}

          <Form.Item>
            <Button
              type="primary"
              htmlType="submit"
              loading={loading}
              size="large"
              block
              className="login-submit"
            >
              Đăng nhập
            </Button>
          </Form.Item>
        </Form>

        {/* LOGIN FOOTER */}

        <div className="login-bottom">
          <Paragraph>
            Chưa có tài khoản? Chủ nhà sẽ cấp tài khoản
            khi bạn chính thức thuê phòng.
          </Paragraph>

          <Link to="/rooms">
            Xem danh sách phòng trọ
          </Link>
        </div>
      </Card>

      {/* PASSWORD RESET MODAL */}

      <Modal
        title="Yêu cầu cấp lại mật khẩu"
        open={resetModalOpen}
        onCancel={closeResetModal}
        footer={null}
        maskClosable={!resetSubmitting}
        closable={!resetSubmitting}
        className="login-reset-modal"
      >
        {/* RESET ERROR */}

        {resetError && (
          <Alert
            type="error"
            showIcon
            message={resetError}
            className="login-reset-alert"
          />
        )}

        {/* RESET SUCCESS */}

        {resetSent ? (
          <div className="login-reset-success">
            <Alert
              type="success"
              showIcon
              message="Đã tiếp nhận yêu cầu cấp lại mật khẩu"
              description="Nếu thông tin tài khoản và số điện thoại khớp với hồ sơ, yêu cầu sẽ được chuyển đến chủ phòng trọ. Sau khi xác minh, chủ phòng trọ sẽ cấp mật khẩu tạm thời cho bạn qua tin nhắn đến số điện thoại đã đăng ký."
            />

            <Button
              type="primary"
              block
              size="large"
              onClick={closeResetModal}
              className="login-reset-submit"
            >
              Đã hiểu
            </Button>
          </div>
        ) : (
          <>
            {/* RESET DESCRIPTION */}

            <p className="login-reset-description">
              Nhập tên đăng nhập và số điện thoại đã đăng ký
              với THOBAO ROOM để gửi yêu cầu
              cấp lại mật khẩu đến chủ phòng trọ.
            </p>

            {/* RESET FORM */}

            <Form
              form={resetForm}
              layout="vertical"
              onFinish={handleSendResetRequest}
              requiredMark={false}
            >
              {/* RESET USERNAME */}

              <Form.Item
                label="Tên đăng nhập"
                name="username"
                rules={[
                  {
                    required: true,
                    whitespace: true,
                    message: "Vui lòng nhập tên đăng nhập",
                  },
                ]}
              >
                <Input
                  size="large"
                  maxLength={50}
                  prefix={<UserOutlined />}
                  placeholder="Ví dụ: phong301"
                  autoComplete="username"
                />
              </Form.Item>

              {/* RESET PHONE */}

              <Form.Item
                label="Số điện thoại đã đăng ký"
                name="phone"
                rules={[
                  {
                    required: true,
                    message: "Vui lòng nhập số điện thoại",
                  },
                  {
                    pattern: /^(0\d{9}|\+84\d{9})$/,
                    message:
                      "Vui lòng nhập số điện thoại Việt Nam hợp lệ",
                  },
                ]}
              >
                <Input
                  size="large"
                  maxLength={20}
                  placeholder="Ví dụ: 09xxxxxxxx"
                  autoComplete="tel"
                />
              </Form.Item>

              {/* RESET NOTICE */}

              <Alert
                type="info"
                showIcon
                className="login-reset-alert"
                message="Thông tin cấp lại mật khẩu"
                description="Chủ phòng trọ sẽ kiểm tra yêu cầu và liên hệ qua số điện thoại đã đăng ký. Bạn không cần nhập mật khẩu cũ."
              />

              {/* RESET SUBMIT */}

              <Button
                type="primary"
                htmlType="submit"
                size="large"
                block
                loading={resetSubmitting || resetLoading}
                disabled={!resetToken}
                className="login-reset-submit"
              >
                Gửi yêu cầu cấp lại mật khẩu
              </Button>
            </Form>
          </>
        )}
      </Modal>
    </div>
  );
}

export default Login;
