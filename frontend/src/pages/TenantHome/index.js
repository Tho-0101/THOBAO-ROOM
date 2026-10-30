
import React from "react";
import { useEffect, useState } from "react";
import { Badge } from "antd";
import { getMyNotifications } from "../../Services/notificationService";
import {
  Alert,
  Avatar,
  Button,
  Card,
  Col,
  Row,
  Typography,
  message,
} from "antd";
import {
  UserOutlined,
  FileTextOutlined,
  FileDoneOutlined,
  ToolOutlined,
  BellOutlined,
  LogoutOutlined,
} from "@ant-design/icons";
import {
  Link,
  useNavigate,
  useOutletContext,
} from "react-router-dom";

import { logoutTenant } from "../../Services/userService";
import "./index.css";

const { Title, Paragraph } = Typography;

const features = [
  {
    title: "Hợp đồng của tôi",
    description:
     "Xem thông tin phòng, giá thuê, tiền cọc và thời hạn hợp đồng.",
  icon: <FileTextOutlined />,
  to: "/tenant/contracts",
  },
  {
    title: "Hóa đơn của tôi",
    description:
      "Xem tiền phòng, điện nước và thanh toán.",
    icon: <FileDoneOutlined />,
     to: "/tenant/invoices",
  },
  {
    title: "Yêu cầu sửa chữa",
    description:
      "Gửi yêu cầu sửa chữa khi phòng có sự cố.",
    icon: <ToolOutlined />,
      to: "/tenant/repairs",
  },
  {
    title: "Thông báo",
    description:
      "Nhận thông báo từ chủ nhà và quản lý.",
    icon: <BellOutlined />,
      to: "/tenant/notifications",
  },
];

function TenantHome() {
  const { user } = useOutletContext();
  const [unreadCount, setUnreadCount] = useState(0);

useEffect(() => {
  let active = true;

  const loadUnreadCount = async () => {
    try {
      const result = await getMyNotifications();

      if (active && result.success) {
        setUnreadCount(
          Number(result.data?.unread_count || 0)
        );
      }
    } catch (error) {
      if (active) {
        setUnreadCount(0);
      }
    }
  };

  loadUnreadCount();

  return () => {
    active = false;
  };
}, []);
  return (
    <div className="tenant-home-page">
      <div className="tenant-home-heading">
        <div>
          <Title level={2}>Trang của tôi</Title>

          <Paragraph>
            Quản lý thông tin thuê phòng tại THOBAO ROOM.
          </Paragraph>
        </div>

       
      </div>

      <Card className="tenant-profile-card">
        <div className="tenant-profile-content">
          <Avatar
            size={68}
            icon={<UserOutlined />}
            className="tenant-avatar"
          />

          <div className="tenant-profile-info">
            <h3>
              Xin chào, {user.full_name}!
            </h3>

            <p>
              Tên đăng nhập: {user.username}
            </p>

            <p>
              Email: {user.email}
            </p>

           
            <Link
              to="/tenant/profile"
              className="tenant-profile-account-link"
            >
              Tài khoản người thuê
            </Link>

          </div>
        </div>
      </Card>

      <div className="tenant-feature-heading">
        <Title level={3}>
          Chức năng dành cho người thuê
        </Title>

        <Paragraph type="secondary">
          Các chức năng dưới đây sẽ được kết nối
          với hợp đồng và dữ liệu thuê phòng.
        </Paragraph>
      </div>

      <Row gutter={[20, 20]}>
        {features.map((feature) => (
          <Col xs={24} sm={12} key={feature.title}>
            <Card className="tenant-feature-card">
                <Badge
                  count={
                    feature.to === "/tenant/notifications"
                      ? unreadCount
                      : 0
                  }
                  size="small"
                  overflowCount={99}
                >
                  <div className="tenant-feature-icon">
                    {feature.icon}
                  </div>
                </Badge>
              <h3>{feature.title}</h3>

              <p>{feature.description}</p>

             
                {feature.to ? (
                <Link
                    to={feature.to}
                    className="tenant-feature-link"
                >
                    Xem chi tiết →
                </Link>
                ) : (
                <span className="tenant-coming-soon">
                    Sẽ bổ sung ở bước tiếp theo
                </span>
                )}

            </Card>
          </Col>
        ))}
      </Row>

      {/* <Alert
        className="tenant-home-notice"
        type="info"
        showIcon
        message="Bạn đã đăng nhập thành công."
        description="Thông tin hợp đồng, hóa đơn, sửa chữa và thông báo sẽ được hiển thị sau khi hoàn thành các API tương ứng."
      /> */}

      <div className="tenant-home-bottom">
        <Link to="/rooms">
          <Button size="large">
            Xem danh sách phòng
          </Button>
        </Link>
      </div>
    </div>
  );
}

export default TenantHome;
