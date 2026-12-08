import request from "../utils/request";

export const getAdminDashboardStats = async () => {
  const response = await request.get("/admin/dashboard/stats.php", {
    withCredentials: true,
  });

  return response.data;
};
