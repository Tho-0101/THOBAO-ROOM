import request from "../utils/request";

export const getAdminNotifications = async (params = {}) => {
  const response = await request.get("/admin/notifications/list.php", {
    params,
    withCredentials: true,
  });

  return response.data;
};

export const sendAdminNotification = async (data) => {
  const response = await request.post("/admin/notifications/send.php", data, {
    withCredentials: true,
  });

  return response.data;
};
