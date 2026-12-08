import request from "../utils/request";

export const getAdminPasswordResets = async (params = {}) => {
  const response = await request.get("/admin/password_resets/list.php", {
    params,
    withCredentials: true,
  });

  return response.data;
};

export const processAdminPasswordReset = async (resetId, action) => {
  const response = await request.post(
    "/admin/password_resets/process.php",
    { reset_id: resetId, action },
    {
      withCredentials: true,
    }
  );

  return response.data;
};
