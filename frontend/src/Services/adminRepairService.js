import request from "../utils/request";

export const getAdminRepairs = async (params = {}) => {
  const response = await request.get("/admin/repairs/list.php", {
    params,
    withCredentials: true,
  });

  return response.data;
};

export const updateAdminRepair = async (formData) => {
  const response = await request.post("/admin/repairs/update.php", formData, {
    withCredentials: true,
  });

  return response.data;
};
