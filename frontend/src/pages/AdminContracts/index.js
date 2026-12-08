import React, { useEffect, useState } from "react";
import {
  Alert,
  Button,
  Card,
  Col,
  Descriptions,
  Form,
  Input,
  InputNumber,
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
  EyeOutlined,
  FileTextOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
  StopOutlined,
} from "@ant-design/icons";
import { useLocation } from "react-router-dom";

import {
  createAdminContract,
  getAdminContracts,
  updateAdminContractStatus,
} from "../../Services/adminContractService";
import "./index.css";

const { Title, Text, Paragraph } = Typography;
const { TextArea } = Input;

const CONTRACT_STATUS_CONFIG = {
  pending: { color: "gold", label: "Chờ duyệt" },
  active: { color: "green", label: "Đang hiệu lực" },
  rejected: { color: "red", label: "Đã từ chối" },
  ended: { color: "default", label: "Đã kết thúc" },
};

const STATUS_FILTER_OPTIONS = [
  { value: "", label: "Tất cả trạng thái" },
  { value: "active", label: "Đang hiệu lực" },
  { value: "pending", label: "Chờ duyệt" },
  { value: "ended", label: "Đã kết thúc" },
  { value: "rejected", label: "Đã từ chối" },
];

function getTodayString() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function calcEndDate(startDateStr, durationMonths = 12) {
  if (!startDateStr) return "";
  const parts = startDateStr.split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return "";

  const dt = new Date(parts[0], parts[1] - 1 + durationMonths, parts[2] - 1);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const d = String(dt.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatMoney(value) {
  return `${Number(value || 0).toLocaleString("vi-VN")}đ`;
}

function AdminContracts() {
  const location = useLocation();

  const prefillTenantId = location.state?.prefillTenantId || null;
  const prefillRoomId = location.state?.prefillRoomId || null;

  const [contracts, setContracts] = useState([]);
  const [tenants, setTenants] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [policy, setPolicy] = useState({
    deposit_months: 2,
    duration_months: 12,
    terms: "",
  });
  const [summary, setSummary] = useState({
    total: 0,
    pending: 0,
    active: 0,
    rejected: 0,
    ended: 0,
  });
  const [loading, setLoading] = useState(true);

  const [statusFilter, setStatusFilter] = useState("");
  const [roomFilter, setRoomFilter] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [reloadTick, setReloadTick] = useState(0);

  /* CREATE MODAL */
  const [createOpen, setCreateOpen] = useState(
    Boolean(prefillTenantId || prefillRoomId)
  );
  const [creating, setCreating] = useState(false);
  const [createForm] = Form.useForm();

  /* DETAIL & POLICY MODALS */
  const [detailContract, setDetailContract] = useState(null);
  const [policyModalOpen, setPolicyModalOpen] = useState(false);

  /* REJECT MODAL */
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejecting, setRejecting] = useState(false);
  const [rejectForm] = Form.useForm();

  useEffect(() => {
    let active = true;

    const loadContracts = async () => {
      try {
        setLoading(true);
        const params = {};
        if (statusFilter) params.status = statusFilter;
        if (roomFilter) params.room_id = roomFilter;
        if (searchQuery) params.search = searchQuery;

        const result = await getAdminContracts(params);

        if (active && result.success && result.data) {
          setContracts(result.data.contracts || []);
          setTenants(result.data.tenants || []);
          setRooms(result.data.rooms || []);
          if (result.data.policy) setPolicy(result.data.policy);
          if (result.data.summary) setSummary(result.data.summary);
        }
      } catch (err) {
        if (active) {
          message.error(
            err.response?.data?.message || "Không thể tải danh sách hợp đồng"
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    loadContracts();

    return () => {
      active = false;
    };
  }, [statusFilter, roomFilter, searchQuery, reloadTick]);

  const refreshContracts = () => {
    setReloadTick((prev) => prev + 1);
  };

  const openCreateModal = () => {
    const today = getTodayString();
    const duration = Number(policy.duration_months || 12);
    const defaultRoom = prefillRoomId
      ? rooms.find((r) => Number(r.room_id) === Number(prefillRoomId))
      : null;

    createForm.setFieldsValue({
      tenant_id: prefillTenantId ? Number(prefillTenantId) : undefined,
      room_id: prefillRoomId ? Number(prefillRoomId) : undefined,
      start_date: today,
      end_date: calcEndDate(today, duration),
      deposit: defaultRoom
        ? Number(defaultRoom.price) * Number(policy.deposit_months || 2)
        : undefined,
      status: "active",
    });
    setCreateOpen(true);
  };

  const handleRoomChange = (roomId) => {
    const foundRoom = rooms.find((r) => Number(r.room_id) === Number(roomId));
    if (foundRoom) {
      createForm.setFieldValue(
        "deposit",
        Number(foundRoom.price) * Number(policy.deposit_months || 2)
      );
    }
  };

  const handleStartDateChange = (e) => {
    const val = e.target.value;
    if (val) {
      createForm.setFieldValue(
        "end_date",
        calcEndDate(val, Number(policy.duration_months || 12))
      );
    }
  };

  const handleCreateContract = async (values) => {
    try {
      setCreating(true);
      const result = await createAdminContract({
        tenant_id: values.tenant_id,
        room_id: values.room_id,
        start_date: values.start_date,
        end_date: values.end_date,
        deposit: values.deposit,
        status: values.status,
      });

      if (result.success) {
        message.success(result.message || "Tạo hợp đồng thành công");
        setCreateOpen(false);
        createForm.resetFields();
        refreshContracts();
      } else {
        message.error(result.message || "Không thể tạo hợp đồng");
      }
    } catch (err) {
      message.error(
        err.response?.data?.message || "Không thể tạo hợp đồng thuê phòng"
      );
    } finally {
      setCreating(false);
    }
  };

  const handleAction = async (contractId, action, rejectionReason = "") => {
    try {
      const result = await updateAdminContractStatus({
        contract_id: Number(contractId),
        action,
        rejection_reason: rejectionReason,
      });

      if (result.success) {
        message.success(result.message || "Cập nhật hợp đồng thành công");
        refreshContracts();
        return true;
      }
      message.error(result.message || "Thao tác thất bại");
      return false;
    } catch (err) {
      message.error(
        err.response?.data?.message || "Không thể cập nhật trạng thái hợp đồng"
      );
      return false;
    }
  };

  const openRejectModal = (record) => {
    setRejectTarget(record);
    rejectForm.resetFields();
  };

  const handleRejectSubmit = async (values) => {
    if (!rejectTarget) return;

    setRejecting(true);
    const ok = await handleAction(
      rejectTarget.contract_id,
      "reject",
      values.rejection_reason.trim()
    );
    setRejecting(false);

    if (ok) {
      setRejectTarget(null);
    }
  };

  const columns = [
    {
      title: "Mã HĐ",
      dataIndex: "contract_id",
      key: "contract_id",
      width: 85,
      render: (id) => <Text strong>#{id}</Text>,
    },
    {
      title: "Người thuê",
      key: "tenant",
      render: (_, record) => (
        <div>
          <Text strong>{record.full_name}</Text>
          <div className="admin-contract-meta">
            TK: {record.username} • {record.phone || record.email}
          </div>
        </div>
      ),
    },
    {
      title: "Phòng thuê",
      key: "room",
      width: 185,
      render: (_, record) => (
        <div>
          <Text strong>
            Phòng {record.room_number} (Tầng {record.floor})
          </Text>
          <div className="admin-contract-meta">
            Giá: {formatMoney(record.room_price)}/tháng
          </div>
        </div>
      ),
    },
    {
      title: "Thời hạn hợp đồng",
      key: "period",
      width: 205,
      render: (_, record) => (
        <div>
          <div>Từ: {record.start_date}</div>
          <div>Đến: {record.end_date}</div>
        </div>
      ),
    },
    {
      title: "Tiền cọc",
      dataIndex: "deposit",
      key: "deposit",
      width: 135,
      render: (deposit) => <Text strong>{formatMoney(deposit)}</Text>,
    },
    {
      title: "Trạng thái",
      dataIndex: "status",
      key: "status",
      width: 135,
      render: (status) => {
        const info = CONTRACT_STATUS_CONFIG[status] || {
          color: "default",
          label: status,
        };
        return <Tag color={info.color}>{info.label}</Tag>;
      },
    },
    {
      title: "Thao tác",
      key: "actions",
      width: 280,
      render: (_, record) => (
        <Space size="small" wrap>
          <Button
            icon={<EyeOutlined />}
            onClick={() => setDetailContract(record)}
          >
            Chi tiết
          </Button>

          {record.status === "pending" && (
            <>
              <Popconfirm
                title={`Duyệt và kích hoạt hợp đồng #${record.contract_id}?`}
                description={`Phòng ${record.room_number} sẽ chuyển sang trạng thái Đã thuê.`}
                okText="Duyệt"
                cancelText="Hủy"
                onConfirm={() => handleAction(record.contract_id, "approve")}
              >
                <Button type="primary" icon={<CheckOutlined />}>
                  Duyệt
                </Button>
              </Popconfirm>

              <Button
                danger
                icon={<CloseOutlined />}
                onClick={() => openRejectModal(record)}
              >
                Từ chối
              </Button>
            </>
          )}

          {record.status === "active" && (
            <Popconfirm
              title={`Kết thúc hợp đồng #${record.contract_id}?`}
              description={`Phòng ${record.room_number} sẽ được trả về trạng thái Còn trống.`}
              okText="Kết thúc"
              cancelText="Hủy"
              onConfirm={() => handleAction(record.contract_id, "end")}
            >
              <Button danger icon={<StopOutlined />}>
                Kết thúc
              </Button>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  const todayDefault = getTodayString();

  return (
    <div className="admin-contracts-page">
      <div className="admin-contracts-header">
        <div>
          <Title level={3} className="admin-contracts-title">
            Quản lý hợp đồng thuê phòng
          </Title>
          <Text type="secondary">
            Lập hợp đồng mới ({policy.duration_months} tháng, cọc{" "}
            {policy.deposit_months} tháng), duyệt/từ chối/kết thúc và chống thuê
            trùng phòng.
          </Text>
        </div>

        <Space wrap>
          <Button
            icon={<FileTextOutlined />}
            onClick={() => setPolicyModalOpen(true)}
          >
            Điều khoản chung
          </Button>
          <Button icon={<ReloadOutlined />} onClick={refreshContracts}>
            Tải lại
          </Button>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={openCreateModal}
          >
            Tạo hợp đồng mới
          </Button>
        </Space>
      </div>

      <Row gutter={[16, 16]}>
        <Col xs={12} sm={8} lg={4}>
          <Card className="admin-contract-stat-card">
            <Statistic title="Tổng hợp đồng" value={summary.total} />
          </Card>
        </Col>
        <Col xs={12} sm={8} lg={5}>
          <Card className="admin-contract-stat-card">
            <Statistic
              title="Đang hiệu lực"
              value={summary.active}
              styles={{ content: { color: "#15803d" } }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={8} lg={5}>
          <Card className="admin-contract-stat-card">
            <Statistic
              title="Chờ duyệt"
              value={summary.pending}
              styles={{ content: { color: "#d97706" } }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={12} lg={5}>
          <Card className="admin-contract-stat-card">
            <Statistic title="Đã kết thúc" value={summary.ended} />
          </Card>
        </Col>
        <Col xs={12} sm={12} lg={5}>
          <Card className="admin-contract-stat-card">
            <Statistic
              title="Đã từ chối"
              value={summary.rejected}
              styles={{ content: { color: "#dc2626" } }}
            />
          </Card>
        </Col>
      </Row>

      <Card className="admin-contracts-card">
        <div className="admin-contracts-filters">
          <Select
            value={statusFilter}
            options={STATUS_FILTER_OPTIONS}
            onChange={setStatusFilter}
            className="admin-contract-filter-select"
          />

          <Select
            value={roomFilter}
            onChange={setRoomFilter}
            className="admin-contract-filter-select"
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
            placeholder="Tìm theo tên người thuê, username, SĐT, mã phòng..."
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
            className="admin-contract-filter-search"
          />
        </div>

        <Table
          rowKey="contract_id"
          columns={columns}
          dataSource={contracts}
          loading={loading}
          pagination={{ pageSize: 10, hideOnSinglePage: true }}
          scroll={{ x: 1020 }}
        />
      </Card>

      {/* CREATE CONTRACT MODAL */}
      <Modal
        title="Tạo hợp đồng thuê phòng"
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        footer={null}
        destroyOnHidden
        width={620}
      >
        <Alert
          type="info"
          showIcon
          className="admin-contract-alert"
          message={`Chính sách mặc định: Thời hạn ${policy.duration_months} tháng, tiền cọc ${policy.deposit_months} tháng tiền phòng. Hệ thống tự chặn phòng đang có hợp đồng hiệu lực.`}
        />

        <Form
          form={createForm}
          layout="vertical"
          onFinish={handleCreateContract}
          initialValues={{
            tenant_id: prefillTenantId ? Number(prefillTenantId) : undefined,
            room_id: prefillRoomId ? Number(prefillRoomId) : undefined,
            start_date: todayDefault,
            end_date: calcEndDate(
              todayDefault,
              Number(policy.duration_months || 12)
            ),
            status: "active",
          }}
        >
          <Form.Item
            label="Người thuê"
            name="tenant_id"
            rules={[{ required: true, message: "Vui lòng chọn người thuê" }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              placeholder="Chọn tài khoản người thuê"
              options={tenants.map((t) => ({
                value: Number(t.tenant_id),
                disabled: Boolean(Number(t.has_active_contract)),
                label: `${t.full_name} (${t.username})${
                  Number(t.has_active_contract) ? " — Đang có HĐ hiệu lực" : ""
                }`,
              }))}
            />
          </Form.Item>

          <Form.Item
            label="Phòng thuê"
            name="room_id"
            rules={[{ required: true, message: "Vui lòng chọn phòng" }]}
          >
            <Select
              placeholder="Chọn phòng còn trống"
              onChange={handleRoomChange}
              options={rooms.map((r) => {
                const blocked =
                  Boolean(Number(r.has_active_contract)) ||
                  r.status === "maintenance";
                const note = Number(r.has_active_contract)
                  ? "Đang có HĐ hiệu lực"
                  : r.status === "maintenance"
                  ? "Đang bảo trì"
                  : "Còn trống";

                return {
                  value: Number(r.room_id),
                  disabled: blocked,
                  label: `Phòng ${r.room_number} (Tầng ${r.floor}) — ${formatMoney(
                    r.price
                  )}/tháng [${note}]`,
                };
              })}
            />
          </Form.Item>

          <Row gutter={12}>
            <Col xs={24} sm={12}>
              <Form.Item
                label="Ngày bắt đầu"
                name="start_date"
                rules={[
                  { required: true, message: "Vui lòng chọn ngày bắt đầu" },
                ]}
              >
                <Input type="date" onChange={handleStartDateChange} />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item
                label="Ngày kết thúc"
                name="end_date"
                rules={[
                  { required: true, message: "Vui lòng chọn ngày kết thúc" },
                ]}
              >
                <Input type="date" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col xs={24} sm={12}>
              <Form.Item
                label={`Tiền đặt cọc (mặc định ${policy.deposit_months} tháng)`}
                name="deposit"
                rules={[{ required: true, message: "Vui lòng nhập tiền cọc" }]}
              >
                <InputNumber
                  min={0}
                  step={100000}
                  formatter={(value) =>
                    `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ",")
                  }
                  parser={(value) => value?.replace(/,/g, "")}
                  className="admin-full-width"
                />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item
                label="Trạng thái khi tạo"
                name="status"
                rules={[{ required: true }]}
              >
                <Select
                  options={[
                    {
                      value: "active",
                      label: "Kích hoạt ngay (active)",
                    },
                    {
                      value: "pending",
                      label: "Lưu chờ duyệt (pending)",
                    },
                  ]}
                />
              </Form.Item>
            </Col>
          </Row>

          <div className="admin-contract-modal-actions">
            <Button onClick={() => setCreateOpen(false)}>Hủy</Button>
            <Button type="primary" htmlType="submit" loading={creating}>
              Lưu hợp đồng
            </Button>
          </div>
        </Form>
      </Modal>

      {/* REJECT MODAL */}
      <Modal
        title={
          rejectTarget
            ? `Từ chối hợp đồng #${rejectTarget.contract_id}`
            : "Từ chối hợp đồng"
        }
        open={Boolean(rejectTarget)}
        onCancel={() => setRejectTarget(null)}
        footer={null}
        destroyOnHidden
      >
        <Form form={rejectForm} layout="vertical" onFinish={handleRejectSubmit}>
          <Form.Item
            label="Lý do từ chối"
            name="rejection_reason"
            rules={[
              { required: true, message: "Vui lòng nhập lý do từ chối" },
            ]}
          >
            <TextArea rows={3} placeholder="Nhập lý do từ chối hợp đồng..." />
          </Form.Item>
          <div className="admin-contract-modal-actions">
            <Button onClick={() => setRejectTarget(null)}>Hủy</Button>
            <Button type="primary" danger htmlType="submit" loading={rejecting}>
              Xác nhận từ chối
            </Button>
          </div>
        </Form>
      </Modal>

      {/* CONTRACT DETAIL MODAL */}
      <Modal
        title={
          detailContract
            ? `Chi tiết hợp đồng #${detailContract.contract_id}`
            : "Chi tiết hợp đồng"
        }
        open={Boolean(detailContract)}
        onCancel={() => setDetailContract(null)}
        footer={null}
        width={680}
      >
        {detailContract && (
          <div className="admin-contract-detail">
            <Descriptions bordered column={2} size="small">
              <Descriptions.Item label="Người thuê">
                {detailContract.full_name}
              </Descriptions.Item>
              <Descriptions.Item label="Tên đăng nhập">
                {detailContract.username}
              </Descriptions.Item>
              <Descriptions.Item label="Điện thoại">
                {detailContract.phone || "Chưa cập nhật"}
              </Descriptions.Item>
              <Descriptions.Item label="CCCD">
                {detailContract.cccd || "Chưa cập nhật"}
              </Descriptions.Item>
              <Descriptions.Item label="Phòng thuê">
                Phòng {detailContract.room_number} (Tầng {detailContract.floor})
              </Descriptions.Item>
              <Descriptions.Item label="Giá thuê">
                {formatMoney(detailContract.room_price)}/tháng
              </Descriptions.Item>
              <Descriptions.Item label="Ngày bắt đầu">
                {detailContract.start_date}
              </Descriptions.Item>
              <Descriptions.Item label="Ngày kết thúc">
                {detailContract.end_date}
              </Descriptions.Item>
              <Descriptions.Item label="Tiền cọc">
                {formatMoney(detailContract.deposit)}
              </Descriptions.Item>
              <Descriptions.Item label="Trạng thái">
                <Tag
                  color={
                    CONTRACT_STATUS_CONFIG[detailContract.status]?.color ||
                    "default"
                  }
                >
                  {CONTRACT_STATUS_CONFIG[detailContract.status]?.label ||
                    detailContract.status}
                </Tag>
              </Descriptions.Item>
              {detailContract.rejection_reason && (
                <Descriptions.Item label="Lý do từ chối" span={2}>
                  {detailContract.rejection_reason}
                </Descriptions.Item>
              )}
            </Descriptions>
          </div>
        )}
      </Modal>

      {/* RENTAL POLICY MODAL */}
      <Modal
        title="Điều khoản chung (backend/config/rental_policy.php)"
        open={policyModalOpen}
        onCancel={() => setPolicyModalOpen(false)}
        footer={null}
        width={700}
      >
        <Paragraph className="admin-contract-terms">{policy.terms}</Paragraph>
      </Modal>
    </div>
  );
}

export default AdminContracts;
