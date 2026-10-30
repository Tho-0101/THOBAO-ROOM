
import request from "../utils/request";

export const createRentalRequest = async (data) => {
  const response = await request.post(
    "/rental_requests/create.php",
    data
  );

  return response.data;
};

export const getRentalRequestStatus = async (lookupCode) => {
  const response = await request.post(
    "/rental_requests/status.php",
    {
      lookup_code: lookupCode,
    }
  );

  return response.data;
};
