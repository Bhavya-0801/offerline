/** Returns a human message if the password is too weak, or '' if it's acceptable. */
export function passwordProblem(pw: string): string {
  if (pw.length < 10) return 'Use at least 10 characters.';
  if (!/[a-z]/i.test(pw) || !/\d/.test(pw)) return 'Use both letters and numbers.';
  if (/^(.)\1+$/.test(pw) || /password|qwerty|12345678/i.test(pw)) return 'That password is too easy to guess.';
  return '';
}
