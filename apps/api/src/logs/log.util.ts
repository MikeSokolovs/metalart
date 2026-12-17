/** Logs must help to follow an order without holding anyone's personal data. */

const EMAIL = /[A-Za-z0-9._%+-]+@([A-Za-z0-9.-]+)/g;
/** Order ids open the customer's order page, so only their end is written down. */
const ORDER_ID = /\bc[a-z0-9]{18,}([a-z0-9]{6})\b/g;

export const maskLog = (s: string) =>
  s
    .replace(/[\r\n\t]+/g, ' ')
    .replace(EMAIL, '***@$1')
    .replace(ORDER_ID, '…$1');
