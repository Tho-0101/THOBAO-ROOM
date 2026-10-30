
import React, {
  useCallback,
  useEffect,
  useState,
} from "react";

import {
  Alert,
  Button,
  Card,
  Col,
  Form,
  Input,
  Row,
  Spin,
  Typography,
  message,
} from "antd";

import {
  UserOutlined,
  MailOutlined,
  PhoneOutlined,
  LockOutlined,
  SafetyCertificateOutlined,
  SaveOutlined,
  ArrowLeftOutlined,
  ReloadOutlined,
} from "@ant-design/icons";

import { useNavigate } from "react-router-dom";

import {
  getMyProfile,
  updateMyProfile,
  changeMyPassword,
} from "../../Services/profileService";

import "./index.css";

const { Title, Paragraph } = Typography;

/* TENANT PROFILE */

function TenantProfile() {
  const navigate = useNavigate();

  const [profileForm] = Form.useForm();
  const [passwordForm] = Form.useForm();

  const [profile, setProfile] = useState(null);
  const [csrfToken, setCsrfToken] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [changingPassword, setChangingPassword] =
    useState(false);

  const [error, setError] = useState("");

  /* LOAD PROFILE */

  const loadProfile = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const result = await getMyProfile();

      if (result.success) {
        const user = result.data;

        setProfile(user);
        setCsrfToken(result.csrf_token || "");

        profileForm.setFieldsValue({
          full_name: user.full_name || "",
          email: user.email || "",
          phone: user.phone || "",
        });
      } else {
        setError(
          result.message ||
            "Không thể tải thông tin tài khoản"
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
  }, [profileForm]);

  /* INITIAL LOAD */

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  /* UPDATE PROFILE */

  const handleUpdateProfile = async (values) => {
    if (!csrfToken) {
      message.error("Vui lòng tải lại trang");
      return;
    }

    try {
      setSaving(true);

      const result = await updateMyProfile(
        {
          full_name: values.full_name.trim(),
          email: values.email.trim(),
          phone: (values.phone || "").trim(),
        },
        csrfToken
      );

      if (!result.success) {
        message.error(
          result.message ||
            "Không thể cập nhật thông tin"
        );

        return;
      }

      setProfile((prev) => ({
        ...prev,
        ...result.data,
      }));

      profileForm.setFieldsValue(result.data);

      message.success(
        "Cập nhật thông tin tài khoản thành công"
      );
    } catch (err) {
      message.error(
        err.response?.data?.message ||
          "Không thể cập nhật thông tin"
      );
    } finally {
      setSaving(false);
    }
  };

  /* CHANGE PASSWORD */

  const handleChangePassword = async (values) => {
    if (!csrfToken) {
      message.error("Vui lòng tải lại trang");
      return;
    }

    try {
      setChangingPassword(true);

      const result = await changeMyPassword(
        {
          current_password: values.current_password,
          new_password: values.new_password,
          confirm_password: values.confirm_password,
        },
        csrfToken
      );

      if (!result.success) {
        message.error(
          result.message ||
            "Không thể đổi mật khẩu"
        );

        return;
      }

      passwordForm.resetFields();

      message.success(
        "Đổi mật khẩu thành công. Hãy sử dụng mật khẩu mới trong lần đăng nhập tiếp theo."
      );
    } catch (err) {
      message.error(
        err.response?.data?.message ||
          "Không thể đổi mật khẩu"
      );
    } finally {
      setChangingPassword(false);
    }
  };

  /* PAGE */

  return (
    <div className="tenant-profile-page">
      <div className="tenant-profile-heading">
        <div>
          <Title level={2}>
            <UserOutlined /> Thông tin tài khoản
          </Title>

          <Paragraph>
            Quản lý thông tin cá nhân và bảo mật
            tài khoản người thuê tại THOBAO ROOM.
          </Paragraph>
        </div>

        
      </div>

      {/* LOADING */}

      {loading && (
        <div className="tenant-profile-loading">
          <Spin size="large" />
        </div>
      )}

      {/* ERROR */}

      {!loading && error && (
        <Card className="tenant-profile-card">
          <Alert
            type="error"
            showIcon
            message="Không thể tải thông tin"
            description={error}
          />

          <Button
            icon={<ReloadOutlined />}
            onClick={loadProfile}
            className="tenant-profile-retry"
          >
            Thử lại
          </Button>
        </Card>
      )}

      {/* PROFILE CONTENT */}

      {!loading && !error && profile && (
        <Row gutter={[24, 24]} align="top">
          {/* PERSONAL INFORMATION */}

          <Col xs={24} lg={12}>
            <Card className="tenant-profile-card">
              <div className="tenant-profile-card-heading">
                <div className="tenant-profile-card-icon">
                  <UserOutlined />
                </div>

                <div>
                  <h3>Thông tin cá nhân</h3>
                  <p>
                    Cập nhật họ tên, email và số điện thoại.
                  </p>
                </div>
              </div>

              <Form
                form={profileForm}
                layout="vertical"
                onFinish={handleUpdateProfile}
                className="tenant-profile-form"
                requiredMark={false}
              >
                {/* USERNAME */}

                <Form.Item
                  label="Tên đăng nhập"
                  extra="Tên đăng nhập do quản lý cấp, không thể thay đổi."
                >
                  <Input
                    size="large"
                    prefix={<LockOutlined />}
                    value={profile.username}
                    disabled
                  />
                </Form.Item>

                {/* FULL NAME */}

                <Form.Item
                  label="Họ và tên"
                  name="full_name"
                  rules={[
                    {
                      required: true,
                      whitespace: true,
                      message: "Vui lòng nhập họ tên",
                    },
                    {
                      min: 2,
                      max: 100,
                      message:
                        "Họ tên cần từ 2 đến 100 ký tự",
                    },
                  ]}
                >
                  <Input
                    size="large"
                    maxLength={100}
                    prefix={<UserOutlined />}
                    placeholder="Nhập họ và tên"
                  />
                </Form.Item>

                {/* EMAIL */}

                <Form.Item
                  label="Địa chỉ email"
                  name="email"
                  rules={[
                    {
                      required: true,
                      message: "Vui lòng nhập email",
                    },
                    {
                      type: "email",
                      message: "Địa chỉ email không hợp lệ",
                    },
                    {
                      max: 100,
                      message:
                        "Email không vượt quá 100 ký tự",
                    },
                  ]}
                >
                  <Input
                    size="large"
                    maxLength={100}
                    prefix={<MailOutlined />}
                    placeholder="Nhập địa chỉ email"
                  />
                </Form.Item>

                {/* PHONE */}

                <Form.Item
                  label="Số điện thoại"
                  name="phone"
                  rules={[
                    {
                      pattern: /^\+?[0-9\s.-]{9,20}$/,
                      message: "Số điện thoại không hợp lệ",
                    },
                  ]}
                >
                  <Input
                    size="large"
                    maxLength={20}
                    prefix={<PhoneOutlined />}
                    placeholder="Nhập số điện thoại"
                  />
                </Form.Item>

                {/* SAVE */}

                <Button
                  type="primary"
                  htmlType="submit"
                  icon={<SaveOutlined />}
                  loading={saving}
                  disabled={!csrfToken}
                  block
                  size="large"
                  className="tenant-profile-save"
                >
                  Lưu thay đổi
                </Button>
              </Form>
            </Card>
          </Col>

          {/* PASSWORD */}

          <Col xs={24} lg={12}>
            <Card className="tenant-profile-card">
              <div className="tenant-profile-card-heading">
                <div className="tenant-profile-card-icon">
                  <SafetyCertificateOutlined />
                </div>

                <div>
                  <h3>Đổi mật khẩu</h3>
                  <p>
                    Thay đổi mật khẩu để bảo vệ tài khoản.
                  </p>
                </div>
              </div>

              <Form
                form={passwordForm}
                layout="vertical"
                onFinish={handleChangePassword}
                className="tenant-profile-form"
                requiredMark={false}
              >
                {/* CURRENT PASSWORD */}

                <Form.Item
                  label="Mật khẩu hiện tại"
                  name="current_password"
                  rules={[
                    {
                      required: true,
                      message:
                        "Vui lòng nhập mật khẩu hiện tại",
                    },
                  ]}
                >
                  <Input.Password
                    size="large"
                    prefix={<LockOutlined />}
                    autoComplete="current-password"
                    placeholder="Nhập mật khẩu đang sử dụng"
                  />
                </Form.Item>

                {/* NEW PASSWORD */}

                <Form.Item
                  label="Mật khẩu mới"
                  name="new_password"
                  rules={[
                    {
                      required: true,
                      message:
                        "Vui lòng nhập mật khẩu mới",
                    },
                    {
                      min: 8,
                      message:
                        "Mật khẩu mới cần ít nhất 8 ký tự",
                    },
                  ]}
                >
                  <Input.Password
                    size="large"
                    prefix={<LockOutlined />}
                    autoComplete="new-password"
                    placeholder="Nhập mật khẩu mới"
                  />
                </Form.Item>

                {/* CONFIRM PASSWORD */}

                <Form.Item
                  label="Xác nhận mật khẩu mới"
                  name="confirm_password"
                  dependencies={["new_password"]}
                  rules={[
                    {
                      required: true,
                      message:
                        "Vui lòng xác nhận mật khẩu mới",
                    },
                    ({ getFieldValue }) => ({
                      validator(_, value) {
                        if (
                          !value ||
                          getFieldValue("new_password") ===
                            value
                        ) {
                          return Promise.resolve();
                        }

                        return Promise.reject(
                          new Error(
                            "Mật khẩu xác nhận không khớp"
                          )
                        );
                      },
                    }),
                  ]}
                >
                  <Input.Password
                    size="large"
                    prefix={<LockOutlined />}
                    autoComplete="new-password"
                    placeholder="Nhập lại mật khẩu mới"
                  />
                </Form.Item>

                {/* PASSWORD NOTICE */}

                <Alert
                  className="tenant-profile-password-note"
                  type="info"
                  showIcon
                  message="Lưu ý bảo mật"
                  description="Mật khẩu mới cần ít nhất 8 ký tự, và không sử dụng lại mật khẩu cũ ."
                />

                {/* CHANGE PASSWORD BUTTON */}

                <Button
                  type="primary"
                  htmlType="submit"
                  icon={<SafetyCertificateOutlined />}
                  loading={changingPassword}
                  disabled={!csrfToken}
                  block
                  size="large"
                  className="tenant-profile-password-button"
                >
                  Đổi mật khẩu
                </Button>
              </Form>
            </Card>
          </Col>
        </Row>
      )}
    </div>
  );
}

export default TenantProfile;
