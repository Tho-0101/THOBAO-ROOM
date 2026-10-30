
import request from "../utils/request";

/* GET PROFILE */

export const getMyProfile = async () => {
  const response = await request.get(
    "/profile/get.php",
    {
      withCredentials: true,
    }
  );

  return response.data;
};

/* UPDATE PROFILE */

export const updateMyProfile = async (
  data,
  csrfToken
) => {
  const response = await request.post(
    "/profile/update.php",
    data,
    {
      withCredentials: true,
      headers: {
        "X-CSRF-Token": csrfToken,
      },
    }
  );

  return response.data;
};

/* CHANGE PASSWORD */

export const changeMyPassword = async (
  data,
  csrfToken
) => {
  const response = await request.post(
    "/profile/change_password.php",
    data,
    {
      withCredentials: true,
      headers: {
        "X-CSRF-Token": csrfToken,
      },
    }
  );

  return response.data;
};
