import React, { useEffect, useState } from "react";
import {
  Alert,
  Button,
  Card,
  Col,
  Form,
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
  EditOutlined,
  FileAddOutlined,
  LockOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
  UnlockOutlined,
} from "@ant-design/icons";
import { useLocation, useNavigate } from "react-router-dom";

import {
  createAdminTenant,
  getAdminTenants,
  toggleAdminTenantStatus,
  updateAdminTenant,
} from "../../Services/adminTenantService";
import "./index.css";

const { Title, Text } = Typography;
const { TextArea } = Input;

const STATUS_FILTER_OPTIONS = [
  { value: "", label: "Tất cả trạng thái TK" },
  { value: "active", label: "Đang hoạt động" },
  { value: "locked", label: "Đã khóa" },
];

const HAS_ROOM_FILTER_OPTIONS = [
  { value: "", label: "Tất cả tình trạng thuê" },
  { value: "1", label: "Đang có phòng thuê" },
  { value: "0", label: "Chưa có hợp đồng hiệu lực" },
];

function AdminTenants() {
  const location = useLocation();
  const navigate = useNavigate();

  const initialApprovedRequest = location.state?.approvedRequest || null;

  const [tenants, setTenants] = useState([]);
  const [summary, setSummary] = useState({
    total: 0,
    active: 0,
    locked: 0,
    renting: 0,
  });
  const [loading, setLoading] = useState(true);

  const [statusFilter, setStatusFilter] = useState("");
  const [hasRoomFilter, setHasRoomFilter] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [reloadTick, setReloadTick] = useState(0);

  /* CREATE TENANT MODAL */
  const [createOpen, setCreateOpen] = useState(Boolean(initialApprovedRequest));
  const [creating, setCreating] = useState(false);
  const [createForm] = Form.useForm();

  /* EDIT TENANT MODAL */
  const [editOpen, setEditOpen] = useState(false);
  const [editingTenant, setEditingTenant] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editForm] = Form.useForm();

  useEffect(() => {
    let active = true;

    const loadTenants = async () => {
      try {
        setLoading(true);
        const params = {};
        if (statusFilter) params.status = statusFilter;
        if (hasRoomFilter) params.has_room = hasRoomFilter;
        if (searchQuery) params.search = searchQuery;

        const result = await getAdminTenants(params);

        if (active && result.success && result.data) {
          setTenants(result.data.tenants || []);
          if (result.data.summary) {
            setSummary(result.data.summary);
          }
        }
      } catch (err) {
        if (active) {
          message.error(
            err.response?.data?.message || "Không thể tải danh sách người thuê"
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    loadTenants();

    return () => {
      active = false;
    };
  }, [statusFilter, hasRoomFilter, searchQuery, reloadTick]);

  const refreshTenants = () => {
    setReloadTick((prev) => prev + 1);
  };

  const openCreateModal = () => {
    createForm.resetFields();
    setCreateOpen(true);
  };

  const handleCreateTenant = async (values) => {
    try {
      setCreating(true);
      const result = await createAdminTenant({
        username: values.username.trim(),
        password: values.password,
        full_name: values.full_name.trim(),
        email: values.email.trim(),
        phone: values.phone?.trim() || "",
        cccd: values.cccd?.trim() || "",
        address: values.address?.trim() || "",
        note: values.note?.trim() || "",
      });

      if (result.success) {
        message.success(
          `Đã cấp tài khoản "${values.username.trim()}" thành công!`
        );
        setCreateOpen(false);
        createForm.resetFields();
        refreshTenants();

        if (initialApprovedRequest) {
          navigate("/admin/contracts", {
            state: {
              prefillTenantId: result.data?.tenant_id,
              prefillRoomId: initialApprovedRequest.room_id,
            },
          });
        }
      } else {
        message.error(result.message || "Tạo tài khoản thất bại");
      }
    } catch (err) {
      message.error(
        err.response?.data?.message || "Không thể tạo tài khoản người thuê"
      );
    } finally {
      setCreating(false);
    }
  };

  const openEditModal = (record) => {
    setEditingTenant(record);
    editForm.setFieldsValue({
      username: record.username,
      full_name: record.full_name,
      email: record.email,
      phone: record.phone || "",
      cccd: record.cccd || "",
      address: record.address || "",
      note: record.note || "",
    });
    setEditOpen(true);
  };

  const handleSaveEdit = async (values) => {
    if (!editingTenant) return;

    try {
      setSavingEdit(true);
      const result = await updateAdminTenant({
        tenant_id: Number(editingTenant.tenant_id),
        full_name: values.full_name.trim(),
        email: values.email.trim(),
        phone: values.phone?.trim() || "",
        cccd: values.cccd?.trim() || "",
        address: values.address?.trim() || "",
        note: values.note?.trim() || "",
      });

      if (result.success) {
        message.success("Cập nhật thông tin người thuê thành công");
        setEditOpen(false);
        setEditingTenant(null);
        refreshTenants();
      } else {
        message.error(result.message || "Cập nhật thất bại");
      }
    } catch (err) {
      message.error(
        err.response?.data?.message || "Không thể cập nhật người thuê"
      );
    } finally {
      setSavingEdit(false);
    }
  };

  const handleToggleStatus = async (record) => {
    const nextStatus = record.status === "active" ? "locked" : "active";

    try {
      const result = await toggleAdminTenantStatus(
        Number(record.tenant_id),
        nextStatus
      );
      if (result.success) {
        message.success(result.message || "Đã cập nhật trạng thái tài khoản");
        refreshTenants();
      }
    } catch (err) {
      message.error(
        err.response?.data?.message || "Không thể đổi trạng thái tài khoản"
      );
    }
  };

  const columns = [
    {
      title: "Tài khoản",
      key: "username",
      width: 170,
      render: (_, record) => (
        <div>
          <Text strong>{record.username}</Text>
          <div className="admin-tenant-sub">
            {record.status === "active" ? (
              <Tag color="green">Đang hoạt động</Tag>
            ) : (
              <Tag color="red">Đã khóa</Tag>
            )}
          </div>
        </div>
      ),
    },
    {
      title: "Người thuê & Liên hệ",
      key: "contact",
      render: (_, record) => (
        <div>
          <Text strong>{record.full_name}</Text>
          <div className="admin-tenant-meta">{record.email}</div>
          <div className="admin-tenant-meta">
            SĐT: {record.phone || "Chưa cập nhật"}
          </div>
        </div>
      ),
    },
    {
      title: "CCCD & Địa chỉ",
      key: "identity",
      render: (_, record) => (
        <div className="admin-tenant-meta">
          <div>CCCD: {record.cccd || "Chưa cập nhật"}</div>
          <div>Đ/C: {record.address || "Chưa cập nhật"}</div>
        </div>
      ),
    },
    {
      title: "Phòng đang thuê",
      key: "active_room",
      width: 210,
      render: (_, record) =>
        record.active_contract_id ? (
          <div>
            <Tag color="blue">
              Phòng {record.active_room_number} • Tầng {record.active_room_floor}
            </Tag>
            <div className="admin-tenant-meta">
              HĐ #{record.active_contract_id}: {record.contract_start_date} →{" "}
              {record.contract_end_date}
            </div>
          </div>
        ) : (
          <Tag>Chưa có phòng đang thuê</Tag>
        ),
    },
    {
      title: "Thao tác",
      key: "actions",
      width: 280,
      render: (_, record) => (
        <Space size="small" wrap>
          <Button
            icon={<EditOutlined />}
            onClick={() => openEditModal(record)}
          >
            Sửa
          </Button>

          <Popconfirm
            title={
              record.status === "active"
                ? `Khóa tài khoản "${record.username}"?`
                : `Mở khóa tài khoản "${record.username}"?`
            }
            description={
              record.status === "active"
                ? "Người thuê sẽ không thể đăng nhập cho đến khi được mở khóa."
                : "Người thuê sẽ có thể đăng nhập lại bình thường."
            }
            okText="Xác nhận"
            cancelText="Hủy"
            onConfirm={() => handleToggleStatus(record)}
          >
            <Button
              danger={record.status === "active"}
              icon={
                record.status === "active" ? (
                  <LockOutlined />
                ) : (
                  <UnlockOutlined />
                )
              }
            >
              {record.status === "active" ? "Khóa" : "Mở khóa"}
            </Button>
          </Popconfirm>

          {!record.active_contract_id && (
            <Button
              type="primary"
              ghost
              icon={<FileAddOutlined />}
              onClick={() =>
                navigate("/admin/contracts", {
                  state: { prefillTenantId: Number(record.tenant_id) },
                })
              }
            >
              Tạo HĐ
            </Button>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div className="admin-tenants-page">
      <div className="admin-tenants-header">
        <div>
          <Title level={3} className="admin-tenants-title">
            Quản lý người thuê & tài khoản
          </Title>
          <Text type="secondary">
            Cấp tài khoản sau khi duyệt yêu cầu thuê, quản lý thông tin và khóa/mở
            khóa tài khoản.
          </Text>
        </div>

        <Space>
          <Button icon={<ReloadOutlined />} onClick={refreshTenants}>
            Tải lại
          </Button>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={openCreateModal}
          >
            Cấp tài khoản người thuê
          </Button>
        </Space>
      </div>

      <Alert
        type="info"
        showIcon
        message="Bảo mật & quy ước: Mật khẩu chỉ lưu dưới dạng hash (password_hash), không hiển thị mật khẩu hiện tại. Tên đăng nhập do Admin cấp cố định và không thay đổi sau khi tạo."
      />

      <Row gutter={[16, 16]}>
        <Col xs={12} sm={6}>
          <Card className="admin-tenant-stat-card">
            <Statistic title="Tổng người thuê" value={summary.total} />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card className="admin-tenant-stat-card">
            <Statistic
              title="Đang hoạt động"
              value={summary.active}
              styles={{ content: { color: "#15803d" } }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card className="admin-tenant-stat-card">
            <Statistic
              title="Đã khóa"
              value={summary.locked}
              styles={{ content: { color: "#dc2626" } }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card className="admin-tenant-stat-card">
            <Statistic
              title="Đang thuê phòng"
              value={summary.renting}
              styles={{ content: { color: "#2563eb" } }}
            />
          </Card>
        </Col>
      </Row>

      <Card className="admin-tenants-card">
        <div className="admin-tenants-filters">
          <Select
            value={statusFilter}
            options={STATUS_FILTER_OPTIONS}
            onChange={setStatusFilter}
            className="admin-tenant-filter-select"
          />

          <Select
            value={hasRoomFilter}
            options={HAS_ROOM_FILTER_OPTIONS}
            onChange={setHasRoomFilter}
            className="admin-tenant-filter-select"
          />

          <Input.Search
            allowClear
            placeholder="Tìm theo username, họ tên, SĐT, email, CCCD, mã phòng..."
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
            className="admin-tenant-filter-search"
          />
        </div>

        <Table
          rowKey="tenant_id"
          columns={columns}
          dataSource={tenants}
          loading={loading}
          pagination={{ pageSize: 10, hideOnSinglePage: true }}
          scroll={{ x: 980 }}
        />
      </Card>

      {/* CREATE TENANT MODAL */}
      <Modal
        title="Cấp tài khoản người thuê mới"
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        footer={null}
        destroyOnHidden
        width={620}
      >
        {initialApprovedRequest && (
          <Alert
            type="success"
            showIcon
            className="admin-tenant-prefill-alert"
            message={`Đang cấp tài khoản từ yêu cầu #${initialApprovedRequest.request_id} (Phòng ${initialApprovedRequest.room_number})`}
          />
        )}

        <Form
          form={createForm}
          layout="vertical"
          onFinish={handleCreateTenant}
          initialValues={{
            username: initialApprovedRequest?.room_number
              ? initialApprovedRequest.room_number.toLowerCase()
              : "",
            full_name: initialApprovedRequest?.full_name || "",
            email: initialApprovedRequest?.email || "",
            phone: initialApprovedRequest?.phone || "",
          }}
        >
          <Row gutter={12}>
            <Col xs={24} sm={12}>
              <Form.Item
                label="Tên đăng nhập (cố định)"
                name="username"
                rules={[
                  { required: true, message: "Vui lòng nhập tên đăng nhập" },
                  {
                    pattern: /^[a-zA-Z0-9._-]{3,50}$/,
                    message: "3–50 ký tự gồm chữ, số, ., _, -",
                  },
                ]}
              >
                <Input placeholder="Ví dụ: phong201" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item
                label="Mật khẩu ban đầu"
                name="password"
                rules={[
                  { required: true, message: "Vui lòng nhập mật khẩu" },
                  { min: 6, message: "Mật khẩu tối thiểu 6 ký tự" },
                ]}
              >
                <Input.Password placeholder="Ít nhất 6 ký tự" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col xs={24} sm={12}>
              <Form.Item
                label="Họ và tên"
                name="full_name"
                rules={[{ required: true, message: "Vui lòng nhập họ tên" }]}
              >
                <Input placeholder="Nguyễn Văn A" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item
                label="Email"
                name="email"
                rules={[
                  { required: true, message: "Vui lòng nhập email" },
                  { type: "email", message: "Email không hợp lệ" },
                ]}
              >
                <Input placeholder="email@example.com" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col xs={24} sm={12}>
              <Form.Item label="Số điện thoại" name="phone">
                <Input placeholder="0901234567" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item label="Số CCCD" name="cccd">
                <Input placeholder="079..." />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item label="Địa chỉ thường trú" name="address">
            <Input placeholder="Số nhà, đường, quận/huyện..." />
          </Form.Item>

          <Form.Item label="Ghi chú nội bộ" name="note">
            <TextArea rows={2} placeholder="Ghi chú thêm về người thuê..." />
          </Form.Item>

          <div className="admin-tenant-modal-actions">
            <Button onClick={() => setCreateOpen(false)}>Hủy</Button>
            <Button type="primary" htmlType="submit" loading={creating}>
              Tạo tài khoản
            </Button>
          </div>
        </Form>
      </Modal>

      {/* EDIT TENANT MODAL */}
      <Modal
        title={
          editingTenant
            ? `Cập nhật hồ sơ: ${editingTenant.full_name}`
            : "Cập nhật người thuê"
        }
        open={editOpen}
        onCancel={() => setEditOpen(false)}
        footer={null}
        destroyOnHidden
        width={600}
      >
        <Form form={editForm} layout="vertical" onFinish={handleSaveEdit}>
          <Form.Item
            label="Tên đăng nhập (không thể thay đổi)"
            name="username"
          >
            <Input disabled />
          </Form.Item>

          <Row gutter={12}>
            <Col xs={24} sm={12}>
              <Form.Item
                label="Họ và tên"
                name="full_name"
                rules={[{ required: true, message: "Vui lòng nhập họ tên" }]}
              >
                <Input />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item
                label="Email"
                name="email"
                rules={[
                  { required: true, message: "Vui lòng nhập email" },
                  { type: "email", message: "Email không hợp lệ" },
                ]}
              >
                <Input />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col xs={24} sm={12}>
              <Form.Item label="Số điện thoại" name="phone">
                <Input />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item label="Số CCCD" name="cccd">
                <Input />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item label="Địa chỉ thường trú" name="address">
            <Input />
          </Form.Item>

          <Form.Item label="Ghi chú nội bộ" name="note">
            <TextArea rows={2} />
          </Form.Item>

          <div className="admin-tenant-modal-actions">
            <Button onClick={() => setEditOpen(false)}>Hủy</Button>
            <Button type="primary" htmlType="submit" loading={savingEdit}>
              Lưu cập nhật
            </Button>
          </div>
        </Form>
      </Modal>
    </div>
  );
}

export default AdminTenants;
