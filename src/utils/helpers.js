/**
 * Format currency amount
 */
export const formatCurrency = (amount, currency = 'USD') =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(amount);

/**
 * Generate a random string for references
 */
export const generateRef = (length = 8) =>
  Math.random().toString(36).substring(2, 2 + length).toUpperCase();

/**
 * Sleep for a given number of milliseconds
 */
export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Chunk an array into smaller arrays
 */
export const chunk = (arr, size) =>
  Array.from({ length: Math.ceil(arr.length / size) }, (_, i) =>
    arr.slice(i * size, i * size + size)
  );
