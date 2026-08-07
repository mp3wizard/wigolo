/** Build a credential-bearing URL without storing credentials in source text. */
export function inlineCredentialUrl(
  baseUrl: string,
  username = 'fixture-user',
  password = 'fixture-pass',
): string {
  const url = new URL(baseUrl);
  url.username = username;
  url.password = password;
  return url.toString();
}
