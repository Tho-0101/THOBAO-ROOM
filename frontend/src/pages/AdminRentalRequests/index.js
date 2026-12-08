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
  CheckCircleOutlined,
  PhoneOutlined,
  ReloadOutlined,
  SearchOutlined,
  UserAddOutlined,
} from "@ant-design/icons";
import { useNavigate } from "react-router-dom";

import {
  getAdminRentalRequests,
  updateAdminRentalRequestStatus,
} from "../../Services/adminRentalRequestService";
import "./index.css";

const { Title, Text } = Typography;
const { TextArea } = Input;

const REQUEST_STATUS_CONFIG = {
  pending: { color: "gold", label: "Chờ xử lý" },
  contacted: { color: "blue", label: "Đã liên hệ" },
  approved: { color: "green", label: "Đã duyệt" },
  rejected: { color: "red", label: "Từ chối" },
};

const ROOM_STATUS_CONFIG = {
  available: { color: "green", label: "Còn trống" },
  occupied: { color: "red", label: "Đã thuê" },
  maintenance: { color: "orange", label: "Bảo trì" },
};

const STATUS_FILTER_OPTIONS = [
  { value: "", label: "Tất cả trạng thái" },
  { value: "pending", label: "Chờ xử lý" },
  { value: "contacted", label: "Đã liên hệ" },
  { value: "approved", label: "Đã duyệt" },
  { value: "rejected", label: "Từ chối" },
];

function splitNote(noteText) {
  if (!noteText) {
    return { customerNote: "", adminNote: "" };
  }

  const markerIndex = noteText.indexOf("[Admin liên hệ");
  if (markerIndex === -1) {
    return { customerNote: noteText, adminNote: "" };
  }

  return {
    customerNote: noteText.slice(0, markerIndex).trim(),
    adminNote: noteText.slice(markerIndex).trim(),
  };
}

function AdminRentalRequests() {
  const navigate = useNavigate();

  const [requests, setRequests] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [summary, setSummary] = useState({
    total: 0,
    pending: 0,
    contacted: 0,
    approved: 0,
    rejected: 0,
  });
  const [loading, setLoading] = useState(true);

  const [statusFilter, setStatusFilter] = useState("");
  const [roomFilter, setRoomFilter] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [reloadTick, setReloadTick] = useState(0);

  /* PROCESS MODAL */
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [form] = Form.useForm();

  useEffect(() => {
    let active = true;

    const loadRequests = async () => {
      try {
        setLoading(true);
        const params = {};
        if (statusFilter) params.status = statusFilter;
        if (roomFilter) params.room_id = roomFilter;
        if (searchQuery) params.search = searchQuery;

        const result = await getAdminRentalRequests(params);

        if (active && result.success && result.data) {
          setRequests(result.data.requests || []);
          setRooms(result.data.rooms || []);
          if (result.data.summary) {
            setSummary(result.data.summary);
          }
        }
      } catch (err) {
        if (active) {
          message.error(
            err.response?.data?.message ||
              "Không thể tải danh sách yêu cầu thuê phòng"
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
  }, [statusFilter, roomFilter, searchQuery, reloadTick]);

  const refreshRequests = () => {
    setReloadTick((prev) => prev + 1);
  };

  const openProcessModal = (record) => {
    const { adminNote } = splitNote(record.note);
    const extractedContact = adminNote.replace(/^\[Admin liên hệ[^\]]*\]:\s*/i, "");

    setSelectedRequest(record);
    form.setFieldsValue({
      status: record.status === "pending" ? "contacted" : record.status,
      contact_result: extractedContact,
    });
    setModalOpen(true);
  };

  const handleUpdateRequest = async (values) => {
    if (!selectedRequest) return;

    try {
      setSubmitting(true);
      const result = await updateAdminRentalRequestStatus({
        request_id: Number(selectedRequest.request_id),
        status: values.status,
        contact_result: values.contact_result || "",
      });

      if (result.success) {
        message.success(result.message || "Cập nhật yêu cầu thành công");
        setModalOpen(false);
        setSelectedRequest(null);
        refreshRequests();
      } else {
        message.error(result.message || "Cập nhật thất bại");
      }
    } catch (err) {
      message.error(
        err.response?.data?.message || "Không thể cập nhật yêu cầu thuê phòng"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const columns = [
    {
      title: "Mã YC",
      dataIndex: "request_id",
      key: "request_id",
      width: 85,
      render: (id) => <Text strong>#{id}</Text>,
    },
    {
      title: "Khách muốn thuê",
      key: "customer",
      render: (_, record) => (
        <div className="admin-req-customer">
          <Text strong>{record.full_name}</Text>
          <div className="admin-req-meta">
            <PhoneOutlined /> {record.phone}
          </div>
          {record.email && (
            <div className="admin-req-meta">{record.email}</div>
          )}
        </div>
      ),
    },
    {
      title: "Phòng quan tâm",
      key: "room",
      width: 190,
      render: (_, record) => {
        const roomStatus = ROOM_STATUS_CONFIG[record.room_status] || {
          color: "default",
          label: record.room_status,
        };
        return (
          <div>
            <Text strong>
              Phòng {record.room_number} (Tầng {record.floor})
            </Text>
            <div className="admin-req-meta">
              {Number(record.room_price || 0).toLocaleString("vi-VN")}đ/tháng
            </div>
            <Tag color={roomStatus.color} className="admin-req-room-tag">
              Phòng: {roomStatus.label}
            </Tag>
          </div>
        );
      },
    },
    {
      title: "Ngày vào dự kiến",
      dataIndex: "expected_move_in_date",
      key: "expected_move_in_date",
      width: 135,
    },
    {
      title: "Ghi chú & Kết quả liên hệ",
      dataIndex: "note",
      key: "note",
      render: (noteText) => {
        const { customerNote, adminNote } = splitNote(noteText);
        if (!customerNote && !adminNote) {
          return <Text type="secondary">Không có ghi chú</Text>;
        }
        return (
          <div className="admin-req-notes">
            {customerNote && <div>Khách: {customerNote}</div>}
            {adminNote && (
              <div className="admin-req-admin-note">{adminNote}</div>
            )}
          </div>
        );
      },
    },
    {
      title: "Trạng thái",
      dataIndex: "status",
      key: "status",
      width: 125,
      render: (status) => {
        const info = REQUEST_STATUS_CONFIG[status] || {
          color: "default",
          label: status,
        };
        return <Tag color={info.color}>{info.label}</Tag>;
      },
    },
    {
      title: "Thao tác",
      key: "actions",
      width: 240,
      render: (_, record) => (
        <Space size="small" wrap>
          <Button
            type="primary"
            icon={<CheckCircleOutlined />}
            onClick={() => openProcessModal(record)}
          >
            Xử lý
          </Button>
          {record.status === "approved" && (
            <Button
              icon={<UserAddOutlined />}
              onClick={() =>
                navigate("/admin/tenants", {
                  state: { approvedRequest: record },
                })
              }
            >
              Cấp TK
            </Button>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div className="admin-requests-page">
      <div className="admin-requests-header">
        <div>
          <Title level={3} className="admin-requests-title">
            Quản lý yêu cầu thuê phòng
          </Title>
          <Text type="secondary">
            Tiếp nhận yêu cầu từ khách vãng lai, liên hệ xác minh, duyệt hoặc từ
            chối trước khi tạo tài khoản và hợp đồng.
          </Text>
        </div>

        <Button icon={<ReloadOutlined />} onClick={refreshRequests}>
          Tải lại
        </Button>
      </div>

      <Alert
        type="info"
        showIcon
        message="Quy trình chuẩn: Khách gửi yêu cầu → Admin liên hệ xác minh → Chuyển sang Đã duyệt → Sang mục Người thuê & Hợp đồng để cấp tài khoản và lập hợp đồng chính thức."
      />

      <Row gutter={[16, 16]}>
        <Col xs={12} sm={8} lg={4}>
          <Card className="admin-req-stat-card">
            <Statistic title="Tổng yêu cầu" value={summary.total} />
          </Card>
        </Col>
        <Col xs={12} sm={8} lg={5}>
          <Card className="admin-req-stat-card">
            <Statistic
              title="Chờ xử lý"
              value={summary.pending}
              styles={{ content: { color: "#d97706" } }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={8} lg={5}>
          <Card className="admin-req-stat-card">
            <Statistic
              title="Đã liên hệ"
              value={summary.contacted}
              styles={{ content: { color: "#2563eb" } }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={12} lg={5}>
          <Card className="admin-req-stat-card">
            <Statistic
              title="Đã duyệt"
              value={summary.approved}
              styles={{ content: { color: "#15803d" } }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={12} lg={5}>
          <Card className="admin-req-stat-card">
            <Statistic
              title="Từ chối"
              value={summary.rejected}
              styles={{ content: { color: "#dc2626" } }}
            />
          </Card>
        </Col>
      </Row>

      <Card className="admin-requests-card">
        <div className="admin-requests-filters">
          <Select
            value={statusFilter}
            options={STATUS_FILTER_OPTIONS}
            onChange={setStatusFilter}
            className="admin-req-filter-select"
          />

          <Select
            value={roomFilter}
            onChange={setRoomFilter}
            className="admin-req-filter-select"
            options={[
              { value: "", label: "Tất cả phòng" },
              ...rooms.map((r) => ({
                value: String(r.room_id),
                label: `Phòng ${r.room_number} (Tầng ${r.floor})`,
              })),
            ]}
          />

          <Input.Search
            allowClear
            placeholder="Tìm theo tên khách, SĐT, email, mã phòng..."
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
            className="admin-req-filter-search"
          />
        </div>

        <Table
          rowKey="request_id"
          columns={columns}
          dataSource={requests}
          loading={loading}
          pagination={{ pageSize: 10, hideOnSinglePage: true }}
          scroll={{ x: 980 }}
        />
      </Card>

      <Modal
        title={
          selectedRequest
            ? `Xử lý yêu cầu #${selectedRequest.request_id} — ${selectedRequest.full_name}`
            : "Xử lý yêu cầu thuê phòng"
        }
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        footer={null}
        destroyOnHidden
        width={620}
      >
        {selectedRequest && (
          <div className="admin-req-modal-body">
            <Descriptions bordered column={2} size="small">
              <Descriptions.Item label="Khách hàng">
                {selectedRequest.full_name}
              </Descriptions.Item>
              <Descriptions.Item label="Số điện thoại">
                {selectedRequest.phone}
              </Descriptions.Item>
              <Descriptions.Item label="Email">
                {selectedRequest.email || "Không có"}
              </Descriptions.Item>
              <Descriptions.Item label="Ngày vào dự kiến">
                {selectedRequest.expected_move_in_date}
              </Descriptions.Item>
              <Descriptions.Item label="Phòng muốn thuê">
                Phòng {selectedRequest.room_number} (Tầng {selectedRequest.floor})
              </Descriptions.Item>
              <Descriptions.Item label="Trạng thái phòng">
                <Tag
                  color={
                    ROOM_STATUS_CONFIG[selectedRequest.room_status]?.color ||
                    "default"
                  }
                >
                  {ROOM_STATUS_CONFIG[selectedRequest.room_status]?.label ||
                    selectedRequest.room_status}
                </Tag>
              </Descriptions.Item>
            </Descriptions>

            {selectedRequest.room_status === "occupied" && (
              <Alert
                type="warning"
                showIcon
                message={`Phòng ${selectedRequest.room_number} hiện đang ở trạng thái Đã thuê. Hãy kiểm tra kỹ trước khi duyệt.`}
              />
            )}

            <Form form={form} layout="vertical" onFinish={handleUpdateRequest}>
              <Form.Item
                label="Cập nhật trạng thái yêu cầu"
                name="status"
                rules={[{ required: true, message: "Vui lòng chọn trạng thái" }]}
              >
                <Select
                  options={[
                    { value: "pending", label: "Chờ xử lý (pending)" },
                    { value: "contacted", label: "Đã liên hệ (contacted)" },
                    { value: "approved", label: "Duyệt yêu cầu (approved)" },
                    { value: "rejected", label: "Từ chối (rejected)" },
                  ]}
                />
              </Form.Item>

              <Form.Item
                label="Ghi nhận kết quả liên hệ / Phản hồi nội bộ"
                name="contact_result"
              >
                <TextArea
                  rows={3}
                  placeholder="Ví dụ: Đã gọi xác nhận, hẹn khách xem phòng lúc 18h ngày mai..."
                />
              </Form.Item>

              <div className="admin-req-modal-actions">
                <Button onClick={() => setModalOpen(false)}>Hủy</Button>
                <Button type="primary" htmlType="submit" loading={submitting}>
                  Lưu xử lý
                </Button>
              </div>
            </Form>
          </div>
        )}
      </Modal>
    </div>
  );
}

export default AdminRentalRequests;
