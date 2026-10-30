
import React, { useState } from "react";
import {
  Alert,
  Button,
  Checkbox,
  DatePicker,
  Form,
  Input,
  Modal,
  Typography,
  message,
} from "antd";

import { createRentalRequest } from "../../Services/rentalRequestService";
import "./index.css";

const { TextArea } = Input;

function RentalRequestForm({ room }) {
  const [form] = Form.useForm();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleOpen = () => {
    form.resetFields();
    setOpen(true);
  };

  const handleClose = () => {
    if (loading) {
      return;
    }

    setOpen(false);
    form.resetFields();
  };

  const handleSubmit = async (values) => {
    try {
      setLoading(true);

      const data = {
        room_id: room.room_id,
        full_name: values.full_name.trim(),
        phone: values.phone.trim(),
        email: values.email?.trim() || "",
        expected_move_in_date:
          values.expected_move_in_date.format("YYYY-MM-DD"),
        note: values.note?.trim() || "",
      };

      const result = await createRentalRequest(data);

   
if (result.success) {
  setOpen(false);
  form.resetFields();

  Modal.success({
    title: "Gửi yêu cầu thuê thành công",
    width: 520,
    okText: "Đã lưu mã",
    content: (
      <div>
        <p>
          Yêu cầu thuê phòng {room.room_number}
          đã được ghi nhận.
        </p>

        <p>
          <strong>Mã tra cứu của bạn:</strong>
        </p>

        <Typography.Text
          code
          copyable={{
            text: result.data.lookup_code,
          }}
        >
          {result.data.lookup_code}
        </Typography.Text>

        <p style={{ marginTop: 16 }}>
          Hãy sao chép và lưu mã này để tra cứu
          trạng thái yêu cầu sau này.
        </p>

        <p>
          Chủ nhà sẽ liên hệ với bạn để xác nhận
          thông tin thuê phòng.
        </p>
      </div>
    ),
  });
}

      else {
        message.error(
          result.message || "Không thể gửi yêu cầu."
        );
      }
    } catch (error) {
      message.error(
        error.response?.data?.message ||
          "Không thể kết nối đến máy chủ."
      );
    } finally {
      setLoading(false);
    }
  };

  if (room.status !== "available") {
    return (
      <Alert
        type="warning"
        showIcon
        message="Phòng hiện không nhận yêu cầu thuê."
      />
    );
  }

  return (
    <div className="rental-request">
      <Alert
        type="info"
        showIcon
        message="Gửi yêu cầu không cần đăng nhập. Chủ nhà sẽ liên hệ với bạn để xác nhận."
      />

      <Button
        type="primary"
        size="large"
        className="rental-request-button"
        onClick={handleOpen}
      >
        Đăng ký thuê phòng
      </Button>

      <Modal
        title={`Đăng ký thuê phòng ${room.room_number}`}
        open={open}
        onCancel={handleClose}
        footer={null}
        destroyOnHidden
        maskClosable={!loading}
        closable={!loading}
        className="rental-request-modal"
      >
        <p className="rental-request-description">
          Vui lòng để lại thông tin.
          Chủ nhà sẽ liên hệ để trao đổi và xác nhận.
        </p>

        <Form
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
        >
          <Form.Item
            label="Họ và tên"
            name="full_name"
            rules={[
              {
                required: true,
                whitespace: true,
                message: "Vui lòng nhập họ tên",
              },
              {
                min: 2,
                max: 100,
                message: "Họ tên phải có từ 2 đến 100 ký tự",
              },
            ]}
          >
            <Input
              size="large"
              maxLength={100}
              placeholder="Nhập họ và tên"
            />
          </Form.Item>

          <Form.Item
            label="Số điện thoại"
            name="phone"
            rules={[
              {
                required: true,
                message: "Vui lòng nhập số điện thoại",
              },
              {
                pattern: /^(0\d{9}|\+84\d{9})$/,
                message: "Số điện thoại không hợp lệ",
              },
            ]}
          >
            <Input
              size="large"
              placeholder="Ví dụ: 0912345678"
            />
          </Form.Item>

          <Form.Item
            label="Email (không bắt buộc)"
            name="email"
            rules={[
              {
                type: "email",
                message: "Email không hợp lệ",
              },
            ]}
          >
            <Input
              size="large"
              maxLength={100}
              placeholder="Nhập email liên hệ"
            />
          </Form.Item>

          <Form.Item
            label="Ngày dự kiến bắt đầu thuê"
            name="expected_move_in_date"
            rules={[
              {
                required: true,
                message: "Vui lòng chọn ngày dự kiến thuê",
              },
            ]}
          >
            <DatePicker
              size="large"
              format="DD/MM/YYYY"
              placeholder="Chọn ngày"
              style={{ width: "100%" }}
              disabledDate={(date) =>
                date && date.startOf("day").valueOf() <
                  new Date().setHours(0, 0, 0, 0)
              }
            />
          </Form.Item>

          <Form.Item
            label="Ghi chú"
            name="note"
          >
            <TextArea
              rows={3}
              maxLength={1000}
              showCount
              placeholder="Ví dụ: Tôi muốn xem phòng vào cuối tuần..."
            />
          </Form.Item>

          <Form.Item
            name="agree"
            valuePropName="checked"
            rules={[
              {
                validator: (_, value) =>
                  value
                    ? Promise.resolve()
                    : Promise.reject(
                        new Error("Vui lòng xác nhận")
                      ),
              },
            ]}
          >
            <Checkbox>
              Tôi đồng ý để chủ nhà sử dụng thông tin
              liên hệ này nhằm xử lý yêu cầu thuê phòng.
            </Checkbox>
          </Form.Item>

          <Form.Item className="rental-request-submit">
            <Button
              type="primary"
              htmlType="submit"
              size="large"
              block
              loading={loading}
            >
              Gửi yêu cầu thuê phòng
            </Button>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}

export default RentalRequestForm;
