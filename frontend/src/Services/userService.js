
import request from "../utils/request";

export const loginTenant = async (data) => {
  const response = await request.post(
    "/auth/login.php",
    data,
    {
      withCredentials: true,
    }
  );

  return response.data;
};

export const getCurrentTenant = async () => {
  const response = await request.get(
    "/auth/me.php",
    {
      withCredentials: true,
    }
  );

  return response.data;
};

export const logoutTenant = async () => {
  const response = await request.post(
    "/auth/logout.php",
    {},
    {
      withCredentials: true,
    }
  );

  return response.data;
};
