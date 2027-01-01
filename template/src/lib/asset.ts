/** URL of a file in template/public (the local film server serves it). */
export const staticFile = (p: string) => `/public/${p.split("/").map(encodeURIComponent).join("/")}`;
