import React, { useEffect, useState } from "react";
import {
  Button,
  Card,
  Col,
  Empty,
  Progress,
  Row,
  Space,
  Spin,
  Statistic,
  Table,
  Tag,
  Typography,
  message,
} from "antd";
import {
  BellOutlined,
  DollarOutlined,
  FileTextOutlined,
  HomeOutlined,
  KeyOutlined,
  ReloadOutlined,
  SolutionOutlined,
  TeamOutlined,
  ToolOutlined,
} from "@ant-design/icons";
import { useNavigate, useOutletContext } from "react-router-dom";

import { getAdminDashboardStats } from "../../Services/adminDashboardService";
import "./index.css";

const { Title, Text } = Typography;

function formatMoney(value) {
  return `${Number(value || 0).toLocaleString("vi-VN")}đ`;
}

function AdminDashboard() {
  const { adminUser } = useOutletContext() || {};
  const navigate = useNavigate();

  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let active = true;

    const loadStats = async () => {
      try {
        setLoading(true);
        const result = await getAdminDashboardStats();
        if (active && result.success && result.data) {
          setStats(result.data);
        }
      } catch (err) {
        if (active) {
          message.error(
            err.response?.data?.message ||
              "Không thể tải dữ liệu thống kê tổng quan"
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    loadStats();

    return () => {
      active = false;
    };
  }, [reloadTick]);

  const rooms = stats?.rooms || {
    total: 0,
    available: 0,
    occupied: 0,
    maintenance: 0,
  };
  const tenants = stats?.tenants || { total: 0, active: 0, locked: 0 };
  const contracts = stats?.contracts || { active: 0, pending: 0, ended: 0 };
  const invoices = stats?.invoices || {
    unpaid_count: 0,
    unpaid_amount: 0,
    paid_count: 0,
    paid_amount: 0,
  };
  const repairs = stats?.repairs || { pending: 0, processing: 0, completed: 0 };
  const rentalRequests = stats?.rental_requests || { pending: 0, contacted: 0 };
  const passwordResets = stats?.password_resets || { pending: 0 };
  const monthlyRevenue = stats?.monthly_revenue || [];
  const recentUnpaid = stats?.recent_unpaid || [];
  const recentRepairs = stats?.recent_repairs || [];

  const occupancyPercent =
    rooms.total > 0 ? Math.round((rooms.occupied / rooms.total) * 100) : 0;

  const maxMonthlyRevenue = monthlyRevenue.reduce(
    (max, item) => (item.revenue > max ? item.revenue : max),
    0
  );

  const revenueColumns = [
    {
      title: "Tháng",
      dataIndex: "month_label",
      key: "month_label",
      width: 100,
      render: (label) => <Text strong>{label}</Text>,
    },
    {
      title: "Số HĐ đã thu",
      dataIndex: "paid_count",
      key: "paid_count",
      width: 120,
      align: "center",
      render: (count) => <Tag color="green">{count} hóa đơn</Tag>,
    },
    {
      title: "Doanh thu đã thanh toán",
      key: "revenue",
      render: (_, record) => {
        const pct =
          maxMonthlyRevenue > 0
            ? Math.round((record.revenue / maxMonthlyRevenue) * 100)
            : 0;
        return (
          <div className="admin-rev-cell">
            <Text strong>{formatMoney(record.revenue)}</Text>
            <Progress
              percent={pct}
              showInfo={false}
              size="small"
              strokeColor="#ae8748"
            />
          </div>
        );
      },
    },
  ];

  const unpaidColumns = [
    {
      title: "Phòng",
      dataIndex: "room_number",
      key: "room_number",
      width: 90,
      render: (num) => <Text strong>P{num.replace(/^P/i, "")}</Text>,
    },
    {
      title: "Người thuê",
      dataIndex: "full_name",
      key: "full_name",
    },
    {
      title: "Số tiền",
      dataIndex: "total_amount",
      key: "total_amount",
      render: (val) => <Text strong>{formatMoney(val)}</Text>,
    },
    {
      title: "Hạn thu",
      dataIndex: "due_date",
      key: "due_date",
      width: 110,
      render: (d) => d || "—",
    },
  ];

  return (
    <div className="admin-dashboard-page">
      <Card className="admin-welcome-card">
        <div className="admin-welcome-row">
          <div>
            <Title level={3} className="admin-welcome-title">
              Xin chào, {adminUser?.full_name || adminUser?.username}
            </Title>
            <Text type="secondary">
              Tổng quan số liệu thực tế từ hệ thống quản lý phòng trọ THOBAO ROOM{" "}
              <Tag color={adminUser?.role === "admin" ? "gold" : "blue"}>
                {adminUser?.role}
              </Tag>
            </Text>
          </div>

          <Button
            icon={<ReloadOutlined />}
            onClick={() => setReloadTick((prev) => prev + 1)}
            loading={loading}
          >
            Làm mới số liệu
          </Button>
        </div>
      </Card>

      {loading && !stats ? (
        <div className="admin-dashboard-loading">
          <Spin size="large" />
        </div>
      ) : (
        <>
          {/* ROW 1: ROOMS, TENANTS, CONTRACTS, REPAIRS */}
          <Row gutter={[16, 16]}>
            <Col xs={24} sm={12} lg={6}>
              <Card
                hoverable
                className="admin-kpi-card"
                onClick={() => navigate("/admin/rooms")}
              >
                <Statistic
                  title="Tổng số phòng"
                  value={rooms.total}
                  prefix={<HomeOutlined />}
                />
                <div className="admin-kpi-tags">
                  <Tag color="green">Trống: {rooms.available}</Tag>
                  <Tag color="red">Đang thuê: {rooms.occupied}</Tag>
                  <Tag color="orange">Bảo trì: {rooms.maintenance}</Tag>
                </div>
                <Progress
                  percent={occupancyPercent}
                  size="small"
                  status="active"
                  format={(p) => `Lấp đầy ${p}%`}
                />
              </Card>
            </Col>

            <Col xs={24} sm={12} lg={6}>
              <Card
                hoverable
                className="admin-kpi-card"
                onClick={() => navigate("/admin/tenants")}
              >
                <Statistic
                  title="Tổng số người thuê"
                  value={tenants.total}
                  prefix={<TeamOutlined />}
                />
                <div className="admin-kpi-tags">
                  <Tag color="green">Hoạt động: {tenants.active}</Tag>
                  <Tag color="default">Đã khóa: {tenants.locked}</Tag>
                </div>
              </Card>
            </Col>

            <Col xs={24} sm={12} lg={6}>
              <Card
                hoverable
                className="admin-kpi-card"
                onClick={() => navigate("/admin/contracts")}
              >
                <Statistic
                  title="Hợp đồng đang hoạt động"
                  value={contracts.active}
                  prefix={<FileTextOutlined />}
                  styles={{ content: { color: "#15803d" } }}
                />
                <div className="admin-kpi-tags">
                  <Tag color="gold">Chờ duyệt: {contracts.pending}</Tag>
                  <Tag color="default">Đã kết thúc: {contracts.ended}</Tag>
                </div>
              </Card>
            </Col>

            <Col xs={24} sm={12} lg={6}>
              <Card
                hoverable
                className="admin-kpi-card"
                onClick={() => navigate("/admin/repairs")}
              >
                <Statistic
                  title="Yêu cầu sửa chữa chờ xử lý"
                  value={repairs.pending}
                  prefix={<ToolOutlined />}
                  styles={{
                    content: {
                      color: repairs.pending > 0 ? "#d97706" : "#15803d",
                    },
                  }}
                />
                <div className="admin-kpi-tags">
                  <Tag color="blue">Đang xử lý: {repairs.processing}</Tag>
                  <Tag color="green">Hoàn thành: {repairs.completed}</Tag>
                </div>
              </Card>
            </Col>
          </Row>

          {/* ROW 2: INVOICES, REVENUE, RENTAL REQUESTS, PASSWORD RESETS */}
          <Row gutter={[16, 16]}>
            <Col xs={24} sm={12} lg={6}>
              <Card
                hoverable
                className="admin-kpi-card"
                onClick={() => navigate("/admin/invoices")}
              >
                <Statistic
                  title="Hóa đơn chưa thanh toán"
                  value={invoices.unpaid_count}
                  prefix={<DollarOutlined />}
                  styles={{
                    content: {
                      color: invoices.unpaid_count > 0 ? "#dc2626" : "#15803d",
                    },
                  }}
                />
                <div className="admin-kpi-sub">
                  Cần thu: <Text strong>{formatMoney(invoices.unpaid_amount)}</Text>
                </div>
              </Card>
            </Col>

            <Col xs={24} sm={12} lg={6}>
              <Card
                hoverable
                className="admin-kpi-card"
                onClick={() => navigate("/admin/invoices")}
              >
                <Statistic
                  title="Tổng doanh thu đã thanh toán"
                  value={formatMoney(invoices.paid_amount)}
                  styles={{ content: { color: "#2563eb", fontSize: 22 } }}
                />
                <div className="admin-kpi-sub">
                  Từ {invoices.paid_count} hóa đơn đã xác nhận
                </div>
              </Card>
            </Col>

            <Col xs={24} sm={12} lg={6}>
              <Card
                hoverable
                className="admin-kpi-card"
                onClick={() => navigate("/admin/rental-requests")}
              >
                <Statistic
                  title="Yêu cầu thuê phòng chờ xử lý"
                  value={rentalRequests.pending}
                  prefix={<SolutionOutlined />}
                  styles={{ content: { color: "#d97706" } }}
                />
                <div className="admin-kpi-sub">
                  Đã liên hệ xác minh: {rentalRequests.contacted}
                </div>
              </Card>
            </Col>

            <Col xs={24} sm={12} lg={6}>
              <Card
                hoverable
                className="admin-kpi-card"
                onClick={() => navigate("/admin/password-resets")}
              >
                <Statistic
                  title="Yêu cầu quên mật khẩu chờ"
                  value={passwordResets.pending}
                  prefix={<KeyOutlined />}
                  styles={{
                    content: {
                      color: passwordResets.pending > 0 ? "#dc2626" : "#15803d",
                    },
                  }}
                />
                <div className="admin-kpi-sub">
                  Nhấp để đối chiếu SĐT & cấp MK tạm
                </div>
              </Card>
            </Col>
          </Row>

          {/* ROW 3: MONTHLY REVENUE + ACTION LISTS */}
          <Row gutter={[16, 16]}>
            <Col xs={24} lg={12}>
              <Card
                title="Doanh thu đã thanh toán theo tháng"
                className="admin-section-card"
                extra={
                  <Button
                    type="link"
                    onClick={() => navigate("/admin/invoices")}
                  >
                    Xem hóa đơn
                  </Button>
                }
              >
                {monthlyRevenue.length === 0 ? (
                  <Empty description="Chưa có hóa đơn nào được xác nhận thanh toán" />
                ) : (
                  <Table
                    rowKey="billing_ym"
                    columns={revenueColumns}
                    dataSource={monthlyRevenue}
                    pagination={false}
                    size="small"
                  />
                )}
              </Card>
            </Col>

            <Col xs={24} lg={12}>
              <Card
                title="Hóa đơn chưa thanh toán gần nhất"
                className="admin-section-card"
                extra={
                  <Button
                    type="link"
                    onClick={() => navigate("/admin/invoices")}
                  >
                    Quản lý hóa đơn
                  </Button>
                }
              >
                {recentUnpaid.length === 0 ? (
                  <Empty description="Tất cả hóa đơn đã được thanh toán" />
                ) : (
                  <Table
                    rowKey="invoice_id"
                    columns={unpaidColumns}
                    dataSource={recentUnpaid}
                    pagination={false}
                    size="small"
                  />
                )}
              </Card>
            </Col>
          </Row>

          {/* ROW 4: PENDING REPAIRS & QUICK LINKS */}
          <Row gutter={[16, 16]}>
            <Col xs={24} lg={12}>
              <Card
                title="Yêu cầu sửa chữa cần theo dõi"
                className="admin-section-card"
                extra={
                  <Button
                    type="link"
                    onClick={() => navigate("/admin/repairs")}
                  >
                    Xử lý sửa chữa
                  </Button>
                }
              >
                {recentRepairs.length === 0 ? (
                  <Empty description="Không có yêu cầu sửa chữa nào đang chờ" />
                ) : (
                  <div className="admin-quick-list">
                    {recentRepairs.map((item) => (
                      <div className="admin-quick-item" key={item.repair_id}>
                        <div>
                          <Text strong>
                            Phòng {item.room_number}: {item.title}
                          </Text>
                          <div className="admin-quick-date">
                            Gửi lúc: {item.created_at}
                          </div>
                        </div>
                        <Tag
                          color={
                            item.status === "pending" ? "gold" : "blue"
                          }
                        >
                          {item.status === "pending"
                            ? "Chờ xử lý"
                            : "Đang xử lý"}
                        </Tag>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </Col>

            <Col xs={24} lg={12}>
              <Card title="Truy cập nhanh chức năng" className="admin-section-card">
                <Space wrap size={[10, 10]}>
                  <Button
                    icon={<HomeOutlined />}
                    onClick={() => navigate("/admin/rooms")}
                  >
                    Quản lý phòng trọ
                  </Button>
                  <Button
                    icon={<SolutionOutlined />}
                    onClick={() => navigate("/admin/rental-requests")}
                  >
                    Yêu cầu thuê phòng
                  </Button>
                  <Button
                    icon={<TeamOutlined />}
                    onClick={() => navigate("/admin/tenants")}
                  >
                    Người thuê & Tài khoản
                  </Button>
                  <Button
                    icon={<FileTextOutlined />}
                    onClick={() => navigate("/admin/contracts")}
                  >
                    Quản lý hợp đồng
                  </Button>
                  <Button
                    icon={<DollarOutlined />}
                    onClick={() => navigate("/admin/invoices")}
                  >
                    Hóa đơn & Thanh toán
                  </Button>
                  <Button
                    icon={<ToolOutlined />}
                    onClick={() => navigate("/admin/repairs")}
                  >
                    Yêu cầu sửa chữa
                  </Button>
                  <Button
                    icon={<BellOutlined />}
                    onClick={() => navigate("/admin/notifications")}
                  >
                    Quản lý thông báo
                  </Button>
                  <Button
                    icon={<KeyOutlined />}
                    onClick={() => navigate("/admin/password-resets")}
                  >
                    Quên mật khẩu
                  </Button>
                </Space>
              </Card>
            </Col>
          </Row>
        </>
      )}
    </div>
  );
}

export default AdminDashboard;
