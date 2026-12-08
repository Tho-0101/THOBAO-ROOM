import request from "../utils/request";

export const getAdminContracts = async (params = {}) => {
  const response = await request.get("/admin/contracts/list.php", {
    params,
    withCredentials: true,
  });

  return response.data;
};

export const createAdminContract = async (data) => {
  const response = await request.post("/admin/contracts/create.php", data, {
    withCredentials: true,
  });

  return response.data;
};

export const updateAdminContractStatus = async (data) => {
  const response = await request.post(
    "/admin/contracts/update_status.php",
    data,
    {
      withCredentials: true,
    }
  );

  return response.data;
};
