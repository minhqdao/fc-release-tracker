/**
 * NVIDIA nvfortran NG beta (HPC SDK "ngbeta" channel) release checker.
 *
 * This is Beta NVFORTRAN: the Flang-based next-generation Fortran compiler
 * NVIDIA ships only as a beta in a separate HPC SDK download (see
 * https://developer.nvidia.com/hpc-sdk/releases/ngbeta). It invokes the
 * same `nvfortran` command as classic nvfortran (check-nvfortran.js) but
 * is a different compiler — different options, runtime conventions and
 * ABI — on its own release train that happens to share classic's base
 * version numbers (both are currently "26.11..."), so it is tracked as a
 * separate channel, like gfortran-apt/gfortran-brew or ifx-linux/ifx-win.
 *
 * Source of truth: NVIDIA's ngbeta APT repository index for amd64, the
 * channel the `nvhpc-26-11ng-beta` package installs from. The unversioned
 * `nvhpc` package carries the channel version in its Version field
 * ("26.11ng-beta-0"), so every reported version is an actually installable
 * artifact, not just a docs announcement.
 *
 * The reported version strips the "ng-beta" suffix: the channel is
 * already in the compiler name, and keeping the suffix would break
 * numeric ordering in lib/version.js ("26.11ng-beta" < "26.9ng-beta"
 * lexicographically). The suffix is matched strictly, so a changed
 * suffix (a re-spun beta, or graduation out of the ngbeta tree) fails
 * loudly instead of silently collapsing onto the stripped version.
 */

import { gunzipSync } from "node:zlib";

import { fetchBytes, maxVersion } from "./lib/http.js";
import { runStandalone } from "./lib/standalone.js";

export const NVFORTRAN_NGBETA_APT_INDEX_URL =
  "https://developer.download.nvidia.com/hpc-sdk/ngbeta/ubuntu/amd64/Packages.gz";

// Human-facing source link (the Packages.gz index above is what we read).
export const NVFORTRAN_NGBETA_PAGE_URL =
  "https://docs.nvidia.com/hpc-sdk/ngbeta/release-notes/index.html";

/**
 * Extract the HPC SDK NG beta version from a decompressed APT Packages index.
 * @param {string} text
 * @returns {string} latest version, e.g. "26.11" (from "26.11ng-beta-0")
 */
export function parseNvfortranNgbeta(text) {
  const candidates = text
    .split(/\n\s*\n/)
    .filter((stanza) => /^Package: nvhpc$/m.test(stanza))
    .map(
      (stanza) =>
        stanza.match(/^Version: (\d+\.\d+(?:\.\d+)?)ng-beta(?:-\d+)?$/m)?.[1],
    )
    .filter((v) => v !== undefined);
  if (candidates.length === 0) {
    throw new Error(
      `no nvhpc ng-beta packages found in ${NVFORTRAN_NGBETA_APT_INDEX_URL}`,
    );
  }
  return maxVersion(candidates);
}

/**
 * @returns {Promise<{ compiler: "nvfortran-ngbeta", latestVersion: string, url: string }>}
 */
export async function checkNvfortranNgbeta() {
  const raw = await fetchBytes(NVFORTRAN_NGBETA_APT_INDEX_URL);
  const text = gunzipSync(new Uint8Array(raw)).toString("utf8");
  const latestVersion = parseNvfortranNgbeta(text);
  return {
    compiler: "nvfortran-ngbeta",
    latestVersion,
    url: NVFORTRAN_NGBETA_PAGE_URL,
  };
}

// Allow running standalone: node src/check-nvfortran-ngbeta.js
runStandalone(import.meta.url, checkNvfortranNgbeta);
