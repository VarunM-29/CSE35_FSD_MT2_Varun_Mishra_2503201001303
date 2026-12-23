const inrWholeFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

const inrDecimalFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatPrice(amount) {
  const value = Number(amount || 0);
  return Number.isInteger(value)
    ? inrWholeFormatter.format(value)
    : inrDecimalFormatter.format(value);
}

export function formatDate(isoString) {
  if (!isoString) return "";
  try {
    return new Intl.DateTimeFormat(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(isoString));
  } catch {
    return isoString;
  }
}

export function getOriginalPrice(price, discountPercentage) {
  const discount = Number(discountPercentage || 0);
  const current = Number(price || 0);
  if (discount <= 0 || discount >= 100) return null;
  return Math.round(current / (1 - discount / 100));
}
