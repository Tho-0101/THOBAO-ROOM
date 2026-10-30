
import React, { useState } from "react";
import {
  Alert,
  Button,
  Card,
  Input,
  Tag,
  Typography,
} from "antd";

import { getRentalRequestStatus } from "../../Services/rentalRequestService";
import "./index.css";

const { Title, Paragraph } = Typography;

const statusConfig = {
  pending: {
    color: "gold",
    label: "Chờ tiếp nhận",
    description: "Chủ nhà chưa tiếp nhận yêu cầu.",
  },
  contacted: {
    color: "blue",
    label: "Đã liên hệ",
    description: "Chủ nhà đang trao đổi với khách.",
  },
  approved: {
    color: "green",
    label: "Đã chấp nhận yêu cầu",
    description:
      "Chủ nhà đã chấp nhận yêu cầu. Hai bên cần hoàn tất việc xác nhận thuê và hợp đồng.",
  },
  rejected: {
    color: "red",
    label: "Đã từ chối",
    description: "Yêu cầu thuê phòng chưa được chấp nhận.",
  },
};

function RequestStatus() {
  const [lookupCode, setLookupCode] = useState("");
  const [request, setRequest] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleLookup = async () => {
    const code = lookupCode.trim();

    setRequest(null);
    setError("");

    if (!/^[a-f0-9]{32}$/i.test(code)) {
      setError("Vui lòng nhập mã tra cứu hợp lệ gồm 32 ký tự.");
      return;
    }

    try {
      setLoading(true);

      const result = await getRentalRequestStatus(code);

      if (result.success && result.data) {
        setRequest(result.data);
      } else {
        setError(
          result.message || "Không tìm thấy yêu cầu."
        );
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Không thể tra cứu yêu cầu."
      );
    } finally {
      setLoading(false);
    }
  };

  const status = request
    ? statusConfig[request.status] || {
        color: "default",
        label: "Chưa xác định",
        description: "",
      }
    : null;

  return (
    <div className="request-status-page">
      <Card className="request-status-card">
        <Title level={2}>Tra cứu yêu cầu thuê phòng</Title>

        <Paragraph type="secondary">
          Nhập mã tra cứu được cấp sau khi gửi yêu cầu
          để xem trạng thái xử lý.
        </Paragraph>

        <div className="request-lookup-form">
          <Input
            size="large"
            value={lookupCode}
            maxLength={32}
            onChange={(e) => {
              setLookupCode(e.target.value);
              setError("");
            }}
            onPressEnter={handleLookup}
            placeholder="Nhập mã tra cứu gồm 32 ký tự"
          />

          <Button
            type="primary"
            size="large"
            loading={loading}
            onClick={handleLookup}
          >
            Tra cứu
          </Button>
        </div>

        {error && (
          <Alert
            type="error"
            showIcon
            message={error}
            className="request-status-alert"
          />
        )}

        {request && (
          <div className="request-status-result">
            <Title level={4}>Thông tin yêu cầu</Title>

            <div className="request-status-row">
              <span>Mã yêu cầu</span>
              <strong>#{request.request_id}</strong>
            </div>

            <div className="request-status-row">
              <span>Phòng đăng ký</span>
              <strong>{request.room_number}</strong>
            </div>

            <div className="request-status-row">
              <span>Ngày dự kiến thuê</span>
              <strong>
                {request.expected_move_in_date}
              </strong>
            </div>

            <div className="request-status-row">
              <span>Trạng thái</span>
              <Tag color={status.color}>
                {status.label}
              </Tag>
            </div>

            <Alert
              type="info"
              showIcon
              message={status.description}
              className="request-status-alert"
            />
          </div>
        )}

        <p className="request-status-note">
          Mã tra cứu là thông tin riêng của bạn.
          Không chia sẻ mã cho người khác.
          Nếu làm mất mã, hãy liên hệ chủ nhà.
        </p>
      </Card>
    </div>
  );
}

export default RequestStatus;
