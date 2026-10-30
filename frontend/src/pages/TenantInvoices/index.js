
import React, { useEffect, useState } from "react";
import {
  Alert,
  Button,
  Card,
  Empty,
  Select,
  Spin,
  Tag,
  Typography,
} from "antd";

import {
  BankOutlined,
  FileDoneOutlined,
  QrcodeOutlined,
} from "@ant-design/icons";

import { Link } from "react-router-dom";

import { getMyInvoices } from "../../Services/invoiceService";

import {
  PAYMENT_BANK_CODE,
  PAYMENT_ACCOUNT_NO,
  PAYMENT_ACCOUNT_NAME,
  buildTransferContent,
  buildVietQrUrl,
} from "../../utils/paymentQr";

import "./index.css";

const { Title, Paragraph } = Typography;

/* FEE LABELS */

const FEE_LABELS = {
  room: "Tiền thuê phòng",
  electricity: "Tiền điện",
  water: "Tiền nước",
  cleaning: "Phí vệ sinh",
  parking: "Phí gửi xe (tối đa 2 xe)",
};

/* FORMAT CURRENCY */

const formatCurrency = (value) => {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(Number(value || 0));
};

/* FORMAT DATE */

const formatDate = (value) => {
  if (!value) return "Chưa cập nhật";

  const parts = String(value).slice(0, 10).split("-");

  if (parts.length !== 3) return String(value);

  return `${parts[2]}/${parts[1]}/${parts[0]}`;
};

/* FORMAT BILLING MONTH */

const formatBillingMonth = (value) => {
  if (!value) return "";

  const parts = String(value).slice(0, 10).split("-");

  if (parts.length !== 3) return String(value);

  return `${parts[1]}/${parts[0]}`;
};

/* TENANT INVOICES */

function TenantInvoices() {
  const [invoices, setInvoices] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [qrFailed, setQrFailed] = useState(false);

  /* LOAD INVOICES */

  useEffect(() => {
    let active = true;

    const loadInvoices = async () => {
      try {
        setLoading(true);
        setError("");

        const result = await getMyInvoices();

        if (!active) return;

        if (result.success) {
          const rows = Array.isArray(result.data)
            ? result.data
            : [];

          setInvoices(rows);
          setSelectedId(rows[0]?.invoice_id ?? null);
        } else {
          setError(
            result.message || "Không thể tải hóa đơn"
          );
        }
      } catch (err) {
        if (active) {
          setError(
            err.response?.data?.message ||
              "Không thể kết nối đến máy chủ"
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
  }, []);

  /* SELECTED INVOICE */

  const invoice =
    invoices.find(
      (item) => item.invoice_id === selectedId
    ) || null;

  const isPaid = invoice?.status === "paid";

  const bankConfigured = Boolean(
    PAYMENT_BANK_CODE &&
    PAYMENT_ACCOUNT_NO &&
    PAYMENT_ACCOUNT_NAME
  );

  const amount = Number(invoice?.total_amount || 0);

  const transferContent = invoice
    ? buildTransferContent(
        invoice.room_number,
        invoice.billing_month
      )
    : "";

  const qrImageUrl =
    invoice &&
    !isPaid &&
    bankConfigured &&
    amount > 0
      ? buildVietQrUrl({
          amount,
          roomNumber: invoice.room_number,
          billingMonth: invoice.billing_month,
        })
      : "";

  /* LOADING */

  if (loading) {
    return (
      <div className="tenant-invoices-loading">
        <Spin size="large" />
      </div>
    );
  }

  /* PAGE HEADER */

  return (
    <div className="tenant-invoices-page">
      <div className="tenant-invoices-heading">
        <Title level={2}>
          <FileDoneOutlined /> Hóa đơn của tôi
        </Title>

        <Paragraph>
          Xem các khoản tiền thuê phòng, chi phí dịch vụ
          và thông tin thanh toán tại THOBAO ROOM.
        </Paragraph>
      </div>

      {/* ERROR */}

      {error && (
        <Alert
          type="error"
          showIcon
          message="Không thể tải hóa đơn"
          description={error}
          className="tenant-invoices-error"
        />
      )}

      {/* EMPTY */}

      {!error && invoices.length === 0 && (
        <Card className="tenant-invoice-card">
          <Empty description="Bạn chưa có hóa đơn nào" />
        </Card>
      )}

      {/* INVOICE LIST */}

      {!error && invoices.length > 0 && (
        <>
          <Card className="tenant-invoice-picker">
            <div className="tenant-invoice-picker-inner">
              <div>
                <h3>Danh sách hóa đơn</h3>
                <p>
                  Chọn tháng để xem chi tiết hóa đơn.
                </p>
              </div>

              <Select
                className="tenant-invoice-select"
                value={selectedId}
                onChange={(value) => {
                  setSelectedId(value);
                  setQrFailed(false);
                }}
                options={invoices.map((item) => ({
                  value: item.invoice_id,
                  label:
                    `Tháng ${formatBillingMonth(
                      item.billing_month
                    )} - ${item.room_number}`,
                }))}
              />
            </div>
          </Card>

          {invoice && (
            <>
              {/* INVOICE CARD */}

              <Card className="tenant-invoice-card">
                <div className="tenant-invoice-top">
                  <div>
                    <span className="tenant-invoice-label">
                      THOBAO ROOM
                    </span>

                    <h2>
                      Hóa đơn tháng{" "}
                      {formatBillingMonth(
                        invoice.billing_month
                      )}
                    </h2>

                    <p>
                      Mã hóa đơn: #{invoice.invoice_id}
                    </p>
                  </div>

                  <Tag
                    color={isPaid ? "green" : "orange"}
                    className="tenant-invoice-status"
                  >
                    {isPaid
                      ? "Đã thanh toán"
                      : "Chưa thanh toán"}
                  </Tag>
                </div>

                {/* TENANT INFO */}

                <div className="tenant-invoice-info-grid">
                  <div>
                    <span>Người thuê</span>
                    <strong>{invoice.full_name}</strong>
                  </div>

                  <div>
                    <span>Phòng thuê</span>
                    <strong>{invoice.room_number}</strong>
                  </div>

                  <div>
                    <span>Tầng</span>
                    <strong>Tầng {invoice.floor}</strong>
                  </div>

                  <div>
                    <span>Hạn thanh toán</span>
                    <strong>
                      {formatDate(invoice.due_date)}
                    </strong>
                  </div>
                </div>

                {/* INVOICE DETAILS */}

                <div className="tenant-invoice-details">
                  <h3>Chi tiết các khoản thu</h3>

                  {invoice.details.map((detail) => (
                    <div
                      className="tenant-invoice-fee-row"
                      key={detail.fee_type}
                    >
                      <span>
                        {FEE_LABELS[detail.fee_type] ||
                          detail.fee_type}
                      </span>

                      <strong>
                        {formatCurrency(detail.amount)}
                      </strong>
                    </div>
                  ))}
                </div>

                {/* INVOICE TOTAL */}

                <div className="tenant-invoice-total">
                  <span>Tổng tiền thanh toán</span>

                  <strong>
                    {formatCurrency(invoice.total_amount)}
                  </strong>
                </div>

                {/* PAYMENT STATUS */}

                {isPaid ? (
                  <Alert
                    type="success"
                    showIcon
                    className="tenant-invoice-paid"
                    message="Hóa đơn đã được thanh toán"
                    description={
                      invoice.paid_at
                        ? `Thời gian ghi nhận: ${invoice.paid_at}`
                        : "Chủ nhà đã xác nhận thanh toán."
                    }
                  />
                ) : (
                  <div className="invoice-payment-box">
                    <h3>
                      <BankOutlined /> Thanh toán chuyển khoản
                    </h3>

                    {!bankConfigured ? (
                      <Alert
                        type="warning"
                        showIcon
                        message="Chưa cấu hình tài khoản nhận tiền"
                        description="Cần cập nhật thông tin ngân hàng thật của chủ nhà trong paymentQr.js trước khi hiển thị QR."
                      />
                    ) : (
                      <div className="invoice-payment-grid">
                        {/* BANK INFO */}

                        <div className="invoice-payment-info">
                          <p>
                            <strong>Ngân hàng:</strong>{" "}
                            {PAYMENT_BANK_CODE}
                          </p>

                          <p>
                            <strong>Số tài khoản:</strong>{" "}
                            {PAYMENT_ACCOUNT_NO}
                          </p>

                          <p>
                            <strong>Chủ tài khoản:</strong>{" "}
                            {PAYMENT_ACCOUNT_NAME}
                          </p>

                          <p>
                            <strong>Số tiền:</strong>{" "}
                            <b>
                              {formatCurrency(
                                invoice.total_amount
                              )}
                            </b>
                          </p>

                          <div className="invoice-transfer-content">
                            <span>Nội dung chuyển khoản</span>

                            <strong>
                              {transferContent}
                            </strong>
                          </div>

                          <p className="invoice-payment-note">
                            Vui lòng kiểm tra người nhận,
                            số tiền và giữ nguyên nội dung
                            chuyển khoản trước khi xác nhận
                            thanh toán.
                          </p>
                        </div>

                        {/* VIETQR */}

                        <div className="invoice-payment-qr">
                          {qrImageUrl && !qrFailed ? (
                            <>
                              <img
                                src={qrImageUrl}
                                alt={`QR thanh toán phòng ${invoice.room_number}`}
                                onError={() =>
                                  setQrFailed(true)
                                }
                              />

                              <p>
                                Quét bằng ứng dụng ngân hàng
                              </p>

                              <a
                                href={qrImageUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                Xem mã QR lớn ↗
                              </a>
                            </>
                          ) : (
                            <>
                              <QrcodeOutlined
                                className="invoice-qr-fallback"
                              />

                              <p>
                                Không thể tải mã QR.
                                Vui lòng kiểm tra thông tin
                                ngân hàng.
                              </p>
                            </>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* NOTICE */}

                <Alert
                  className="tenant-invoice-notice"
                  type="info"
                  showIcon
                  message="Lưu ý thanh toán"
                  description="Quét mã QR không có nghĩa là hóa đơn đã được thanh toán. Trạng thái chỉ thay đổi sau khi chủ nhà xác nhận đã nhận tiền."
                />

                {/* ACTIONS */}

                <div className="tenant-invoice-actions">
                  <Link to="/tenant">
                    <Button size="large">
                      Về trang của tôi
                    </Button>
                  </Link>
                </div>
              </Card>
            </>
          )}
        </>
      )}
    </div>
  );
}

export default TenantInvoices;
