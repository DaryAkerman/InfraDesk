import { Configuration, LogLevel } from '@azure/msal-browser';

export const msalConfig: Configuration = {
  auth: {
    clientId: import.meta.env.VITE_AZURE_CLIENT_ID,
    authority: `https://login.microsoftonline.com/${import.meta.env.VITE_AZURE_TENANT_ID}`,
    redirectUri: window.location.origin,
    postLogoutRedirectUri: window.location.origin,
  },
  cache: {
    cacheLocation: 'sessionStorage',
    storeAuthStateInCookie: false,
  },
  system: {
    loggerOptions: {
      loggerCallback: (level, message, containsPii) => {
        if (containsPii) return;
        if (level === LogLevel.Error) console.error('[MSAL]', message);
        if (level === LogLevel.Warning) console.warn('[MSAL]', message);
      },
      logLevel: LogLevel.Warning,
    },
  },
};

// When VITE_API_SCOPE is set (production) use the custom API scope.
// When empty/unset (local dev with SKIP_AUTH) use standard Graph scope —
// requires no "Expose an API" configuration on the App Registration.
const apiScope = import.meta.env.VITE_API_SCOPE || '';

export const loginRequest = {
  scopes: apiScope
    ? ['openid', 'profile', 'email', apiScope]
    : ['openid', 'profile', 'email', 'User.Read'],
};

export const tokenRequest = {
  scopes: apiScope ? [apiScope] : ['User.Read'],
};
