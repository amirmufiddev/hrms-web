export function redirectToUrl(url: string) {
  if (typeof window !== 'undefined') {
    window.location.href = url;
  }
}