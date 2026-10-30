
import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Typography,
  Select,
  Spin,
  Alert,
  Empty,
} from "antd";

import RoomList from "../../components/RoomList";
import { getListRoom } from "../../Services/roomService";
import "./index.css";

const { Title, Paragraph } = Typography;

function Rooms() {
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [searchParams, setSearchParams] = useSearchParams();

  const queryFloor = searchParams.get("floor");

  const floor = ["1", "2", "3"].includes(queryFloor)
    ? queryFloor
    : "all";

  const fetchApi = async () => {
    try {
      setLoading(true);
      setError("");

      const result = await getListRoom();

      if (result.success && Array.isArray(result.data)) {
        setRooms(result.data);
      } else {
        setError("Không thể lấy danh sách phòng.");
      }
    } catch (err) {
      console.error(err);
      setError("Không thể kết nối đến PHP API.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchApi();
  }, []);

  const handleChangeFloor = (value) => {
    if (value === "all") {
      setSearchParams({});
    } else {
      setSearchParams({ floor: value });
    }
  };

  const filteredRooms = rooms.filter((room) => {
    if (floor === "all") {
      return true;
    }

    return Number(room.floor) === Number(floor);
  });

  const floorNames = {
    all: "Tất cả phòng trọ",
    1: "Phòng tiêu chuẩn - Tầng 1",
    2: "Phòng có ban công - Tầng 2",
    3: "Phòng 2 phòng ngủ có ban công - Tầng 3",
  };

  return (
    <div className="rooms-page">
      <div className="page-heading">
        <Title level={2}>
          {floorNames[floor]}
        </Title>

        <Paragraph type="secondary">
          Xem thông tin, giá thuê, diện tích và
          tình trạng các phòng hiện có.
        </Paragraph>
      </div>

      <div className="room-toolbar">
        <span>
          Có {filteredRooms.length} phòng
        </span>

        <Select
          value={floor}
          onChange={handleChangeFloor}
          style={{ width: 240 }}
          options={[
            {
              value: "all",
              label: "Tất cả phòng",
            },
            {
              value: "1",
              label: "Tầng 1 - Tiêu chuẩn",
            },
            {
              value: "2",
              label: "Tầng 2 - Ban công",
            },
            {
              value: "3",
              label: "Tầng 3 - 2 phòng ngủ",
            },
          ]}
        />
      </div>

      {loading ? (
        <div className="loading-box">
          <Spin size="large" />
        </div>
      ) : error ? (
        <Alert
          type="error"
          showIcon
          message={error}
        />
      ) : filteredRooms.length > 0 ? (
        <RoomList rooms={filteredRooms} />
      ) : (
        <Empty description="Không tìm thấy phòng." />
      )}
    </div>
  );
}

export default Rooms;
