export function buildPublicConfig(env = {}) {
  return {
    dropboxAppKey: env.DROPBOX_APP_KEY || '',
    dropboxAppKeyFull: env.DROPBOX_APP_KEY_FULL || '',
    githubClientId: env.GITHUB_CLIENT_ID || '',
    googleClientId: env.GOOGLE_CLIENT_ID || '',
    googleApiKey: env.GOOGLE_API_KEY || '',
    wordpressClientId: env.WORDPRESS_CLIENT_ID || '',
  };
}
