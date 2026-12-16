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
 * Source of truth: the Sphinx docs of the ngbeta channel, whose
 * release-notes page title carries the full version
 * ("HPC SDK Release Notes 26.11ng-beta documentation") — the same marker
 * shape the classic checker reads, on the ngbeta docs tree.
 *
 * The reported version strips the "ng-beta" suffix: the channel is
 * already in the compiler name, and keeping the suffix would break
 * numeric ordering in lib/version.js ("26.11ng-beta" < "26.9ng-beta"
 * lexicographically). The suffix is matched strictly, so a changed
 * suffix (a re-spun beta, or graduation out of the ngbeta tree) fails
 * loudly instead of silently collapsing onto the stripped version.
 */

import { fetchText } from "./lib/http.js";
import { runStandalone } from "./lib/standalone.js";

export const NVFORTRAN_NGBETA_PAGE_URL =
  "https://docs.nvidia.com/hpc-sdk/ngbeta/release-notes/index.html";

/**
 * Extract the HPC SDK version from the ngbeta release-notes page HTML.
 * @param {string} body
 * @returns {string} latest version, e.g. "26.11" (from "26.11ng-beta")
 */
export function parseNvfortranNgbeta(body) {
  const match = body.match(
    /HPC SDK Release Notes\s+(\d+\.\d+(?:\.\d+)?)ng-beta\s+documentation/i,
  );
  if (!match) {
    throw new Error(
      `no HPC SDK ngbeta release marker found on ${NVFORTRAN_NGBETA_PAGE_URL}`,
    );
  }
  return match[1];
}

/**
 * @returns {Promise<{ compiler: "nvfortran-ngbeta", latestVersion: string, url: string }>}
 */
export async function checkNvfortranNgbeta() {
  const latestVersion = parseNvfortranNgbeta(
    await fetchText(NVFORTRAN_NGBETA_PAGE_URL),
  );
  return {
    compiler: "nvfortran-ngbeta",
    latestVersion,
    url: NVFORTRAN_NGBETA_PAGE_URL,
  };
}

// Allow running standalone: node src/check-nvfortran-ngbeta.js
runStandalone(import.meta.url, checkNvfortranNgbeta);
