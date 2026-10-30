
import request from "../utils/request";

/* GET RESET TOKEN */

export const getPasswordResetToken = async () => {
  const response = await request.get(
    "/password_resets/token.php",
    {
      withCredentials: true,
    }
  );

  return response.data;
};

/* SEND RESET REQUEST */

export const sendPasswordResetRequest = async (
  data,
  csrfToken
) => {
  const response = await request.post(
    "/password_resets/create.php",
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
