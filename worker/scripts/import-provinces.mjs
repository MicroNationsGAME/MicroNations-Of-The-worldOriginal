import { readFile } from "node:fs/promises";

const [file, apiBase, sessionToken, adminToken, serverCode = "#MW-001"] = process.argv.slice(2);
if (!file || !apiBase || !sessionToken || !adminToken) {
  console.error("Usage: node worker/scripts/import-provinces.mjs <geojson-file> <worker-url> <session-token> <admin-token> [#MW-001]");
  process.exitCode = 2;
} else {
  const parsed = JSON.parse(await readFile(file, "utf8"));
  const features = parsed.type === "FeatureCollection" ? parsed.features : [parsed];
  const land = features.filter((feature) => feature?.properties?.is_land === true);
  let chunk = [];
  let bytes = 0;
  let imported = 0;

  async function sendBatch() {
    if (!chunk.length) return;
    const response = await fetch(`${apiBase.replace(/\/+$/, "")}/api/admin/provinces/import`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${sessionToken}`,
        "X-Admin-Token": adminToken,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ serverCode, features: chunk })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(`Import failed (${response.status}): ${result.error || "unknown_error"}`);
    imported += result.imported;
    console.log(`Imported ${result.imported}; merged ${result.mergedSmallProvinces} small adjacent polygons.`);
    chunk = [];
    bytes = 0;
  }

  for (const feature of land) {
    const featureBytes = Buffer.byteLength(JSON.stringify(feature));
    if (featureBytes > 3_500_000) throw new Error("A single province geometry exceeds the safe upload size.");
    if (chunk.length >= 250 || bytes + featureBytes > 3_500_000) await sendBatch();
    chunk.push(feature);
    bytes += featureBytes;
  }
  await sendBatch();
  console.log(`Finished. ${imported} provinces are available in ${serverCode}.`);
}
