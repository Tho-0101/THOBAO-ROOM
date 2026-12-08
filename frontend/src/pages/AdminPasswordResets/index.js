import React, { useEffect, useState } from "react";
import {
  Alert,
  Button,
  Card,
  Col,
  Descriptions,
  Input,
  Modal,
  Popconfirm,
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
  CheckOutlined,
  CloseOutlined,
  CopyOutlined,
  PhoneOutlined,
  ReloadOutlined,
  SearchOutlined,
} from "@ant-design/icons";

import {
  getAdminPasswordResets,
  processAdminPasswordReset,
} from "../../Services/adminPasswordResetService";
import "./index.css";

const { Title, Text } = Typography;

const RESET_STATUS_CONFIG = {
  pending: { color: "gold", label: "Chờ xử lý" },
  completed: { color: "green", label: "Đã cấp MK tạm" },
  rejected: { color: "red", label: "Đã từ chối" },
};

const STATUS_FILTER_OPTIONS = [
  { value: "", label: "Tất cả trạng thái" },
  { value: "pending", label: "Chờ xử lý" },
  { value: "completed", label: "Đã cấp MK tạm" },
  { value: "rejected", label: "Đã từ chối" },
];

function AdminPasswordResets() {
  const [requests, setRequests] = useState([]);
  const [summary, setSummary] = useState({
    total: 0,
    pending: 0,
    completed: 0,
    rejected: 0,
  });
  const [loading, setLoading] = useState(true);

  const [statusFilter, setStatusFilter] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [reloadTick, setReloadTick] = useState(0);

  /* TEMP PASSWORD RESULT MODAL */
  const [tempResult, setTempResult] = useState(null);
  const [processingId, setProcessingId] = useState(null);

  useEffect(() => {
    let active = true;

    const loadRequests = async () => {
      try {
        setLoading(true);
        const params = {};
        if (statusFilter) params.status = statusFilter;
        if (searchQuery) params.search = searchQuery;

        const result = await getAdminPasswordResets(params);

        if (active && result.success && result.data) {
          setRequests(result.data.requests || []);
          if (result.data.summary) setSummary(result.data.summary);
        }
      } catch (err) {
        if (active) {
          message.error(
            err.response?.data?.message ||
              "Không thể tải danh sách yêu cầu quên mật khẩu"
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    loadRequests();

    return () => {
      active = false;
    };
  }, [statusFilter, searchQuery, reloadTick]);

  const refreshRequests = () => {
    setReloadTick((prev) => prev + 1);
  };

  const handleProcess = async (record, action) => {
    try {
      setProcessingId(record.reset_id);
      const result = await processAdminPasswordReset(
        Number(record.reset_id),
        action
      );

      if (result.success) {
        message.success(result.message || "Xử lý yêu cầu thành công");
        if (action === "approve" && result.data?.temporary_password) {
          setTempResult(result.data);
        }
        refreshRequests();
      } else {
        message.error(result.message || "Không thể xử lý yêu cầu");
      }
    } catch (err) {
      message.error(
        err.response?.data?.message || "Không thể xử lý yêu cầu quên mật khẩu"
      );
    } finally {
      setProcessingId(null);
    }
  };

  const handleCopyPassword = async () => {
    if (!tempResult?.temporary_password) return;

    try {
      await navigator.clipboard.writeText(tempResult.temporary_password);
      message.success("Đã sao chép mật khẩu tạm thời");
    } catch {
      message.warning("Không thể tự sao chép, vui lòng bôi đen copy thủ công");
    }
  };

  const columns = [
    {
      title: "Mã YC",
      dataIndex: "reset_id",
      key: "reset_id",
      width: 85,
      render: (id) => <Text strong>#{id}</Text>,
    },
    {
      title: "Tài khoản người thuê",
      key: "account",
      render: (_, record) => (
        <div>
          <Text strong>{record.full_name}</Text>
          <div className="admin-reset-meta">
            Username: <Text code>{record.username}</Text>
            {record.room_number ? ` • Phòng ${record.room_number}` : ""}
          </div>
          <div className="admin-reset-meta">
            TK:{" "}
            {record.account_status === "active" ? (
              <Tag color="green">Hoạt động</Tag>
            ) : (
              <Tag color="red">Đã khóa</Tag>
            )}
          </div>
        </div>
      ),
    },
    {
      title: "Thông tin đối chiếu",
      key: "contact",
      render: (_, record) => (
        <div className="admin-reset-meta">
          <div>
            <PhoneOutlined />{" "}
            <Text strong>{record.phone || "Chưa có SĐT"}</Text>
          </div>
          <div>{record.email}</div>
        </div>
      ),
    },
    {
      title: "Ngày gửi",
      dataIndex: "created_at",
      key: "created_at",
      width: 165,
    },
    {
      title: "Trạng thái & Người xử lý",
      key: "status",
      width: 210,
      render: (_, record) => {
        const info = RESET_STATUS_CONFIG[record.status] || {
          color: "default",
          label: record.status,
        };
        return (
          <div>
            <Tag color={info.color}>{info.label}</Tag>
            {record.processed_at && (
              <div className="admin-reset-meta">
                Lúc: {record.processed_at}
                {record.processed_by_name
                  ? ` (${record.processed_by_name})`
                  : ""}
              </div>
            )}
          </div>
        );
      },
    },
    {
      title: "Thao tác",
      key: "actions",
      width: 250,
      render: (_, record) =>
        record.status === "pending" ? (
          <Space size="small" wrap>
            <Popconfirm
              title={`Cấp mật khẩu tạm cho "${record.username}"?`}
              description={`Đã xác minh SĐT ${
                record.phone || "chưa có"
              }? Hệ thống sẽ tạo mật khẩu tạm mới (10 ký tự) và lưu bản hash.`}
              okText="Chấp nhận & Cấp MK"
              cancelText="Hủy"
              onConfirm={() => handleProcess(record, "approve")}
            >
              <Button
                type="primary"
                icon={<CheckOutlined />}
                loading={processingId === record.reset_id}
              >
                Cấp MK tạm
              </Button>
            </Popconfirm>

            <Popconfirm
              title={`Từ chối yêu cầu #${record.reset_id}?`}
              okText="Từ chối"
              cancelText="Hủy"
              onConfirm={() => handleProcess(record, "reject")}
            >
              <Button
                danger
                icon={<CloseOutlined />}
                loading={processingId === record.reset_id}
              >
                Từ chối
              </Button>
            </Popconfirm>
          </Space>
        ) : (
          <Text type="secondary">Đã xử lý</Text>
        ),
    },
  ];

  return (
    <div className="admin-resets-page">
      <div className="admin-resets-header">
        <div>
          <Title level={3} className="admin-resets-title">
            Xử lý yêu cầu quên mật khẩu
          </Title>
          <Text type="secondary">
            Đối chiếu tài khoản & số điện thoại đã đăng ký, sinh mật khẩu tạm
            an toàn và gửi thủ công qua kênh liên hệ đã xác minh.
          </Text>
        </div>

        <Button icon={<ReloadOutlined />} onClick={refreshRequests}>
          Tải lại
        </Button>
      </div>

      <Alert
        type="info"
        showIcon
        message="Bảo mật: Hệ thống không đọc hay hiển thị mật khẩu gốc. Mật khẩu tạm thời chỉ hiển thị duy nhất một lần ngay khi cấp để Admin gửi qua SĐT/Zalo đã xác minh và chỉ lưu bản hash trong database."
      />

      <Row gutter={[16, 16]}>
        <Col xs={12} sm={6}>
          <Card className="admin-reset-stat-card">
            <Statistic title="Tổng yêu cầu" value={summary.total} />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card className="admin-reset-stat-card">
            <Statistic
              title="Chờ xử lý"
              value={summary.pending}
              styles={{ content: { color: "#d97706" } }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card className="admin-reset-stat-card">
            <Statistic
              title="Đã cấp MK tạm"
              value={summary.completed}
              styles={{ content: { color: "#15803d" } }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card className="admin-reset-stat-card">
            <Statistic
              title="Đã từ chối"
              value={summary.rejected}
              styles={{ content: { color: "#dc2626" } }}
            />
          </Card>
        </Col>
      </Row>

      <Card className="admin-resets-card">
        <div className="admin-resets-filters">
          <Select
            value={statusFilter}
            options={STATUS_FILTER_OPTIONS}
            onChange={setStatusFilter}
            className="admin-reset-filter-select"
          />

          <Input.Search
            allowClear
            placeholder="Tìm theo username, họ tên, SĐT, email..."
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
            className="admin-reset-filter-search"
          />
        </div>

        <Table
          rowKey="reset_id"
          columns={columns}
          dataSource={requests}
          loading={loading}
          pagination={{ pageSize: 10, hideOnSinglePage: true }}
          scroll={{ x: 960 }}
        />
      </Card>

      {/* ONE-TIME TEMPORARY PASSWORD MODAL */}
      <Modal
        title="Mật khẩu tạm thời đã được cấp"
        open={Boolean(tempResult)}
        onCancel={() => setTempResult(null)}
        footer={[
          <Button
            key="copy"
            type="primary"
            icon={<CopyOutlined />}
            onClick={handleCopyPassword}
          >
            Sao chép mật khẩu tạm
          </Button>,
          <Button key="close" onClick={() => setTempResult(null)}>
            Đóng
          </Button>,
        ]}
      >
        {tempResult && (
          <div className="admin-reset-result-body">
            <Alert
              type="warning"
              showIcon
              message="Lưu ý: Mật khẩu tạm thời này chỉ hiển thị 1 lần duy nhất. Hãy gửi cho người thuê qua SĐT đã xác minh và nhắc người thuê đổi mật khẩu ngay sau khi đăng nhập."
            />

            <Descriptions bordered column={1} size="small">
              <Descriptions.Item label="Người thuê">
                {tempResult.full_name} ({tempResult.username})
              </Descriptions.Item>
              <Descriptions.Item label="Số điện thoại liên hệ">
                {tempResult.phone || "Chưa có SĐT"}
              </Descriptions.Item>
              <Descriptions.Item label="Mật khẩu tạm thời">
                <Text code strong className="admin-reset-temp-pwd">
                  {tempResult.temporary_password}
                </Text>
              </Descriptions.Item>
            </Descriptions>
          </div>
        )}
      </Modal>
    </div>
  );
}

export default AdminPasswordResets;
