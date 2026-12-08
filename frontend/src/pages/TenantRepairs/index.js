
import React, {
  useCallback,
  useEffect,
  useState,
} from "react";

import {
  Alert,
  Button,
  Card,
  Col,
  Empty,
  Form,
  Image,
  Input,
  Row,
  Select,
  Spin,
  Tag,
  Typography,
  Upload,
  message,
} from "antd";

import {
  ToolOutlined,
  ReloadOutlined,
  SendOutlined,
  HomeOutlined,
  PlusOutlined,
} from "@ant-design/icons";

import {
  getMyRepairRequests,
  createRepairRequest,
} from "../../Services/repairService";

import "./index.css";

const { Title, Paragraph } = Typography;
const { TextArea } = Input;

/* REPAIR CATEGORIES */

const CATEGORIES = [
  {
    value: "electricity",
    label: "Điện - đèn - ổ cắm",
  },
  {
    value: "water",
    label: "Nước - vòi nước - đường ống",
  },
  {
    value: "furniture",
    label: "Nội thất - thiết bị trong phòng",
  },
  {
    value: "internet",
    label: "Internet - WiFi",
  },
  {
    value: "other",
    label: "Sự cố khác",
  },
];

/* STATUS LABELS */

const STATUS_INFO = {
  pending: {
    label: "Chờ xử lý",
    color: "orange",
  },
  processing: {
    label: "Đang xử lý",
    color: "blue",
  },
  completed: {
    label: "Hoàn thành",
    color: "green",
  },
};

/* FORMAT DATE */

const formatDateTime = (value) => {
  if (!value) {
    return "Chưa cập nhật";
  }

  const text = String(value);
  const [date, time = ""] = text.split(" ");
  const parts = date.split("-");

  if (parts.length !== 3) {
    return text;
  }

  const [year, month, day] = parts;

  return `${day}/${month}/${year} ${time.slice(0, 5)}`.trim();
};

/* TENANT REPAIRS */

function TenantRepairs() {
  const [form] = Form.useForm();

  const [currentRoom, setCurrentRoom] = useState(null);
  const [requests, setRequests] = useState([]);
  const [csrfToken, setCsrfToken] = useState("");

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [fileList, setFileList] = useState([]);

  /* LOAD REQUESTS */

  const loadRequests = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const result = await getMyRepairRequests();

      if (result.success) {
        setCurrentRoom(
          result.data?.current_room || null
        );

        setRequests(
          Array.isArray(result.data?.requests)
            ? result.data.requests
            : []
        );

        setCsrfToken(result.csrf_token || "");
      } else {
        setError(
          result.message ||
            "Không thể tải yêu cầu sửa chữa"
        );
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Không thể kết nối đến máy chủ"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  /* INITIAL LOAD */

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  const beforeUpload = (file) => {
  const isValidType = [
    "image/jpeg",
    "image/png",
    "image/webp",
  ].includes(file.type);

  if (!isValidType) {
    message.error("Chỉ hỗ trợ ảnh JPG, PNG hoặc WEBP");
    return Upload.LIST_IGNORE;
  }

  const isLt5M = file.size / 1024 / 1024 < 5;

  if (!isLt5M) {
    message.error("Ảnh không được vượt quá 5MB");
    return Upload.LIST_IGNORE;
  }

  return false;
};

  /* SUBMIT REQUEST */

  const handleSubmit = async (values) => {
    if (!currentRoom || !csrfToken) {
      message.warning(
        "Không tìm thấy hợp đồng đang hiệu lực"
      );

      return;
    }

    try {
      setSubmitting(true);

      const result = await createRepairRequest(
        {
          category: values.category,
          title: values.title.trim(),
          description: values.description.trim(),
          image: fileList[0]?.originFileObj || null,
        },
        csrfToken
      );

      if (result.success) {
        message.success(
          "Đã gửi yêu cầu sửa chữa thành công"
        );

        form.resetFields();
        setFileList([]);

        await loadRequests();
      } else {
        message.error(
          result.message ||
            "Không thể gửi yêu cầu"
        );
      }
    } catch (err) {
      message.error(
        err.response?.data?.message ||
          "Không thể gửi yêu cầu sửa chữa"
      );
    } finally {
      setSubmitting(false);
    }
  };

  /* PAGE */

  return (
    <div className="tenant-repairs-page">
      <div className="tenant-repairs-heading">
        <Title level={2}>
          <ToolOutlined /> Yêu cầu sửa chữa
        </Title>

        <Paragraph>
          Báo cáo các sự cố trong phòng và theo dõi
          quá trình xử lý từ ban quản lý THOBAO ROOM.
        </Paragraph>
      </div>

      {error && (
        <Alert
          className="tenant-repairs-error"
          type="error"
          showIcon
          message="Không thể tải dữ liệu"
          description={error}
        />
      )}

      <Row gutter={[24, 24]} align="top">
        {/* CREATE REQUEST */}

        <Col xs={24} lg={10}>
          <Card className="tenant-repair-form-card">
            <h3>Gửi yêu cầu mới</h3>

            <p className="tenant-repair-form-desc">
              Hãy mô tả rõ tình trạng hư hỏng để
              quản lý có thể hỗ trợ bạn.
            </p>

            {loading ? (
              <div className="tenant-repair-loading">
                <Spin />
              </div>
            ) : currentRoom ? (
              <div className="tenant-repair-room">
                <HomeOutlined />

                <span>
                  Phòng đang thuê:
                  <strong>
                    {" "}
                    {currentRoom.room_number}
                  </strong>
                  {" "}– Tầng {currentRoom.floor}
                </span>
              </div>
            ) : (
              <Alert
                type="warning"
                showIcon
                className="tenant-repair-no-room"
                message="Không có phòng đang thuê"
                description="Bạn cần có hợp đồng thuê đang hiệu lực để gửi yêu cầu sửa chữa."
              />
            )}

            <Form
              form={form}
              layout="vertical"
              initialValues={{
                category: "electricity",
              }}
              onFinish={handleSubmit}
              className="tenant-repair-form"
            >
              <Form.Item
                label="Loại sự cố"
                name="category"
                rules={[
                  {
                    required: true,
                    message: "Vui lòng chọn loại sự cố",
                  },
                ]}
              >
                <Select
                  size="large"
                  options={CATEGORIES}
                  placeholder="Chọn loại sự cố"
                  disabled={!currentRoom}
                />
              </Form.Item>

              <Form.Item
                label="Tiêu đề yêu cầu"
                name="title"
                rules={[
                  {
                    required: true,
                    whitespace: true,
                    message: "Vui lòng nhập tiêu đề",
                  },
                  {
                    min: 5,
                    max: 150,
                    message:
                      "Tiêu đề cần từ 5 đến 150 ký tự",
                  },
                ]}
              >
                <Input
                  size="large"
                  maxLength={150}
                  placeholder="Ví dụ: Đèn phòng ngủ bị hỏng"
                  disabled={!currentRoom}
                />
              </Form.Item>

              <Form.Item
                label="Mô tả chi tiết"
                name="description"
                rules={[
                  {
                    required: true,
                    whitespace: true,
                    message: "Vui lòng mô tả sự cố",
                  },
                  {
                    min: 10,
                    max: 2000,
                    message:
                      "Mô tả cần từ 10 đến 2000 ký tự",
                  },
                ]}
              >
                <TextArea
                  rows={5}
                  maxLength={2000}
                  showCount
                  placeholder="Ví dụ: Đèn phòng ngủ không sáng từ tối qua. Đã thử bật công tắc nhưng không hoạt động."
                  disabled={!currentRoom}
                />
              </Form.Item>
              <Form.Item
                    label="Ảnh tình trạng (không bắt buộc)"
                    name="image"
                    >
                    <Upload
                        className="tenant-repair-upload"
                        listType="picture-card"
                        fileList={fileList}
                        maxCount={1}
                        beforeUpload={beforeUpload}
                        accept=".jpg,.jpeg,.png,.webp"
                        onChange={({ fileList: newFileList }) =>
                        setFileList(newFileList.slice(-1))
                        }
                        onRemove={() => setFileList([])}
                    >
                        {fileList.length >= 1 ? null : (
                        <div className="tenant-repair-upload-trigger">
                            <PlusOutlined />
                            <div>Tải ảnh lên</div>
                        </div>
                        )}
                    </Upload>

                    <div className="tenant-repair-upload-hint">
                        Hỗ trợ JPG, PNG, WEBP. Tối đa 1 ảnh,
                        dung lượng không quá 5MB.
                    </div>
                </Form.Item>

              <Button
                type="primary"
                htmlType="submit"
                size="large"
                icon={<SendOutlined />}
                loading={submitting}
                disabled={
                  !currentRoom ||
                  !csrfToken ||
                  loading
                }
                block
                className="tenant-repair-submit"
              >
                Gửi yêu cầu sửa chữa
              </Button>
            </Form>

            <Alert
              type="info"
              showIcon
              className="tenant-repair-form-note"
              message="Lưu ý"
              description="Yêu cầu sẽ được chuyển đến bộ phận quản lý. Nếu gặp sự cố nguy hiểm như chập điện hoặc rò rỉ nước nghiêm trọng, hãy liên hệ trực tiếp chủ nhà ngay."
            />
          </Card>
        </Col>

        {/* REPAIR HISTORY */}

        <Col xs={24} lg={14}>
          <Card className="tenant-repair-history-card">
            <div className="tenant-repair-history-header">
              <div>
                <h3>Lịch sử yêu cầu</h3>
                <p>
                  Theo dõi các yêu cầu sửa chữa
                  mà bạn đã gửi.
                </p>
              </div>

              <Button
                icon={<ReloadOutlined />}
                loading={loading}
                onClick={loadRequests}
              >
                Làm mới
              </Button>
            </div>

            {loading ? (
              <div className="tenant-repair-loading">
                <Spin size="large" />
              </div>
            ) : requests.length === 0 ? (
              <Empty
                className="tenant-repair-empty"
                description="Bạn chưa gửi yêu cầu sửa chữa nào"
              />
            ) : (
              <div className="tenant-repair-list">
                {requests.map((item) => {
                  const status =
                    STATUS_INFO[item.status] ||
                    STATUS_INFO.pending;

                  const category =
                    CATEGORIES.find(
                      (c) => c.value === item.category
                    )?.label || "Sự cố khác";

                  return (
                    <div
                      className="tenant-repair-record"
                      key={item.repair_id}
                    >
                      <div className="tenant-repair-record-top">
                        <div>
                          <span className="tenant-repair-id">
                            Yêu cầu #{item.repair_id}
                          </span>

                          <h4>{item.title}</h4>
                        </div>

                        <Tag color={status.color}>
                          {status.label}
                        </Tag>
                      </div>

                      <div className="tenant-repair-meta">
                        <span>
                          Phòng: {item.room_number}
                        </span>

                        <span>{category}</span>
                      </div>

                      <p className="tenant-repair-description">
                        {item.description}
                      </p>
                      {item.image_url && (
                        <div className="tenant-repair-record-image">
                            <Image
                            src={item.image_url}
                            alt={`Ảnh tình trạng ${item.title}`}
                            />
                        </div>
                        )}

                      <div className="tenant-repair-dates">
                        <span>
                          Ngày gửi:{" "}
                          {formatDateTime(
                            item.created_at
                          )}
                        </span>

                        {item.completed_at && (
                          <span>
                            Hoàn thành:{" "}
                            {formatDateTime(
                              item.completed_at
                            )}
                          </span>
                        )}
                      </div>

                      {item.admin_note && (
                        <div className="tenant-repair-admin-note">
                          <strong>
                            Phản hồi của quản lý
                          </strong>

                          <p>{item.admin_note}</p>
                        </div>
                      )}

                      {item.resolved_image_url && (
                        <div className="tenant-repair-record-image">
                          <strong>Ảnh sau khi sửa chữa</strong>
                          <Image
                            src={item.resolved_image_url}
                            alt={`Ảnh sau sửa chữa ${item.title}`}
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </Col>
      </Row>
    </div>
  );
}

export default TenantRepairs;
