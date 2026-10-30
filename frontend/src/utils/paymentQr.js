export const PAYMENT_BANK_CODE = "VCB";
export const PAYMENT_ACCOUNT_NO = "9333553254";
export const PAYMENT_ACCOUNT_NAME = "TO DAI THO";

export function formatBillingMonth(value) {
  if (!value) return "";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = date.getFullYear();

  return `${month}-${year}`;
}

export function buildTransferContent(roomNumber, billingMonth) {
  const monthText = formatBillingMonth(billingMonth);

  if (!roomNumber || !monthText) return "";

  return `${roomNumber} T${monthText}`;
}

export function buildVietQrUrl({
  amount,
  roomNumber,
  billingMonth,
}) {
  const transferContent = buildTransferContent(
    roomNumber,
    billingMonth
  );
   const paymentAmount = Number(amount);

  if (
    !PAYMENT_BANK_CODE ||
    !PAYMENT_ACCOUNT_NO ||
    !PAYMENT_ACCOUNT_NAME ||
    !transferContent ||
    !Number.isSafeInteger(paymentAmount) ||
    paymentAmount <= 0
  ) {
    return "";
  }

  const baseUrl = `https://img.vietqr.io/image/${PAYMENT_BANK_CODE}-${PAYMENT_ACCOUNT_NO}-compact2.png`;

  const params = new URLSearchParams({
    amount: String(amount || 0),
    addInfo: transferContent,
    accountName: PAYMENT_ACCOUNT_NAME,
  });

  return `${baseUrl}?${params.toString()}`;
}