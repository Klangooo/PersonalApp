/**
 * Generates abb-ca.pem by exporting corporate CA certificates from the
 * Windows Certificate Store. Required for Node.js to trust the Zscaler
 * proxy used in the ABB corporate network.
 *
 * Runs automatically via the "postinstall" npm script.
 * Safe to run on non-Windows or non-ABB machines — skips silently.
 */

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const OUTPUT_FILE = path.join(__dirname, '..', 'abb-ca.pem');
const PS1_SCRIPT = path.join(__dirname, 'generate-ca-certs.ps1');

if (process.platform !== 'win32') {
  console.log('[generate-ca-certs] Skipping: not on Windows.');
  process.exit(0);
}

try {
  execSync(
    `powershell -NoProfile -ExecutionPolicy Bypass -File "${PS1_SCRIPT}" -OutputFile "${OUTPUT_FILE}"`,
    { stdio: 'inherit' }
  );
  console.log(`[generate-ca-certs] Written: ${OUTPUT_FILE}`);
} catch (err) {
  // Non-fatal: cert generation is best-effort (machine may not have these CAs)
  console.warn('[generate-ca-certs] Warning: could not generate abb-ca.pem:', err.message);
}
