
import request from "../utils/request";

/* GET MY NOTIFICATIONS */

export const getMyNotifications = async () => {
  const response = await request.get(
    "/notifications/list.php",
    {
      withCredentials: true,
    }
  );

  return response.data;
};

/* MARK ONE AS READ */

export const markNotificationRead = async (
  notiId,
  csrfToken
) => {
  const response = await request.post(
    "/notifications/mark_read.php",
    {
      noti_id: notiId,
    },
    {
      withCredentials: true,
      headers: {
        "X-CSRF-Token": csrfToken,
      },
    }
  );

  return response.data;
};

/* MARK ALL AS READ */

export const markAllNotificationsRead = async (
  csrfToken
) => {
  const response = await request.post(
    "/notifications/mark_read.php",
    {
      mark_all: true,
    },
    {
      withCredentials: true,
      headers: {
        "X-CSRF-Token": csrfToken,
      },
    }
  );

  return response.data;
};
