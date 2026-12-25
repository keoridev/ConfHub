/** plural(3, "доклад", "доклада", "докладов") → "3 доклада" */
export function plural(n: number, one: string, few: string, many: string): string {
  const [d, h] = [n % 10, n % 100];
  const word = d === 1 && h !== 11 ? one : d >= 2 && d <= 4 && (h < 12 || h > 14) ? few : many;
  return `${n} ${word}`;
}
export const talksCount = (n: number) => plural(n, "доклад", "доклада", "докладов");
