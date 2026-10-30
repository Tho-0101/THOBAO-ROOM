
import React from "react";
import { Button, Card, Col, Row, Typography } from "antd";
import { Link } from "react-router-dom";
import "./index.css";

const { Title, Paragraph } = Typography;

const roomTypes = [
  {
    floor: 1,
    floorName: "Tầng 1",
    name: "Phòng tiêu chuẩn",
    area: "18 - 22 m²",
    description:
      "Phòng sạch sẽ, đầy đủ không gian sinh hoạt cơ bản, phù hợp cho 1-2 người.",
  },
  {
    floor: 2,
    floorName: "Tầng 2",
    name: "Phòng có ban công",
    area: "24 - 28 m²",
    description:
      "Không gian thoáng mát, có ban công riêng, phù hợp cho người yêu thích ánh sáng tự nhiên.",
  },
  {
    floor: 3,
    floorName: "Tầng 3",
    name: "Phòng 2 phòng ngủ có ban công",
    area: "38 - 45 m²",
    description:
      "Không gian rộng rãi, gồm hai phòng ngủ riêng biệt và ban công, phù hợp cho gia đình hoặc nhóm bạn.",
  },
];

function Home() {
  return (
    <div className="home-page">
      <section className="hero-section">
        <div className="hero-content">
          <span className="hero-label">
            CHÀO MỪNG ĐẾN VỚI THOBAO ROOM
          </span>

          <Title level={1} className="hero-title">
            Tìm không gian sống
            <span> phù hợp với bạn</span>
          </Title>

          <Paragraph className="hero-description">
            Khám phá hệ thống phòng trọ tiện nghi với
            nhiều lựa chọn về diện tích, giá thuê và
            không gian sống.
          </Paragraph>
          
<div className="hero-address">
  <span className="hero-address-icon">⌖</span>
  <span>
    51 Đỗ Tấn Phong, Phường Đức Nhuận, TP. Hồ Chí Minh
  </span>
</div>


          <Link to="/rooms">
            <Button type="primary" size="large">
              Xem danh sách phòng
            </Button>
          </Link>
        </div>
        <div className="hero-visual">
  <img
    src="/images/mat-tien-thobao.png"
    alt="Mặt tiền nhà trọ THOBAO ROOM tại 51 Đỗ Tấn Phong"
    className="hero-building-photo"
  />

        <div className="hero-stats">
          <div>
            <strong>12</strong>
            <span>Phòng trọ</span>
          </div>

          <div>
            <strong>3</strong>
            <span>Tầng</span>
          </div>

          <div>
            <strong>3</strong>
            <span>Loại phòng</span>
          </div>
        </div>
        </div>
      </section>

      <section className="intro-section" id="gioi-thieu">
        <div className="section-heading">
          <Title level={2}>
            Giới thiệu về THOBAO ROOM
          </Title>

          <Paragraph>
            THOBAO ROOM là website hỗ trợ người thuê
            tìm kiếm, xem thông tin và gửi yêu cầu
            đăng ký thuê phòng trực tuyến.
          </Paragraph>
        </div>

        <Row gutter={[24, 24]}>
          <Col xs={24} md={12}>
            <Card className="intro-card">
              <Title level={4}>
                Không gian sống tiện nghi
              </Title>

              <Paragraph>
                Hệ thống gồm 12 phòng trọ được bố trí
                trên 3 tầng, với nhiều lựa chọn từ
                phòng tiêu chuẩn đến phòng rộng có
                hai phòng ngủ và ban công.
              </Paragraph>
            </Card>
          </Col>

          <Col xs={24} md={12}>
            <Card className="intro-card">
              <Title level={4}>
                Đăng ký thuê dễ dàng
              </Title>

              <Paragraph>
                Người thuê có thể xem thông tin phòng,
                kiểm tra giá và diện tích, gửi yêu cầu
                đăng ký thuê và theo dõi trạng thái
                xét duyệt ngay trên website.
              </Paragraph>
            </Card>
          </Col>
        </Row>
      </section>

      <section className="room-types-section">
        <div className="section-heading">
          <Title level={2}>
            Các loại phòng tại nhà trọ
          </Title>

          <Paragraph>
            Lựa chọn phòng theo nhu cầu và số lượng
            người ở của bạn.
          </Paragraph>
        </div>

        <Row gutter={[24, 24]}>
          {roomTypes.map((room) => (
            <Col xs={24} md={8} key={room.floor}>
              <Card className="type-card">
                <span className="floor-label">
                  {room.floorName}
                </span>

                <Title level={4}>
                  {room.name}
                </Title>

                <p className="type-area">
                  Diện tích: {room.area}
                </p>

                <Paragraph>
                  {room.description}
                </Paragraph>

                <Link to={`/rooms?floor=${room.floor}`}>
                  <Button type="primary" ghost>
                    Xem phòng
                  </Button>
                </Link>
              </Card>
            </Col>
          ))}
        </Row>
      </section>

      <section className="home-cta">
        <Title level={2}>
          Bạn đang tìm phòng trọ phù hợp?
        </Title>

        <Paragraph>
          Xem danh sách phòng hiện có và lựa chọn
          không gian sống dành cho bạn.
        </Paragraph>

        <Link to="/rooms">
          <Button type="primary" size="large">
            Khám phá phòng trọ
          </Button>
        </Link>
        <Link to="/request-status" className="home-lookup-link">
  <Button size="large">
    Tra cứu yêu cầu thuê
  </Button>
</Link>
      </section>
    </div>
  );
}

export default Home;
