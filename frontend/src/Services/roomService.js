
import request from "../utils/request";

export const getListRoom = async () => {
  const response = await request.get("/rooms/list.php");
  return response.data;
};

export const getDetailRoom = async (id) => {
  const response = await request.get("/rooms/detail.php", {
    params: { id },
  });

  return response.data;
};
