const fs = require('fs');
const path = require('path');
const AdmZip = require('adm-zip');
const env = require('../config/env');

const ZIP_MAGIC_BYTES = [
  Buffer.from([0x50, 0x4b, 0x03, 0x04]), // PK\x03\x04
  Buffer.from([0x50, 0x4b, 0x05, 0x06]), // Empty archive
];

/**
 * Verifies that the uploaded file has valid ZIP magic bytes.
 */
function hasValidZipMagicBytes(filePath) {
  const fd = fs.openSync(filePath, 'r');
  try {
    const header = Buffer.alloc(4);
    const bytesRead = fs.readSync(fd, header, 0, 4, 0);
    if (bytesRead < 4) return false;
    return ZIP_MAGIC_BYTES.some((magic) => header.equals(magic));
  } finally {
    fs.closeSync(fd);
  }
}

/**
 * Safely extracts a ZIP archive into destDir with:
 * - Magic-byte verification
 * - File count limit
 * - Total uncompressed size limit (zip-bomb defense)
 * - Path traversal protection (Zip Slip defense)
 * - Symlink rejection
 */
function safeExtractZip(zipFilePath, destDir) {
  if (!fs.existsSync(zipFilePath)) {
    throw new Error('Uploaded ZIP file not found.');
  }

  if (!hasValidZipMagicBytes(zipFilePath)) {
    throw new Error('Invalid file signature. Only genuine ZIP archives are allowed.');
  }

  const zip = new AdmZip(zipFilePath);
  const entries = zip.getEntries();

  if (entries.length === 0) {
    throw new Error('The uploaded ZIP archive is empty.');
  }

  if (entries.length > env.maxZipFiles) {
    throw new Error(
      `ZIP archive contains ${entries.length} entries, exceeding the maximum allowed limit of ${env.maxZipFiles}.`
    );
  }

  const resolvedDest = path.resolve(destDir);
  fs.mkdirSync(resolvedDest, { recursive: true });

  let totalUncompressedSize = 0;
  const extractedFiles = [];

  for (const entry of entries) {
    const rawName = entry.entryName;

    // Reject absolute paths, Windows drive letters, null bytes, or traversal segments
    if (
      rawName.includes('\0') ||
      path.isAbsolute(rawName) ||
      /^[a-zA-Z]:/.test(rawName) ||
      rawName.split(/[/\\]/).includes('..')
    ) {
      throw new Error(`Unsafe ZIP entry path detected (path traversal blocked): ${rawName}`);
    }

    // Reject symlinks (Unix mode 0120000 in external file attributes)
    const unixMode = (entry.header.attr >>> 16) & 0o170000;
    if (unixMode === 0o120000) {
      throw new Error(`Symbolic links are not permitted in uploaded archives: ${rawName}`);
    }

    const targetPath = path.resolve(resolvedDest, rawName);
    if (targetPath !== resolvedDest && !targetPath.startsWith(resolvedDest + path.sep)) {
      throw new Error(`Zip Slip attempt blocked for entry: ${rawName}`);
    }

    if (entry.isDirectory) {
      fs.mkdirSync(targetPath, { recursive: true });
      continue;
    }

    totalUncompressedSize += entry.header.size || 0;
    if (totalUncompressedSize > env.maxZipUncompressedBytes) {
      throw new Error('ZIP uncompressed size exceeds the 100 MB safety limit.');
    }

    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
    const data = entry.getData();
    fs.writeFileSync(targetPath, data);
    extractedFiles.push(targetPath);
  }

  return {
    extractedRoot: resolvedDest,
    fileCount: extractedFiles.length,
    totalBytes: totalUncompressedSize,
  };
}

/**
 * Recursively removes a temporary directory or file safely.
 */
function cleanupPath(targetPath) {
  if (!targetPath) return;
  try {
    if (fs.existsSync(targetPath)) {
      fs.rmSync(targetPath, { recursive: true, force: true });
    }
  } catch {
    // Best-effort cleanup; never throw during cleanup
  }
}

module.exports = {
  hasValidZipMagicBytes,
  safeExtractZip,
  cleanupPath,
};
