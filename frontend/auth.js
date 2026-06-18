// === Cognito Authentication Module ===

// Configuration constants (fill after deploy)
const COGNITO_REGION = "us-east-1";
const COGNITO_USER_POOL_ID = "us-east-1_GpFnAaZPE";
const COGNITO_APP_CLIENT_ID = "4boqppjs1ehbqthfnhaepqave0";
const COGNITO_ENDPOINT = `https://cognito-idp.${COGNITO_REGION}.amazonaws.com/`;

// Token storage keys
const TOKEN_KEYS = {
  ACCESS_TOKEN: "cognito_access_token",
  REFRESH_TOKEN: "cognito_refresh_token",
  ID_TOKEN: "cognito_id_token",
  TOKEN_EXPIRY: "cognito_token_expiry",
};

/**
 * Authenticate user with Cognito using USER_PASSWORD_AUTH flow.
 * On success, stores tokens in sessionStorage and redirects to index.html.
 * On error, throws a user-friendly error message in Portuguese.
 */
async function login(username, password) {
  if (!username || !username.trim()) {
    throw new Error("Informe o usuário.");
  }
  if (!password || !password.trim()) {
    throw new Error("Informe a senha.");
  }

  const body = {
    AuthFlow: "USER_PASSWORD_AUTH",
    ClientId: COGNITO_APP_CLIENT_ID,
    AuthParameters: {
      USERNAME: username,
      PASSWORD: password,
    },
  };

  let response;
  try {
    response = await fetch(COGNITO_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-amz-json-1.1",
        "X-Amz-Target": "AWSCognitoIdentityProviderService.InitiateAuth",
      },
      body: JSON.stringify(body),
    });
  } catch (_) {
    throw new Error("Erro ao realizar login. Tente novamente.");
  }

  const data = await response.json();

  if (!response.ok) {
    const errorType = data.__type || "";
    if (errorType.includes("NotAuthorizedException")) {
      throw new Error("Usuário ou senha inválidos");
    }
    if (errorType.includes("UserLambdaValidationException")) {
      throw new Error("Usuário não autorizado");
    }
    throw new Error("Erro ao realizar login. Tente novamente.");
  }

  const result = data.AuthenticationResult;
  sessionStorage.setItem(TOKEN_KEYS.ACCESS_TOKEN, result.AccessToken);
  sessionStorage.setItem(TOKEN_KEYS.REFRESH_TOKEN, result.RefreshToken);
  sessionStorage.setItem(TOKEN_KEYS.ID_TOKEN, result.IdToken);
  sessionStorage.setItem(
    TOKEN_KEYS.TOKEN_EXPIRY,
    String(Date.now() + result.ExpiresIn * 1000)
  );

  window.location.href = "index.html";
}

/**
 * Clear all authentication tokens and redirect to login page.
 * Optionally pass a message to display on the login page.
 */
function logout(message) {
  sessionStorage.removeItem(TOKEN_KEYS.ACCESS_TOKEN);
  sessionStorage.removeItem(TOKEN_KEYS.REFRESH_TOKEN);
  sessionStorage.removeItem(TOKEN_KEYS.ID_TOKEN);
  sessionStorage.removeItem(TOKEN_KEYS.TOKEN_EXPIRY);

  const url = message
    ? "login.html?message=" + encodeURIComponent(message)
    : "login.html";
  window.location.href = url;
}

/**
 * Returns the current access token from sessionStorage, or null.
 */
function getAccessToken() {
  return sessionStorage.getItem(TOKEN_KEYS.ACCESS_TOKEN) || null;
}

/**
 * Returns true if a valid, non-expired access token exists in sessionStorage.
 */
function isAuthenticated() {
  const token = sessionStorage.getItem(TOKEN_KEYS.ACCESS_TOKEN);
  const expiry = sessionStorage.getItem(TOKEN_KEYS.TOKEN_EXPIRY);
  if (!token || !expiry) return false;
  return Number(expiry) > Date.now();
}

/**
 * Refresh the access token if it is within 5 minutes of expiry.
 * On failure, clears tokens and redirects to login.
 */
async function refreshTokenIfNeeded() {
  const expiry = sessionStorage.getItem(TOKEN_KEYS.TOKEN_EXPIRY);
  if (!expiry) return;

  const remaining = Number(expiry) - Date.now();
  if (remaining > 300000) return; // More than 5 minutes left

  const refreshToken = sessionStorage.getItem(TOKEN_KEYS.REFRESH_TOKEN);
  if (!refreshToken) {
    logout();
    return;
  }

  const body = {
    AuthFlow: "REFRESH_TOKEN_AUTH",
    ClientId: COGNITO_APP_CLIENT_ID,
    AuthParameters: {
      REFRESH_TOKEN: refreshToken,
    },
  };

  try {
    const response = await fetch(COGNITO_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-amz-json-1.1",
        "X-Amz-Target": "AWSCognitoIdentityProviderService.InitiateAuth",
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      logout();
      return;
    }

    const data = await response.json();
    const result = data.AuthenticationResult;
    sessionStorage.setItem(TOKEN_KEYS.ACCESS_TOKEN, result.AccessToken);
    sessionStorage.setItem(
      TOKEN_KEYS.TOKEN_EXPIRY,
      String(Date.now() + result.ExpiresIn * 1000)
    );
  } catch (_) {
    logout();
  }
}

/**
 * Returns an object with the Authorization header for API requests.
 */
function getAuthHeaders() {
  return { Authorization: "Bearer " + getAccessToken() };
}
