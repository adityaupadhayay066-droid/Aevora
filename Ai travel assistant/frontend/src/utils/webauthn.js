/**
 * Native browser WebAuthn base64url <-> ArrayBuffer helpers
 * compatible with @simplewebauthn/server payloads.
 */
export function base64UrlToUint8Array(base64url) {
  if (!base64url) return new Uint8Array(0);
  const pad = '='.repeat((4 - (base64url.length % 4)) % 4);
  const base64 = (base64url + pad).replace(/-/g, '+').replace(/_/g, '/');
  const raw = window.atob(base64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) {
    out[i] = raw.charCodeAt(i);
  }
  return out;
}

export function arrayBufferToBase64Url(buffer) {
  if (!buffer) return '';
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function startPasskeyRegistration(options) {
  if (!window.PublicKeyCredential || !navigator.credentials?.create) {
    throw new Error('Passkeys are not supported in this browser or context.');
  }
  const publicKey = {
    ...options,
    challenge: base64UrlToUint8Array(options.challenge),
    user: {
      ...options.user,
      id:
        typeof options.user?.id === 'string'
          ? base64UrlToUint8Array(options.user.id)
          : new TextEncoder().encode(String(options.user?.id || 'user')),
    },
    excludeCredentials: (options.excludeCredentials || []).map((cred) => ({
      ...cred,
      type: cred.type || 'public-key',
      id: typeof cred.id === 'string' ? base64UrlToUint8Array(cred.id) : cred.id,
    })),
  };

  const credential = await navigator.credentials.create({ publicKey });
  if (!credential) {
    throw new Error('Passkey registration was cancelled.');
  }

  const responseObj = credential.response;
  return {
    id: credential.id,
    rawId: arrayBufferToBase64Url(credential.rawId),
    type: credential.type,
    authenticatorAttachment: credential.authenticatorAttachment || undefined,
    clientExtensionResults: credential.getClientExtensionResults?.() || {},
    response: {
      clientDataJSON: arrayBufferToBase64Url(responseObj.clientDataJSON),
      attestationObject: arrayBufferToBase64Url(responseObj.attestationObject),
      transports: responseObj.getTransports ? responseObj.getTransports() : undefined,
    },
  };
}

export async function startPasskeyAuthentication(options) {
  if (!window.PublicKeyCredential || !navigator.credentials?.get) {
    throw new Error('Passkeys are not supported in this browser or context.');
  }
  const publicKey = {
    ...options,
    challenge: base64UrlToUint8Array(options.challenge),
    allowCredentials: (options.allowCredentials || []).map((cred) => ({
      ...cred,
      type: cred.type || 'public-key',
      id: typeof cred.id === 'string' ? base64UrlToUint8Array(cred.id) : cred.id,
    })),
  };

  const assertion = await navigator.credentials.get({ publicKey });
  if (!assertion) {
    throw new Error('Passkey sign-in was cancelled.');
  }

  const responseObj = assertion.response;
  return {
    id: assertion.id,
    rawId: arrayBufferToBase64Url(assertion.rawId),
    type: assertion.type,
    authenticatorAttachment: assertion.authenticatorAttachment || undefined,
    clientExtensionResults: assertion.getClientExtensionResults?.() || {},
    response: {
      clientDataJSON: arrayBufferToBase64Url(responseObj.clientDataJSON),
      authenticatorData: arrayBufferToBase64Url(responseObj.authenticatorData),
      signature: arrayBufferToBase64Url(responseObj.signature),
      userHandle: responseObj.userHandle
        ? arrayBufferToBase64Url(responseObj.userHandle)
        : undefined,
    },
  };
}
