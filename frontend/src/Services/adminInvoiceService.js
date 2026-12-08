import request from "../utils/request";

export const getAdminInvoices = async (params = {}) => {
  const response = await request.get("/admin/invoices/list.php", {
    params,
    withCredentials: true,
  });

  return response.data;
};

export const createAdminInvoice = async (data) => {
  const response = await request.post("/admin/invoices/create.php", data, {
    withCredentials: true,
  });

  return response.data;
};

export const markAdminInvoicePaid = async (invoiceId) => {
  const response = await request.post(
    "/admin/invoices/mark_paid.php",
    { invoice_id: invoiceId },
    {
      withCredentials: true,
    }
  );

  return response.data;
};
