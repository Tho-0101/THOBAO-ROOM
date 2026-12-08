import React, { useEffect, useState } from "react";
import {
  Button,
  Card,
  Col,
  Descriptions,
  Divider,
  Form,
  Image,
  Input,
  Modal,
  Row,
  Select,
  Space,
  Statistic,
  Table,
  Tag,
  Typography,
  Upload,
  message,
} from "antd";
import {
  ReloadOutlined,
  SearchOutlined,
  ToolOutlined,
  UploadOutlined,
} from "@ant-design/icons";

import {
  getAdminRepairs,
  updateAdminRepair,
} from "../../Services/adminRepairService";
import "./index.css";

const { Title, Text } = Typography;
const { TextArea } = Input;

const REPAIR_STATUS_CONFIG = {
  pending: { color: "gold", label: "Chờ xử lý" },
  processing: { color: "blue", label: "Đang xử lý" },
  completed: { color: "green", label: "Hoàn thành" },
};

const CATEGORY_LABELS = {
  electricity: "Điện",
  water: "Nước",
  furniture: "Nội thất / Kết cấu",
  internet: "Internet",
  other: "Khác",
};

const STATUS_FILTER_OPTIONS = [
  { value: "", label: "Tất cả trạng thái" },
  { value: "pending", label: "Chờ xử lý" },
  { value: "processing", label: "Đang xử lý" },
  { value: "completed", label: "Hoàn thành" },
];

function AdminRepairs() {
  const [repairs, setRepairs] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [summary, setSummary] = useState({
    total: 0,
    pending: 0,
    processing: 0,
    completed: 0,
  });
  const [loading, setLoading] = useState(true);

  const [statusFilter, setStatusFilter] = useState("");
  const [roomFilter, setRoomFilter] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [reloadTick, setReloadTick] = useState(0);

  /* PROCESS MODAL */
  const [selectedRepair, setSelectedRepair] = useState(null);
  const [resolvedFile, setResolvedFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [form] = Form.useForm();

  useEffect(() => {
    let active = true;

    const loadRepairs = async () => {
      try {
        setLoading(true);
        const params = {};
        if (statusFilter) params.status = statusFilter;
        if (roomFilter) params.room_id = roomFilter;
        if (searchQuery) params.search = searchQuery;

        const result = await getAdminRepairs(params);

        if (active && result.success && result.data) {
          setRepairs(result.data.repairs || []);
          setRooms(result.data.rooms || []);
          if (result.data.summary) setSummary(result.data.summary);
        }
      } catch (err) {
        if (active) {
          message.error(
            err.response?.data?.message ||
              "Không thể tải danh sách yêu cầu sửa chữa"
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    loadRepairs();

    return () => {
      active = false;
    };
  }, [statusFilter, roomFilter, searchQuery, reloadTick]);

  const refreshRepairs = () => {
    setReloadTick((prev) => prev + 1);
  };

  const openProcessModal = (record) => {
    setSelectedRepair(record);
    setResolvedFile(null);
    form.setFieldsValue({
      status: record.status === "pending" ? "processing" : record.status,
      admin_note: record.admin_note || "",
    });
  };

  const handleUpdateRepair = async (values) => {
    if (!selectedRepair) return;

    try {
      setSubmitting(true);
      const formData = new FormData();
      formData.append("repair_id", String(selectedRepair.repair_id));
      formData.append("status", values.status);
      formData.append("admin_note", values.admin_note || "");
      if (resolvedFile) {
        formData.append("resolved_image", resolvedFile);
      }

      const result = await updateAdminRepair(formData);
      if (result.success) {
        message.success(
          result.message || "Cập nhật yêu cầu sửa chữa thành công"
        );
        setSelectedRepair(null);
        setResolvedFile(null);
        refreshRepairs();
      } else {
        message.error(result.message || "Cập nhật thất bại");
      }
    } catch (err) {
      message.error(
        err.response?.data?.message || "Không thể cập nhật yêu cầu sửa chữa"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const columns = [
    {
      title: "Mã YC",
      dataIndex: "repair_id",
      key: "repair_id",
      width: 80,
      render: (id) => <Text strong>#{id}</Text>,
    },
    {
      title: "Phòng & Người gửi",
      key: "room_tenant",
      width: 190,
      render: (_, record) => (
        <div>
          <Text strong>
            Phòng {record.room_number} (Tầng {record.floor})
          </Text>
          <div className="admin-repair-meta">
            {record.full_name} ({record.phone || record.username})
          </div>
        </div>
      ),
    },
    {
      title: "Sự cố",
      key: "issue",
      render: (_, record) => (
        <div>
          <Space size={6}>
            <Tag>{CATEGORY_LABELS[record.category] || record.category}</Tag>
            <Text strong>{record.title}</Text>
          </Space>
          <div className="admin-repair-desc">{record.description}</div>
          {record.admin_note && (
            <div className="admin-repair-admin-note">
              Admin: {record.admin_note}
            </div>
          )}
        </div>
      ),
    },
    {
      title: "Ảnh hư hỏng",
      dataIndex: "image_url",
      key: "image_url",
      width: 110,
      render: (url) =>
        url ? (
          <Image
            src={url}
            alt="Ảnh hư hỏng"
            width={68}
            height={52}
            className="admin-repair-thumb"
          />
        ) : (
          <Text type="secondary">Không có</Text>
        ),
    },
    {
      title: "Ảnh sau sửa",
      dataIndex: "resolved_image_url",
      key: "resolved_image_url",
      width: 110,
      render: (url) =>
        url ? (
          <Image
            src={url}
            alt="Ảnh sau sửa"
            width={68}
            height={52}
            className="admin-repair-thumb"
          />
        ) : (
          <Text type="secondary">Chưa có</Text>
        ),
    },
    {
      title: "Trạng thái",
      dataIndex: "status",
      key: "status",
      width: 125,
      render: (status) => {
        const info = REPAIR_STATUS_CONFIG[status] || {
          color: "default",
          label: status,
        };
        return <Tag color={info.color}>{info.label}</Tag>;
      },
    },
    {
      title: "Thao tác",
      key: "actions",
      width: 130,
      render: (_, record) => (
        <Button
          type="primary"
          icon={<ToolOutlined />}
          onClick={() => openProcessModal(record)}
        >
          Xử lý
        </Button>
      ),
    },
  ];

  return (
    <div className="admin-repairs-page">
      <div className="admin-repairs-header">
        <div>
          <Title level={3} className="admin-repairs-title">
            Quản lý yêu cầu sửa chữa
          </Title>
          <Text type="secondary">
            Tiếp nhận sự cố từ các phòng, cập nhật tiến độ xử lý, phản hồi và
            upload ảnh nghiệm thu sau sửa chữa.
          </Text>
        </div>

        <Button icon={<ReloadOutlined />} onClick={refreshRepairs}>
          Tải lại
        </Button>
      </div>

      <Row gutter={[16, 16]}>
        <Col xs={12} sm={6}>
          <Card className="admin-repair-stat-card">
            <Statistic title="Tổng yêu cầu" value={summary.total} />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card className="admin-repair-stat-card">
            <Statistic
              title="Chờ xử lý"
              value={summary.pending}
              styles={{ content: { color: "#d97706" } }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card className="admin-repair-stat-card">
            <Statistic
              title="Đang xử lý"
              value={summary.processing}
              styles={{ content: { color: "#2563eb" } }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card className="admin-repair-stat-card">
            <Statistic
              title="Hoàn thành"
              value={summary.completed}
              styles={{ content: { color: "#15803d" } }}
            />
          </Card>
        </Col>
      </Row>

      <Card className="admin-repairs-card">
        <div className="admin-repairs-filters">
          <Select
            value={statusFilter}
            options={STATUS_FILTER_OPTIONS}
            onChange={setStatusFilter}
            className="admin-repair-filter-select"
          />

          <Select
            value={roomFilter}
            onChange={setRoomFilter}
            className="admin-repair-filter-select"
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
            placeholder="Tìm theo tiêu đề, mô tả, mã phòng, tên người thuê..."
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
            className="admin-repair-filter-search"
          />
        </div>

        <Table
          rowKey="repair_id"
          columns={columns}
          dataSource={repairs}
          loading={loading}
          pagination={{ pageSize: 10, hideOnSinglePage: true }}
          scroll={{ x: 1020 }}
        />
      </Card>

      <Modal
        title={
          selectedRepair
            ? `Xử lý sửa chữa #${selectedRepair.repair_id} — Phòng ${selectedRepair.room_number}`
            : "Xử lý yêu cầu sửa chữa"
        }
        open={Boolean(selectedRepair)}
        onCancel={() => setSelectedRepair(null)}
        footer={null}
        destroyOnHidden
        width={680}
      >
        {selectedRepair && (
          <div className="admin-repair-modal-body">
            <Descriptions bordered column={2} size="small">
              <Descriptions.Item label="Phòng">
                Phòng {selectedRepair.room_number} (Tầng {selectedRepair.floor})
              </Descriptions.Item>
              <Descriptions.Item label="Người gửi">
                {selectedRepair.full_name} ({selectedRepair.phone || selectedRepair.username})
              </Descriptions.Item>
              <Descriptions.Item label="Loại sự cố">
                {CATEGORY_LABELS[selectedRepair.category] ||
                  selectedRepair.category}
              </Descriptions.Item>
              <Descriptions.Item label="Ngày gửi">
                {selectedRepair.created_at}
              </Descriptions.Item>
              <Descriptions.Item label="Tiêu đề" span={2}>
                {selectedRepair.title}
              </Descriptions.Item>
              <Descriptions.Item label="Mô tả chi tiết" span={2}>
                {selectedRepair.description}
              </Descriptions.Item>
              {selectedRepair.completed_at && (
                <Descriptions.Item label="Thời điểm hoàn thành" span={2}>
                  {selectedRepair.completed_at}
                </Descriptions.Item>
              )}
            </Descriptions>

            <Row gutter={12}>
              {selectedRepair.image_url && (
                <Col xs={24} sm={12}>
                  <Card size="small" title="Ảnh hiện trạng (người thuê gửi)">
                    <Image
                      src={selectedRepair.image_url}
                      alt="Ảnh hư hỏng"
                      className="admin-repair-modal-img"
                    />
                  </Card>
                </Col>
              )}
              {selectedRepair.resolved_image_url && (
                <Col xs={24} sm={12}>
                  <Card size="small" title="Ảnh sau sửa chữa hiện tại">
                    <Image
                      src={selectedRepair.resolved_image_url}
                      alt="Ảnh sau sửa"
                      className="admin-repair-modal-img"
                    />
                  </Card>
                </Col>
              )}
            </Row>

            <Divider className="admin-repair-divider" />

            <Form form={form} layout="vertical" onFinish={handleUpdateRepair}>
              <Form.Item
                label="Trạng thái xử lý"
                name="status"
                rules={[{ required: true, message: "Vui lòng chọn trạng thái" }]}
              >
                <Select
                  options={[
                    { value: "pending", label: "Chờ xử lý (pending)" },
                    { value: "processing", label: "Đang xử lý (processing)" },
                    { value: "completed", label: "Hoàn thành (completed)" },
                  ]}
                />
              </Form.Item>

              <Form.Item
                label="Phản hồi của quản lý (admin_note)"
                name="admin_note"
              >
                <TextArea
                  rows={3}
                  placeholder="Nhập lịch hẹn sửa chữa hoặc kết quả đã khắc phục..."
                />
              </Form.Item>

              <Form.Item label="Upload ảnh sau khi sửa (JPG, PNG, WEBP tối đa 5MB)">
                <Upload
                  beforeUpload={(file) => {
                    setResolvedFile(file);
                    return false;
                  }}
                  onRemove={() => setResolvedFile(null)}
                  fileList={resolvedFile ? [resolvedFile] : []}
                  maxCount={1}
                  accept="image/jpeg,image/png,image/webp"
                >
                  <Button icon={<UploadOutlined />}>Chọn ảnh hoàn thành</Button>
                </Upload>
              </Form.Item>

              <div className="admin-repair-modal-actions">
                <Button onClick={() => setSelectedRepair(null)}>Hủy</Button>
                <Button type="primary" htmlType="submit" loading={submitting}>
                  Lưu cập nhật
                </Button>
              </div>
            </Form>
          </div>
        )}
      </Modal>
    </div>
  );
}

export default AdminRepairs;
