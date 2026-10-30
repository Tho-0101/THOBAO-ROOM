
import React from "react";
import { Card, Tag, Button } from "antd";
import { Link } from "react-router-dom";
import "./index.css";

function RoomItem({ room }) {
  const formatPrice = (price) => {
    return Number(price).toLocaleString("vi-VN");
  };

  const getStatus = (status) => {
    switch (status) {
      case "available":
        return <Tag color="green">Còn trống</Tag>;
      case "occupied":
        return <Tag color="red">Đã thuê</Tag>;
      case "maintenance":
        return <Tag color="orange">Đang bảo trì</Tag>;
      default:
        return <Tag>Chưa xác định</Tag>;
    }
  };

  return (
    <Card
      className="room-card"
      hoverable
      cover={
        <div className="room-image">
          <span className="image-placeholder">
            Chưa có ảnh phòng
          </span>
          {room.image && (
            <img
              src={room.image}
              alt={`Phòng ${room.room_number}`}
              onError={(e) => {
                e.currentTarget.style.display = "none";
              }}
            />
          )}
        </div>
      }
    >
      <h3>Phòng {room.room_number}</h3>

      <p className="room-type">{room.type_name}</p>

      <p>Diện tích: {room.area} m²</p>

      <p>Tầng: {room.floor}</p>

      <p>Tối đa: {room.max_people} người</p>

      <p className="room-price">
        {formatPrice(room.price)}đ/tháng
      </p>

      <div>{getStatus(room.status)}</div>

      <div className="card-action">
        <Link to={`/rooms/${room.room_id}`}>
          <Button type="primary" block>
            Xem chi tiết
          </Button>
        </Link>
      </div>
    </Card>
  );
}

export default RoomItem;
