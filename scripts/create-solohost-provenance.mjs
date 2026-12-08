import { createHash, createPrivateKey, createPublicKey, sign } from "node:crypto";

const imageRepository = "docker.io/jaymoney0300/triumph-synergy-app";
const sourceRepository = "https://github.com/jdrains110-beep/Triumph-Synergy-Digital-Financial-Ecosystem";
const appVersion = process.env.SOLOHOST_IMAGE_VERSION ?? "";
const imageDigest = process.env.SOLOHOST_IMAGE_DIGEST ?? "";
const sourceCommit = process.env.GITHUB_SHA ?? "";
const builderIdentity = process.env.SOLOHOST_BUILDER_IDENTITY ?? "";
const privateKeyValue = process.env.SOLOHOST_PROVENANCE_SIGNING_KEY_PEM ?? "";

if (!/^[A-Za-z0-9._+-]{1,80}$/.test(appVersion) ||
    !/^sha256:[a-f0-9]{64}$/.test(imageDigest) ||
    !/^[a-f0-9]{40}$/.test(sourceCommit) ||
    !/^[A-Za-z0-9._:@/+-]{1,255}$/.test(builderIdentity) ||
    !privateKeyValue.trim()) {
  throw new Error("Set a release version, immutable image digest, Git commit, builder identity, and CI-only Ed25519 signing key.");
}

const privateKey = createPrivateKey(privateKeyValue.replaceAll("\\n", "\n"));
if (privateKey.asymmetricKeyType !== "ed25519") {
  throw new Error("The provenance signing key must be Ed25519.");
}
const publicKey = createPublicKey(privateKey);
process.stderr.write("SoloHost provenance verification public key (SPKI PEM):\n" + publicKey.export({ type: "spki", format: "pem" }) + "\n");
const keyId = createHash("sha256")
  .update(publicKey.export({ type: "spki", format: "der" }))
  .digest("hex")
  .slice(0, 24);
const claims = {
  schemaVersion: 1,
  appVersion,
  imageRepository,
  imageDigest,
  sourceRepository,
  sourceCommit,
  builderIdentity,
  keyId,
};
const signature = sign(null, Buffer.from(JSON.stringify(claims)), privateKey).toString("base64url");
process.stdout.write(JSON.stringify({ ...claims, signature }, null, 2) + "\n");
