import { jwtVerify, SignJWT } from "jose";
import type { NextRequest } from "next/server";

export const PI_SESSION_COOKIE = "pi_session";
export const PI_SESSION_MAX_AGE = 60 * 60 * 24 * 7;
const ISSUER = "triumph-synergy/pi-auth";
const AUDIENCE = "pi-session";

export type PiSession = {
  uid: string;
  username: string;
  network: "mainnet" | "testnet";
  paymentsAllowed?: boolean;
};

function sessionSecret(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  const bytes = Buffer.from(secret || "", "utf8");
  if (!secret || bytes.length < 32) {
    throw new Error("AUTH_SECRET must contain at least 32 bytes");
  }
  return Uint8Array.from(bytes);
}

export async function signPiSession(session: PiSession): Promise<string> {
  return new SignJWT({
    username: session.username,
    network: session.network,
    paymentsAllowed: session.paymentsAllowed === true,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(session.uid)
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${PI_SESSION_MAX_AGE}s`)
    .sign(sessionSecret());
}

export async function verifyPiSession(request: NextRequest): Promise<PiSession | null> {
  const token = request.cookies.get(PI_SESSION_COOKIE)?.value;
  if (!token) return null;
  const secret = sessionSecret();
  try {
    const { payload } = await jwtVerify(token, secret, {
      algorithms: ["HS256"],
      issuer: ISSUER,
      audience: AUDIENCE,
      requiredClaims: ["sub", "exp", "iat"],
    });
    if (
      typeof payload.sub !== "string" ||
      !payload.sub ||
      typeof payload.username !== "string" ||
      !payload.username ||
      (payload.network !== "testnet" && payload.network !== "mainnet")
    ) return null;
    return {
      uid: payload.sub,
      username: payload.username,
      network: payload.network,
      paymentsAllowed: payload.paymentsAllowed === true,
    };
  } catch {
    return null;
  }
}
