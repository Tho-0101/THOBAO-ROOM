
import request from "../utils/request";

/* GET MY CONTRACT */

export const getMyContract = async () => {
  const response = await request.get(
    "/contracts/my_contract.php",
    {
      withCredentials: true,
    }
  );

  return response.data;
};
