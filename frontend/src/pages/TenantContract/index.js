
import React, { useEffect, useState } from "react";
import {
  Alert,
  Button,
  Card,
  Descriptions,
  Empty,
  Spin,
  Tag,
  Typography,
} from "antd";
import {
  FileTextOutlined,
  HomeOutlined,
} from "@ant-design/icons";
import { Link } from "react-router-dom";

import { getMyContract } from "../../Services/contractService";
import "./index.css";

const { Title, Paragraph } = Typography;

/* FORMAT CURRENCY */

const formatCurrency = (value) => {
  if (value === null || value === undefined) {
    return "Chưa cập nhật";
  }

  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(Number(value));
};

/* FORMAT DATE */

const formatDate = (value) => {
  if (!value) {
    return "Chưa cập nhật";
  }

  const date = String(value).slice(0, 10);
  const parts = date.split("-");

  if (parts.length !== 3) {
    return date;
  }

  return `${parts[2]}/${parts[1]}/${parts[0]}`;
};

/* CONTRACT STATUS */

const getContractStatus = (status) => {
  switch (status) {
    case "active":
      return {
        color: "green",
        text: "Đang hiệu lực",
      };

    case "pending":
      return {
        color: "orange",
        text: "Chờ xác nhận",
      };

    case "ended":
      return {
        color: "default",
        text: "Đã kết thúc",
      };

    case "rejected":
      return {
        color: "red",
        text: "Đã từ chối",
      };

    default:
      return {
        color: "default",
        text: "Không xác định",
      };
  }
};

/* TENANT CONTRACT */

function TenantContract() {
  const [contract, setContract] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  /* LOAD CONTRACT */

  useEffect(() => {
    let active = true;

    const loadContract = async () => {
      try {
        setLoading(true);
        setError("");

        const result = await getMyContract();

        if (!active) {
          return;
        }

        if (result.success) {
          setContract(result.data);
        } else {
          setError(
            result.message || "Không thể tải hợp đồng"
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

    loadContract();

    return () => {
      active = false;
    };
  }, []);

  /* LOADING */

  if (loading) {
    return (
      <div className="tenant-contract-loading">
        <Spin size="large" />
      </div>
    );
  }

  /* ERROR */

  if (error) {
    return (
      <div className="tenant-contract-page">
        <Title level={2}>Hợp đồng của tôi</Title>

        <Alert
          type="error"
          showIcon
          message="Không thể tải hợp đồng"
          description={error}
        />

        <Link to="/tenant">
          <Button className="tenant-contract-back">
            Về trang của tôi
          </Button>
        </Link>
      </div>
    );
  }

  /* NO CONTRACT */

  if (!contract) {
    return (
      <div className="tenant-contract-page">
        <Title level={2}>Hợp đồng của tôi</Title>

        <Card className="tenant-contract-card">
          <Empty
            description="Bạn chưa có hợp đồng thuê phòng"
          />

          <div className="tenant-contract-empty-action">
            <Link to="/tenant">
              <Button type="primary">
                Về trang của tôi
              </Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  const statusInfo = getContractStatus(
    contract.contract_status
  );

  /* CONTRACT UI */

  return (
    <div className="tenant-contract-page">
      <div className="tenant-contract-heading">
        <div>
          <Title level={2}>
            <FileTextOutlined /> Hợp đồng của tôi
          </Title>

          <Paragraph>
            Thông tin hợp đồng thuê phòng tại THOBAO ROOM.
          </Paragraph>
        </div>
      </div>

      <Card className="tenant-contract-card">
        <div className="tenant-contract-header">
          <div>
            <span className="tenant-contract-label">
              HỢP ĐỒNG THUÊ PHÒNG
            </span>

            <h3>
              Hợp đồng số #{contract.contract_id}
            </h3>
          </div>

          <Tag color={statusInfo.color}>
            {statusInfo.text}
          </Tag>
        </div>

        {/* TENANT INFORMATION */}

        <div className="tenant-contract-section">
          <h3>Thông tin người thuê</h3>

          <Descriptions
            bordered
            column={{ xs: 1, sm: 2 }}
            size="middle"
          >
            <Descriptions.Item label="Họ và tên">
              {contract.full_name}
            </Descriptions.Item>

            <Descriptions.Item label="Tên đăng nhập">
              {contract.username}
            </Descriptions.Item>
          </Descriptions>
        </div>

        {/* ROOM INFORMATION */}

        <div className="tenant-contract-section">
          <h3>
            <HomeOutlined /> Thông tin phòng thuê
          </h3>

          <Descriptions
            bordered
            column={{ xs: 1, sm: 2 }}
            size="middle"
          >
            <Descriptions.Item label="Mã phòng">
              <strong>{contract.room_number}</strong>
            </Descriptions.Item>

            <Descriptions.Item label="Tầng">
              Tầng {contract.floor}
            </Descriptions.Item>

            <Descriptions.Item label="Loại phòng">
              {contract.type_name || "Chưa cập nhật"}
            </Descriptions.Item>

            <Descriptions.Item label="Diện tích">
              {contract.area} m²
            </Descriptions.Item>
          </Descriptions>
        </div>

        {/* CONTRACT INFORMATION */}

        <div className="tenant-contract-section">
          <h3>Thông tin hợp đồng</h3>

          <Descriptions
            bordered
            column={{ xs: 1, sm: 2 }}
            size="middle"
          >
            <Descriptions.Item label="Ngày bắt đầu">
              {formatDate(contract.start_date)}
            </Descriptions.Item>

            <Descriptions.Item label="Ngày kết thúc">
              {formatDate(contract.end_date)}
            </Descriptions.Item>

            <Descriptions.Item label="Giá thuê hàng tháng">
              <strong className="tenant-contract-price">
                {formatCurrency(contract.price)}
              </strong>
            </Descriptions.Item>

            <Descriptions.Item label="Tiền đặt cọc">
              <strong>
                {formatCurrency(contract.deposit)}
              </strong>
            </Descriptions.Item>

            <Descriptions.Item
              label="Trạng thái hợp đồng"
              span={2}
            >
              <Tag color={statusInfo.color}>
                {statusInfo.text}
              </Tag>
            </Descriptions.Item>
          </Descriptions>
        </div>
        
          {/* CONTRACT TERMS */}

          <div className="tenant-contract-section">
            <h3>Điều khoản và quy định thuê phòng</h3>

            {contract.terms ? (
              <div className="tenant-contract-terms">
                {contract.terms
                  .split(/\r?\n/)
                  .map((line) => line.trim())
                  .filter(Boolean)
                  .map((line, index) =>
                    /^Điều\s+\d+\./i.test(line) ? (
                      <h4 key={index}>{line}</h4>
                    ) : (
                      <p key={index}>{line}</p>
                    )
                  )}
              </div>
            ) : (
              <Alert
                type="warning"
                showIcon
                message="Chưa tải được điều khoản chung"
                description="Vui lòng kiểm tra trường terms trong API hợp đồng."
              />
            )}
          </div>


        {/* NOTICE */}

        <Alert
          className="tenant-contract-notice"
          type="info"
          showIcon
          message="Thông tin hợp đồng"
          description="Đây là thông tin hợp đồng được lưu trong hệ thống quản lý nhà trọ. Nếu có sai lệch, vui lòng liên hệ chủ nhà để được kiểm tra."
        />

        {/* ACTIONS */}

        <div className="tenant-contract-actions">
          <Link to="/tenant">
            <Button size="large">
              Về trang của tôi
            </Button>
          </Link>

          <Link to={`/rooms/${contract.room_id}`}>
            <Button type="primary" size="large">
              Xem thông tin phòng
            </Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}

export default TenantContract;
