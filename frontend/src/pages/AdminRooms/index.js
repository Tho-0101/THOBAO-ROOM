import React, { useEffect, useState } from "react";
import {
  Button,
  Card,
  Checkbox,
  Col,
  Descriptions,
  Divider,
  Drawer,
  Empty,
  Form,
  Image,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Row,
  Select,
  Space,
  Statistic,
  Table,
  Tag,
  Typography,
  Upload,
  message,
} from "antd";
import {
  DeleteOutlined,
  EditOutlined,
  EyeOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
  StarFilled,
  StarOutlined,
  UploadOutlined,
} from "@ant-design/icons";

import {
  deleteAdminRoomImage,
  getAdminRoomDetail,
  getAdminRooms,
  updateAdminRoom,
  updateAdminRoomImage,
  uploadAdminRoomImage,
} from "../../Services/adminRoomService";
import "./index.css";

const { Title, Text } = Typography;
const { TextArea } = Input;

const STATUS_CONFIG = {
  available: { color: "green", label: "Còn trống" },
  occupied: { color: "red", label: "Đã thuê" },
  maintenance: { color: "orange", label: "Đang bảo trì" },
};

const FLOOR_OPTIONS = [
  { value: "", label: "Tất cả tầng" },
  { value: "1", label: "Tầng 1" },
  { value: "2", label: "Tầng 2" },
  { value: "3", label: "Tầng 3" },
];

const STATUS_FILTER_OPTIONS = [
  { value: "", label: "Tất cả trạng thái" },
  { value: "available", label: "Còn trống" },
  { value: "occupied", label: "Đã thuê" },
  { value: "maintenance", label: "Đang bảo trì" },
];

function formatPrice(value) {
  return `${Number(value || 0).toLocaleString("vi-VN")}đ`;
}

function AdminRooms() {
  const [rooms, setRooms] = useState([]);
  const [roomTypes, setRoomTypes] = useState([]);
  const [loading, setLoading] = useState(true);

  const [floorFilter, setFloorFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [reloadTick, setReloadTick] = useState(0);

  /* EDIT ROOM MODAL */
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState(null);
  const [savingRoom, setSavingRoom] = useState(false);
  const [editForm] = Form.useForm();

  /* DETAIL & IMAGES DRAWER */
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [selectedRoomDetail, setSelectedRoomDetail] = useState(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [imageForm] = Form.useForm();

  useEffect(() => {
    let active = true;

    const loadRooms = async () => {
      try {
        setLoading(true);
        const params = {};
        if (floorFilter) params.floor = floorFilter;
        if (statusFilter) params.status = statusFilter;
        if (searchQuery) params.search = searchQuery;

        const result = await getAdminRooms(params);

        if (active && result.success && result.data) {
          setRooms(result.data.rooms || []);
          setRoomTypes(result.data.room_types || []);
        }
      } catch (err) {
        if (active) {
          message.error(
            err.response?.data?.message || "Không thể tải danh sách phòng"
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    loadRooms();

    return () => {
      active = false;
    };
  }, [floorFilter, statusFilter, searchQuery, reloadTick]);

  const refreshRooms = () => {
    setReloadTick((prev) => prev + 1);
  };

  const refreshDetail = async (roomId) => {
    try {
      setDetailLoading(true);
      const result = await getAdminRoomDetail(roomId);
      if (result.success && result.data) {
        setSelectedRoomDetail(result.data);
      }
    } catch (err) {
      message.error(
        err.response?.data?.message || "Không thể tải chi tiết phòng"
      );
    } finally {
      setDetailLoading(false);
    }
  };

  const openDetailDrawer = async (roomId) => {
    setDetailOpen(true);
    setSelectedFile(null);
    imageForm.resetFields();
    await refreshDetail(roomId);
  };

  const openEditModal = (room) => {
    setEditingRoom(room);
    editForm.setFieldsValue({
      room_type_id: Number(room.room_type_id),
      area: Number(room.area),
      price: Number(room.price),
      status: room.status,
      description: room.description || "",
      image: room.image || "",
    });
    setEditModalOpen(true);
  };

  const handleSaveRoom = async (values) => {
    if (!editingRoom) return;

    try {
      setSavingRoom(true);
      const result = await updateAdminRoom({
        room_id: Number(editingRoom.room_id),
        room_type_id: values.room_type_id,
        area: values.area,
        price: values.price,
        status: values.status,
        description: values.description || "",
        image: values.image || "",
      });

      if (result.success) {
        message.success(result.message || "Cập nhật phòng thành công");
        setEditModalOpen(false);
        setEditingRoom(null);
        refreshRooms();

        if (
          detailOpen &&
          selectedRoomDetail &&
          Number(selectedRoomDetail.room_id) === Number(editingRoom.room_id)
        ) {
          await refreshDetail(editingRoom.room_id);
        }
      } else {
        message.error(result.message || "Cập nhật phòng thất bại");
      }
    } catch (err) {
      message.error(
        err.response?.data?.message || "Không thể cập nhật thông tin phòng"
      );
    } finally {
      setSavingRoom(false);
    }
  };

  const handleAddImage = async (values) => {
    if (!selectedRoomDetail) return;

    if (!selectedFile && !values.image_url?.trim()) {
      message.warning("Vui lòng chọn file ảnh hoặc nhập đường dẫn ảnh");
      return;
    }

    try {
      setUploadingImage(true);
      const formData = new FormData();
      formData.append("room_id", String(selectedRoomDetail.room_id));
      if (values.caption) formData.append("caption", values.caption.trim());
      if (values.sort_order) {
        formData.append("sort_order", String(values.sort_order));
      }
      formData.append("set_as_cover", values.set_as_cover ? "1" : "0");

      if (selectedFile) {
        formData.append("image", selectedFile);
      } else {
        formData.append("image_url", values.image_url.trim());
      }

      const result = await uploadAdminRoomImage(formData);
      if (result.success) {
        message.success(result.message || "Thêm ảnh phòng thành công");
        setSelectedFile(null);
        imageForm.resetFields();
        await refreshDetail(selectedRoomDetail.room_id);
        refreshRooms();
      } else {
        message.error(result.message || "Không thể thêm ảnh");
      }
    } catch (err) {
      message.error(err.response?.data?.message || "Không thể thêm ảnh phòng");
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSetCover = async (imageId) => {
    if (!selectedRoomDetail) return;

    try {
      const result = await updateAdminRoomImage({
        image_id: Number(imageId),
        set_as_cover: true,
      });

      if (result.success) {
        message.success("Đã đặt làm ảnh đại diện");
        await refreshDetail(selectedRoomDetail.room_id);
        refreshRooms();
      }
    } catch (err) {
      message.error(
        err.response?.data?.message || "Không thể đặt ảnh đại diện"
      );
    }
  };

  const handleDeleteImage = async (imageId) => {
    if (!selectedRoomDetail) return;

    try {
      const result = await deleteAdminRoomImage(Number(imageId));
      if (result.success) {
        message.success("Đã xóa ảnh phòng");
        await refreshDetail(selectedRoomDetail.room_id);
        refreshRooms();
      }
    } catch (err) {
      message.error(err.response?.data?.message || "Không thể xóa ảnh phòng");
    }
  };

  const stats = rooms.reduce(
    (acc, room) => {
      acc.total += 1;
      if (room.status === "available") acc.available += 1;
      else if (room.status === "occupied") acc.occupied += 1;
      else if (room.status === "maintenance") acc.maintenance += 1;
      return acc;
    },
    { total: 0, available: 0, occupied: 0, maintenance: 0 }
  );

  const columns = [
    {
      title: "Ảnh",
      dataIndex: "image",
      key: "image",
      width: 90,
      render: (imageUrl, record) =>
        imageUrl ? (
          <Image
            src={imageUrl}
            alt={`Phòng ${record.room_number}`}
            width={64}
            height={48}
            className="admin-room-thumb"
          />
        ) : (
          <div className="admin-room-thumb-empty">Chưa có</div>
        ),
    },
    {
      title: "Phòng",
      key: "room_number",
      render: (_, record) => (
        <div>
          <Text strong className="admin-room-code">
            Phòng {record.room_number}
          </Text>
          <div className="admin-room-sub">
            {record.type_name} • Tối đa {record.max_people} người
          </div>
          {record.current_tenant_name && (
            <div className="admin-room-tenant">
              Đang thuê: {record.current_tenant_name}
            </div>
          )}
        </div>
      ),
    },
    {
      title: "Tầng",
      dataIndex: "floor",
      key: "floor",
      width: 90,
      render: (floor) => `Tầng ${floor}`,
    },
    {
      title: "Diện tích",
      dataIndex: "area",
      key: "area",
      width: 105,
      render: (area) => `${area} m²`,
    },
    {
      title: "Giá thuê/tháng",
      dataIndex: "price",
      key: "price",
      width: 145,
      render: (price) => <Text strong>{formatPrice(price)}</Text>,
    },
    {
      title: "Trạng thái",
      dataIndex: "status",
      key: "status",
      width: 130,
      render: (status) => {
        const info = STATUS_CONFIG[status] || {
          color: "default",
          label: status,
        };
        return <Tag color={info.color}>{info.label}</Tag>;
      },
    },
    {
      title: "Ảnh chi tiết",
      dataIndex: "image_count",
      key: "image_count",
      width: 105,
      align: "center",
      render: (count) => `${count || 0} ảnh`,
    },
    {
      title: "Thao tác",
      key: "actions",
      width: 210,
      render: (_, record) => (
        <Space size="small">
          <Button
            icon={<EyeOutlined />}
            onClick={() => openDetailDrawer(record.room_id)}
          >
            Chi tiết & Ảnh
          </Button>
          <Button
            type="primary"
            icon={<EditOutlined />}
            onClick={() => openEditModal(record)}
          >
            Sửa
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <div className="admin-rooms-page">
      <div className="admin-rooms-header">
        <div>
          <Title level={3} className="admin-rooms-title">
            Quản lý phòng trọ
          </Title>
          <Text type="secondary">
            Quản lý thông tin, giá thuê, trạng thái và hình ảnh 12 phòng
            P101–P304.
          </Text>
        </div>

        <Button icon={<ReloadOutlined />} onClick={refreshRooms}>
          Tải lại
        </Button>
      </div>

      <Row gutter={[16, 16]}>
        <Col xs={12} sm={6}>
          <Card className="admin-stat-card">
            <Statistic title="Phòng đang hiển thị" value={stats.total} />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card className="admin-stat-card">
            <Statistic
              title="Còn trống"
              value={stats.available}
              styles={{ content: { color: "#15803d" } }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card className="admin-stat-card">
            <Statistic
              title="Đã thuê"
              value={stats.occupied}
              styles={{ content: { color: "#dc2626" } }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card className="admin-stat-card">
            <Statistic
              title="Đang bảo trì"
              value={stats.maintenance}
              styles={{ content: { color: "#d97706" } }}
            />
          </Card>
        </Col>
      </Row>

      <Card className="admin-rooms-card">
        <div className="admin-rooms-filters">
          <Select
            value={floorFilter}
            options={FLOOR_OPTIONS}
            onChange={setFloorFilter}
            className="admin-filter-select"
          />

          <Select
            value={statusFilter}
            options={STATUS_FILTER_OPTIONS}
            onChange={setStatusFilter}
            className="admin-filter-select"
          />

          <Input.Search
            allowClear
            placeholder="Tìm theo mã phòng (P101), loại phòng, mô tả..."
            value={searchInput}
            onChange={(e) => {
              const val = e.target.value;
              setSearchInput(val);
              if (val === "") {
                setSearchQuery("");
              }
            }}
            onSearch={(val) => setSearchQuery(val.trim())}
            enterButton={<SearchOutlined />}
            className="admin-filter-search"
          />
        </div>

        <Table
          rowKey="room_id"
          columns={columns}
          dataSource={rooms}
          loading={loading}
          pagination={false}
          scroll={{ x: 960 }}
        />
      </Card>

      {/* EDIT ROOM MODAL */}
      <Modal
        title={
          editingRoom
            ? `Cập nhật Phòng ${editingRoom.room_number} (Tầng ${editingRoom.floor})`
            : "Cập nhật phòng"
        }
        open={editModalOpen}
        onCancel={() => setEditModalOpen(false)}
        footer={null}
        destroyOnHidden
      >
        <Form form={editForm} layout="vertical" onFinish={handleSaveRoom}>
          <Form.Item
            label="Loại phòng"
            name="room_type_id"
            rules={[{ required: true, message: "Vui lòng chọn loại phòng" }]}
          >
            <Select
              options={roomTypes.map((type) => ({
                value: Number(type.type_id),
                label: `${type.type_name} (tối đa ${type.max_people} người)`,
              }))}
            />
          </Form.Item>

          <Row gutter={12}>
            <Col span={12}>
              <Form.Item
                label="Diện tích (m²)"
                name="area"
                rules={[{ required: true, message: "Vui lòng nhập diện tích" }]}
              >
                <InputNumber
                  min={1}
                  max={500}
                  step={0.5}
                  className="admin-full-width"
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                label="Giá thuê/tháng (VNĐ)"
                name="price"
                rules={[{ required: true, message: "Vui lòng nhập giá thuê" }]}
              >
                <InputNumber
                  min={100000}
                  step={100000}
                  formatter={(value) =>
                    `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ",")
                  }
                  parser={(value) => value?.replace(/,/g, "")}
                  className="admin-full-width"
                />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            label="Trạng thái phòng"
            name="status"
            rules={[{ required: true, message: "Vui lòng chọn trạng thái" }]}
          >
            <Select
              options={[
                { value: "available", label: "Còn trống (available)" },
                { value: "occupied", label: "Đã thuê (occupied)" },
                { value: "maintenance", label: "Đang bảo trì (maintenance)" },
              ]}
            />
          </Form.Item>

          <Form.Item label="Đường dẫn ảnh đại diện" name="image">
            <Input placeholder="/images/rooms/tang1/01-dai-dien.jpg" />
          </Form.Item>

          <Form.Item label="Mô tả phòng" name="description">
            <TextArea rows={4} placeholder="Nhập mô tả chi tiết phòng..." />
          </Form.Item>

          <div className="admin-modal-actions">
            <Button onClick={() => setEditModalOpen(false)}>Hủy</Button>
            <Button type="primary" htmlType="submit" loading={savingRoom}>
              Lưu thay đổi
            </Button>
          </div>
        </Form>
      </Modal>

      {/* ROOM DETAIL & IMAGES DRAWER */}
      <Drawer
        title={
          selectedRoomDetail
            ? `Chi tiết Phòng ${selectedRoomDetail.room_number}`
            : "Chi tiết phòng"
        }
        size="large"
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
      >
        {selectedRoomDetail && (
          <div className="admin-room-detail">
            <Descriptions bordered column={2} size="small">
              <Descriptions.Item label="Mã phòng">
                {selectedRoomDetail.room_number}
              </Descriptions.Item>
              <Descriptions.Item label="Tầng">
                Tầng {selectedRoomDetail.floor}
              </Descriptions.Item>
              <Descriptions.Item label="Loại phòng">
                {selectedRoomDetail.type_name}
              </Descriptions.Item>
              <Descriptions.Item label="Sức chứa">
                Tối đa {selectedRoomDetail.max_people} người
              </Descriptions.Item>
              <Descriptions.Item label="Diện tích">
                {selectedRoomDetail.area} m²
              </Descriptions.Item>
              <Descriptions.Item label="Giá thuê">
                {formatPrice(selectedRoomDetail.price)}/tháng
              </Descriptions.Item>
              <Descriptions.Item label="Trạng thái" span={2}>
                <Tag
                  color={
                    STATUS_CONFIG[selectedRoomDetail.status]?.color || "default"
                  }
                >
                  {STATUS_CONFIG[selectedRoomDetail.status]?.label ||
                    selectedRoomDetail.status}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label="Mô tả" span={2}>
                {selectedRoomDetail.description || "Chưa có mô tả"}
              </Descriptions.Item>
              {selectedRoomDetail.active_contract && (
                <Descriptions.Item label="Người thuê hiện tại" span={2}>
                  {selectedRoomDetail.active_contract.full_name} •{" "}
                  {selectedRoomDetail.active_contract.phone ||
                    selectedRoomDetail.active_contract.email}{" "}
                  (HĐ từ {selectedRoomDetail.active_contract.start_date} đến{" "}
                  {selectedRoomDetail.active_contract.end_date})
                </Descriptions.Item>
              )}
            </Descriptions>

            <Divider>Quản lý hình ảnh phòng</Divider>

            <Card size="small" className="admin-upload-card">
              <Form
                form={imageForm}
                layout="vertical"
                onFinish={handleAddImage}
                initialValues={{ set_as_cover: false }}
              >
                <Row gutter={12}>
                  <Col xs={24} sm={12}>
                    <Form.Item label="Tải file ảnh từ máy (JPG, PNG, WEBP)">
                      <Upload
                        beforeUpload={(file) => {
                          setSelectedFile(file);
                          return false;
                        }}
                        onRemove={() => setSelectedFile(null)}
                        fileList={selectedFile ? [selectedFile] : []}
                        maxCount={1}
                        accept="image/jpeg,image/png,image/webp"
                      >
                        <Button icon={<UploadOutlined />}>Chọn file ảnh</Button>
                      </Upload>
                    </Form.Item>
                  </Col>
                  <Col xs={24} sm={12}>
                    <Form.Item
                      label="Hoặc nhập đường dẫn ảnh"
                      name="image_url"
                    >
                      <Input placeholder="/images/rooms/tang1/02-phong-ngu.jpg" />
                    </Form.Item>
                  </Col>
                </Row>

                <Row gutter={12}>
                  <Col xs={24} sm={14}>
                    <Form.Item label="Chú thích ảnh" name="caption">
                      <Input placeholder="Ví dụ: Phòng ngủ, Ban công..." />
                    </Form.Item>
                  </Col>
                  <Col xs={24} sm={10}>
                    <Form.Item label="Thứ tự hiển thị" name="sort_order">
                      <InputNumber
                        min={1}
                        placeholder="Tự động"
                        className="admin-full-width"
                      />
                    </Form.Item>
                  </Col>
                </Row>

                <div className="admin-upload-footer">
                  <Form.Item
                    name="set_as_cover"
                    valuePropName="checked"
                    className="admin-no-margin"
                  >
                    <Checkbox>Đặt làm ảnh đại diện phòng</Checkbox>
                  </Form.Item>

                  <Button
                    type="primary"
                    htmlType="submit"
                    icon={<PlusOutlined />}
                    loading={uploadingImage}
                  >
                    Thêm ảnh
                  </Button>
                </div>
              </Form>
            </Card>

            {detailLoading ? (
              <div className="admin-gallery-empty">Đang tải ảnh...</div>
            ) : !selectedRoomDetail.images?.length ? (
              <Empty
                description="Phòng này chưa có ảnh trong thư viện"
                className="admin-gallery-empty"
              />
            ) : (
              <Image.PreviewGroup>
                <Row gutter={[12, 12]} className="admin-gallery-grid">
                  {selectedRoomDetail.images.map((img) => {
                    const isCover =
                      selectedRoomDetail.image === img.image_url;

                    return (
                      <Col xs={24} sm={12} key={img.image_id}>
                        <Card
                          size="small"
                          className="admin-gallery-item"
                          cover={
                            <Image
                              src={img.image_url}
                              alt={img.caption || "Ảnh phòng"}
                              height={150}
                              className="admin-gallery-img"
                            />
                          }
                          actions={[
                            isCover ? (
                              <Text type="warning" key="cover">
                                <StarFilled /> Ảnh đại diện
                              </Text>
                            ) : (
                              <Button
                                type="link"
                                size="small"
                                icon={<StarOutlined />}
                                onClick={() => handleSetCover(img.image_id)}
                                key="set-cover"
                              >
                                Đặt đại diện
                              </Button>
                            ),
                            <Popconfirm
                              key="delete"
                              title="Xóa ảnh này khỏi phòng?"
                              okText="Xóa"
                              cancelText="Hủy"
                              onConfirm={() => handleDeleteImage(img.image_id)}
                            >
                              <Button
                                type="link"
                                danger
                                size="small"
                                icon={<DeleteOutlined />}
                              >
                                Xóa
                              </Button>
                            </Popconfirm>,
                          ]}
                        >
                          <div className="admin-gallery-meta">
                            <Tag>#{img.sort_order}</Tag>
                            <Text ellipsis>
                              {img.caption || "Không có chú thích"}
                            </Text>
                          </div>
                        </Card>
                      </Col>
                    );
                  })}
                </Row>
              </Image.PreviewGroup>
            )}
          </div>
        )}
      </Drawer>
    </div>
  );
}

export default AdminRooms;
