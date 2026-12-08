import request from "../utils/request";

export const getAdminTenants = async (params = {}) => {
  const response = await request.get("/admin/tenants/list.php", {
    params,
    withCredentials: true,
  });

  return response.data;
};

export const createAdminTenant = async (data) => {
  const response = await request.post("/admin/tenants/create.php", data, {
    withCredentials: true,
  });

  return response.data;
};

export const updateAdminTenant = async (data) => {
  const response = await request.post("/admin/tenants/update.php", data, {
    withCredentials: true,
  });

  return response.data;
};

export const toggleAdminTenantStatus = async (tenantId, status) => {
  const response = await request.post(
    "/admin/tenants/toggle_status.php",
    { tenant_id: tenantId, status },
    {
      withCredentials: true,
    }
  );

  return response.data;
};
