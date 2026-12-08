import React, { useEffect, useState } from "react";
import {
  Alert,
  Button,
  Card,
  Col,
  Descriptions,
  Form,
  Input,
  Modal,
  Radio,
  Row,
  Select,
  Space,
  Statistic,
  Table,
  Tag,
  Typography,
  message,
} from "antd";
import {
  EyeOutlined,
  ReloadOutlined,
  SearchOutlined,
  SendOutlined,
} from "@ant-design/icons";

import {
  getAdminNotifications,
  sendAdminNotification,
} from "../../Services/adminNotificationService";
import "./index.css";

const { Title, Text, Paragraph } = Typography;
const { TextArea } = Input;

const TARGET_PATH_CONFIG = {
  "": { color: "default", label: "Thông báo chung (NULL)" },
  "/tenant/invoices": { color: "gold", label: "Hóa đơn (/tenant/invoices)" },
  "/tenant/repairs": { color: "blue", label: "Sửa chữa (/tenant/repairs)" },
  "/tenant/contracts": { color: "green", label: "Hợp đồng (/tenant/contracts)" },
};

const TARGET_PATH_FILTER_OPTIONS = [
  { value: "", label: "Tất cả loại thông báo" },
  { value: "general", label: "Thông báo chung (NULL)" },
  { value: "/tenant/invoices", label: "Hóa đơn / thanh toán" },
  { value: "/tenant/repairs", label: "Sửa chữa" },
  { value: "/tenant/contracts", label: "Hợp đồng" },
];

const READ_FILTER_OPTIONS = [
  { value: "", label: "Tất cả trạng thái đọc" },
  { value: "0", label: "Chưa đọc" },
  { value: "1", label: "Đã đọc" },
];

function AdminNotifications() {
  const [notifications, setNotifications] = useState([]);
  const [activeTenants, setActiveTenants] = useState([]);
  const [summary, setSummary] = useState({
    total: 0,
    unread: 0,
    read_count: 0,
    general_count: 0,
  });
  const [loading, setLoading] = useState(true);

  const [userFilter, setUserFilter] = useState("");
  const [targetPathFilter, setTargetPathFilter] = useState("");
  const [isReadFilter, setIsReadFilter] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [reloadTick, setReloadTick] = useState(0);

  /* SEND MODAL */
  const [sendOpen, setSendOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendForm] = Form.useForm();
  const watchedMode = Form.useWatch("mode", sendForm);

  /* DETAIL MODAL */
  const [detailNoti, setDetailNoti] = useState(null);

  useEffect(() => {
    let active = true;

    const loadNotifications = async () => {
      try {
        setLoading(true);
        const params = {};
        if (userFilter) params.user_id = userFilter;
        if (targetPathFilter) params.target_path = targetPathFilter;
        if (isReadFilter !== "") params.is_read = isReadFilter;
        if (searchQuery) params.search = searchQuery;

        const result = await getAdminNotifications(params);

        if (active && result.success && result.data) {
          setNotifications(result.data.notifications || []);
          setActiveTenants(result.data.active_tenants || []);
          if (result.data.summary) setSummary(result.data.summary);
        }
      } catch (err) {
        if (active) {
          message.error(
            err.response?.data?.message || "Không thể tải danh sách thông báo"
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    loadNotifications();

    return () => {
      active = false;
    };
  }, [userFilter, targetPathFilter, isReadFilter, searchQuery, reloadTick]);

  const refreshNotifications = () => {
    setReloadTick((prev) => prev + 1);
  };

  const openSendModal = () => {
    sendForm.setFieldsValue({
      mode: "all",
      user_id: undefined,
      target_path: "",
      title: "",
      content: "",
    });
    setSendOpen(true);
  };

  const handleSend = async (values) => {
    try {
      setSending(true);
      const result = await sendAdminNotification({
        mode: values.mode,
        user_id: values.mode === "single" ? values.user_id : undefined,
        target_path: values.target_path || "",
        title: values.title.trim(),
        content: values.content.trim(),
      });

      if (result.success) {
        message.success(result.message || "Gửi thông báo thành công");
        setSendOpen(false);
        sendForm.resetFields();
        refreshNotifications();
      } else {
        message.error(result.message || "Không thể gửi thông báo");
      }
    } catch (err) {
      message.error(
        err.response?.data?.message || "Không thể gửi thông báo"
      );
    } finally {
      setSending(false);
    }
  };

  const columns = [
    {
      title: "ID",
      dataIndex: "noti_id",
      key: "noti_id",
      width: 75,
      render: (id) => <Text strong>#{id}</Text>,
    },
    {
      title: "Người nhận",
      key: "recipient",
      width: 210,
      render: (_, record) => (
        <div>
          <Text strong>{record.full_name}</Text>
          <div className="admin-noti-meta">
            TK: {record.username}
            {record.room_number ? ` • Phòng ${record.room_number}` : ""}
          </div>
        </div>
      ),
    },
    {
      title: "Tiêu đề & Nội dung",
      key: "content",
      render: (_, record) => (
        <div>
          <Text strong>{record.title}</Text>
          <div className="admin-noti-snippet">{record.content}</div>
        </div>
      ),
    },
    {
      title: "Phân loại (target_path)",
      dataIndex: "target_path",
      key: "target_path",
      width: 200,
      render: (path) => {
        const key = path || "";
        const info = TARGET_PATH_CONFIG[key] || {
          color: "default",
          label: path,
        };
        return <Tag color={info.color}>{info.label}</Tag>;
      },
    },
    {
      title: "Trạng thái",
      dataIndex: "is_read",
      key: "is_read",
      width: 115,
      render: (isRead) =>
        Number(isRead) === 1 ? (
          <Tag color="green">Đã đọc</Tag>
        ) : (
          <Tag color="orange">Chưa đọc</Tag>
        ),
    },
    {
      title: "Thời gian",
      dataIndex: "created_at",
      key: "created_at",
      width: 165,
    },
    {
      title: "Thao tác",
      key: "actions",
      width: 110,
      render: (_, record) => (
        <Button icon={<EyeOutlined />} onClick={() => setDetailNoti(record)}>
          Xem
        </Button>
      ),
    },
  ];

  return (
    <div className="admin-notifications-page">
      <div className="admin-notifications-header">
        <div>
          <Title level={3} className="admin-notifications-title">
            Quản lý thông báo
          </Title>
          <Text type="secondary">
            Gửi thông báo cá nhân hoặc thông báo chung cho toàn bộ người thuê
            đang hoạt động, theo dõi lịch sử gửi và trạng thái đã đọc.
          </Text>
        </div>

        <Space wrap>
          <Button icon={<ReloadOutlined />} onClick={refreshNotifications}>
            Tải lại
          </Button>
          <Button
            type="primary"
            icon={<SendOutlined />}
            onClick={openSendModal}
          >
            Gửi thông báo
          </Button>
        </Space>
      </div>

      <Alert
        type="info"
        showIcon
        message="Thông báo tự động đã được tích hợp khi: Lập hóa đơn mới (/tenant/invoices), Xác nhận thanh toán (/tenant/invoices), Tiếp nhận & Hoàn thành sửa chữa (/tenant/repairs) và Kích hoạt hợp đồng (/tenant/contracts)."
      />

      <Row gutter={[16, 16]}>
        <Col xs={12} sm={6}>
          <Card className="admin-noti-stat-card">
            <Statistic title="Tổng thông báo" value={summary.total} />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card className="admin-noti-stat-card">
            <Statistic
              title="Chưa đọc"
              value={summary.unread}
              styles={{ content: { color: "#d97706" } }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card className="admin-noti-stat-card">
            <Statistic
              title="Đã đọc"
              value={summary.read_count}
              styles={{ content: { color: "#15803d" } }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card className="admin-noti-stat-card">
            <Statistic
              title="Thông báo chung"
              value={summary.general_count}
              styles={{ content: { color: "#2563eb" } }}
            />
          </Card>
        </Col>
      </Row>

      <Card className="admin-notifications-card">
        <div className="admin-notifications-filters">
          <Select
            value={userFilter}
            onChange={setUserFilter}
            className="admin-noti-filter-select"
            options={[
              { value: "", label: "Tất cả người thuê" },
              ...activeTenants.map((t) => ({
                value: String(t.user_id),
                label: `${t.full_name}${
                  t.room_number ? ` (P${t.room_number.replace(/^P/i, "")})` : ""
                }`,
              })),
            ]}
          />

          <Select
            value={targetPathFilter}
            options={TARGET_PATH_FILTER_OPTIONS}
            onChange={setTargetPathFilter}
            className="admin-noti-filter-select"
          />

          <Select
            value={isReadFilter}
            options={READ_FILTER_OPTIONS}
            onChange={setIsReadFilter}
            className="admin-noti-filter-select"
          />

          <Input.Search
            allowClear
            placeholder="Tìm tiêu đề, nội dung, người nhận..."
            value={searchInput}
            onChange={(e) => {
              const val = e.target.value;
              setSearchInput(val);
              if (val === "") {
                setSearchQuery("");
              }
            }}
            onSearch={(val) => setSearchQuery(val.trim())}
            enterButton={<SearchOutlined />}
            className="admin-noti-filter-search"
          />
        </div>

        <Table
          rowKey="noti_id"
          columns={columns}
          dataSource={notifications}
          loading={loading}
          pagination={{ pageSize: 10, hideOnSinglePage: true }}
          scroll={{ x: 1020 }}
        />
      </Card>

      {/* SEND NOTIFICATION MODAL */}
      <Modal
        title="Gửi thông báo mới"
        open={sendOpen}
        onCancel={() => setSendOpen(false)}
        footer={null}
        destroyOnHidden
        width={620}
      >
        <Form
          form={sendForm}
          layout="vertical"
          onFinish={handleSend}
          initialValues={{ mode: "all", target_path: "" }}
        >
          <Form.Item label="Đối tượng nhận" name="mode">
            <Radio.Group>
              <Radio value="all">
                Tất cả người thuê đang hoạt động ({activeTenants.length})
              </Radio>
              <Radio value="single">Một người thuê cụ thể</Radio>
            </Radio.Group>
          </Form.Item>

          {watchedMode === "single" && (
            <Form.Item
              label="Chọn người thuê nhận thông báo"
              name="user_id"
              rules={[
                { required: true, message: "Vui lòng chọn người nhận" },
              ]}
            >
              <Select
                showSearch
                optionFilterProp="label"
                placeholder="Chọn người thuê đang hoạt động"
                options={activeTenants.map((t) => ({
                  value: Number(t.user_id),
                  label: `${t.full_name} (${t.username})${
                    t.room_number ? ` — Phòng ${t.room_number}` : ""
                  }`,
                }))}
              />
            </Form.Item>
          )}

          <Form.Item label="Đường dẫn liên kết (target_path)" name="target_path">
            <Select
              options={[
                { value: "", label: "Thông báo chung (NULL)" },
                { value: "/tenant/invoices", label: "Hóa đơn (/tenant/invoices)" },
                { value: "/tenant/repairs", label: "Sửa chữa (/tenant/repairs)" },
                { value: "/tenant/contracts", label: "Hợp đồng (/tenant/contracts)" },
              ]}
            />
          </Form.Item>

          <Form.Item
            label="Tiêu đề thông báo"
            name="title"
            rules={[
              { required: true, message: "Vui lòng nhập tiêu đề" },
              { max: 150, message: "Tiêu đề tối đa 150 ký tự" },
            ]}
          >
            <Input placeholder="Ví dụ: Thông báo bảo trì hệ thống nước..." />
          </Form.Item>

          <Form.Item
            label="Nội dung thông báo"
            name="content"
            rules={[{ required: true, message: "Vui lòng nhập nội dung" }]}
          >
            <TextArea
              rows={5}
              placeholder="Nhập nội dung thông báo chi tiết gửi đến người thuê..."
            />
          </Form.Item>

          <div className="admin-noti-modal-actions">
            <Button onClick={() => setSendOpen(false)}>Hủy</Button>
            <Button
              type="primary"
              htmlType="submit"
              icon={<SendOutlined />}
              loading={sending}
            >
              Gửi thông báo
            </Button>
          </div>
        </Form>
      </Modal>

      {/* DETAIL MODAL */}
      <Modal
        title={
          detailNoti
            ? `Chi tiết thông báo #${detailNoti.noti_id}`
            : "Chi tiết thông báo"
        }
        open={Boolean(detailNoti)}
        onCancel={() => setDetailNoti(null)}
        footer={null}
        width={620}
      >
        {detailNoti && (
          <div className="admin-noti-detail">
            <Descriptions bordered column={2} size="small">
              <Descriptions.Item label="Người nhận">
                {detailNoti.full_name} ({detailNoti.username})
              </Descriptions.Item>
              <Descriptions.Item label="Phòng">
                {detailNoti.room_number
                  ? `Phòng ${detailNoti.room_number}`
                  : "Chưa gán phòng"}
              </Descriptions.Item>
              <Descriptions.Item label="target_path">
                {detailNoti.target_path || "NULL (Thông báo chung)"}
              </Descriptions.Item>
              <Descriptions.Item label="Trạng thái">
                {Number(detailNoti.is_read) === 1 ? (
                  <Tag color="green">Đã đọc</Tag>
                ) : (
                  <Tag color="orange">Chưa đọc</Tag>
                )}
              </Descriptions.Item>
              <Descriptions.Item label="Thời gian gửi" span={2}>
                {detailNoti.created_at}
              </Descriptions.Item>
              <Descriptions.Item label="Tiêu đề" span={2}>
                <Text strong>{detailNoti.title}</Text>
              </Descriptions.Item>
            </Descriptions>

            <Card size="small" title="Nội dung đầy đủ">
              <Paragraph className="admin-noti-full-content">
                {detailNoti.content}
              </Paragraph>
            </Card>
          </div>
        )}
      </Modal>
    </div>
  );
}

export default AdminNotifications;
