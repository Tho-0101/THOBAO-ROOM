
import request from "../utils/request";

/* GET MY REPAIR REQUESTS */

export const getMyRepairRequests = async () => {
  const response = await request.get(
    "/repair_requests/list.php",
    {
      withCredentials: true,
    }
  );

  return response.data;
};

/* CREATE REPAIR REQUEST */
export const createRepairRequest = async (
  data,
  csrfToken
) => {
  const formData = new FormData();

  formData.append("category", data.category);
  formData.append("title", data.title);
  formData.append("description", data.description);

  if (data.image) {
    formData.append("image", data.image);
  }

  const response = await request.post(
    "/repair_requests/create.php",
    formData,
    {
      withCredentials: true,
      headers: {
        "X-CSRF-Token": csrfToken,
      },
    }
  );

  return response.data;
};