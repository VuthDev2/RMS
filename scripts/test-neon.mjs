import { neon } from "@neondatabase/serverless";
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  ListObjectsV2Command,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import fs from "fs";
import path from "path";

// Load .env.local
const envPath = path.resolve(process.cwd(), ".env.local");
if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, "utf-8");
  for (const line of envContent.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx !== -1) {
      const key = trimmed.slice(0, eqIdx).trim();
      let val = trimmed.slice(eqIdx + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      process.env[key] = val;
    }
  }
}

async function main() {
  console.log("=== Testing Neon Postgres ===");
  const sql = neon(process.env.DATABASE_URL);
  const dbResult = await sql`SELECT version(), current_database(), now();`;
  console.log("✓ Neon Postgres query succeeded:");
  console.log("  Database:", dbResult[0].current_database);
  console.log("  Server Version:", dbResult[0].version.split(",")[0]);
  console.log("  Timestamp:", dbResult[0].now);

  console.log("\n=== Testing Neon Object Storage (Bucket: assets) ===");
  const s3 = new S3Client({
    endpoint: process.env.AWS_ENDPOINT_URL_S3,
    region: process.env.AWS_REGION || "ap-southeast-1",
    credentials: {
      accessKeyId: process.env.AWS_ACCESS_KEY_ID,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    },
    forcePathStyle: true,
  });

  const testKey = `test-verify/ping-${Date.now()}.txt`;
  const testContent = "Hello from Dormify via Neon Object Storage!";

  console.log(`- Uploading object: ${testKey}...`);
  await s3.send(
    new PutObjectCommand({
      Bucket: "assets",
      Key: testKey,
      Body: testContent,
      ContentType: "text/plain",
    })
  );
  console.log("✓ Upload succeeded!");

  console.log("- Generating presigned GET URL...");
  const presigned = await getSignedUrl(
    s3,
    new GetObjectCommand({ Bucket: "assets", Key: testKey }),
    { expiresIn: 300 }
  );
  console.log("✓ Presigned URL created:", presigned);

  console.log("- Listing objects in 'assets' bucket...");
  const list = await s3.send(
    new ListObjectsV2Command({ Bucket: "assets", Prefix: "test-verify/" })
  );
  console.log("✓ Found", list.Contents?.length || 0, "objects in prefix 'test-verify/'");

  console.log("\n🎉 ALL NEON SERVICES VERIFIED END-TO-END SUCCESSFULLY!");
}

main().catch((err) => {
  console.error("Test failed:", err);
  process.exit(1);
});
