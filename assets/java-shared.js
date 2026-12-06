/* How a Java lesson block becomes a runnable Main.java. Shared by the site ("Copy as Main.java")
   and tools/check.mjs, which runs every block and records its real output. */
(function (root) {
  'use strict';
  const IMPORTS = 'import java.util.*;\nimport java.util.function.*;\nimport java.util.stream.*;\nimport java.time.*;\n';
  const indent = (s, n) => s.split('\n').map(l => (l ? ' '.repeat(n) + l : l)).join('\n');

  /* A block with its own main() is a full program; anything else is the body of main(). */
  function javaProgram(code) {
    if (/\bvoid\s+main\s*\(/.test(code)) return IMPORTS + '\n' + code + '\n';
    return `${IMPORTS}\npublic class Main {\n    public static void main(String[] args) throws Exception {\n${indent(code, 8)}\n    }\n}\n`;
  }

  /* Exercise blocks are class members (static methods, records); the test is the body of main(). */
  function javaExercise(code, test) {
    return `${IMPORTS}\npublic class Main {\n${indent(code, 4)}\n
    static void check(boolean ok, String what) {
        if (!ok) throw new AssertionError("Check failed: " + what);
    }

    public static void main(String[] args) throws Exception {
${indent(test.replace(/\n$/, ''), 8)}
        System.out.println("PASS: all checks passed");
    }
}
`;
  }

  /* FNV-1a, so the site can look up the output the checker recorded for a block. */
  function hash(s) {
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    return (h >>> 0).toString(16).padStart(8, '0');
  }

  const api = { javaProgram, javaExercise, hash };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SpringboardJava = api;
})(typeof self !== 'undefined' ? self : globalThis);
