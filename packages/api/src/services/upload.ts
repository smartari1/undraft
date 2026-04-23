import JSZip from 'jszip';
import { lookup } from 'mime-types';
import type { StorageAdapter } from '../storage/interface.js';
import { sha256 } from '../lib/hash.js';
import { validateFileEntry, findEntryPoint, shouldSkipFile } from '../lib/validate.js';
import { classifyFile, generateViewerHtml, generateAutoIndex } from './viewer.js';

const MAX_ZIP_SIZE = 50 * 1024 * 1024; // 50MB free tier

export interface ExtractedFile {
  path: string;
  contentHash: string;
  sizeBytes: number;
  mimeType: string;
}

export interface UploadResult {
  entryPoint: string;
  files: ExtractedFile[];
  totalSize: number;
}

export class UploadService {
  constructor(private storage: StorageAdapter) {}

  async processZip(zipBuffer: Buffer): Promise<UploadResult> {
    if (zipBuffer.length > MAX_ZIP_SIZE) {
      throw new Error(`ZIP file exceeds maximum size of ${MAX_ZIP_SIZE} bytes`);
    }

    const zip = await JSZip.loadAsync(zipBuffer);
    const filePaths: string[] = [];
    const extractedFiles: ExtractedFile[] = [];
    let totalSize = 0;

    // Collect all file paths (skip directories and metadata files)
    zip.forEach((relativePath, entry) => {
      if (!entry.dir && !shouldSkipFile(relativePath)) {
        filePaths.push(relativePath);
      }
    });

    // Find entry point (may be null for ZIPs without index.html)
    let entryPoint = findEntryPoint(filePaths);

    // Process each file
    for (const filePath of filePaths) {
      const entry = zip.file(filePath);
      if (!entry) continue;

      const data = await entry.async('nodebuffer');
      const sizeBytes = data.length;

      // Validate
      const validation = validateFileEntry(filePath, sizeBytes);
      if (!validation.valid) {
        throw new Error(validation.reason);
      }

      // Hash and store
      const contentHash = sha256(data);
      const mimeType = lookup(filePath) || 'application/octet-stream';

      // Content-addressable: only store if not already present
      const exists = await this.storage.exists(contentHash);
      if (!exists) {
        await this.storage.put(contentHash, data, mimeType);
      }

      totalSize += sizeBytes;
      extractedFiles.push({ path: filePath, contentHash, sizeBytes, mimeType });
    }

    // If no index.html found, generate an auto-index page
    if (!entryPoint) {
      const autoIndexHtml = generateAutoIndex(filePaths);
      const indexBuffer = Buffer.from(autoIndexHtml, 'utf-8');
      const indexHash = sha256(indexBuffer);
      const indexExists = await this.storage.exists(indexHash);
      if (!indexExists) {
        await this.storage.put(indexHash, indexBuffer, 'text/html');
      }
      totalSize += indexBuffer.length;
      extractedFiles.push({
        path: 'index.html',
        contentHash: indexHash,
        sizeBytes: indexBuffer.length,
        mimeType: 'text/html',
      });
      entryPoint = 'index.html';
    }

    return { entryPoint, files: extractedFiles, totalSize };
  }

  async processSingleFile(filename: string, fileBuffer: Buffer): Promise<UploadResult> {
    if (fileBuffer.length > MAX_ZIP_SIZE) {
      throw new Error(`File exceeds maximum size of ${MAX_ZIP_SIZE} bytes`);
    }

    // Sanitize filename: strip directory components
    const safeName = filename.split('/').pop()?.split('\\').pop() || filename;

    // Validate extension and patterns (skip per-file size check — we already checked total above)
    const validation = validateFileEntry(safeName, fileBuffer.length);
    if (!validation.valid) {
      throw new Error(validation.reason);
    }

    const category = classifyFile(safeName);
    const mimeType = lookup(safeName) || 'application/octet-stream';
    const extractedFiles: ExtractedFile[] = [];
    let totalSize = 0;

    if (category === 'html') {
      // HTML files become index.html directly -- no wrapper needed
      const contentHash = sha256(fileBuffer);
      const exists = await this.storage.exists(contentHash);
      if (!exists) {
        await this.storage.put(contentHash, fileBuffer, 'text/html');
      }
      totalSize += fileBuffer.length;
      extractedFiles.push({
        path: 'index.html',
        contentHash,
        sizeBytes: fileBuffer.length,
        mimeType: 'text/html',
      });
    } else {
      // Non-HTML: store original file + generate HTML wrapper

      // 1. Store the original file
      const contentHash = sha256(fileBuffer);
      const exists = await this.storage.exists(contentHash);
      if (!exists) {
        await this.storage.put(contentHash, fileBuffer, mimeType);
      }
      totalSize += fileBuffer.length;
      extractedFiles.push({
        path: safeName,
        contentHash,
        sizeBytes: fileBuffer.length,
        mimeType,
      });

      // 2. Generate and store the HTML viewer wrapper
      const textCategories = ['code', 'markdown', 'csv'];
      const textContent = textCategories.includes(category) ? fileBuffer.toString('utf-8') : undefined;
      const viewerHtml = generateViewerHtml(safeName, category, textContent);
      const viewerBuffer = Buffer.from(viewerHtml, 'utf-8');
      const viewerHash = sha256(viewerBuffer);
      const viewerExists = await this.storage.exists(viewerHash);
      if (!viewerExists) {
        await this.storage.put(viewerHash, viewerBuffer, 'text/html');
      }
      totalSize += viewerBuffer.length;
      extractedFiles.push({
        path: 'index.html',
        contentHash: viewerHash,
        sizeBytes: viewerBuffer.length,
        mimeType: 'text/html',
      });
    }

    return {
      entryPoint: 'index.html',
      files: extractedFiles,
      totalSize,
    };
  }
}
