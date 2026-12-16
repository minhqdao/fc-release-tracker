/**
 * Central registry of compiler checks, shared by the scheduled check runner
 * (index.js) and the `latest` CLI.
 */

import { checkAOCC } from "../check-aocc.js";
import { checkArmflang } from "../check-armflang.js";
import { checkFlang } from "../check-flang.js";
import { checkGFortranApt } from "../check-gfortran-apt.js";
import { checkGFortranBrew } from "../check-gfortran-brew.js";
import { checkGFortranWinlibs } from "../check-gfortran-winlibs.js";
import { checkIfxLinux } from "../check-ifx-linux.js";
import { checkIfxWin } from "../check-ifx-win.js";
import { checkLFortran } from "../check-lfortran.js";
import { checkNvfortran } from "../check-nvfortran.js";
import { checkNvfortranNgbeta } from "../check-nvfortran-ngbeta.js";

/** @type {Readonly<Record<string, () => Promise<{ compiler: string, latestVersion: string, url: string }>>>} */
export const CHECKS = Object.freeze({
  aocc: checkAOCC,
  armflang: checkArmflang,
  flang: checkFlang,
  "gfortran-apt": checkGFortranApt,
  "gfortran-brew": checkGFortranBrew,
  "gfortran-winlibs": checkGFortranWinlibs,
  "ifx-linux": checkIfxLinux,
  "ifx-win": checkIfxWin,
  lfortran: checkLFortran,
  nvfortran: checkNvfortran,
  "nvfortran-ngbeta": checkNvfortranNgbeta,
});

/**
 * Run every registered checker in parallel. This is THE implementation both
 * CLI entry points (index.js, latest.js) use, so failure/concurrency
 * semantics exist exactly once.
 * @returns {Promise<{ results: Array<{ compiler: string, latestVersion: string, url: string }>, failures: Array<{ name: string, reason: unknown }> }>}
 */
export async function runAllChecks() {
  const names = Object.keys(CHECKS);
  const settled = await Promise.allSettled(
    names.map((name) => CHECKS[name]()),
  );
  const results = [];
  const failures = [];
  for (const [i, r] of settled.entries()) {
    if (r.status === "fulfilled") results.push(r.value);
    else failures.push({ name: names[i], reason: r.reason });
  }
  return { results, failures };
}
