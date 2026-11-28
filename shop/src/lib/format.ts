export function formatMnt(value: number): string {
  return `${Math.round(value).toLocaleString('en-US')}₮`
}
