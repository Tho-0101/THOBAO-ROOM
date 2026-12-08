import request from "../utils/request";

export const getAdminRooms = async (params = {}) => {
  const response = await request.get("/admin/rooms/list.php", {
    params,
    withCredentials: true,
  });

  return response.data;
};

export const getAdminRoomDetail = async (roomId) => {
  const response = await request.get("/admin/rooms/detail.php", {
    params: { id: roomId },
    withCredentials: true,
  });

  return response.data;
};

export const updateAdminRoom = async (data) => {
  const response = await request.post("/admin/rooms/update.php", data, {
    withCredentials: true,
  });

  return response.data;
};

export const uploadAdminRoomImage = async (payload) => {
  const response = await request.post("/admin/rooms/upload_image.php", payload, {
    withCredentials: true,
  });

  return response.data;
};

export const updateAdminRoomImage = async (data) => {
  const response = await request.post("/admin/rooms/update_image.php", data, {
    withCredentials: true,
  });

  return response.data;
};

export const deleteAdminRoomImage = async (imageId) => {
  const response = await request.post(
    "/admin/rooms/delete_image.php",
    { image_id: imageId },
    {
      withCredentials: true,
    }
  );

  return response.data;
};
