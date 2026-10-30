
import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import {
  Alert,
  Card,
  Col,
  Image,
  Row,
  Spin,
  Tag,
} from "antd";

import { getDetailRoom } from "../../Services/roomService";
import "./index.css";
import RentalRequestForm from "../../components/RentalRequestForm";

function RoomDetail() {
  const { id } = useParams();

  const [room, setRoom] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    const fetchApi = async () => {
      setLoading(true);
      setError("");
      setRoom(null);

      try {
        const result = await getDetailRoom(id);

        if (!result.success || !result.data) {
          throw new Error(
            result.message || "Không thể lấy thông tin phòng"
          );
        }

        if (active) {
          setRoom(result.data);
        }
      } catch (err) {
        if (active) {
          setError(
            err.response?.data?.message ||
            err.message ||
            "Không thể tải chi tiết phòng."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    fetchApi();

    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="detail-loading">
        <Spin size="large" />
      </div>
    );
  }

  if (error) {
    return (
      <Alert
        type="error"
        showIcon
        message={error}
      />
    );
  }

  if (!room) {
    return (
      <Alert
        type="warning"
        showIcon
        message="Không tìm thấy phòng."
      />
    );
  }

  const gallery =
    Array.isArray(room.images) && room.images.length > 0
      ? room.images
      : room.image
      ? [
          {
            image_id: `cover-${room.room_id}`,
            image_url: room.image,
            caption: "Ảnh đại diện",
          },
        ]
      : [];

  const statusInfo = {
    available: {
      color: "green",
      label: "Còn trống",
    },
    occupied: {
      color: "red",
      label: "Đã thuê",
    },
    maintenance: {
      color: "orange",
      label: "Đang bảo trì",
    },
  }[room.status] || {
    color: "default",
    label: "Chưa xác định",
  };

  return (
    <div className="detail-page">
      <Card className="detail-card">
        <h1 className="detail-title">
          Phòng {room.room_number}
        </h1>

        <p className="detail-price">
          {Number(room.price).toLocaleString("vi-VN")}
          đ/tháng
        </p>

        {gallery.length > 0 ? (
          <div className="detail-gallery">
            <Image.PreviewGroup>
              <div className="detail-main-image">
                <Image
                  src={gallery[0].image_url}
                  alt={
                    gallery[0].caption ||
                    "Ảnh phòng trọ"
                  }
                  className="detail-main-photo"
                  width="100%"
                />

                <span className="detail-image-caption">
                  {gallery[0].caption || "Ảnh đại diện"}
                </span>
              </div>

              {gallery.length > 1 && (
                <Row
                  gutter={[12, 12]}
                  className="detail-gallery-list"
                >
                  {gallery.slice(1).map((photo, index) => (
                    <Col
                      xs={12}
                      sm={8}
                      md={6}
                      key={photo.image_id || index}
                    >
                      <div className="detail-thumb">
                        <Image
                          src={photo.image_url}
                          alt={
                            photo.caption ||
                            `Ảnh phòng ${index + 2}`
                          }
                          className="detail-thumb-photo"
                          width="100%"
                        />

                        <span className="detail-thumb-caption">
                          {photo.caption || `Ảnh ${index + 2}`}
                        </span>
                      </div>
                    </Col>
                  ))}
                </Row>
              )}
            </Image.PreviewGroup>

            <p className="detail-gallery-hint">
              Nhấn vào ảnh để xem lớn và chuyển qua
              các ảnh khác. Tổng cộng {gallery.length} ảnh.
            </p>
          </div>
        ) : (
          <div className="detail-no-image">
            Phòng chưa có ảnh.
          </div>
        )}

        <div className="detail-information">
          <h2>Thông tin phòng</h2>

          <div className="detail-info-grid">
            <p>
              <strong>Loại phòng:</strong> {room.type_name}
            </p>

            <p>
              <strong>Tầng:</strong> {room.floor}
            </p>

            <p>
              <strong>Diện tích:</strong> {room.area} m²
            </p>

            <p>
              <strong>Số người tối đa:</strong>{" "}
              {room.max_people}
            </p>

            <p>
              <strong>Trạng thái:</strong>{" "}
              <Tag color={statusInfo.color}>
                {statusInfo.label}
              </Tag>
            </p>
          </div>

          <h3>Mô tả phòng</h3>

          <p className="detail-description">
            {room.description || "Chưa có mô tả."}
          </p>

         <RentalRequestForm room={room} />
        </div>
      </Card>
    </div>
  );
}

export default RoomDetail;
