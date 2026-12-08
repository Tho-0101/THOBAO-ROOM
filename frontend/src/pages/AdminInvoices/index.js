import React, { useEffect, useState } from "react";
import {
  Alert,
  Button,
  Card,
  Col,
  Descriptions,
  Divider,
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
  CheckCircleOutlined,
  EyeOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
} from "@ant-design/icons";

import {
  createAdminInvoice,
  getAdminInvoices,
  markAdminInvoicePaid,
} from "../../Services/adminInvoiceService";
import {
  PAYMENT_ACCOUNT_NAME,
  PAYMENT_ACCOUNT_NO,
  PAYMENT_BANK_CODE,
  buildTransferContent,
  formatBillingMonth,
} from "../../utils/paymentQr";
import "./index.css";

const { Title, Text } = Typography;

const FEE_LABELS = {
  room: "Tiền phòng",
  electricity: "Tiền điện",
  water: "Tiền nước",
  cleaning: "Phí vệ sinh",
  parking: "Phí gửi xe",
};

const STATUS_FILTER_OPTIONS = [
  { value: "", label: "Tất cả trạng thái" },
  { value: "unpaid", label: "Chưa thanh toán" },
  { value: "paid", label: "Đã thanh toán" },
];

function getCurrentMonthYm() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

function calcNextMonthFifth(ym) {
  if (!ym || !/^\d{4}-\d{2}$/.test(ym)) return "";
  const [y, m] = ym.split("-").map(Number);
  const dt = new Date(y, m, 5);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-05`;
}

function formatMoney(value) {
  return `${Number(value || 0).toLocaleString("vi-VN")}đ`;
}

function AdminInvoices() {
  const [invoices, setInvoices] = useState([]);
  const [activeContracts, setActiveContracts] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [feeConfig, setFeeConfig] = useState({
    water: 200000,
    cleaning: 50000,
    parking: 150000,
  });
  const [summary, setSummary] = useState({
    total: 0,
    unpaid_count: 0,
    paid_count: 0,
    unpaid_amount: 0,
    paid_amount: 0,
  });
  const [loading, setLoading] = useState(true);

  const [statusFilter, setStatusFilter] = useState("");
  const [monthFilter, setMonthFilter] = useState("");
  const [roomFilter, setRoomFilter] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [reloadTick, setReloadTick] = useState(0);

  /* CREATE MODAL */
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createForm] = Form.useForm();
  const watchedContractId = Form.useWatch("contract_id", createForm);
  const watchedElectricity = Form.useWatch("electricity_amount", createForm);

  /* DETAIL MODAL */
  const [detailInvoice, setDetailInvoice] = useState(null);

  useEffect(() => {
    let active = true;

    const loadInvoices = async () => {
      try {
        setLoading(true);
        const params = {};
        if (statusFilter) params.status = statusFilter;
        if (monthFilter) params.month = monthFilter;
        if (roomFilter) params.room_id = roomFilter;
        if (searchQuery) params.search = searchQuery;

        const result = await getAdminInvoices(params);

        if (active && result.success && result.data) {
          setInvoices(result.data.invoices || []);
          setActiveContracts(result.data.active_contracts || []);
          setRooms(result.data.rooms || []);
          if (result.data.summary) setSummary(result.data.summary);
          if (result.data.fee_config) setFeeConfig(result.data.fee_config);
        }
      } catch (err) {
        if (active) {
          message.error(
            err.response?.data?.message || "Không thể tải danh sách hóa đơn"
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    loadInvoices();

    return () => {
      active = false;
    };
  }, [statusFilter, monthFilter, roomFilter, searchQuery, reloadTick]);

  const refreshInvoices = () => {
    setReloadTick((prev) => prev + 1);
  };

  const openCreateModal = () => {
    const defaultYm = getCurrentMonthYm();
    createForm.setFieldsValue({
      contract_id: undefined,
      billing_month: defaultYm,
      electricity_amount: 0,
      due_date: calcNextMonthFifth(defaultYm),
    });
    setCreateOpen(true);
  };

  const handleBillingMonthChange = (e) => {
    const val = e.target.value;
    if (val) {
      createForm.setFieldValue("due_date", calcNextMonthFifth(val));
    }
  };

  const handleCreateInvoice = async (values) => {
    try {
      setCreating(true);
      const result = await createAdminInvoice({
        contract_id: values.contract_id,
        billing_month: values.billing_month,
        electricity_amount: values.electricity_amount,
        due_date: values.due_date,
      });

      if (result.success) {
        message.success(result.message || "Lập hóa đơn thành công");
        setCreateOpen(false);
        createForm.resetFields();
        refreshInvoices();
      } else {
        message.error(result.message || "Không thể lập hóa đơn");
      }
    } catch (err) {
      message.error(
        err.response?.data?.message || "Không thể lập hóa đơn mới"
      );
    } finally {
      setCreating(false);
    }
  };

  const handleMarkPaid = async (invoiceId) => {
    try {
      const result = await markAdminInvoicePaid(Number(invoiceId));
      if (result.success) {
        message.success(
          result.message || "Đã xác nhận thanh toán hóa đơn"
        );
        if (
          detailInvoice &&
          Number(detailInvoice.invoice_id) === Number(invoiceId)
        ) {
          setDetailInvoice(null);
        }
        refreshInvoices();
      } else {
        message.error(result.message || "Xác nhận thanh toán thất bại");
      }
    } catch (err) {
      message.error(
        err.response?.data?.message || "Không thể xác nhận thanh toán"
      );
    }
  };

  const selectedContract = activeContracts.find(
    (c) => Number(c.contract_id) === Number(watchedContractId)
  );
  const fixedServicesTotal =
    Number(feeConfig.water || 200000) +
    Number(feeConfig.cleaning || 50000) +
    Number(feeConfig.parking || 150000);
  const previewRoomPrice = Number(selectedContract?.room_price || 0);
  const previewElectricity = Number(watchedElectricity || 0);
  const previewTotal = previewRoomPrice + previewElectricity + fixedServicesTotal;

  const columns = [
    {
      title: "Mã HĐ",
      dataIndex: "invoice_id",
      key: "invoice_id",
      width: 85,
      render: (id) => <Text strong>#{id}</Text>,
    },
    {
      title: "Phòng & Người thuê",
      key: "room_tenant",
      render: (_, record) => (
        <div>
          <Text strong>
            Phòng {record.room_number} (Tầng {record.floor})
          </Text>
          <div className="admin-invoice-meta">
            {record.full_name} ({record.username})
          </div>
        </div>
      ),
    },
    {
      title: "Tháng",
      dataIndex: "billing_month",
      key: "billing_month",
      width: 110,
      render: (val) => formatBillingMonth(val) || val,
    },
    {
      title: "Tổng tiền",
      dataIndex: "total_amount",
      key: "total_amount",
      width: 145,
      render: (val) => (
        <Text strong className="admin-invoice-amount">
          {formatMoney(val)}
        </Text>
      ),
    },
    {
      title: "Hạn / Thanh toán",
      key: "dates",
      width: 185,
      render: (_, record) => (
        <div className="admin-invoice-meta">
          <div>Hạn: {record.due_date || "—"}</div>
          {record.paid_at && <div>Đã thu: {record.paid_at}</div>}
        </div>
      ),
    },
    {
      title: "Trạng thái",
      dataIndex: "status",
      key: "status",
      width: 145,
      render: (status) =>
        status === "paid" ? (
          <Tag color="green">Đã thanh toán</Tag>
        ) : (
          <Tag color="red">Chưa thanh toán</Tag>
        ),
    },
    {
      title: "Thao tác",
      key: "actions",
      width: 260,
      render: (_, record) => (
        <Space size="small" wrap>
          <Button
            icon={<EyeOutlined />}
            onClick={() => setDetailInvoice(record)}
          >
            Chi tiết
          </Button>

          {record.status === "unpaid" && (
            <Popconfirm
              title={`Xác nhận đã nhận ${formatMoney(record.total_amount)}?`}
              description={`Nội dung CK đối chiếu: "${buildTransferContent(
                record.room_number,
                record.billing_month
              )}" (${PAYMENT_BANK_CODE} ${PAYMENT_ACCOUNT_NO}).`}
              okText="Đã nhận tiền"
              cancelText="Hủy"
              onConfirm={() => handleMarkPaid(record.invoice_id)}
            >
              <Button type="primary" icon={<CheckCircleOutlined />}>
                Xác nhận thu
              </Button>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div className="admin-invoices-page">
      <div className="admin-invoices-header">
        <div>
          <Title level={3} className="admin-invoices-title">
            Quản lý hóa đơn & thanh toán
          </Title>
          <Text type="secondary">
            Lập hóa đơn hàng tháng theo công thức chuẩn và đối soát giao dịch
            VietQR trước khi xác nhận đã thanh toán.
          </Text>
        </div>

        <Space wrap>
          <Button icon={<ReloadOutlined />} onClick={refreshInvoices}>
            Tải lại
          </Button>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={openCreateModal}
          >
            Lập hóa đơn mới
          </Button>
        </Space>
      </div>

      <Alert
        type="info"
        showIcon
        message="Công thức tính thống nhất: Tổng hóa đơn = Tiền phòng + Tiền điện + 400.000đ (Nước 200.000đ + Vệ sinh 50.000đ + Gửi xe 150.000đ). Khi lập mới hoặc xác nhận thanh toán, hệ thống tự động gửi thông báo tới người thuê."
      />

      <Row gutter={[16, 16]}>
        <Col xs={12} sm={6}>
          <Card className="admin-invoice-stat-card">
            <Statistic title="Tổng hóa đơn" value={summary.total} />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card className="admin-invoice-stat-card">
            <Statistic
              title="Chưa thanh toán"
              value={summary.unpaid_count}
              suffix={`(${formatMoney(summary.unpaid_amount)})`}
              styles={{ content: { color: "#dc2626", fontSize: 20 } }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card className="admin-invoice-stat-card">
            <Statistic
              title="Đã thanh toán"
              value={summary.paid_count}
              styles={{ content: { color: "#15803d" } }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card className="admin-invoice-stat-card">
            <Statistic
              title="Tổng tiền đã thu"
              value={formatMoney(summary.paid_amount)}
              styles={{ content: { color: "#2563eb", fontSize: 20 } }}
            />
          </Card>
        </Col>
      </Row>

      <Card className="admin-invoices-card">
        <div className="admin-invoices-filters">
          <Select
            value={statusFilter}
            options={STATUS_FILTER_OPTIONS}
            onChange={setStatusFilter}
            className="admin-invoice-filter-select"
          />

          <Select
            value={roomFilter}
            onChange={setRoomFilter}
            className="admin-invoice-filter-select"
            options={[
              { value: "", label: "Tất cả phòng" },
              ...rooms.map((r) => ({
                value: String(r.room_id),
                label: `Phòng ${r.room_number} (Tầng ${r.floor})`,
              })),
            ]}
          />

          <Input
            type="month"
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            allowClear
            className="admin-invoice-filter-month"
          />

          <Input.Search
            allowClear
            placeholder="Tìm theo mã phòng, tên người thuê, username..."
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
            className="admin-invoice-filter-search"
          />
        </div>

        <Table
          rowKey="invoice_id"
          columns={columns}
          dataSource={invoices}
          loading={loading}
          pagination={{ pageSize: 10, hideOnSinglePage: true }}
          scroll={{ x: 980 }}
        />
      </Card>

      {/* CREATE INVOICE MODAL */}
      <Modal
        title="Lập hóa đơn hàng tháng"
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        footer={null}
        destroyOnHidden
        width={620}
      >
        <Form
          form={createForm}
          layout="vertical"
          onFinish={handleCreateInvoice}
        >
          <Form.Item
            label="Chọn phòng & hợp đồng đang hiệu lực"
            name="contract_id"
            rules={[{ required: true, message: "Vui lòng chọn phòng" }]}
          >
            <Select
              placeholder="Chọn phòng đang có hợp đồng hiệu lực"
              options={activeContracts.map((c) => ({
                value: Number(c.contract_id),
                label: `Phòng ${c.room_number} (Tầng ${c.floor}) — ${c.full_name} — Giá phòng: ${formatMoney(
                  c.room_price
                )}`,
              }))}
            />
          </Form.Item>

          <Row gutter={12}>
            <Col xs={24} sm={12}>
              <Form.Item
                label="Tháng lập hóa đơn"
                name="billing_month"
                rules={[
                  { required: true, message: "Vui lòng chọn tháng" },
                ]}
              >
                <Input type="month" onChange={handleBillingMonthChange} />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item
                label="Hạn thanh toán"
                name="due_date"
                rules={[
                  { required: true, message: "Vui lòng chọn hạn thanh toán" },
                ]}
              >
                <Input type="date" />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            label="Tiền điện thực tế tháng này (VNĐ)"
            name="electricity_amount"
            rules={[{ required: true, message: "Vui lòng nhập tiền điện" }]}
          >
            <InputNumber
              min={0}
              step={10000}
              formatter={(value) =>
                `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ",")
              }
              parser={(value) => value?.replace(/,/g, "")}
              className="admin-full-width"
            />
          </Form.Item>

          <Card size="small" className="admin-invoice-preview-card">
            <div className="admin-invoice-preview-row">
              <span>Tiền phòng:</span>
              <strong>{formatMoney(previewRoomPrice)}</strong>
            </div>
            <div className="admin-invoice-preview-row">
              <span>Tiền điện:</span>
              <strong>{formatMoney(previewElectricity)}</strong>
            </div>
            <div className="admin-invoice-preview-row">
              <span>Tiền nước:</span>
              <span>{formatMoney(feeConfig.water)}</span>
            </div>
            <div className="admin-invoice-preview-row">
              <span>Phí vệ sinh:</span>
              <span>{formatMoney(feeConfig.cleaning)}</span>
            </div>
            <div className="admin-invoice-preview-row">
              <span>Phí gửi xe (tối đa 2 xe):</span>
              <span>{formatMoney(feeConfig.parking)}</span>
            </div>
            <Divider className="admin-invoice-divider" />
            <div className="admin-invoice-preview-total">
              <span>Tổng hóa đơn dự kiến:</span>
              <span>{formatMoney(previewTotal)}</span>
            </div>
          </Card>

          <div className="admin-invoice-modal-actions">
            <Button onClick={() => setCreateOpen(false)}>Hủy</Button>
            <Button type="primary" htmlType="submit" loading={creating}>
              Tạo hóa đơn
            </Button>
          </div>
        </Form>
      </Modal>

      {/* INVOICE DETAIL MODAL */}
      <Modal
        title={
          detailInvoice
            ? `Chi tiết hóa đơn #${detailInvoice.invoice_id} — Phòng ${detailInvoice.room_number}`
            : "Chi tiết hóa đơn"
        }
        open={Boolean(detailInvoice)}
        onCancel={() => setDetailInvoice(null)}
        footer={null}
        width={620}
      >
        {detailInvoice && (
          <div className="admin-invoice-detail">
            <Descriptions bordered column={2} size="small">
              <Descriptions.Item label="Phòng">
                Phòng {detailInvoice.room_number} (Tầng {detailInvoice.floor})
              </Descriptions.Item>
              <Descriptions.Item label="Người thuê">
                {detailInvoice.full_name} ({detailInvoice.username})
              </Descriptions.Item>
              <Descriptions.Item label="Tháng hóa đơn">
                {formatBillingMonth(detailInvoice.billing_month)}
              </Descriptions.Item>
              <Descriptions.Item label="Hạn thanh toán">
                {detailInvoice.due_date || "—"}
              </Descriptions.Item>
              <Descriptions.Item label="Trạng thái">
                {detailInvoice.status === "paid" ? (
                  <Tag color="green">Đã thanh toán</Tag>
                ) : (
                  <Tag color="red">Chưa thanh toán</Tag>
                )}
              </Descriptions.Item>
              <Descriptions.Item label="Ngày xác nhận thu">
                {detailInvoice.paid_at || "Chưa thu"}
              </Descriptions.Item>
              <Descriptions.Item label="Nội dung CK VietQR" span={2}>
                <Text code>
                  {buildTransferContent(
                    detailInvoice.room_number,
                    detailInvoice.billing_month
                  )}
                </Text>{" "}
                ({PAYMENT_BANK_CODE} {PAYMENT_ACCOUNT_NO} — {PAYMENT_ACCOUNT_NAME})
              </Descriptions.Item>
            </Descriptions>

            <Divider>Chi tiết các khoản thu</Divider>

            <Card size="small">
              {(detailInvoice.details || []).map((item, idx) => (
                <div className="admin-invoice-preview-row" key={idx}>
                  <span>{FEE_LABELS[item.fee_type] || item.fee_type}</span>
                  <strong>{formatMoney(item.amount)}</strong>
                </div>
              ))}
              <Divider className="admin-invoice-divider" />
              <div className="admin-invoice-preview-total">
                <span>Tổng cộng:</span>
                <span>{formatMoney(detailInvoice.total_amount)}</span>
              </div>
            </Card>

            {detailInvoice.status === "unpaid" && (
              <div className="admin-invoice-modal-actions">
                <Popconfirm
                  title="Xác nhận đã nhận đủ tiền chuyển khoản?"
                  okText="Xác nhận đã thanh toán"
                  cancelText="Hủy"
                  onConfirm={() => handleMarkPaid(detailInvoice.invoice_id)}
                >
                  <Button type="primary" icon={<CheckCircleOutlined />}>
                    Xác nhận đã thanh toán
                  </Button>
                </Popconfirm>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}

export default AdminInvoices;
