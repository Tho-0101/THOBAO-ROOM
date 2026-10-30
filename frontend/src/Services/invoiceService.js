
import request from "../utils/request";

/* GET MY INVOICES */

export const getMyInvoices = async () => {
  const response = await request.get(
    "/invoices/my_invoices.php",
    {
      withCredentials: true,
    }
  );

  return response.data;
};
