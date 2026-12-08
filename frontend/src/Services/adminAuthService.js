import request from "../utils/request";

export const loginAdmin = async (data) => {
  const response = await request.post(
    "/admin/auth/login.php",
    data,
    {
      withCredentials: true,
    }
  );

  return response.data;
};

export const getCurrentAdmin = async () => {
  const response = await request.get(
    "/admin/auth/me.php",
    {
      withCredentials: true,
    }
  );

  return response.data;
};

export const logoutAdmin = async () => {
  const response = await request.post(
    "/admin/auth/logout.php",
    {},
    {
      withCredentials: true,
    }
  );

  return response.data;
};
