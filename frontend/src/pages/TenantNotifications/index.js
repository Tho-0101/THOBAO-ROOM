
import React, {
  useCallback,
  useEffect,
  useState,
} from "react";

import {
  Badge,
  Button,
  Card,
  Empty,
  Segmented,
  Spin,
  Tag,
  Typography,
  message,
} from "antd";

import {
  BellOutlined,
  CheckOutlined,
  ReloadOutlined,
  ArrowRightOutlined,
} from "@ant-design/icons";

import { useNavigate } from "react-router-dom";

import {
  getMyNotifications,
  markNotificationRead,
  markAllNotificationsRead,
} from "../../Services/notificationService";

import "./index.css";

const { Title, Paragraph } = Typography;

/* FORMAT DATE */

const formatDateTime = (value) => {
  if (!value) {
    return "Chưa cập nhật";
  }

  const [date, time = ""] = String(value).split(" ");
  const parts = date.split("-");

  if (parts.length !== 3) {
    return String(value);
  }

  const [year, month, day] = parts;

  return `${day}/${month}/${year} ${time.slice(0, 5)}`.trim();
};

/* NOTIFICATION PAGE */

function TenantNotifications() {
  const navigate = useNavigate();

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [csrfToken, setCsrfToken] = useState("");

  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [markingAll, setMarkingAll] = useState(false);
  const [error, setError] = useState("");

  /* LOAD NOTIFICATIONS */

  const loadNotifications = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const result = await getMyNotifications();

      if (result.success) {
        setNotifications(
          Array.isArray(result.data?.notifications)
            ? result.data.notifications
            : []
        );

        setUnreadCount(
          Number(result.data?.unread_count || 0)
        );

        setCsrfToken(result.csrf_token || "");
      } else {
        setError(
          result.message || "Không thể tải thông báo"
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
    loadNotifications();
  }, [loadNotifications]);

  /* MARK ONE READ */

  const handleMarkRead = async (notiId) => {
    const notification = notifications.find(
      (item) => item.noti_id === notiId
    );

    if (!notification || notification.is_read === 1) {
      return true;
    }

    if (!csrfToken) {
      message.error("Vui lòng tải lại danh sách thông báo");
      return false;
    }

    try {
      setBusyId(notiId);

      const result = await markNotificationRead(
        notiId,
        csrfToken
      );

      if (!result.success) {
        throw new Error(
          result.message || "Không thể cập nhật"
        );
      }

      setNotifications((prev) =>
        prev.map((item) =>
          item.noti_id === notiId
            ? { ...item, is_read: 1 }
            : item
        )
      );

      setUnreadCount((prev) =>
        Math.max(0, prev - 1)
      );

      return true;
    } catch (err) {
      message.error(
        err.response?.data?.message ||
          err.message ||
          "Không thể đánh dấu đã đọc"
      );

      return false;
    } finally {
      setBusyId(null);
    }
  };

  /* MARK ALL READ */

  const handleMarkAll = async () => {
    if (!csrfToken || unreadCount === 0) {
      return;
    }

    try {
      setMarkingAll(true);

      const result = await markAllNotificationsRead(
        csrfToken
      );

      if (!result.success) {
        throw new Error("Không thể cập nhật thông báo");
      }

      setNotifications((prev) =>
        prev.map((item) => ({
          ...item,
          is_read: 1,
        }))
      );

      setUnreadCount(0);

      message.success("Đã đánh dấu tất cả đã đọc");
    } catch (err) {
      message.error(
        err.response?.data?.message ||
          "Không thể cập nhật thông báo"
      );
    } finally {
      setMarkingAll(false);
    }
  };

  /* OPEN RELATED PAGE */

  const handleOpen = async (item) => {
    if (item.is_read !== 1) {
      const success = await handleMarkRead(
        item.noti_id
      );

      if (!success) {
        return;
      }
    }

    if (item.target_path) {
      navigate(item.target_path);
    }
  };

  /* FILTER */

  const visibleNotifications = notifications.filter(
    (item) => {
      if (filter === "unread") {
        return item.is_read === 0;
      }

      if (filter === "read") {
        return item.is_read === 1;
      }

      return true;
    }
  );

  /* PAGE */

  return (
    <div className="tenant-notifications-page">
      <div className="tenant-notifications-heading">
        <div>
          <Title level={2}>
            <BellOutlined /> Thông báo của tôi
          </Title>

          <Paragraph>
            Theo dõi hóa đơn, yêu cầu sửa chữa và
            những thông tin mới từ ban quản lý
            THOBAO ROOM.
          </Paragraph>
        </div>

        <Badge
          count={unreadCount}
          overflowCount={99}
        >
          <div className="tenant-notification-bell">
            <BellOutlined />
          </div>
        </Badge>
      </div>

      {/* TOOLBAR */}

      <Card className="tenant-notification-toolbar">
        <div className="tenant-notification-toolbar-inner">
          <Segmented
            value={filter}
            onChange={setFilter}
            options={[
              {
                label: "Tất cả",
                value: "all",
              },
              {
                label: "Chưa đọc",
                value: "unread",
              },
              {
                label: "Đã đọc",
                value: "read",
              },
            ]}
          />

          <div className="tenant-notification-actions">
            <Button
              icon={<ReloadOutlined />}
              loading={loading}
              onClick={loadNotifications}
            >
              Làm mới
            </Button>

            <Button
              icon={<CheckOutlined />}
              loading={markingAll}
              disabled={
                unreadCount === 0 ||
                loading ||
                busyId !== null
              }
              onClick={handleMarkAll}
            >
              Đánh dấu tất cả đã đọc
            </Button>
          </div>
        </div>
      </Card>

      {/* ERROR */}

      {error && (
        <Card className="tenant-notification-empty">
          <Paragraph type="danger">
            {error}
          </Paragraph>

          <Button onClick={loadNotifications}>
            Thử lại
          </Button>
        </Card>
      )}

      {/* LOADING */}

      {loading && (
        <div className="tenant-notification-loading">
          <Spin size="large" />
        </div>
      )}

      {/* EMPTY */}

      {!loading &&
        !error &&
        visibleNotifications.length === 0 && (
          <Card className="tenant-notification-empty">
            <Empty
              description={
                filter === "unread"
                  ? "Bạn không có thông báo chưa đọc"
                  : filter === "read"
                    ? "Bạn chưa có thông báo đã đọc"
                    : "Bạn chưa có thông báo nào"
              }
            />
          </Card>
        )}

      {/* NOTIFICATION LIST */}

      {!loading &&
        !error &&
        visibleNotifications.length > 0 && (
          <div className="tenant-notification-list">
            {visibleNotifications.map((item) => {
              const isUnread = item.is_read === 0;

              return (
                <Card
                  key={item.noti_id}
                  className={
                    isUnread
                      ? "tenant-notification-item unread"
                      : "tenant-notification-item"
                  }
                >
                  <div className="tenant-notification-item-top">
                    <div className="tenant-notification-item-title">
                      <span className="tenant-notification-icon">
                        <BellOutlined />
                      </span>

                      <div>
                        <h3>{item.title}</h3>

                        <span className="tenant-notification-date">
                          {formatDateTime(
                            item.created_at
                          )}
                        </span>
                      </div>
                    </div>

                    {isUnread ? (
                      <Tag color="blue">
                        Chưa đọc
                      </Tag>
                    ) : (
                      <Tag color="default">
                        Đã đọc
                      </Tag>
                    )}
                  </div>

                  <p className="tenant-notification-content">
                    {item.content}
                  </p>

                  <div className="tenant-notification-item-actions">
                    {isUnread && (
                      <Button
                        size="small"
                        loading={busyId === item.noti_id}
                        disabled={markingAll}
                        onClick={() =>
                          handleMarkRead(item.noti_id)
                        }
                      >
                        Đánh dấu đã đọc
                      </Button>
                    )}

                    {item.target_path && 
                         item.target_path !== "/tenant/notifications" && (
                      <Button
                        type="link"
                        size="small"
                        icon={<ArrowRightOutlined />}
                        iconPlacement="end"
                        loading={busyId === item.noti_id}
                        disabled={markingAll}
                        onClick={() =>
                          handleOpen(item)
                        }
                        className="tenant-notification-open"
                      >
                        Xem chi tiết
                      </Button>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        )}
    </div>
  );
}

export default TenantNotifications;
