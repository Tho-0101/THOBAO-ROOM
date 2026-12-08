import request from "../utils/request";

export const getAdminRentalRequests = async (params = {}) => {
  const response = await request.get("/admin/rental_requests/list.php", {
    params,
    withCredentials: true,
  });

  return response.data;
};

export const updateAdminRentalRequestStatus = async (data) => {
  const response = await request.post(
    "/admin/rental_requests/update_status.php",
    data,
    {
      withCredentials: true,
    }
  );

  return response.data;
};
