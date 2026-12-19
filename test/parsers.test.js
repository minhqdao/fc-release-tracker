import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { parseAOCC } from "../src/check-aocc.js";
import { parseArmflang } from "../src/check-armflang.js";
import { parseFlang } from "../src/check-flang.js";
import { parseGFortranApt } from "../src/check-gfortran-apt.js";
import { parseGFortranBrew } from "../src/check-gfortran-brew.js";
import { parseGFortranWinlibs } from "../src/check-gfortran-winlibs.js";
import { parseIfxLinux } from "../src/check-ifx-linux.js";
import { parseIfxWin } from "../src/check-ifx-win.js";
import { parseLFortran } from "../src/check-lfortran.js";
import { parseNvfortran } from "../src/check-nvfortran.js";
import { parseNvfortranNgbeta } from "../src/check-nvfortran-ngbeta.js";

describe("parseAOCC", () => {
  it("extracts the latest tarball version and strips the trailing .0", () => {
    const body = `
      <h2>AMD AOCC 5.2</h2>
      <a href="...">aocc-compiler-5.2.0.tar</a>
      <a href="...">aocc-compiler-4.1.0.tar</a>
    `;
    assert.equal(parseAOCC(body), "5.2");
  });

  it("is case-insensitive and accepts dash, underscore, and space separators", () => {
    assert.equal(parseAOCC("AOCC-Compiler-5.2.0.tar"), "5.2");
    assert.equal(parseAOCC("aocc_compiler-4.1.0.tar"), "4.1");
    assert.equal(parseAOCC("aocc_compiler_4.1.0.tar"), "4.1");
    assert.equal(parseAOCC("AOCC Compiler 3.2.0"), "3.2");
  });

  it("compares candidate versions numerically within segments", () => {
    const body = "aocc-compiler-5.9.0.tar aocc-compiler-5.10.0.tar";
    assert.equal(parseAOCC(body), "5.10");
  });

  it("throws on an unexpected real patch release", () => {
    assert.throws(() => parseAOCC("aocc-compiler-5.2.1.tar"), /patch release/);
  });

  it("throws when no release marker is present", () => {
    assert.throws(
      () => parseAOCC("<html>nothing here</html>"),
      /no AOCC release marker/,
    );
  });
});

describe("parseArmflang", () => {
  const packages = `Package: arm-compiler-for-linux
Version: 22.1-1
Description: metapackage, not the toolchain

Package: arm-toolchain-for-linux
Version: 21.0-3~noble
Description: older toolchain

Package: arm-toolchain-for-linux
Version: 22.1-54~noble
Description: current toolchain
`;

  it("picks the newest toolchain version, ignoring the apt revision", () => {
    assert.equal(parseArmflang(packages), "22.1");
  });

  it("does not depend on field order within a stanza", () => {
    const text = "Version: 22.1-54~noble\nPackage: arm-toolchain-for-linux\n";
    assert.equal(parseArmflang(text), "22.1");
  });

  it("keeps full three-part versions when present", () => {
    const text = packages.replace("22.1-54~noble", "22.1.2-1~noble");
    assert.equal(parseArmflang(text), "22.1.2");
  });

  it("throws on empty input", () => {
    assert.throws(() => parseArmflang(""), /no arm-toolchain-for-linux/);
  });

  it("throws when no toolchain package is present", () => {
    assert.throws(
      () => parseArmflang("Package: gcc-15\nVersion: 15.2.0-1\n"),
      /no arm-toolchain-for-linux/,
    );
  });
});

describe("parseFlang", () => {
  it("extracts major.minor.patch from the llvmorg tag", () => {
    assert.equal(
      parseFlang(JSON.stringify({ tag_name: "llvmorg-23.1.0" })),
      "23.1.0",
    );
  });

  it("ignores release-candidate suffixes", () => {
    assert.equal(
      parseFlang(JSON.stringify({ tag_name: "llvmorg-23.1.0-rc4" })),
      "23.1.0",
    );
  });

  it("throws on non-JSON bodies", () => {
    assert.throws(() => parseFlang("<html>rate limited</html>"), SyntaxError);
  });

  it("throws when the release has no usable tag", () => {
    assert.throws(
      () => parseFlang(JSON.stringify({})),
      /unexpected LLVM release tag/,
    );
    assert.throws(
      () => parseFlang(JSON.stringify({ tag_name: "llvmorg-23" })),
      /unexpected LLVM release tag/,
    );
  });
});

describe("parseGFortranApt", () => {
  // gfortran-15 carries a real release version while the newest major (16)
  // only exists as date-based snapshot builds — the report must be "16".
  const snapshotOnly = `Package: gfortran-14
Version: 14.1.0-1ubuntu1~24.04
Description: GNU Fortran 14

Package: gfortran-15
Version: 15.2.0-1ubuntu1~24.04

Package: gfortran-16
Version: 16-20260315-1ubuntu1~24~ppa1
`;

  it("reports the bare major while the newest major has only snapshot builds", () => {
    assert.equal(parseGFortranApt(snapshotOnly), "16");
  });

  it("reports the full version once a release-format version appears for the newest major", () => {
    const withRelease = snapshotOnly.replace(
      "Version: 16-20260315-1ubuntu1~24~ppa1",
      "Version: 16.1.0-1ubuntu1~24.04",
    );
    assert.equal(parseGFortranApt(withRelease), "16.1.0");
  });

  it("picks the greatest release version among stanzas of the newest major", () => {
    const text = `Package: gfortran-16
Version: 16.1.0-1ubuntu1~24.04

Package: gfortran-16
Version: 16.1.1-1ubuntu1~24.04
`;
    assert.equal(parseGFortranApt(text), "16.1.1");
  });

  it("finds the newest major regardless of stanza order", () => {
    const text = `Package: gfortran-16
Version: 16-20260315-1ubuntu1~24~ppa1

Package: gfortran-15
Version: 15.2.0-1ubuntu1~24.04
`;
    assert.equal(parseGFortranApt(text), "16");
  });

  it("ignores packages that merely start with gfortran-<digits>", () => {
    const text = `Package: gfortran-16-multilib
Version: 16.1.0-1

Package: gfortran-15
Version: 15.2.0-1ubuntu1~24.04
`;
    assert.equal(parseGFortranApt(text), "15.2.0");
  });

  it("throws when no gfortran packages are present", () => {
    assert.throws(
      () => parseGFortranApt("Package: gcc-15\nVersion: 15.2.0-1\n"),
      /no gfortran-\* packages/,
    );
  });
});

describe("parseGFortranBrew", () => {
  it("reads versions.stable", () => {
    assert.equal(
      parseGFortranBrew(JSON.stringify({ versions: { stable: "16.2.0" } })),
      "16.2.0",
    );
    assert.equal(
      parseGFortranBrew(JSON.stringify({ versions: { stable: "16.2" } })),
      "16.2",
    );
  });

  it("reads versions.stable from a realistic formula document", () => {
    const body = JSON.stringify({
      name: "gcc",
      desc: "The GNU compiler collection",
      versions: { stable: "16.2.0", head: "HEAD-1234abcd", bottle: true },
      urls: {
        stable: { url: "https://ftp.gnu.org/gnu/gcc/gcc-16.2.0/gcc-16.2.0.tar.xz" },
      },
    });
    assert.equal(parseGFortranBrew(body), "16.2.0");
  });

  it("throws on unexpected stable values", () => {
    assert.throws(
      () =>
        parseGFortranBrew(JSON.stringify({ versions: { stable: "HEAD-abc1234" } })),
      /unexpected brew gcc stable version/,
    );
    assert.throws(
      () => parseGFortranBrew(JSON.stringify({ versions: { stable: 16 } })),
      /unexpected brew gcc stable version/,
    );
    assert.throws(
      () => parseGFortranBrew(JSON.stringify({ versions: {} })),
      /unexpected brew gcc stable version/,
    );
  });
});

describe("parseGFortranWinlibs", () => {
  it("parses the GCC version from the release title", () => {
    const body = JSON.stringify({
      name: "GCC 16.2.0 (POSIX threads) + MinGW-w64 14.0.0 UCRT (release 1)",
      tag_name: "16.2.0posix-14.0.0-ucrt-r1",
    });
    assert.equal(parseGFortranWinlibs(body), "16.2.0");
  });

  it("accepts two-part versions in the title", () => {
    const body = JSON.stringify({
      name: "GCC 16.2 (POSIX threads) release",
      tag_name: "16.2posix-14.0.0-ucrt-r1",
    });
    assert.equal(parseGFortranWinlibs(body), "16.2");
  });

  it("falls back to the tag prefix when the title has no GCC version", () => {
    const body = JSON.stringify({
      name: "Windows release",
      tag_name: "16.2.0posix-14.0.0-ucrt-r1",
    });
    assert.equal(parseGFortranWinlibs(body), "16.2.0");
  });

  it("throws when neither title nor tag carries a version", () => {
    assert.throws(
      () => parseGFortranWinlibs(JSON.stringify({ name: "?", tag_name: "r1" })),
      /no GCC version found/,
    );
  });
});

describe("parseIfx", () => {
  const stanza = (pkg, version) =>
    `Package: ${pkg}\nArchitecture: amd64\nVersion: ${version}\n`;

  it("reads the full version from intel-oneapi-compiler-fortran stanzas, stripping the Debian revision", () => {
    const text = [
      stanza("intel-oneapi-compiler-fortran", "2026.1.0-235"),
      stanza("intel-oneapi-compiler-fortran", "2026.1.1-325"),
      stanza("intel-oneapi-compiler-fortran", "2026.0.0-947"),
    ].join("\n");
    assert.equal(parseIfxLinux(text), "2026.1.1");
  });

  it("ignores version-suffixed metapackages, which exist only at major.minor granularity", () => {
    const text = [
      stanza("intel-oneapi-compiler-fortran-2026.1", "2026.1-325"),
      stanza("intel-oneapi-compiler-fortran", "2026.1.1-325"),
    ].join("\n");
    assert.equal(parseIfxLinux(text), "2026.1.1");
  });

  it("ignores the runtime package", () => {
    const text = [
      stanza("intel-oneapi-compiler-fortran-runtime", "2026.1.2-100"),
      stanza("intel-oneapi-compiler-fortran", "2026.1.1-325"),
    ].join("\n");
    assert.equal(parseIfxLinux(text), "2026.1.1");
  });

  it("throws when no compiler package is present", () => {
    assert.throws(
      () => parseIfxLinux(stanza("intel-oneapi-compiler-fortran-runtime", "2026.1.1-1")),
      /no intel-oneapi-compiler-fortran packages/,
    );
    assert.throws(
      () => parseIfxLinux("Package: gcc-15\nVersion: 15.2.0-1\n"),
      /no intel-oneapi-compiler-fortran packages/,
    );
  });
});

describe("parseIfxWin", () => {
  it("picks the greatest version", () => {
    const body = JSON.stringify({
      versions: ["2025.3.2", "2026.0.0", "2026.1.1", "2026.1.0"],
    });
    assert.equal(parseIfxWin(body), "2026.1.1");
  });

  it("ignores non-release candidates", () => {
    const body = JSON.stringify({
      versions: ["2026.2.0rc1", "2026.1.1"],
    });
    assert.equal(parseIfxWin(body), "2026.1.1");
  });

  it("throws when no usable versions are present", () => {
    assert.throws(
      () => parseIfxWin(JSON.stringify({})),
      /no ifx_win-64 versions/,
    );
    assert.throws(
      () => parseIfxWin(JSON.stringify({ versions: ["2026.2.0rc1"] })),
      /no ifx_win-64 versions/,
    );
  });
});

describe("parseLFortran", () => {
  it("picks the greatest dotted version, ignoring non-release tags", () => {
    const body = JSON.stringify({
      versions: ["0.9", "0.64.1", "0.65.0", "1.0.0rc1"],
    });
    assert.equal(parseLFortran(body), "0.65.0");
  });

  it("reads from a realistic package document", () => {
    const body = JSON.stringify({
      latest_version: "0.65.0",
      versions: ["0.64.1", "0.65.0"],
      files: {},
    });
    assert.equal(parseLFortran(body), "0.65.0");
  });

  it("throws when the versions key is missing or empty", () => {
    assert.throws(
      () => parseLFortran(JSON.stringify({ latest_version: "0.65.0" })),
      /no lfortran versions/,
    );
    assert.throws(
      () => parseLFortran(JSON.stringify({ versions: ["1.0.0rc1"] })),
      /no lfortran versions/,
    );
  });
});

describe("parseNvfortran", () => {
  const stanza = (pkg, version) =>
    `Package: ${pkg}\nArchitecture: amd64\nVersion: ${version}\n`;

  it("reads the version from nvhpc stanzas, stripping the Debian revision", () => {
    const text = [
      stanza("nvhpc", "26.9-0"),
      stanza("nvhpc", "26.11-0"),
      stanza("nvhpc", "25.11-0"),
    ].join("\n");
    assert.equal(parseNvfortran(text), "26.11");
  });

  it("ignores version-suffixed and cuda-multi packages", () => {
    const text = [
      stanza("nvhpc-26-11", "26.11-0"),
      stanza("nvhpc-cuda-multi", "26.11-0"),
      stanza("nvhpc", "26.11-0"),
    ].join("\n");
    assert.equal(parseNvfortran(text), "26.11");
  });

  it("orders numerically, not lexicographically", () => {
    // 26.9 < 26.11 only holds with numeric (not string) segments.
    const text = [stanza("nvhpc", "26.9-0"), stanza("nvhpc", "26.11-0")].join(
      "\n",
    );
    assert.equal(parseNvfortran(text), "26.11");
  });

  it("keeps three-part versions", () => {
    assert.equal(parseNvfortran(stanza("nvhpc", "25.7.1-0")), "25.7.1");
  });

  it("rejects a stray ng-beta version in the classic tree", () => {
    // Anchoring the Version line keeps an unexpected alpha suffix from
    // silently collapsing onto its numeric prefix.
    assert.throws(
      () => parseNvfortran(stanza("nvhpc", "26.11ng-beta-0")),
      /no nvhpc packages/,
    );
  });

  it("throws when no nvhpc package is present", () => {
    assert.throws(
      () => parseNvfortran(stanza("nvhpc-cuda-multi", "26.11-0")),
      /no nvhpc packages/,
    );
    assert.throws(() => parseNvfortran(""), /no nvhpc packages/);
  });
});

describe("parseNvfortranNgbeta", () => {
  const stanza = (pkg, version) =>
    `Package: ${pkg}\nArchitecture: amd64\nVersion: ${version}\n`;

  it("reads the version from nvhpc stanzas, stripping the ng-beta suffix", () => {
    assert.equal(
      parseNvfortranNgbeta(stanza("nvhpc", "26.11ng-beta-0")),
      "26.11",
    );
  });

  it("picks the greatest base version", () => {
    const text = [
      stanza("nvhpc", "26.9ng-beta-0"),
      stanza("nvhpc", "26.11ng-beta-0"),
    ].join("\n");
    assert.equal(parseNvfortranNgbeta(text), "26.11");
  });

  it("keeps three-part versions", () => {
    assert.equal(
      parseNvfortranNgbeta(stanza("nvhpc", "25.7.1ng-beta-0")),
      "25.7.1",
    );
  });

  it("throws when the ng-beta suffix is missing", () => {
    // A classic (non-beta) package in the ngbeta tree is unexpected: fail
    // loudly rather than report it as a beta of the same version.
    assert.throws(
      () => parseNvfortranNgbeta(stanza("nvhpc", "26.11-0")),
      /no nvhpc ng-beta packages/,
    );
  });

  it("throws on a changed suffix instead of silently stripping it", () => {
    assert.throws(
      () => parseNvfortranNgbeta(stanza("nvhpc", "26.11ng-beta2-0")),
      /no nvhpc ng-beta packages/,
    );
  });

  it("throws when no nvhpc package is present", () => {
    assert.throws(
      () => parseNvfortranNgbeta(stanza("nvhpc-cuda-multi", "26.11ng-beta-0")),
      /no nvhpc ng-beta packages/,
    );
  });
});
