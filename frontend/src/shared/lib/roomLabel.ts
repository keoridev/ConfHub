/** "101" becomes "Ауд. 101"; names that already say what they are stay as they are */
export function roomLabel(name: string): string {
  return /^\d/.test(name.trim()) ? `Ауд. ${name.trim()}` : name.trim();
}
