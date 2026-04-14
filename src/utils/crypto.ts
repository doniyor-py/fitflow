import crypto from "node:crypto";

function keyFromSecret(secret: string): Buffer {
  return crypto.createHash("sha256").update(secret).digest();
}

export function encrypt(secret: string, plaintext: string): string {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv("aes-256-gcm", keyFromSecret(secret), iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, encrypted]).toString("base64");
}

export function decrypt(secret: string, encrypted: string): string {
  const input = Buffer.from(encrypted, "base64");
  const iv = input.subarray(0, 16);
  const tag = input.subarray(16, 32);
  const payload = input.subarray(32);
  const decipher = crypto.createDecipheriv("aes-256-gcm", keyFromSecret(secret), iv);
  decipher.setAuthTag(tag);
  return decipher.update(payload, undefined, "utf8") + decipher.final("utf8");
}
