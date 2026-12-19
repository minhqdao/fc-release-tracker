/**
 * NVIDIA nvfortran (HPC SDK) release checker.
 *
 * Source of truth: NVIDIA's HPC SDK APT repository index for amd64, the
 * channel `apt install nvhpc` consumes. The unversioned `nvhpc` package
 * carries the full release version in its Version field (e.g. "26.11-0",
 * where "-0" is the Debian revision), so every reported version is an
 * actually installable artifact, not just a docs announcement.
 *
 * Why the unversioned package: the version-suffixed packages
 * (`nvhpc-26-11`) and the `nvhpc-cuda-multi` variants duplicate its version,
 * so reading one canonical stanza keeps the source unambiguous.
 */

import { gunzipSync } from "node:zlib";

import { fetchBytes, maxVersion } from "./lib/http.js";
import { runStandalone } from "./lib/standalone.js";

export const NVFORTRAN_APT_INDEX_URL =
  "https://developer.download.nvidia.com/hpc-sdk/ubuntu/amd64/Packages.gz";

// Human-facing source link (the Packages.gz index above is what we read).
export const NVFORTRAN_PAGE_URL =
  "https://docs.nvidia.com/hpc-sdk/release-notes/index.html";

/**
 * Extract the HPC SDK version from a decompressed APT Packages index.
 * @param {string} text
 * @returns {string} latest version, e.g. "26.11"
 */
export function parseNvfortran(text) {
  const candidates = text
    .split(/\n\s*\n/)
    .filter((stanza) => /^Package: nvhpc$/m.test(stanza))
    .map((stanza) => stanza.match(/^Version: (\d+\.\d+(?:\.\d+)?)(?:-\d+)?$/m)?.[1])
    .filter((v) => v !== undefined);
  if (candidates.length === 0) {
    throw new Error(`no nvhpc packages found in ${NVFORTRAN_APT_INDEX_URL}`);
  }
  return maxVersion(candidates);
}

/**
 * @returns {Promise<{ compiler: "nvfortran", latestVersion: string, url: string }>}
 */
export async function checkNvfortran() {
  const raw = await fetchBytes(NVFORTRAN_APT_INDEX_URL);
  const text = gunzipSync(new Uint8Array(raw)).toString("utf8");
  const latestVersion = parseNvfortran(text);
  return { compiler: "nvfortran", latestVersion, url: NVFORTRAN_PAGE_URL };
}

// Allow running standalone: node src/check-nvfortran.js
runStandalone(import.meta.url, checkNvfortran);
