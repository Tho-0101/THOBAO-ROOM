
import React from "react";
import { Row, Col } from "antd";
import RoomItem from "../RoomItem";
import "./index.css";

function RoomList({ rooms }) {
  return (
    <Row className="room-list" gutter={[20, 20]}>
      {rooms.map((room) => (
        <Col
          xs={24}
          sm={12}
          lg={6}
          key={room.room_id}
        >
          <RoomItem room={room} />
        </Col>
      ))}
    </Row>
  );
}

export default RoomList;
