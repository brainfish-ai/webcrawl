import crypto from "node:crypto";

export interface Ed25519Jwk {
  kty: "OKP";
  crv: "Ed25519";
  x: string;
  kid: string;
  use: "sig";
  alg: "EdDSA";
}

interface KeyPair {
  privateKey: crypto.KeyObject;
  publicKey: crypto.KeyObject;
  jwk: Ed25519Jwk;
}

let cachedKeyPair: KeyPair | null = null;

/** RFC 7638 / RFC 8037 JWK thumbprint for an OKP Ed25519 public key. */
export function computeJwkThumbprint(x: string): string {
  const canonical = JSON.stringify({ crv: "Ed25519", kty: "OKP", x });
  return crypto.createHash("sha256").update(canonical, "utf8").digest("base64url");
}

function loadPrivateKeyFromEnv(): crypto.KeyObject | null {
  const raw = process.env.WEBCRAWL_BOT_AUTH_PRIVATE_KEY?.trim();
  if (!raw) return null;
  if (raw.includes("BEGIN PRIVATE KEY")) {
    return crypto.createPrivateKey(raw);
  }
  const normalized = raw.replace(/\\n/g, "\n");
  if (normalized.includes("BEGIN PRIVATE KEY")) {
    return crypto.createPrivateKey(normalized);
  }
  const seed = Buffer.from(raw, "base64url");
  if (seed.length === 32) {
    // Wrap 32-byte Ed25519 seed in PKCS#8 DER header.
    const pkcs8Prefix = Buffer.from("302e020100300506032b657004220420", "hex");
    return crypto.createPrivateKey({
      key: Buffer.concat([pkcs8Prefix, seed]),
      format: "der",
      type: "pkcs8",
    });
  }
  throw new Error("Invalid WEBCRAWL_BOT_AUTH_PRIVATE_KEY format");
}

function getKeyPair(): KeyPair {
  if (cachedKeyPair) return cachedKeyPair;

  const envKey = loadPrivateKeyFromEnv();
  const { privateKey, publicKey } = envKey
    ? { privateKey: envKey, publicKey: crypto.createPublicKey(envKey) }
    : crypto.generateKeyPairSync("ed25519");

  const exported = publicKey.export({ format: "jwk" }) as { x?: string };
  if (!exported.x) {
    throw new Error("Failed to export Ed25519 public key JWK");
  }
  const kid = computeJwkThumbprint(exported.x);
  cachedKeyPair = {
    privateKey,
    publicKey,
    jwk: {
      kty: "OKP",
      crv: "Ed25519",
      x: exported.x,
      kid,
      use: "sig",
      alg: "EdDSA",
    },
  };
  return cachedKeyPair;
}

export function getWebBotAuthPublicJwk(): Ed25519Jwk {
  return getKeyPair().jwk;
}

export function getWebBotAuthJwks(): { keys: Ed25519Jwk[] } {
  return { keys: [getWebBotAuthPublicJwk()] };
}

function buildSignatureParams(params: {
  components: string[];
  keyid: string;
  nonce: string;
  tag: string;
  created: number;
  expires: number;
}): string {
  const list = params.components.join(" ");
  return `(${list});alg="ed25519";keyid="${params.keyid}";nonce="${params.nonce}";tag="${params.tag}";created=${params.created};expires=${params.expires}`;
}

function signEd25519Base(signatureBase: string): string {
  const { privateKey } = getKeyPair();
  const sig = crypto.sign(null, Buffer.from(signatureBase, "utf8"), privateKey);
  return sig.toString("base64");
}

/**
 * Signs the /.well-known/http-message-signatures-directory response per
 * draft-meunier-http-message-signatures-directory-03.
 */
export function signDirectoryResponse(
  authority: string,
  options?: { nowSeconds?: number; expiresInSeconds?: number; nonce?: string }
): { "Signature-Input": string; Signature: string } {
  const created = options?.nowSeconds ?? Math.floor(Date.now() / 1000);
  const expires = created + (options?.expiresInSeconds ?? 300);
  const nonce = options?.nonce ?? crypto.randomBytes(32).toString("base64");
  const { jwk } = getKeyPair();

  const sigParams = buildSignatureParams({
    components: ['"@authority";req'],
    keyid: jwk.kid,
    nonce,
    tag: "http-message-signatures-directory",
    created,
    expires,
  });

  const signatureBase = `"@authority";req: ${authority}\n"@signature-params": ${sigParams}`;
  const signature = signEd25519Base(signatureBase);

  return {
    "Signature-Input": `sig1=${sigParams}`,
    Signature: `sig1=:${signature}:`,
  };
}

/**
 * Signs an outbound bot/agent HTTP request per RFC 9421 & Web Bot Auth
 * (draft-meunier-web-bot-auth-architecture).
 */
export function signBotRequestHeaders(options: {
  url: string;
  signatureAgent: string;
  nowSeconds?: number;
  expiresInSeconds?: number;
  nonce?: string;
}): {
  "Signature-Agent": string;
  "Signature-Input": string;
  Signature: string;
} {
  const target = new URL(options.url);
  const authority = target.host;
  const signatureAgentValue = `"${options.signatureAgent}"`;
  const created = options.nowSeconds ?? Math.floor(Date.now() / 1000);
  const expires = created + (options.expiresInSeconds ?? 60);
  const nonce = options.nonce ?? crypto.randomBytes(32).toString("base64");
  const { jwk } = getKeyPair();

  const sigParams = buildSignatureParams({
    components: ['"@authority"', '"signature-agent"'],
    keyid: jwk.kid,
    nonce,
    tag: "web-bot-auth",
    created,
    expires,
  });

  const signatureBase = [
    `"@authority": ${authority}`,
    `"signature-agent": ${signatureAgentValue}`,
    `"@signature-params": ${sigParams}`,
  ].join("\n");

  const signature = signEd25519Base(signatureBase);

  return {
    "Signature-Agent": signatureAgentValue,
    "Signature-Input": `sig1=${sigParams}`,
    Signature: `sig1=:${signature}:`,
  };
}

export function verifyEd25519SignatureBase(
  signatureBase: string,
  signatureHeaderValue: string,
  jwk: Pick<Ed25519Jwk, "kty" | "crv" | "x">
): boolean {
  const match = /^sig1=:([A-Za-z0-9+/=]+):$/.exec(signatureHeaderValue.trim());
  if (!match) return false;
  const publicKey = crypto.createPublicKey({
    key: { kty: jwk.kty, crv: jwk.crv, x: jwk.x },
    format: "jwk",
  });
  return crypto.verify(
    null,
    Buffer.from(signatureBase, "utf8"),
    publicKey,
    Buffer.from(match[1], "base64")
  );
}
