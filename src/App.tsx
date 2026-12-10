import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Wifi,
  Utensils,
  Car,
  Phone,
  Mail,
  MapPin,
  Clock,
  Sparkles,
  ArrowRight,
  Star,
  Check,
  ShieldCheck,
  Award,
  ChevronLeft,
  ChevronRight,
  Sliders,
  Send,
  Lock,
  Instagram,
  Facebook,
  Grid,
  Menu,
  X,
  Trash2,
  Plus,
  Edit3,
  Upload,
  Unlock,
  Settings,
  Database,
  RefreshCw,
  History,
  Eye,
  Video
} from 'lucide-react';

import { ROOMS, AMENITIES, GALLERY_ITEMS, TESTIMONIALS, SAFARI_LODGE_LOGO } from './data';
import { Room, BookingSubmission, GalleryItem, Testimonial, Amenity } from './types';
import BookingModal from './components/BookingModal';
import WhatsAppFloat from './components/WhatsAppFloat';

const slideVariants = {
  enter: (dir: 'left' | 'right') => ({
    x: dir === 'right' ? '100%' : '-100%',
    opacity: 0,
    scale: 0.95
  }),
  center: {
    x: 0,
    opacity: 1,
    scale: 1,
    transition: {
      x: { type: 'spring', stiffness: 300, damping: 30 },
      opacity: { duration: 0.4 },
      scale: { duration: 0.4 }
    }
  },
  exit: (dir: 'left' | 'right') => ({
    x: dir === 'right' ? '-100%' : '100%',
    opacity: 0,
    scale: 0.95,
    transition: {
      x: { type: 'spring', stiffness: 300, damping: 30 },
      opacity: { duration: 0.3 },
      scale: { duration: 0.4 }
    }
  })
};

const HERO_VIDEO_DB_NAME = 'safari_lodge_media_db';
const HERO_VIDEO_STORE = 'hero_media';
const HERO_VIDEO_KEY = 'hero_bg_video';

const openMediaDB = (): Promise<IDBDatabase> => {
  return new Promise((resolve, reject) => {
    const request = window.indexedDB.open(HERO_VIDEO_DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(HERO_VIDEO_STORE)) {
        db.createObjectStore(HERO_VIDEO_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
};

const saveHeroVideoToIDB = async (blob: Blob): Promise<void> => {
  const db = await openMediaDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(HERO_VIDEO_STORE, 'readwrite');
    tx.objectStore(HERO_VIDEO_STORE).put(blob, HERO_VIDEO_KEY);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
};

const loadHeroVideoFromIDB = async (): Promise<Blob | null> => {
  const db = await openMediaDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(HERO_VIDEO_STORE, 'readonly');
    const req = tx.objectStore(HERO_VIDEO_STORE).get(HERO_VIDEO_KEY);
    req.onsuccess = () => {
      db.close();
      resolve(req.result instanceof Blob ? req.result : null);
    };
    req.onerror = () => {
      db.close();
      reject(req.error);
    };
  });
};

const clearHeroVideoFromIDB = async (): Promise<void> => {
  const db = await openMediaDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(HERO_VIDEO_STORE, 'readwrite');
    tx.objectStore(HERO_VIDEO_STORE).delete(HERO_VIDEO_KEY);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
};

const UPDATES_VIDEO_KEY = 'updates_video_file';

const saveUpdatesVideoToIDB = async (blob: Blob): Promise<void> => {
  const db = await openMediaDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(HERO_VIDEO_STORE, 'readwrite');
    tx.objectStore(HERO_VIDEO_STORE).put(blob, UPDATES_VIDEO_KEY);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
};

const loadUpdatesVideoFromIDB = async (): Promise<Blob | null> => {
  const db = await openMediaDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(HERO_VIDEO_STORE, 'readonly');
    const req = tx.objectStore(HERO_VIDEO_STORE).get(UPDATES_VIDEO_KEY);
    req.onsuccess = () => {
      db.close();
      resolve(req.result instanceof Blob ? req.result : null);
    };
    req.onerror = () => {
      db.close();
      reject(req.error);
    };
  });
};

const clearUpdatesVideoFromIDB = async (): Promise<void> => {
  const db = await openMediaDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(HERO_VIDEO_STORE, 'readwrite');
    tx.objectStore(HERO_VIDEO_STORE).delete(UPDATES_VIDEO_KEY);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
};

interface UploadResult {
  url: string | null;
  serverError?: string;
  offline?: boolean;
}

const MAX_UPLOAD_BYTES = 500 * 1024 * 1024;
const DIRECT_UPLOAD_MAX_BYTES = 4 * 1024 * 1024;
const DEFAULT_PARALLEL_CHUNK_BYTES = 4 * 1024 * 1024;
const FALLBACK_CHUNK_SIZES = [2 * 1024 * 1024, 900 * 1024, 512 * 1024];
const PARALLEL_UPLOAD_CONCURRENCY = 4;

// Keeps uploaded videos playing instantaneously from local memory while live visitors stream from ./uploads/...
const uploadedVideoPreviewCache = new Map<string, string>();
if (typeof window !== 'undefined') {
  const preResolved = (window as Window & { __safariHeroVideoBlobMap?: Record<string, string> }).__safariHeroVideoBlobMap;
  if (preResolved && typeof preResolved === 'object') {
    Object.entries(preResolved).forEach(([k, v]) => {
      if (k && v) uploadedVideoPreviewCache.set(k, v);
    });
  }
}

const cleanupWarmHeroVideos = () => {
  if (typeof window === 'undefined') return;
  const w = window as Window & { __safariHeroVideoWarmEls?: HTMLVideoElement[] };
  if (Array.isArray(w.__safariHeroVideoWarmEls) && w.__safariHeroVideoWarmEls.length > 0) {
    w.__safariHeroVideoWarmEls.forEach((el) => {
      try {
        el.pause();
        el.removeAttribute('src');
        el.load();
      } catch {}
    });
    w.__safariHeroVideoWarmEls = [];
  }
};

let cachedServerUploadLimits: { perRequestBytes: number; chunkBytes: number } | null = null;

const getServerUploadLimits = async (): Promise<{ perRequestBytes: number; chunkBytes: number }> => {
  const savedChunk = Number(sessionStorage.getItem('safari_working_chunk_bytes') || '0');
  if (cachedServerUploadLimits) {
    return savedChunk > 0
      ? { ...cachedServerUploadLimits, chunkBytes: Math.min(cachedServerUploadLimits.chunkBytes, savedChunk) }
      : cachedServerUploadLimits;
  }
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 2000);
    const res = await fetch('./api.php?action=upload_limits', { cache: 'no-store', signal: controller.signal });
    window.clearTimeout(timer);
    const ct = res.headers.get('content-type') || '';
    if (res.ok && ct.includes('application/json')) {
      const data = await res.json();
      if (data && data.ok) {
        const perRequestBytes = Number(data.serverPerRequestBytes) || DIRECT_UPLOAD_MAX_BYTES;
        const chunkBytes = Number(data.recommendedChunkBytes) || DEFAULT_PARALLEL_CHUNK_BYTES;
        cachedServerUploadLimits = { perRequestBytes, chunkBytes };
        return savedChunk > 0
          ? { perRequestBytes, chunkBytes: Math.min(chunkBytes, savedChunk) }
          : cachedServerUploadLimits;
      }
    }
  } catch {
    // Fallback to safe defaults when offline or timed out
  }
  return {
    perRequestBytes: DIRECT_UPLOAD_MAX_BYTES,
    chunkBytes: savedChunk > 0 ? savedChunk : DEFAULT_PARALLEL_CHUNK_BYTES
  };
};

// Relocates MP4 'moov' atom before 'mdat' (faststart) in <50ms without re-encoding so videos start playing instantly
const MP4_CONTAINER_TYPES = new Set(['moov', 'trak', 'mdia', 'minf', 'stbl', 'edts', 'udta', 'mvex']);

const readBoxTypeAscii = (bytes: Uint8Array, offset: number): string =>
  String.fromCharCode(bytes[offset], bytes[offset + 1], bytes[offset + 2], bytes[offset + 3]);

const patchMoovChunkOffsets = (
  moovBytes: Uint8Array,
  mdatStart: number,
  moovStart: number,
  shiftBytes: number
): boolean => {
  const view = new DataView(moovBytes.buffer, moovBytes.byteOffset, moovBytes.byteLength);

  const walk = (start: number, end: number): boolean => {
    let pos = start;
    while (pos + 8 <= end) {
      let boxSize = view.getUint32(pos, false);
      const boxType = readBoxTypeAscii(moovBytes, pos + 4);
      let headerSize = 8;
      if (boxSize === 1) {
        if (pos + 16 > end) return false;
        boxSize = Number(view.getBigUint64(pos + 8, false));
        headerSize = 16;
      } else if (boxSize === 0) {
        boxSize = end - pos;
      }
      if (boxSize < headerSize || pos + boxSize > end) return false;

      if (MP4_CONTAINER_TYPES.has(boxType)) {
        if (!walk(pos + headerSize, pos + boxSize)) return false;
      } else if (boxType === 'stco') {
        if (pos + headerSize + 8 > pos + boxSize) return false;
        const entryCount = view.getUint32(pos + headerSize + 4, false);
        const entriesStart = pos + headerSize + 8;
        if (entriesStart + entryCount * 4 > pos + boxSize) return false;
        for (let i = 0; i < entryCount; i++) {
          const entryPos = entriesStart + i * 4;
          const chunkOffset = view.getUint32(entryPos, false);
          if (chunkOffset >= mdatStart && chunkOffset < moovStart) {
            const updated = chunkOffset + shiftBytes;
            if (updated > 0xffffffff) return false;
            view.setUint32(entryPos, updated, false);
          }
        }
      } else if (boxType === 'co64') {
        if (pos + headerSize + 8 > pos + boxSize) return false;
        const entryCount = view.getUint32(pos + headerSize + 4, false);
        const entriesStart = pos + headerSize + 8;
        if (entriesStart + entryCount * 8 > pos + boxSize) return false;
        for (let i = 0; i < entryCount; i++) {
          const entryPos = entriesStart + i * 8;
          const chunkOffset = view.getBigUint64(entryPos, false);
          if (chunkOffset >= BigInt(mdatStart) && chunkOffset < BigInt(moovStart)) {
            view.setBigUint64(entryPos, chunkOffset + BigInt(shiftBytes), false);
          }
        }
      }
      pos += boxSize;
    }
    return true;
  };

  return walk(0, moovBytes.byteLength);
};

const ensureMp4FastStart = async (file: File): Promise<File> => {
  const isMp4 = /\.(mp4|m4v)$/i.test(file.name) || file.type === 'video/mp4';
  if (!isMp4 || file.size < 64 || file.size > MAX_UPLOAD_BYTES) return file;

  try {
    const boxes: Array<{ type: string; offset: number; size: number }> = [];
    let offset = 0;
    let safetyCount = 0;
    while (offset + 8 <= file.size && safetyCount < 256) {
      safetyCount++;
      const headerBuf = await file.slice(offset, Math.min(file.size, offset + 16)).arrayBuffer();
      if (headerBuf.byteLength < 8) return file;
      const bytes = new Uint8Array(headerBuf);
      const view = new DataView(headerBuf);
      let size = view.getUint32(0, false);
      const type = readBoxTypeAscii(bytes, 4);
      let headerSize = 8;
      if (size === 1) {
        if (headerBuf.byteLength < 16) return file;
        size = Number(view.getBigUint64(8, false));
        headerSize = 16;
      } else if (size === 0) {
        size = file.size - offset;
      }
      if (!Number.isFinite(size) || size < headerSize || offset + size > file.size) {
        return file;
      }
      boxes.push({ type, offset, size });
      offset += size;
    }

    if (boxes.some((b) => b.type === 'moof' || b.type === 'mfra' || b.type === 'sidx')) {
      return file;
    }
    const moov = boxes.find((b) => b.type === 'moov');
    const mdat = boxes.find((b) => b.type === 'mdat');
    if (!moov || !mdat || moov.offset < mdat.offset || moov.size > 32 * 1024 * 1024) {
      return file;
    }

    const moovBuf = await file.slice(moov.offset, moov.offset + moov.size).arrayBuffer();
    const moovBytes = new Uint8Array(moovBuf);
    if (!patchMoovChunkOffsets(moovBytes, mdat.offset, moov.offset, moov.size)) {
      return file;
    }

    const parts: BlobPart[] = [];
    if (mdat.offset > 0) {
      parts.push(file.slice(0, mdat.offset));
    }
    parts.push(moovBytes);
    parts.push(file.slice(mdat.offset, moov.offset));
    const afterMoov = moov.offset + moov.size;
    if (afterMoov < file.size) {
      parts.push(file.slice(afterMoov, file.size));
    }
    return new File(parts, file.name, {
      type: file.type || 'video/mp4',
      lastModified: file.lastModified
    });
  } catch {
    return file;
  }
};

const createUploadSessionId = (): string => {
  const bytes = new Uint8Array(12);
  window.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
};

const uploadSingleRequest = (
  file: File,
  onProgress?: (percent: number) => void
): Promise<UploadResult & { needsChunkFallback?: boolean }> => {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', './api.php?action=upload', true);
    xhr.upload.onprogress = (event) => {
      if (onProgress && event.lengthComputable && event.total > 0) {
        onProgress(Math.min(99, Math.round((event.loaded / event.total) * 100)));
      }
    };
    xhr.onload = () => {
      const contentType = xhr.getResponseHeader('content-type') || '';
      if (!contentType.includes('application/json')) {
        if (xhr.status === 413) {
          resolve({ url: null, needsChunkFallback: true });
          return;
        }
        resolve({ url: null, offline: true });
        return;
      }
      try {
        const data = JSON.parse(xhr.responseText || '{}');
        if (xhr.status >= 200 && xhr.status < 300 && data && data.ok && typeof data.url === 'string' && data.url.trim() !== '') {
          if (onProgress) onProgress(100);
          resolve({ url: data.url.trim() });
          return;
        }
        const errMsg = String(data?.error || '');
        if (xhr.status === 413 || /post_max_size|upload_max_filesize|exceeds server/i.test(errMsg)) {
          resolve({ url: null, needsChunkFallback: true });
          return;
        }
        resolve({ url: null, serverError: errMsg || `Server upload failed (HTTP ${xhr.status})` });
      } catch {
        resolve({ url: null, offline: true });
      }
    };
    xhr.onerror = () => resolve({ url: null, offline: true });
    const formData = new FormData();
    formData.append('file', file);
    xhr.send(formData);
  });
};

const uploadSingleChunkXHR = (
  uploadId: string,
  chunkIndex: number,
  totalChunks: number,
  fileName: string,
  chunkBlob: Blob,
  onChunkProgress: (loadedBytes: number) => void
): Promise<{ ok: boolean; needsSmallerChunks?: boolean; serverError?: string; offline?: boolean }> => {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', './api.php?action=upload_chunk', true);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onChunkProgress(Math.min(chunkBlob.size, event.loaded));
      }
    };
    xhr.onload = () => {
      const contentType = xhr.getResponseHeader('content-type') || '';
      if (!contentType.includes('application/json')) {
        if (xhr.status === 413) {
          resolve({ ok: false, needsSmallerChunks: true });
          return;
        }
        resolve({ ok: false, offline: true });
        return;
      }
      try {
        const data = JSON.parse(xhr.responseText || '{}');
        if (xhr.status >= 200 && xhr.status < 300 && data && data.ok) {
          onChunkProgress(chunkBlob.size);
          resolve({ ok: true });
          return;
        }
        const errMsg = String(data?.error || '');
        if (xhr.status === 413 || /post_max_size|upload_max_filesize|exceeds server/i.test(errMsg)) {
          resolve({ ok: false, needsSmallerChunks: true, serverError: errMsg });
          return;
        }
        resolve({ ok: false, serverError: errMsg || `Server chunk upload failed (HTTP ${xhr.status})` });
      } catch {
        resolve({ ok: false, offline: true });
      }
    };
    xhr.onerror = () => resolve({ ok: false, offline: true });

    const formData = new FormData();
    formData.append('uploadId', uploadId);
    formData.append('chunkIndex', String(chunkIndex));
    formData.append('totalChunks', String(totalChunks));
    formData.append('fileName', fileName);
    formData.append('chunk', chunkBlob, fileName);
    xhr.send(formData);
  });
};

const uploadFileInChunks = async (
  file: File,
  chunkSize = DEFAULT_PARALLEL_CHUNK_BYTES,
  onProgress?: (percent: number) => void
): Promise<UploadResult> => {
  const totalChunks = Math.max(1, Math.ceil(file.size / chunkSize));
  const uploadId = createUploadSessionId();
  const chunkLoadedBytes = new Array<number>(totalChunks).fill(0);

  const reportAggregateProgress = () => {
    if (!onProgress || file.size <= 0) return;
    const totalLoaded = chunkLoadedBytes.reduce((sum, val) => sum + val, 0);
    onProgress(Math.min(98, Math.round((totalLoaded / file.size) * 98)));
  };

  const sendChunkWithRetry = async (chunkIndex: number) => {
    const start = chunkIndex * chunkSize;
    const end = Math.min(file.size, start + chunkSize);
    const chunkBlob = file.slice(start, end);

    let lastRes: { ok: boolean; needsSmallerChunks?: boolean; serverError?: string; offline?: boolean } = {
      ok: false,
      offline: true
    };
    for (let attempt = 0; attempt < 3; attempt++) {
      chunkLoadedBytes[chunkIndex] = 0;
      lastRes = await uploadSingleChunkXHR(
        uploadId,
        chunkIndex,
        totalChunks,
        file.name,
        chunkBlob,
        (loaded) => {
          chunkLoadedBytes[chunkIndex] = loaded;
          reportAggregateProgress();
        }
      );
      if (lastRes.ok || lastRes.needsSmallerChunks) {
        return lastRes;
      }
      if (attempt < 2) {
        await new Promise((r) => setTimeout(r, 350 * (attempt + 1)));
      }
    }
    return lastRes;
  };

  const firstResult = await sendChunkWithRetry(0);
  if (!firstResult.ok) {
    if (firstResult.needsSmallerChunks) {
      const nextSmallerSize = FALLBACK_CHUNK_SIZES.find((size) => size < chunkSize);
      if (nextSmallerSize) {
        sessionStorage.setItem('safari_working_chunk_bytes', String(nextSmallerSize));
        return await uploadFileInChunks(file, nextSmallerSize, onProgress);
      }
      return { url: null, serverError: 'Server rejected upload chunk (HTTP 413 payload limit)' };
    }
    if (firstResult.offline) {
      return { url: null, offline: true };
    }
    return { url: null, serverError: firstResult.serverError || 'Server chunk upload failed' };
  }

  let nextChunkIndex = 1;
  let failureResult: UploadResult | null = null;
  const workerCount = Math.min(PARALLEL_UPLOAD_CONCURRENCY, Math.max(1, totalChunks - 1));

  const runWorker = async () => {
    while (!failureResult) {
      const currentIndex = nextChunkIndex++;
      if (currentIndex >= totalChunks) break;

      const chunkRes = await sendChunkWithRetry(currentIndex);
      if (!chunkRes.ok) {
        failureResult = chunkRes.offline
          ? { url: null, offline: true }
          : { url: null, serverError: chunkRes.serverError || 'Server chunk upload failed' };
        break;
      }
    }
  };

  if (totalChunks > 1) {
    await Promise.all(Array.from({ length: workerCount }, () => runWorker()));
  }

  if (failureResult) {
    return failureResult;
  }

  if (onProgress) onProgress(99);

  const finalizeRes = await fetch('./api.php?action=finalize_upload', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      uploadId,
      totalChunks,
      fileName: file.name
    })
  });
  const contentType = finalizeRes.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    return { url: null, offline: true };
  }
  const finalizeData = await finalizeRes.json();
  if (!finalizeRes.ok || !finalizeData || !finalizeData.ok || typeof finalizeData.url !== 'string' || finalizeData.url.trim() === '') {
    return { url: null, serverError: finalizeData?.error || `Failed saving video (HTTP ${finalizeRes.status})` };
  }

  if (onProgress) onProgress(100);
  return { url: finalizeData.url.trim() };
};

const uploadFileToServer = async (
  file: File,
  onProgress?: (percent: number) => void
): Promise<UploadResult> => {
  if (file.size > MAX_UPLOAD_BYTES) {
    return { url: null, serverError: 'File exceeds maximum 500 MB upload limit' };
  }

  try {
    const [preparedFile, limits] = await Promise.all([
      ensureMp4FastStart(file),
      getServerUploadLimits()
    ]);

    if (preparedFile.size <= Math.min(DIRECT_UPLOAD_MAX_BYTES, limits.perRequestBytes)) {
      const direct = await uploadSingleRequest(preparedFile, onProgress);
      if (direct.needsChunkFallback && preparedFile.size > FALLBACK_CHUNK_SIZES[FALLBACK_CHUNK_SIZES.length - 1]) {
        if (onProgress) onProgress(0);
        return await uploadFileInChunks(preparedFile, limits.chunkBytes, onProgress);
      }
      if (direct.needsChunkFallback) {
        return { url: null, serverError: 'File exceeds server upload size limit (HTTP 413)' };
      }
      return direct;
    }

    return await uploadFileInChunks(preparedFile, limits.chunkBytes, onProgress);
  } catch {
    return { url: null, offline: true };
  }
};

const safeSetLocalStorage = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Ignore browser quota limits when storing full-resolution fallback data locally
  }
};

const preloadedImageUrls = new Set<string>();
const preloadedImageElements: HTMLImageElement[] = [];
const preloadImageUrl = (url: string | undefined, priority: 'high' | 'auto' = 'auto') => {
  const clean = (url || '').trim();
  if (!clean || clean.startsWith('data:') || clean.startsWith('blob:') || preloadedImageUrls.has(clean)) {
    return;
  }
  preloadedImageUrls.add(clean);
  const img = new Image();
  img.decoding = 'async';
  img.referrerPolicy = 'no-referrer';
  if (priority === 'high' && 'fetchPriority' in img) {
    (img as HTMLImageElement & { fetchPriority?: string }).fetchPriority = 'high';
  }
  img.onload = () => {
    if (typeof img.decode === 'function') {
      img.decode().catch(() => {});
    }
  };
  img.src = clean;
  preloadedImageElements.push(img);
};

// Near-lossless 2K WebP optimization (94% quality, max 2560px) — keeps crisp photographic detail with fast web delivery
const optimizeImageForWeb = async (file: File, maxDimension = 2560): Promise<File> => {
  const lowerName = file.name.toLowerCase();
  if (
    lowerName.endsWith('.svg') ||
    lowerName.endsWith('.gif') ||
    file.type === 'image/svg+xml' ||
    file.type === 'image/gif' ||
    file.size <= 180 * 1024
  ) {
    return file;
  }

  try {
    let sourceWidth = 0;
    let sourceHeight = 0;
    let bitmap: ImageBitmap | null = null;
    let fallbackImg: HTMLImageElement | null = null;
    let fallbackObjectUrl: string | null = null;

    if (typeof createImageBitmap === 'function') {
      try {
        bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
        sourceWidth = bitmap.width;
        sourceHeight = bitmap.height;
      } catch {
        bitmap = null;
      }
    }

    if (!bitmap) {
      fallbackObjectUrl = URL.createObjectURL(file);
      fallbackImg = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Image decode failed'));
        el.src = fallbackObjectUrl as string;
      });
      sourceWidth = fallbackImg.naturalWidth || fallbackImg.width;
      sourceHeight = fallbackImg.naturalHeight || fallbackImg.height;
    }

    if (sourceWidth <= 0 || sourceHeight <= 0) {
      if (bitmap) bitmap.close();
      if (fallbackObjectUrl) URL.revokeObjectURL(fallbackObjectUrl);
      return file;
    }

    const scale = Math.min(1, maxDimension / Math.max(sourceWidth, sourceHeight));
    const targetWidth = Math.max(1, Math.round(sourceWidth * scale));
    const targetHeight = Math.max(1, Math.round(sourceHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      if (bitmap) bitmap.close();
      if (fallbackObjectUrl) URL.revokeObjectURL(fallbackObjectUrl);
      return file;
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    if (bitmap) {
      ctx.drawImage(bitmap, 0, 0, targetWidth, targetHeight);
      bitmap.close();
    } else if (fallbackImg) {
      ctx.drawImage(fallbackImg, 0, 0, targetWidth, targetHeight);
      if (fallbackObjectUrl) URL.revokeObjectURL(fallbackObjectUrl);
    }

    const encodeCanvas = (mime: string, quality: number) =>
      new Promise<Blob | null>((resolve) => canvas.toBlob((b) => resolve(b), mime, quality));

    let outBlob = await encodeCanvas('image/webp', 0.94);
    let outExt = 'webp';
    let outMime = 'image/webp';

    if (!outBlob || outBlob.type !== 'image/webp') {
      const isPng = file.type === 'image/png' || lowerName.endsWith('.png');
      outMime = isPng ? 'image/png' : 'image/jpeg';
      outExt = isPng ? 'png' : 'jpg';
      outBlob = await encodeCanvas(outMime, 0.93);
    }

    if (!outBlob || outBlob.size === 0 || outBlob.size >= file.size) {
      return file;
    }

    const baseName = file.name.replace(/\.[^/.]+$/, '') || 'photo';
    return new File([outBlob], `${baseName}.${outExt}`, {
      type: outMime,
      lastModified: file.lastModified
    });
  } catch {
    return file;
  }
};

interface SmoothImageProps {
  src: string;
  alt: string;
  className?: string;
  loading?: 'eager' | 'lazy';
  fetchPriority?: 'high' | 'low' | 'auto';
  placeholderClassName?: string;
  disableShimmer?: boolean;
}

const SmoothImage: React.FC<SmoothImageProps> = ({
  src,
  alt,
  className = '',
  loading = 'lazy',
  fetchPriority = 'auto',
  placeholderClassName = 'bg-teal-dark/10',
  disableShimmer = false
}) => {
  const imgRef = React.useRef<HTMLImageElement | null>(null);
  const [loaded, setLoaded] = useState(false);

  React.useLayoutEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      setLoaded(true);
    } else {
      setLoaded(false);
    }
  }, [src]);

  return (
    <>
      {!loaded && !disableShimmer && (
        <div
          aria-hidden="true"
          className={`absolute inset-0 animate-pulse pointer-events-none ${placeholderClassName}`}
        />
      )}
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        loading={loading}
        decoding="async"
        fetchPriority={fetchPriority}
        referrerPolicy="no-referrer"
        onLoad={() => setLoaded(true)}
        onError={() => setLoaded(true)}
        className={`${className} transition-[transform,opacity] duration-200 ${loaded ? 'opacity-100' : 'opacity-0'}`}
      />
    </>
  );
};

export default function App() {
  // Admin Token & Control Panel state (hidden by default unless unlocked with ?safari=B)
  const [isAdmin, setIsAdmin] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('safari') === 'B') {
      return true;
    }
    return sessionStorage.getItem('safari_cpanel_access') === 'B';
  });
  const [isAdminPanelOpen, setIsAdminPanelOpen] = useState(false);

  const buildThreeRooms = (sourceRooms?: Room[]): Room[] => {
    const pickValidImage = (candidate: string | undefined, fallbackUrl: string) => {
      if (
        candidate &&
        !candidate.includes('localhost:') &&
        !candidate.includes('127.0.0.1:') &&
        !candidate.includes('0.0.0.0:') &&
        !candidate.includes('/src/assets/images/') &&
        candidate !== '[object Object]'
      ) {
        return candidate;
      }
      return fallbackUrl;
    };

    return [
      {
        ...ROOMS[0],
        imageUrl: pickValidImage(sourceRooms?.[0]?.imageUrl, ROOMS[0].imageUrl),
        secondaryImageUrl: pickValidImage(sourceRooms?.[0]?.secondaryImageUrl, ROOMS[0].secondaryImageUrl || '')
      },
      {
        ...ROOMS[1],
        imageUrl: pickValidImage(sourceRooms?.[1]?.imageUrl, ROOMS[1].imageUrl),
        secondaryImageUrl: pickValidImage(sourceRooms?.[1]?.secondaryImageUrl, ROOMS[1].secondaryImageUrl || '')
      },
      {
        ...ROOMS[2],
        imageUrl: pickValidImage(sourceRooms?.[2]?.imageUrl, ROOMS[2].imageUrl),
        secondaryImageUrl: pickValidImage(sourceRooms?.[2]?.secondaryImageUrl, ROOMS[2].secondaryImageUrl || '')
      }
    ];
  };

  // Dynamic state loaded on mount, using local storage or fallback to static data
  const [rooms, setRooms] = useState<Room[]>(() => {
    const clearedAllPhotos = localStorage.getItem('safari_clear_all_photos_v1');
    const saved = localStorage.getItem('safari_dynamic_rooms');
    const migrated3Boxes = localStorage.getItem('safari_rooms_3boxes_v1');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const baseRooms = !migrated3Boxes
            ? buildThreeRooms(parsed)
            : parsed.map((room, idx) => {
                const fallback = ROOMS.find(r => r.id === room.id) || ROOMS[idx];
                if (fallback) {
                  const isStale = !room.imageUrl ||
                                  room.imageUrl.includes('localhost:') ||
                                  room.imageUrl.includes('127.0.0.1:') ||
                                  room.imageUrl.includes('0.0.0.0:') ||
                                  room.imageUrl.includes('/src/assets/images/') ||
                                  room.imageUrl === '[object Object]';
                  const hasValidSecond = Boolean(
                    room.secondaryImageUrl &&
                    !room.secondaryImageUrl.includes('localhost:') &&
                    !room.secondaryImageUrl.includes('127.0.0.1:') &&
                    !room.secondaryImageUrl.includes('0.0.0.0:') &&
                    !room.secondaryImageUrl.includes('/src/assets/images/') &&
                    room.secondaryImageUrl !== '[object Object]'
                  );
                  return {
                    ...room,
                    imageUrl: isStale ? '' : room.imageUrl,
                    secondaryImageUrl: hasValidSecond ? room.secondaryImageUrl : ''
                  };
                }
                return room;
              });
          if (!clearedAllPhotos) {
            return baseRooms.map(room => ({ ...room, imageUrl: '', secondaryImageUrl: '' }));
          }
          return baseRooms;
        }
      } catch (e) {
        console.error(e);
      }
    }
    return buildThreeRooms();
  });

  const [roomPhotoIndices, setRoomPhotoIndices] = useState<Record<string, number>>({});

  const [galleryItems, setGalleryItems] = useState<GalleryItem[]>(() => {
    if (!localStorage.getItem('safari_clear_all_photos_v1')) {
      return GALLERY_ITEMS;
    }
    const saved = localStorage.getItem('safari_dynamic_gallery');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed;
        }
      } catch (e) {
        console.error(e);
      }
    }
    return GALLERY_ITEMS;
  });

  const ensureAirConditioningAmenity = (list: Amenity[]): Amenity[] => {
    const hasAc = list.some(
      a => a.id === 'air-conditioning' || a.name.toLowerCase().includes('air conditioning')
    );
    if (hasAc) return list;
    const acDefault = AMENITIES.find(a => a.id === 'air-conditioning');
    return acDefault ? [acDefault, ...list] : list;
  };

  const [amenities, setAmenities] = useState<Amenity[]>(() => {
    const saved = localStorage.getItem('safari_dynamic_amenities');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return ensureAirConditioningAmenity(parsed);
        }
      } catch (e) {
        console.error(e);
      }
    }
    return AMENITIES;
  });

  const [testimonials, setTestimonials] = useState<Testimonial[]>(() => {
    const saved = localStorage.getItem('safari_dynamic_testimonials');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed;
        }
      } catch (e) {
        console.error(e);
      }
    }
    return TESTIMONIALS;
  });

   const [heroBgImage, setHeroBgImage] = useState<string>(() => {
    if (!localStorage.getItem('safari_clear_all_photos_v1')) {
      return '';
    }
    const saved = localStorage.getItem('safari_dynamic_hero_bg');
    if (saved && saved !== 'undefined' && saved !== 'null' && saved.trim() !== '' && saved !== '[object Object]') {
      const isStale = saved.includes('localhost:') ||
                      saved.includes('127.0.0.1:') ||
                      saved.includes('0.0.0.0:') ||
                      saved.includes('/src/assets/images/');
      if (!isStale) {
        return saved;
      }
    }
    return '';
  });

  const [heroVideoPoster, setHeroVideoPoster] = useState<string>(() => {
    const saved = localStorage.getItem('safari_dynamic_hero_video_poster');
    if (saved && saved !== 'undefined' && saved !== 'null' && saved.trim() !== '' && !saved.startsWith('blob:')) {
      return saved.trim();
    }
    return '';
  });

  const [heroBgVideo, setHeroBgVideo] = useState<string>(() => {
    const saved = localStorage.getItem('safari_dynamic_hero_video');
    if (saved && saved !== 'undefined' && saved !== 'null' && saved.trim() !== '' && !saved.startsWith('blob:')) {
      return saved.trim();
    }
    return '';
  });
  const [uploadingHeroVideo, setUploadingHeroVideo] = useState(false);
  const [heroVideoProgress, setHeroVideoProgress] = useState<number | null>(null);
  const [heroVideoReady, setHeroVideoReady] = useState(false);
  const [heroCacheRevision, setHeroCacheRevision] = useState(0);
  const [allowTourPreload, setAllowTourPreload] = useState(false);
  const heroVideoBlobUrlRef = React.useRef<string | null>(null);
  const heroVideoElRef = React.useRef<HTMLVideoElement | null>(null);
  const tourSectionRef = React.useRef<HTMLElement | null>(null);
  const pendingHeroSeekTimeRef = React.useRef<number>(0);
  const heroStallCountRef = React.useRef<number>(0);
  const heroBufferCushionTimerRef = React.useRef<number | null>(null);
  const heroBufferingPauseRef = React.useRef<boolean>(false);

  const resolveHeroVideoMedia = (rawUrl: string): { isYoutube: boolean; src: string } => {
    const trimmed = rawUrl.trim();
    const ytMatch = trimmed.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
    if (ytMatch && ytMatch[1]) {
      const id = ytMatch[1];
      return {
        isYoutube: true,
        src: `https://www.youtube.com/embed/${id}?autoplay=1&mute=1&loop=1&playlist=${id}&controls=0&rel=0&playsinline=1&modestbranding=1`
      };
    }
    const preResolvedMap = typeof window !== 'undefined'
      ? (window as Window & { __safariHeroVideoBlobMap?: Record<string, string> }).__safariHeroVideoBlobMap
      : undefined;
    const cachedSrc = uploadedVideoPreviewCache.get(trimmed) || preResolvedMap?.[trimmed];
    if (cachedSrc && !uploadedVideoPreviewCache.has(trimmed)) {
      uploadedVideoPreviewCache.set(trimmed, cachedSrc);
    }
    return { isYoutube: false, src: cachedSrc || trimmed };
  };

  void heroCacheRevision;
  const resolvedHeroVideoSrc = heroBgVideo ? resolveHeroVideoMedia(heroBgVideo).src : '';

  useEffect(() => {
    heroStallCountRef.current = 0;
    heroBufferingPauseRef.current = false;
    if (heroBufferCushionTimerRef.current !== null) {
      window.clearTimeout(heroBufferCushionTimerRef.current);
      heroBufferCushionTimerRef.current = null;
    }
    if (!resolvedHeroVideoSrc) {
      setHeroVideoReady(false);
    } else {
      cleanupWarmHeroVideos();
      if (heroVideoElRef.current && 'fetchPriority' in heroVideoElRef.current) {
        (heroVideoElRef.current as HTMLVideoElement & { fetchPriority?: string }).fetchPriority = 'high';
      }
    }
  }, [resolvedHeroVideoSrc]);

  // 4-stream parallel Range pre-cacher + CacheStorage persistence so hero background video stops buffering permanently
  useEffect(() => {
    const trimmed = heroBgVideo.trim();
    if (
      !trimmed ||
      trimmed.startsWith('blob:') ||
      trimmed.startsWith('data:') ||
      resolveHeroVideoMedia(trimmed).isYoutube ||
      uploadedVideoPreviewCache.has(trimmed)
    ) {
      return;
    }

    let absUrl: URL;
    try {
      absUrl = new URL(trimmed, window.location.href);
      if (absUrl.origin !== window.location.origin) {
        return;
      }
    } catch {
      return;
    }

    let cancelled = false;
    const controller = new AbortController();

    const applyCachedBlob = (blob: Blob) => {
      if (cancelled) return;
      if (heroVideoBlobUrlRef.current) {
        URL.revokeObjectURL(heroVideoBlobUrlRef.current);
      }
      const blobUrl = URL.createObjectURL(blob);
      heroVideoBlobUrlRef.current = blobUrl;
      uploadedVideoPreviewCache.set(trimmed, blobUrl);
      if (heroVideoElRef.current) {
        pendingHeroSeekTimeRef.current = heroVideoElRef.current.currentTime || 0;
      }
      setAllowTourPreload(true);
      setHeroCacheRevision((v) => v + 1);
    };

    const run = async () => {
      try {
        const cache = 'caches' in window ? await caches.open('safari-video-cache-v1') : null;
        if (cache) {
          const hit = await cache.match(absUrl.href);
          if (hit) {
            const cachedBlob = await hit.blob();
            if (cachedBlob.size > 0) {
              applyCachedBlob(cachedBlob);
              return;
            }
          }
        }

        // Start pre-caching hero video rapidly (after above-the-fold load settles, max 650ms wait) so it feels instant like photos
        if (document.readyState !== 'complete') {
          await Promise.race([
            new Promise<void>((resolve) => window.addEventListener('load', () => resolve(), { once: true })),
            new Promise<void>((resolve) => setTimeout(resolve, 650))
          ]);
        } else {
          await new Promise((r) => setTimeout(r, 120));
        }
        if (cancelled) return;

        const headRes = await fetch(absUrl.href, { method: 'HEAD', signal: controller.signal });
        if (!headRes.ok || cancelled) return;

        const contentType = headRes.headers.get('content-type') || 'video/mp4';
        if (!contentType.startsWith('video/') && !contentType.includes('octet-stream')) return;

        const totalBytes = Number(headRes.headers.get('content-length') || '0');
        const acceptRanges = (headRes.headers.get('accept-ranges') || '').toLowerCase();
        if (totalBytes <= 0 || totalBytes > 200 * 1024 * 1024 || !acceptRanges.includes('bytes')) {
          return;
        }

        const chunkBytes = 2 * 1024 * 1024;
        const totalParts = Math.ceil(totalBytes / chunkBytes);
        const partBuffers = new Array<ArrayBuffer>(totalParts);
        let nextPart = 0;
        let singleFullBlob: Blob | null = null;

        const worker = async () => {
          while (!cancelled && !singleFullBlob) {
            const idx = nextPart++;
            if (idx >= totalParts) break;
            const start = idx * chunkBytes;
            const end = Math.min(totalBytes - 1, start + chunkBytes - 1);
            const res = await fetch(absUrl.href, {
              headers: { Range: `bytes=${start}-${end}` },
              signal: controller.signal
            });
            if (!res.ok || cancelled) throw new Error('Range fetch failed');
            if (res.status === 200 && idx === 0) {
              singleFullBlob = await res.blob();
              return;
            }
            if (res.status !== 206) throw new Error('Expected 206 Partial Content');
            partBuffers[idx] = await res.arrayBuffer();
          }
        };

        await Promise.all(
          Array.from({ length: Math.min(2, totalParts) }, () => worker())
        );
        if (cancelled) return;

        const fullBlob = singleFullBlob || new Blob(partBuffers, { type: contentType });
        if (cache && fullBlob.size > 0) {
          cache
            .put(absUrl.href, new Response(fullBlob, { headers: { 'Content-Type': contentType } }))
            .catch(() => {});
        }
        applyCachedBlob(fullBlob);
      } catch {
        // Fallback smoothly to native streaming if aborted or unsupported
      }
    };

    run();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [heroBgVideo]);

  // Prioritize hero video bandwidth first, then preload tour video once hero is smooth or scrolled near #updates
  useEffect(() => {
    if (!heroBgVideo.trim() || resolveHeroVideoMedia(heroBgVideo).isYoutube) {
      setAllowTourPreload(true);
      return;
    }
    const timer = window.setTimeout(() => setAllowTourPreload(true), 6000);
    const el = tourSectionRef.current;
    let observer: IntersectionObserver | null = null;
    if (el && 'IntersectionObserver' in window) {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            setAllowTourPreload(true);
            observer?.disconnect();
          }
        },
        { rootMargin: '600px 0px' }
      );
      observer.observe(el);
    }
    return () => {
      window.clearTimeout(timer);
      observer?.disconnect();
    };
  }, [heroBgVideo]);

  useEffect(() => {
    let active = true;
    const savedUrl = localStorage.getItem('safari_dynamic_hero_video');
    const mode = localStorage.getItem('safari_dynamic_hero_video_mode');
    if ((mode === 'upload' || !savedUrl) && typeof window !== 'undefined' && 'indexedDB' in window) {
      loadHeroVideoFromIDB()
        .then((blob) => {
          if (!active || !blob || serverConfigLoadedRef.current) return;
          if (heroVideoBlobUrlRef.current) {
            URL.revokeObjectURL(heroVideoBlobUrlRef.current);
          }
          const objectUrl = URL.createObjectURL(blob);
          heroVideoBlobUrlRef.current = objectUrl;
          setHeroBgVideo(objectUrl);
        })
        .catch((err) => console.error('Failed to load hero video from IndexedDB', err));
    }
    return () => {
      active = false;
      if (heroVideoBlobUrlRef.current) {
        URL.revokeObjectURL(heroVideoBlobUrlRef.current);
        heroVideoBlobUrlRef.current = null;
      }
    };
  }, []);

  // Extracts crisp near-lossless WebP poster from opening frame of hero video so hero paints at photo speed
  const extractVideoPosterFrame = (videoSrc: string): Promise<File | null> => {
    return new Promise((resolve) => {
      const video = document.createElement('video');
      let settled = false;
      const done = (file: File | null) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timeoutId);
        try {
          video.pause();
          video.removeAttribute('src');
          video.load();
        } catch {}
        resolve(file);
      };
      const timeoutId = window.setTimeout(() => done(null), 3500);
      video.muted = true;
      video.playsInline = true;
      video.preload = 'auto';

      const captureFrame = () => {
        try {
          const vw = video.videoWidth;
          const vh = video.videoHeight;
          if (!vw || !vh) {
            done(null);
            return;
          }
          const scale = Math.min(1, 1920 / Math.max(vw, vh));
          const cw = Math.max(1, Math.round(vw * scale));
          const ch = Math.max(1, Math.round(vh * scale));
          const canvas = document.createElement('canvas');
          canvas.width = cw;
          canvas.height = ch;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            done(null);
            return;
          }
          ctx.drawImage(video, 0, 0, cw, ch);
          canvas.toBlob(
            (blob) => {
              if (blob && blob.size > 0) {
                done(new File([blob], 'hero-poster.webp', { type: 'image/webp' }));
              } else {
                done(null);
              }
            },
            'image/webp',
            0.92
          );
        } catch {
          done(null);
        }
      };

      video.onloadeddata = () => {
        const dur = Number.isFinite(video.duration) ? video.duration : 0;
        const seekTarget = dur > 0.3 ? 0.1 : 0;
        if (seekTarget > 0) {
          video.onseeked = captureFrame;
          try {
            video.currentTime = seekTarget;
          } catch {
            captureFrame();
          }
        } else {
          captureFrame();
        }
      };
      video.onerror = () => done(null);
      video.src = videoSrc;
    });
  };

  // Compresses ONLY hero background video on cPanel server (visually lossless CRF-18 + strips muted audio + faststart)
  const triggerHeroVideoServerCompression = async (videoUrl: string) => {
    const clean = videoUrl.trim();
    if (!clean || (!clean.startsWith('./uploads/') && !clean.startsWith('uploads/'))) return;
    try {
      const res = await fetch('./api.php?action=optimize_hero_video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: clean })
      });
      const ct = res.headers.get('content-type') || '';
      if (!res.ok || !ct.includes('application/json')) return;
      const data = await res.json();
      if (data && data.ok && data.optimized) {
        if ('caches' in window) {
          try {
            const absOld = new URL(clean, window.location.href).href;
            caches.open('safari-video-cache-v1').then((c) => c.delete(absOld)).catch(() => {});
          } catch {}
        }
        if (typeof data.url === 'string' && data.url.trim() && data.url.trim() !== clean) {
          const nextUrl = data.url.trim();
          const prevPreview = uploadedVideoPreviewCache.get(clean);
          if (prevPreview) {
            uploadedVideoPreviewCache.set(nextUrl, prevPreview);
          }
          setHeroBgVideo(nextUrl);
          localStorage.setItem('safari_dynamic_hero_video', nextUrl);
        }
      }
    } catch {
      // Silently ignore when FFmpeg is unavailable on shared hosting
    }
  };

  const handleHeroVideoUpload = async (file: File) => {
    const isVideoMime = file.type.startsWith('video/');
    const isVideoExt = /\.(mp4|webm|mov|m4v|ogg)$/i.test(file.name);
    if (!isVideoMime && !isVideoExt) {
      triggerAdminStatus('⚠️ Please select a valid video file (MP4, WebM, MOV).');
      return;
    }

    // Play immediately from local memory so the hero background displays with zero wait
    const previousHeroVideo = heroBgVideo;
    if (heroVideoBlobUrlRef.current) {
      URL.revokeObjectURL(heroVideoBlobUrlRef.current);
    }
    const instantPreviewUrl = URL.createObjectURL(file);
    heroVideoBlobUrlRef.current = instantPreviewUrl;
    setHeroBgVideo(instantPreviewUrl);
    setUploadingHeroVideo(true);
    setHeroVideoProgress(0);

    try {
      const posterPromise = extractVideoPosterFrame(instantPreviewUrl).then(async (posterFile) => {
        if (!posterFile) return '';
        const up = await uploadFileToServer(posterFile);
        return up.url || '';
      });

      const [result, uploadedPosterUrl] = await Promise.all([
        uploadFileToServer(file, (pct) => setHeroVideoProgress(pct)),
        posterPromise
      ]);

      if (uploadedPosterUrl) {
        setHeroVideoPoster(uploadedPosterUrl);
        safeSetLocalStorage('safari_dynamic_hero_video_poster', uploadedPosterUrl);
      }

      if (result.url) {
        try {
          await clearHeroVideoFromIDB();
        } catch (err) {
          console.error(err);
        }
        uploadedVideoPreviewCache.set(result.url, instantPreviewUrl);
        setHeroBgVideo(result.url);
        localStorage.setItem('safari_dynamic_hero_video', result.url);
        localStorage.setItem('safari_dynamic_hero_video_mode', 'url');
        const savedLive = await syncToLiveSite(
          { heroBgVideo: result.url, heroVideoPoster: uploadedPosterUrl || heroVideoPoster },
          true
        );
        triggerHeroVideoServerCompression(result.url);
        if (savedLive) {
          triggerAdminStatus('🎬 Hero video saved to live site!');
        } else {
          markConfigDirty();
          triggerAdminStatus('🎬 Hero video uploaded! Click "Sync to Live" to publish.');
        }
        return;
      }

      if (result.serverError) {
        URL.revokeObjectURL(instantPreviewUrl);
        heroVideoBlobUrlRef.current = null;
        setHeroBgVideo(previousHeroVideo);
        triggerAdminStatus(`⚠️ Upload rejected by server: ${result.serverError}. Use a smaller file or paste a video URL.`);
        return;
      }

      await saveHeroVideoToIDB(file);
      localStorage.removeItem('safari_dynamic_hero_video');
      localStorage.setItem('safari_dynamic_hero_video_mode', 'upload');
      triggerAdminStatus('🎬 Preview video saved in this browser only (PHP backend offline).');
    } catch (err) {
      console.error('Failed to save hero video', err);
      triggerAdminStatus('⚠️ Failed to store video in browser storage.');
    } finally {
      setUploadingHeroVideo(false);
      setHeroVideoProgress(null);
    }
  };

  const handleClearHeroVideo = async () => {
    try {
      await clearHeroVideoFromIDB();
    } catch (err) {
      console.error('Failed to clear hero video from IndexedDB', err);
    }
    if (heroBgVideo && uploadedVideoPreviewCache.has(heroBgVideo)) {
      uploadedVideoPreviewCache.delete(heroBgVideo);
    }
    if (heroVideoBlobUrlRef.current) {
      URL.revokeObjectURL(heroVideoBlobUrlRef.current);
      heroVideoBlobUrlRef.current = null;
    }
    setHeroVideoReady(false);
    setHeroBgVideo('');
    setHeroVideoPoster('');
    localStorage.removeItem('safari_dynamic_hero_video');
    localStorage.removeItem('safari_dynamic_hero_video_mode');
    localStorage.removeItem('safari_dynamic_hero_video_poster');
    markConfigDirty();
    triggerAdminStatus('🔄 Hero background switched back to image!');
  };

  const [updatesVideoUrl, setUpdatesVideoUrl] = useState<string>(() => {
    const saved = localStorage.getItem('safari_dynamic_updates_video');
    if (saved && saved !== 'undefined' && saved !== 'null' && saved.trim() !== '' && !saved.startsWith('blob:')) {
      return saved.trim();
    }
    return '';
  });
  const [uploadingUpdatesVideo, setUploadingUpdatesVideo] = useState(false);
  const [updatesVideoProgress, setUpdatesVideoProgress] = useState<number | null>(null);
  const updatesVideoBlobUrlRef = React.useRef<string | null>(null);

  useEffect(() => {
    let active = true;
    const savedUrl = localStorage.getItem('safari_dynamic_updates_video');
    if (!savedUrl && typeof window !== 'undefined' && 'indexedDB' in window) {
      loadUpdatesVideoFromIDB()
        .then((blob) => {
          if (!active || !blob || serverConfigLoadedRef.current) return;
          if (updatesVideoBlobUrlRef.current) {
            URL.revokeObjectURL(updatesVideoBlobUrlRef.current);
          }
          const objectUrl = URL.createObjectURL(blob);
          updatesVideoBlobUrlRef.current = objectUrl;
          setUpdatesVideoUrl(objectUrl);
        })
        .catch((err) => console.error('Failed to load updates video from IndexedDB', err));
    }
    return () => {
      active = false;
      if (updatesVideoBlobUrlRef.current) {
        URL.revokeObjectURL(updatesVideoBlobUrlRef.current);
        updatesVideoBlobUrlRef.current = null;
      }
    };
  }, []);

  const handleUpdatesVideoUpload = async (file: File) => {
    const isVideoMime = file.type.startsWith('video/');
    const isVideoExt = /\.(mp4|webm|mov|m4v|ogg)$/i.test(file.name);
    if (!isVideoMime && !isVideoExt) {
      triggerAdminStatus('⚠️ Please select a valid video file (MP4, WebM, MOV).');
      return;
    }

    const previousUpdatesVideo = updatesVideoUrl;
    if (updatesVideoBlobUrlRef.current) {
      URL.revokeObjectURL(updatesVideoBlobUrlRef.current);
    }
    const instantPreviewUrl = URL.createObjectURL(file);
    updatesVideoBlobUrlRef.current = instantPreviewUrl;
    setUpdatesVideoUrl(instantPreviewUrl);
    setUploadingUpdatesVideo(true);
    setUpdatesVideoProgress(0);

    try {
      const result = await uploadFileToServer(file, (pct) => setUpdatesVideoProgress(pct));
      if (result.url) {
        try {
          await clearUpdatesVideoFromIDB();
        } catch (err) {
          console.error(err);
        }
        uploadedVideoPreviewCache.set(result.url, instantPreviewUrl);
        setUpdatesVideoUrl(result.url);
        localStorage.setItem('safari_dynamic_updates_video', result.url);
        const savedLive = await syncToLiveSite({ updatesVideoUrl: result.url }, true);
        if (savedLive) {
          triggerAdminStatus('🎬 Hotel Tour video saved to live site!');
        } else {
          markConfigDirty();
          triggerAdminStatus('🎬 Tour video uploaded! Click "Sync to Live" to publish.');
        }
        return;
      }

      if (result.serverError) {
        URL.revokeObjectURL(instantPreviewUrl);
        updatesVideoBlobUrlRef.current = null;
        setUpdatesVideoUrl(previousUpdatesVideo);
        triggerAdminStatus(`⚠️ Upload rejected by server: ${result.serverError}. Use a smaller file or paste a video URL.`);
        return;
      }

      await saveUpdatesVideoToIDB(file);
      localStorage.removeItem('safari_dynamic_updates_video');
      triggerAdminStatus('🎬 Tour video saved in this browser only (PHP backend offline).');
    } catch (err) {
      console.error('Failed to save updates video', err);
      triggerAdminStatus('⚠️ Failed to store video in browser storage.');
    } finally {
      setUploadingUpdatesVideo(false);
      setUpdatesVideoProgress(null);
    }
  };

  const handleClearUpdatesVideo = async () => {
    try {
      await clearUpdatesVideoFromIDB();
    } catch (err) {
      console.error('Failed to clear updates video from IndexedDB', err);
    }
    if (updatesVideoUrl && uploadedVideoPreviewCache.has(updatesVideoUrl)) {
      uploadedVideoPreviewCache.delete(updatesVideoUrl);
    }
    if (updatesVideoBlobUrlRef.current) {
      URL.revokeObjectURL(updatesVideoBlobUrlRef.current);
      updatesVideoBlobUrlRef.current = null;
    }
    setUpdatesVideoUrl('');
    localStorage.removeItem('safari_dynamic_updates_video');
    markConfigDirty();
    triggerAdminStatus('🗑️ "Our Hotel Tour And Updates" video removed!');
  };

  const [brandLogoImage, setBrandLogoImage] = useState<string>(() => {
    const saved = localStorage.getItem('safari_dynamic_logo');
    if (saved && saved !== 'undefined' && saved !== 'null' && saved.trim() !== '' && saved !== '[object Object]') {
      if (saved === './logo.jpg' || saved === '/logo.jpg') {
        return SAFARI_LODGE_LOGO;
      }
      const isStale = saved.includes('localhost:') || 
                      saved.includes('127.0.0.1:') || 
                      saved.includes('0.0.0.0:') ||
                      saved.includes('/src/assets/images/') ||
                      saved.includes('IMG-20260606-WA0015-');
      if (!isStale) {
        return saved;
      }
    }
    return SAFARI_LODGE_LOGO;
  });

  const DEFAULT_DINING_PHOTOS = ['', '', '', '', '', ''];

  const normalizeDiningPhotos = (raw: unknown): string[] => {
    const base = ['', '', '', '', '', ''];
    if (!Array.isArray(raw)) return base;
    for (let i = 0; i < 6; i++) {
      base[i] = typeof raw[i] === 'string' ? raw[i] : '';
    }
    return base;
  };

  const [diningPhotos, setDiningPhotos] = useState<string[]>(() => {
    if (!localStorage.getItem('safari_clear_all_photos_v1')) {
      return DEFAULT_DINING_PHOTOS;
    }
    const saved = localStorage.getItem('safari_dynamic_dining_photos');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return normalizeDiningPhotos(parsed);
        }
      } catch (e) {
        console.error(e);
      }
    }
    return DEFAULT_DINING_PHOTOS;
  });
  const [diningPhotoIndex, setDiningPhotoIndex] = useState(0);

  const [instagramUrl, setInstagramUrl] = useState<string>(() => {
    return localStorage.getItem('safari_social_instagram') || 'https://instagram.com';
  });
  const [facebookUrl, setFacebookUrl] = useState<string>(() => {
    return localStorage.getItem('safari_social_facebook') || 'https://facebook.com';
  });
  const [tiktokUrl, setTiktokUrl] = useState<string>(() => {
    return localStorage.getItem('safari_social_tiktok') || 'https://tiktok.com';
  });
  const [whatsappPhone, setWhatsappPhone] = useState<string>(() => {
    return localStorage.getItem('safari_social_whatsapp') || '9779700863273';
  });

  const [gmailEnquiryTarget, setGmailEnquiryTarget] = useState<string>(() => {
    const saved = localStorage.getItem('safari_enquiry_gmail');
    if (!saved || saved === 'safarilodgechitwan@gmail.com') {
      return 'info@safariwildlifecamp.com.np';
    }
    return saved;
  });

  // Run one-time client migrations on mount (never overwrite config already loaded from server)
  useEffect(() => {
    const migrated3Boxes = localStorage.getItem('safari_rooms_3boxes_v1');
    if (!migrated3Boxes && !serverConfigLoadedRef.current) {
      let existingRooms: Room[] | undefined;
      try {
        const saved = localStorage.getItem('safari_dynamic_rooms');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) existingRooms = parsed;
        }
      } catch (e) {
        console.error(e);
      }
      const nextRooms = buildThreeRooms(existingRooms);
      setRooms(nextRooms);
      localStorage.setItem('safari_dynamic_rooms', JSON.stringify(nextRooms));
      localStorage.setItem('safari_rooms_3boxes_v1', 'true');
    }

    const clearedAllPhotos = localStorage.getItem('safari_clear_all_photos_v1');
    if (!clearedAllPhotos) {
      if (!serverConfigLoadedRef.current) {
        localStorage.removeItem('safari_dynamic_hero_bg');
        localStorage.removeItem('safari_dynamic_owner_photo');
        localStorage.removeItem('safari_dynamic_dining_photos');
        localStorage.removeItem('safari_dynamic_sauraha_photos');
        localStorage.removeItem('safari_dynamic_gallery');
        setHeroBgImage('');
        setDiningPhotos(DEFAULT_DINING_PHOTOS);
        setGalleryItems([]);
        setRooms(prev => {
          const stripped = prev.map(r => ({ ...r, imageUrl: '', secondaryImageUrl: '' }));
          localStorage.setItem('safari_dynamic_rooms', JSON.stringify(stripped));
          return stripped;
        });
      }
      localStorage.setItem('safari_clear_all_photos_v1', 'true');
    }

    const migratedAcAmenity = localStorage.getItem('safari_amenities_ac_v1');
    if (!migratedAcAmenity) {
      if (!serverConfigLoadedRef.current) {
        setAmenities(prev => {
          const nextAmenities = ensureAirConditioningAmenity(prev);
          localStorage.setItem('safari_dynamic_amenities', JSON.stringify(nextAmenities));
          return nextAmenities;
        });
      }
      localStorage.setItem('safari_amenities_ac_v1', 'true');
    }
  }, []);

  // One-time cache clear to force-apply the upgraded WA0015 logo asset
  useEffect(() => {
    const updatedLogoDone = localStorage.getItem('safari_logo_updated_20260606');
    if (!updatedLogoDone) {
      if (!serverConfigLoadedRef.current) {
        localStorage.removeItem('safari_dynamic_logo');
        setBrandLogoImage(SAFARI_LODGE_LOGO);
      }
      localStorage.setItem('safari_logo_updated_20260606', 'true');
    }
  }, []);

  const [syncStatus, setSyncStatus] = useState<'idle' | 'unsynced' | 'syncing' | 'synced' | 'offline'>('idle');
  const serverConfigLoadedRef = React.useRef(false);
  const markConfigDirty = () => {
    setSyncStatus((prev) => (prev === 'syncing' ? prev : 'unsynced'));
  };

  // Fetch latest configuration from ./api.php (reusing early <head> pre-fetch if available)
  useEffect(() => {
    let active = true;
    const preFetchedPromise = (
      window as unknown as { __safariInitialConfigPromise?: Promise<unknown> }
    ).__safariInitialConfigPromise;

    const loadConfigPromise = preFetchedPromise
      ? preFetchedPromise.then((data) => {
          if (!data || typeof data !== 'object') {
            throw new Error('Offline or non-JSON');
          }
          return data;
        })
      : fetch('./api.php', { cache: 'no-store' }).then(async (res) => {
          const contentType = res.headers.get('content-type') || '';
          if (!res.ok || !contentType.includes('application/json')) {
            throw new Error(`HTTP ${res.status}`);
          }
          return res.json();
        });

    loadConfigPromise
      .then((data) => {
        if (!active || !data || typeof data !== 'object') {
          if (active) setSyncStatus('offline');
          return;
        }
        serverConfigLoadedRef.current = true;
        const rawObj = data as Record<string, unknown>;
        const cfg = (
          'config' in rawObj && rawObj.config && typeof rawObj.config === 'object'
            ? rawObj.config
            : rawObj
        ) as Record<string, unknown>;

        if (Array.isArray(cfg.rooms)) {
          setRooms(cfg.rooms as Room[]);
          safeSetLocalStorage('safari_dynamic_rooms', JSON.stringify(cfg.rooms));
          localStorage.setItem('safari_rooms_3boxes_v1', 'true');
        }
        if (Array.isArray(cfg.galleryItems)) {
          const nextGallery = cfg.galleryItems as GalleryItem[];
          setGalleryItems(nextGallery);
          setGalleryIndex((prev) => (nextGallery.length === 0 ? 0 : Math.min(prev, nextGallery.length - 1)));
          safeSetLocalStorage('safari_dynamic_gallery', JSON.stringify(nextGallery));
        }
        if (Array.isArray(cfg.amenities)) {
          const nextAmenities = ensureAirConditioningAmenity(cfg.amenities as Amenity[]);
          setAmenities(nextAmenities);
          safeSetLocalStorage('safari_dynamic_amenities', JSON.stringify(nextAmenities));
        }
        if (Array.isArray(cfg.testimonials)) {
          setTestimonials(cfg.testimonials as Testimonial[]);
          safeSetLocalStorage('safari_dynamic_testimonials', JSON.stringify(cfg.testimonials));
        }
        if (typeof cfg.heroBgImage === 'string') {
          setHeroBgImage(cfg.heroBgImage);
          if (cfg.heroBgImage) {
            safeSetLocalStorage('safari_dynamic_hero_bg', cfg.heroBgImage);
          } else {
            localStorage.removeItem('safari_dynamic_hero_bg');
          }
        }
        if (typeof cfg.heroVideoPoster === 'string') {
          setHeroVideoPoster(cfg.heroVideoPoster);
          if (cfg.heroVideoPoster.trim() !== '') {
            safeSetLocalStorage('safari_dynamic_hero_video_poster', cfg.heroVideoPoster.trim());
          } else {
            localStorage.removeItem('safari_dynamic_hero_video_poster');
          }
        }
        if (typeof cfg.heroBgVideo === 'string') {
          if (heroVideoBlobUrlRef.current) {
            URL.revokeObjectURL(heroVideoBlobUrlRef.current);
            heroVideoBlobUrlRef.current = null;
          }
          clearHeroVideoFromIDB().catch(() => {});
          setHeroBgVideo(cfg.heroBgVideo);
          if (cfg.heroBgVideo.trim() !== '') {
            localStorage.setItem('safari_dynamic_hero_video', cfg.heroBgVideo);
            localStorage.setItem('safari_dynamic_hero_video_mode', 'url');
          } else {
            localStorage.removeItem('safari_dynamic_hero_video');
            localStorage.removeItem('safari_dynamic_hero_video_mode');
          }
        }
        if (typeof cfg.updatesVideoUrl === 'string') {
          if (updatesVideoBlobUrlRef.current) {
            URL.revokeObjectURL(updatesVideoBlobUrlRef.current);
            updatesVideoBlobUrlRef.current = null;
          }
          clearUpdatesVideoFromIDB().catch(() => {});
          setUpdatesVideoUrl(cfg.updatesVideoUrl);
          if (cfg.updatesVideoUrl.trim() !== '') {
            localStorage.setItem('safari_dynamic_updates_video', cfg.updatesVideoUrl);
          } else {
            localStorage.removeItem('safari_dynamic_updates_video');
          }
        }
        if (typeof cfg.brandLogoImage === 'string') {
          const normalizedLogo =
            cfg.brandLogoImage.trim() === './logo.jpg' || cfg.brandLogoImage.trim() === '/logo.jpg'
              ? SAFARI_LODGE_LOGO
              : cfg.brandLogoImage.trim();
          if (normalizedLogo !== '') {
            setBrandLogoImage(normalizedLogo);
            safeSetLocalStorage('safari_dynamic_logo', normalizedLogo);
          } else {
            setBrandLogoImage(SAFARI_LODGE_LOGO);
            localStorage.removeItem('safari_dynamic_logo');
          }
        }
        if (Array.isArray(cfg.diningPhotos)) {
          const nextDining = normalizeDiningPhotos(cfg.diningPhotos);
          setDiningPhotos(nextDining);
          safeSetLocalStorage('safari_dynamic_dining_photos', JSON.stringify(nextDining));
        }
        if (typeof cfg.instagramUrl === 'string' && cfg.instagramUrl.trim() !== '') {
          setInstagramUrl(cfg.instagramUrl);
          localStorage.setItem('safari_social_instagram', cfg.instagramUrl);
        }
        if (typeof cfg.facebookUrl === 'string' && cfg.facebookUrl.trim() !== '') {
          setFacebookUrl(cfg.facebookUrl);
          localStorage.setItem('safari_social_facebook', cfg.facebookUrl);
        }
        if (typeof cfg.tiktokUrl === 'string' && cfg.tiktokUrl.trim() !== '') {
          setTiktokUrl(cfg.tiktokUrl);
          localStorage.setItem('safari_social_tiktok', cfg.tiktokUrl);
        }
        if (typeof cfg.whatsappPhone === 'string' && cfg.whatsappPhone.trim() !== '') {
          setWhatsappPhone(cfg.whatsappPhone);
          localStorage.setItem('safari_social_whatsapp', cfg.whatsappPhone);
        }
        if (typeof cfg.gmailEnquiryTarget === 'string' && cfg.gmailEnquiryTarget.trim() !== '') {
          const resolvedEmail = cfg.gmailEnquiryTarget.trim() === 'safarilodgechitwan@gmail.com'
            ? 'info@safariwildlifecamp.com.np'
            : cfg.gmailEnquiryTarget.trim();
          setGmailEnquiryTarget(resolvedEmail);
          localStorage.setItem('safari_enquiry_gmail', resolvedEmail);
        }

        setSyncStatus('synced');
      })
      .catch(() => {
        if (active) {
          setSyncStatus('offline');
        }
      });
    return () => {
      active = false;
    };
  }, []);

  // Explicitly sync current cPanel configuration to ./api.php (live site)
  const syncToLiveSite = async (
    overrides?: { heroBgVideo?: string; heroVideoPoster?: string; updatesVideoUrl?: string },
    silentStatus = false
  ): Promise<boolean> => {
    if (syncStatus === 'syncing') return false;
    setSyncStatus('syncing');
    const sanitizeMediaField = (val: string) => (val.startsWith('blob:') ? '' : val);
    const resolvedHeroVideo = overrides?.heroBgVideo !== undefined ? overrides.heroBgVideo : heroBgVideo;
    const resolvedHeroPoster = overrides?.heroVideoPoster !== undefined ? overrides.heroVideoPoster : heroVideoPoster;
    const resolvedUpdatesVideo = overrides?.updatesVideoUrl !== undefined ? overrides.updatesVideoUrl : updatesVideoUrl;
    const fullConfig = {
      rooms,
      galleryItems,
      amenities,
      testimonials,
      heroBgImage: sanitizeMediaField(heroBgImage),
      heroBgVideo: sanitizeMediaField(resolvedHeroVideo),
      heroVideoPoster: sanitizeMediaField(resolvedHeroPoster),
      updatesVideoUrl: sanitizeMediaField(resolvedUpdatesVideo),
      brandLogoImage: brandLogoImage ? sanitizeMediaField(brandLogoImage) : SAFARI_LODGE_LOGO,
      diningPhotos: diningPhotos.map(sanitizeMediaField),
      instagramUrl,
      facebookUrl,
      tiktokUrl,
      whatsappPhone,
      gmailEnquiryTarget
    };

    try {
      const res = await fetch('./api.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(fullConfig)
      });
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        setSyncStatus('offline');
        if (!silentStatus) {
          triggerAdminStatus('⚠️ PHP server not detected — changes kept in this browser only.');
        }
        return false;
      }
      const data = await res.json();
      if (res.ok && data && data.ok) {
        setSyncStatus('synced');
        if (!silentStatus) {
          triggerAdminStatus('✅ Changes synced to live site!');
        }
        if (!sessionStorage.getItem('safari_uploads_optimized_v2')) {
          sessionStorage.setItem('safari_uploads_optimized_v2', '1');
          fetch('./api.php?action=optimize_uploads', { method: 'POST' }).catch(() => {});
        }
        if (
          resolvedHeroVideo &&
          !resolvedHeroVideo.startsWith('blob:') &&
          !sessionStorage.getItem('safari_hero_video_optimized_v1')
        ) {
          sessionStorage.setItem('safari_hero_video_optimized_v1', '1');
          triggerHeroVideoServerCompression(resolvedHeroVideo);
        }
        return true;
      } else {
        setSyncStatus('unsynced');
        if (!silentStatus) {
          triggerAdminStatus(`⚠️ Live sync failed: ${data?.error || `HTTP ${res.status}`}`);
        }
        return false;
      }
    } catch {
      setSyncStatus('offline');
      if (!silentStatus) {
        triggerAdminStatus('⚠️ Could not reach live server — changes kept in browser draft.');
      }
      return false;
    }
  };

  // Check URL password (?safari=B) to show the cPanel button
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('safari') === 'B') {
      sessionStorage.setItem('safari_cpanel_access', 'B');
      setIsAdmin(true);
      const newUrl = window.location.pathname + window.location.hash;
      window.history.replaceState(null, '', newUrl);
    }
  }, []);

  // Booking Modal States
  const [isBookingOpen, setIsBookingOpen] = useState(false);
  const [selectedRoomForBooking, setSelectedRoomForBooking] = useState<Room | null>(null);
  const [showBookingSuccess, setShowBookingSuccess] = useState(false);

  // Keep Google-crawlable single logo metadata synchronized with brandLogoImage
  useEffect(() => {
    const candidate = (brandLogoImage || SAFARI_LODGE_LOGO).trim();
    if (!candidate || candidate.startsWith('data:') || candidate.startsWith('blob:')) return;
    try {
      const isDefaultLogo =
        candidate === SAFARI_LODGE_LOGO ||
        candidate === './logo.png' ||
        candidate === '/logo.png' ||
        candidate === './logo.jpg' ||
        candidate === '/logo.jpg';
      const resolvedUrl = isDefaultLogo
        ? new URL('/logo.png', window.location.origin).href
        : new URL(candidate, window.location.href).href;

      const favicon = document.getElementById('favicon-link');
      const ogImg = document.getElementById('og-image-meta');
      const twImg = document.getElementById('twitter-image-meta');
      if (favicon) favicon.setAttribute('href', isDefaultLogo ? '/logo.png' : resolvedUrl);
      if (ogImg) ogImg.setAttribute('content', resolvedUrl);
      if (twImg) twImg.setAttribute('content', resolvedUrl);
      const ldEl = document.getElementById('lodging-jsonld');
      if (ldEl) {
        const ld = JSON.parse(ldEl.textContent || '{}');
        const hotelNode = Array.isArray(ld['@graph']) ? ld['@graph'][0] : ld;
        if (hotelNode) {
          hotelNode.logo = isDefaultLogo
            ? { '@type': 'ImageObject', url: resolvedUrl, width: 384, height: 384 }
            : resolvedUrl;
          hotelNode.image = resolvedUrl;
        }
        ldEl.textContent = JSON.stringify(ld);
      }
    } catch {
      // Ignore invalid relative URL formats
    }
  }, [brandLogoImage]);

  // Scroll & Mobile Menu toggles
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [zoomedPhoto, setZoomedPhoto] = useState<{ src: string; alt: string } | null>(null);

  useEffect(() => {
    if (!zoomedPhoto) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setZoomedPhoto(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [zoomedPhoto]);

  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 40) {
        setIsScrolled(true);
      } else {
        setIsScrolled(false);
      }
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Gallery
  const [galleryIndex, setGalleryIndex] = useState<number>(0);
  const [slideDirection, setSlideDirection] = useState<'left' | 'right'>('right');

  // Reviews Slide Show
  const [reviewsIndex, setReviewsIndex] = useState<number>(0);
  const [reviewsDirection, setReviewsDirection] = useState<'left' | 'right'>('right');

  // Contact Form State
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [contactSuccess, setContactSuccess] = useState(false);

  // Admin states & forms
  const [adminTab, setAdminTab] = useState<'home' | 'rooms' | 'tour' | 'dining' | 'amenities' | 'gallery' | 'reviews' | 'contact'>('home');
  const [adminStatusMsg, setAdminStatusMsg] = useState<string | null>(null);
  const [compressingImage, setCompressingImage] = useState(false);

  // Amenities editing/adding form state
  const [editingAmenityId, setEditingAmenityId] = useState<string | null>(null);
  const [amenityForm, setAmenityForm] = useState<Partial<Amenity>>({
    id: '',
    name: '',
    category: 'Free',
    description: '',
    iconName: 'Custom',
    logoUrl: ''
  });

  // Room editing/adding form state
  const [editingRoomId, setEditingRoomId] = useState<string | null>(null);
  const [roomForm, setRoomForm] = useState<Partial<Room>>({
    id: '',
    name: '',
    description: '',
    size: '50 m²',
    bedType: '1 Extra-Large King Bed',
    capacity: 2,
    view: 'Jungle & River View',
    priceNpr: 15000,
    imageUrl: '',
    secondaryImageUrl: '',
    amenities: [],
    highlight: ''
  });
  const [roomAmenityInput, setRoomAmenityInput] = useState('');

  // Gallery editing/adding form state
  const [editingGalleryId, setEditingGalleryId] = useState<string | null>(null);
  const [galleryForm, setGalleryForm] = useState<Partial<GalleryItem>>({
    id: '',
    title: '',
    category: 'Lodge',
    imageUrl: ''
  });
  const [galleryQuickUrl, setGalleryQuickUrl] = useState('');

  // Reviews editing/adding form state
  const [editingTestimonialId, setEditingTestimonialId] = useState<string | null>(null);
  const [testimonialForm, setTestimonialForm] = useState<Partial<Testimonial>>({
    id: '',
    name: '',
    origin: '',
    rating: 5,
    comment: '',
    date: ''
  });

  const triggerAdminStatus = (msg: string) => {
    setAdminStatusMsg(msg);
    setTimeout(() => {
      setAdminStatusMsg(null);
    }, 4500);
  };

  // Read file as data URL fallback when PHP backend is offline
  const readOriginalFileAsDataUrl = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => resolve(e.target?.result as string);
      reader.onerror = () => reject(new Error('Failed to read image file'));
      reader.readAsDataURL(file);
    });
  };

  // Near-lossless optimization to crisp 2K WebP before uploading to server
  const processAndSetImage = async (
    file: File,
    onDone: (imageUrl: string) => void,
    options?: { maxDimension?: number }
  ) => {
    setCompressingImage(true);
    try {
      const optimizedFile = await optimizeImageForWeb(file, options?.maxDimension ?? 2560);
      const result = await uploadFileToServer(optimizedFile);
      if (result.url) {
        onDone(result.url);
        triggerAdminStatus('⚡ Near-lossless photo uploaded to server!');
        return;
      }
      if (result.serverError) {
        triggerAdminStatus(`⚠️ Upload rejected by server: ${result.serverError}`);
        return;
      }
      const dataUrl = await readOriginalFileAsDataUrl(optimizedFile);
      onDone(dataUrl);
      triggerAdminStatus('⚡ Photo optimized locally (PHP offline)!');
    } catch (err) {
      console.error('Failed to process image file', err);
      triggerAdminStatus('⚠️ Failed to load file from disk!');
    } finally {
      setCompressingImage(false);
    }
  };

  // Admin Suite Handlers
  const startEditRoom = (room: Room) => {
    setEditingRoomId(room.id);
    setRoomForm({ ...room });
    setRoomAmenityInput(room.amenities.join(', '));
  };

  const startAddRoom = () => {
    setEditingRoomId('new');
    setRoomForm({
      id: 'room-' + Date.now(),
      name: '',
      description: '',
      size: '50 m²',
      bedType: '1 Extra-Large King Bed',
      capacity: 2,
      view: 'Lodge Gardens & Forest View',
      priceNpr: 15000,
      imageUrl: '',
      secondaryImageUrl: '',
      amenities: ['Air Conditioning', 'Comfort'],
      highlight: 'Cozy garden retreat'
    });
    setRoomAmenityInput('Air Conditioning, Comfort');
  };

  const saveRoom = () => {
    if (!roomForm.name || !roomForm.priceNpr) {
      triggerAdminStatus('⚠️ Please fill in at least room Name and Price!');
      return;
    }
    const finalRoom: Room = {
      id: roomForm.id || 'room-' + Date.now(),
      name: roomForm.name,
      description: roomForm.description || '',
      size: roomForm.size || '50 m²',
      bedType: roomForm.bedType || '1 King Bed',
      capacity: Number(roomForm.capacity) || 2,
      view: roomForm.view || 'Jungle View',
      priceNpr: Number(roomForm.priceNpr) || 12000,
      imageUrl: roomForm.imageUrl || '',
      secondaryImageUrl: roomForm.secondaryImageUrl || '',
      amenities: roomAmenityInput.split(',').map(s => s.trim()).filter(Boolean),
      highlight: roomForm.highlight || 'Comfort guaranteed'
    };

    let updatedRooms: Room[];
    if (editingRoomId === 'new') {
      updatedRooms = [...rooms, finalRoom];
      triggerAdminStatus('🎉 New Room successfully added!');
    } else {
      updatedRooms = rooms.map(r => r.id === editingRoomId ? finalRoom : r);
      triggerAdminStatus('✏️ Room successfully updated!');
    }

    setRooms(updatedRooms);
    safeSetLocalStorage('safari_dynamic_rooms', JSON.stringify(updatedRooms));
    markConfigDirty();
    setEditingRoomId(null);
  };

  const deleteRoom = (id: string) => {
    const updatedRooms = rooms.filter(r => r.id !== id);
    setRooms(updatedRooms);
    safeSetLocalStorage('safari_dynamic_rooms', JSON.stringify(updatedRooms));
    markConfigDirty();
    triggerAdminStatus('🗑️ Suite removed from database!');
    if (selectedRoomForBooking?.id === id) {
      setSelectedRoomForBooking(null);
    }
  };

  // Admin Gallery Handlers
  const startEditGallery = (item: GalleryItem) => {
    setEditingGalleryId(item.id);
    setGalleryForm({ ...item });
  };

  const startAddGallery = () => {
    setEditingGalleryId('new');
    setGalleryForm({
      id: 'g-' + Date.now(),
      title: '',
      category: 'Lodge',
      imageUrl: ''
    });
  };

  const saveGallery = () => {
    if (!galleryForm.imageUrl) {
      triggerAdminStatus('⚠️ Please upload a photo or paste an image URL');
      return;
    }
    const finalItem: GalleryItem = {
      id: galleryForm.id || 'g-' + Date.now(),
      title: (galleryForm.title || '').trim() || 'Lodge View',
      category: galleryForm.category || 'Lodge',
      imageUrl: galleryForm.imageUrl
    };

    let updated: GalleryItem[];
    if (editingGalleryId === 'new') {
      updated = [...galleryItems, finalItem];
      triggerAdminStatus('🎉 New Photo Gallery image added!');
    } else {
      updated = galleryItems.map(item => item.id === editingGalleryId ? finalItem : item);
      triggerAdminStatus('✏️ Photo Gallery image updated!');
    }

    setGalleryItems(updated);
    safeSetLocalStorage('safari_dynamic_gallery', JSON.stringify(updated));
    markConfigDirty();
    setEditingGalleryId(null);
  };

  const handleGalleryMultiUpload = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
    if (files.length === 0) {
      triggerAdminStatus('⚠️ Please select valid image files (JPG, PNG, WebP).');
      return;
    }
    setCompressingImage(true);
    try {
      const results: Array<GalleryItem | null> = new Array(files.length).fill(null);
      let serverErrMsg = '';
      let nextIdx = 0;

      const worker = async () => {
        while (true) {
          const idx = nextIdx++;
          if (idx >= files.length) break;
          const rawFile = files[idx];
          const optimized = await optimizeImageForWeb(rawFile, 2560);
          const res = await uploadFileToServer(optimized);
          let url: string | null = res.url;
          if (!url) {
            if (res.serverError) {
              serverErrMsg = res.serverError;
              continue;
            }
            url = await readOriginalFileAsDataUrl(optimized);
          }
          const cleanTitle = rawFile.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim() || `Lodge Gallery ${galleryItems.length + idx + 1}`;
          results[idx] = {
            id: `g-${Date.now()}-${idx}`,
            title: cleanTitle,
            category: 'Lodge',
            imageUrl: url
          };
        }
      };

      await Promise.all(Array.from({ length: Math.min(3, files.length) }, () => worker()));
      const uploaded = results.filter((item): item is GalleryItem => item !== null);
      if (uploaded.length > 0) {
        const updated = [...galleryItems, ...uploaded];
        setGalleryItems(updated);
        safeSetLocalStorage('safari_dynamic_gallery', JSON.stringify(updated));
        markConfigDirty();
        triggerAdminStatus(
          serverErrMsg
            ? `🎉 Added ${uploaded.length} photo(s). Some failed: ${serverErrMsg}`
            : `🎉 Added ${uploaded.length} near-lossless photo${uploaded.length > 1 ? 's' : ''} to Photo Gallery!`
        );
      } else if (serverErrMsg) {
        triggerAdminStatus(`⚠️ Server upload error: ${serverErrMsg}`);
      }
    } catch (err) {
      console.error(err);
      triggerAdminStatus('⚠️ Some selected images could not be uploaded.');
    } finally {
      setCompressingImage(false);
    }
  };

  // Immediately preload & decode ALL primary box photos as soon as the site opens, then secondary slides
  useEffect(() => {
    preloadImageUrl(heroBgImage || heroVideoPoster, 'high');
    preloadImageUrl(brandLogoImage, 'high');
    rooms.forEach((r) => preloadImageUrl(r.imageUrl, 'high'));

    const activeDining = diningPhotos.filter((p): p is string => Boolean(p && p.trim()));
    if (activeDining.length > 0) {
      const idx = diningPhotoIndex % activeDining.length;
      preloadImageUrl(activeDining[idx], 'high');
    }

    amenities.forEach((a) => preloadImageUrl(a.logoUrl, 'high'));

    if (galleryItems.length > 0) {
      const safeIdx = Math.min(galleryIndex, galleryItems.length - 1);
      preloadImageUrl(galleryItems[safeIdx]?.imageUrl, 'high');
    }

    const timer = window.setTimeout(() => {
      rooms.forEach((r) => preloadImageUrl(r.secondaryImageUrl, 'auto'));
      activeDining.forEach((url) => preloadImageUrl(url, 'auto'));
      galleryItems.forEach((item) => preloadImageUrl(item.imageUrl, 'auto'));
    }, 150);
    return () => window.clearTimeout(timer);
  }, [heroBgImage, heroVideoPoster, brandLogoImage, rooms, diningPhotos, diningPhotoIndex, amenities, galleryItems, galleryIndex]);

  // Silently optimize oversized uploads (>500 KB), compress hero video losslessly, and backfill hero video poster
  useEffect(() => {
    if (!isAdminPanelOpen) return;
    if (!sessionStorage.getItem('safari_uploads_optimized_v2')) {
      sessionStorage.setItem('safari_uploads_optimized_v2', '1');
      fetch('./api.php?action=optimize_uploads', { method: 'POST' }).catch(() => {});
    }
    if (
      heroBgVideo &&
      !heroBgVideo.startsWith('blob:') &&
      !sessionStorage.getItem('safari_hero_video_optimized_v1')
    ) {
      sessionStorage.setItem('safari_hero_video_optimized_v1', '1');
      triggerHeroVideoServerCompression(heroBgVideo);
    }
    if (
      heroBgVideo &&
      !heroBgVideo.startsWith('blob:') &&
      !heroVideoPoster &&
      !resolveHeroVideoMedia(heroBgVideo).isYoutube &&
      !sessionStorage.getItem('safari_hero_poster_backfill_v1')
    ) {
      sessionStorage.setItem('safari_hero_poster_backfill_v1', '1');
      const mediaSrc = resolveHeroVideoMedia(heroBgVideo).src;
      extractVideoPosterFrame(mediaSrc).then(async (posterFile) => {
        if (!posterFile) return;
        const up = await uploadFileToServer(posterFile);
        if (up.url) {
          setHeroVideoPoster(up.url);
          safeSetLocalStorage('safari_dynamic_hero_video_poster', up.url);
          await syncToLiveSite({ heroVideoPoster: up.url }, true);
        }
      }).catch(() => {});
    }
  }, [isAdminPanelOpen, heroBgVideo, heroVideoPoster]);

  const handleAddGalleryPhotoUrl = () => {
    const trimmed = galleryQuickUrl.trim();
    if (!trimmed) return;
    const newItem: GalleryItem = {
      id: 'g-' + Date.now(),
      title: `Lodge Gallery ${galleryItems.length + 1}`,
      category: 'Lodge',
      imageUrl: trimmed
    };
    const updated = [...galleryItems, newItem];
    setGalleryItems(updated);
    safeSetLocalStorage('safari_dynamic_gallery', JSON.stringify(updated));
    markConfigDirty();
    setGalleryQuickUrl('');
    triggerAdminStatus('✅ Photo URL added to Photo Gallery!');
  };

  const deleteGalleryItem = (id: string) => {
    const updated = galleryItems.filter(item => item.id !== id);
    setGalleryItems(updated);
    safeSetLocalStorage('safari_dynamic_gallery', JSON.stringify(updated));
    markConfigDirty();
    triggerAdminStatus('🗑️ Photo Gallery item deleted!');
    if (galleryIndex >= updated.length) {
      setGalleryIndex(0);
    }
  };

  // Admin Amenities Handlers
  const startEditAmenity = (amen: Amenity) => {
    setEditingAmenityId(amen.id);
    setAmenityForm({ ...amen });
  };

  const startAddAmenity = () => {
    setEditingAmenityId('new');
    setAmenityForm({
      id: 'amen-' + Date.now(),
      name: '',
      category: 'Free',
      description: '',
      iconName: 'Custom',
      logoUrl: ''
    });
  };

  const saveAmenity = () => {
    if (!amenityForm.name || !amenityForm.description) {
      triggerAdminStatus('⚠️ Please fill in both name and description');
      return;
    }
    const finalItem: Amenity = {
      id: amenityForm.id || 'amen-' + Date.now(),
      name: amenityForm.name,
      category: amenityForm.category || 'Free',
      description: amenityForm.description,
      iconName: amenityForm.iconName || 'Custom',
      logoUrl: amenityForm.logoUrl?.trim() || undefined
    };

    let updated: Amenity[];
    if (editingAmenityId === 'new') {
      updated = [...amenities, finalItem];
      triggerAdminStatus('🎉 New Amenity added!');
    } else {
      updated = amenities.map(item => item.id === editingAmenityId ? finalItem : item);
      triggerAdminStatus('✏️ Amenity details updated!');
    }

    setAmenities(updated);
    safeSetLocalStorage('safari_dynamic_amenities', JSON.stringify(updated));
    markConfigDirty();
    setEditingAmenityId(null);
  };

  const deleteAmenity = (id: string) => {
    const updated = amenities.filter(item => item.id !== id);
    setAmenities(updated);
    safeSetLocalStorage('safari_dynamic_amenities', JSON.stringify(updated));
    markConfigDirty();
    triggerAdminStatus('🗑️ Amenity deleted!');
  };

  // Admin Reviews/Testimonials Handlers
  const startEditTestimonial = (test: Testimonial) => {
    setEditingTestimonialId(test.id);
    setTestimonialForm({ ...test });
  };

  const startAddTestimonial = () => {
    setEditingTestimonialId('new');
    const today = new Date();
    const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const currentMonthYear = `${months[today.getMonth()]} ${today.getFullYear()}`;
    
    setTestimonialForm({
      id: 't-' + Date.now(),
      name: '',
      origin: '',
      rating: 5,
      comment: '',
      date: currentMonthYear
    });
  };

  const saveTestimonial = () => {
    if (!testimonialForm.name || !testimonialForm.comment) {
      triggerAdminStatus('⚠️ Please fill in at least the guest Name and Comment/Review!');
      return;
    }
    const finalTest: Testimonial = {
      id: testimonialForm.id || 't-' + Date.now(),
      name: testimonialForm.name,
      origin: testimonialForm.origin || 'Visitor',
      rating: Number(testimonialForm.rating) || 5,
      comment: testimonialForm.comment,
      date: testimonialForm.date || 'Lodge Guest'
    };

    let updated: Testimonial[];
    if (editingTestimonialId === 'new') {
      updated = [...testimonials, finalTest];
      triggerAdminStatus('🎉 New Guest Review added!');
    } else {
      updated = testimonials.map(item => item.id === editingTestimonialId ? finalTest : item);
      triggerAdminStatus('✏️ Guest Review updated!');
    }

    setTestimonials(updated);
    localStorage.setItem('safari_dynamic_testimonials', JSON.stringify(updated));
    markConfigDirty();
    setEditingTestimonialId(null);
  };

  const deleteTestimonial = (id: string) => {
    const updated = testimonials.filter(item => item.id !== id);
    setTestimonials(updated);
    localStorage.setItem('safari_dynamic_testimonials', JSON.stringify(updated));
    markConfigDirty();
    triggerAdminStatus('🗑️ Guest Review removed!');
  };

  const resetToFactoryDefaults = () => {
    if (window.confirm('Wipe all customized suites, photos, videos, links, amenities, and reviews? This restores the factory default state.')) {
      localStorage.removeItem('safari_dynamic_rooms');
      localStorage.removeItem('safari_dynamic_gallery');
      localStorage.removeItem('safari_dynamic_testimonials');
      localStorage.removeItem('safari_dynamic_amenities');
      localStorage.removeItem('safari_dynamic_hero_bg');
      localStorage.removeItem('safari_dynamic_hero_video');
      localStorage.removeItem('safari_dynamic_hero_video_mode');
      localStorage.removeItem('safari_dynamic_updates_video');
      localStorage.removeItem('safari_dynamic_logo');
      localStorage.removeItem('safari_dynamic_owner_photo');
      localStorage.removeItem('safari_dynamic_owner_name');
      localStorage.removeItem('safari_dynamic_dining_photos');
      localStorage.removeItem('safari_dynamic_sauraha_photos');
      localStorage.removeItem('safari_social_instagram');
      localStorage.removeItem('safari_social_facebook');
      localStorage.removeItem('safari_social_tiktok');
      localStorage.removeItem('safari_social_whatsapp');
      localStorage.removeItem('safari_enquiry_gmail');
      if (heroVideoBlobUrlRef.current) {
        URL.revokeObjectURL(heroVideoBlobUrlRef.current);
        heroVideoBlobUrlRef.current = null;
      }
      if (updatesVideoBlobUrlRef.current) {
        URL.revokeObjectURL(updatesVideoBlobUrlRef.current);
        updatesVideoBlobUrlRef.current = null;
      }
      setRooms(ROOMS);
      setGalleryItems(GALLERY_ITEMS);
      setTestimonials(TESTIMONIALS);
      setAmenities(AMENITIES);
      setHeroBgImage('');
      setHeroBgVideo('');
      setUpdatesVideoUrl('');
      setBrandLogoImage(SAFARI_LODGE_LOGO);
      setDiningPhotos(DEFAULT_DINING_PHOTOS);
      setInstagramUrl('https://instagram.com');
      setFacebookUrl('https://facebook.com');
      setTiktokUrl('https://tiktok.com');
      setWhatsappPhone('9779700863273');
      setGmailEnquiryTarget('info@safariwildlifecamp.com.np');
      clearHeroVideoFromIDB().catch(err => console.error(err));
      clearUpdatesVideoFromIDB().catch(err => console.error(err));
      markConfigDirty();
      setEditingRoomId(null);
      setEditingGalleryId(null);
      setEditingTestimonialId(null);
      setEditingAmenityId(null);
      triggerAdminStatus('🔄 Lodge database restored to default static templates.');
    }
  };

  const lockConsole = () => {
    sessionStorage.removeItem('safari_cpanel_access');
    localStorage.removeItem('safari_admin_token');
    setIsAdmin(false);
    setIsAdminPanelOpen(false);
  };

  const handleBookingSuccess = (_newBooking: BookingSubmission) => {
    setShowBookingSuccess(true);
    setTimeout(() => {
      setShowBookingSuccess(false);
    }, 1000);
  };

  const handleOpenBooking = (room: Room | null) => {
    setSelectedRoomForBooking(room);
    setIsBookingOpen(true);
  };

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactName || !contactEmail || !contactMessage) return;

    const emailForMailto = contactEmail;
    const nameForMailto = contactName;
    const messageForMailto = contactMessage;

    // Simulate enquiry box
    const newEnquiry = {
      id: 'ENQ-' + Date.now(),
      name: contactName,
      email: contactEmail,
      message: contactMessage,
      timestamp: new Date().toISOString()
    };

    const existing = JSON.parse(localStorage.getItem('safari_enquiries') || '[]');
    existing.push(newEnquiry);
    localStorage.setItem('safari_enquiries', JSON.stringify(existing));

    setContactSuccess(true);

    // Open mail client
    const mailtoUrl = `mailto:${gmailEnquiryTarget}?subject=Wilderness Enquiry: ${encodeURIComponent(nameForMailto)}&body=${encodeURIComponent(
      `Namaste,\n\nYou have received a wilderness enquiry from Nepal Safari Lodge.\n\nGuest Name: ${nameForMailto}\nEmail: ${emailForMailto}\n\nMessage:\n${messageForMailto}\n\n--\nNepal Safari Lodge Wilderness Dispatch`
    )}`;
    
    // Redirect to mailto so user can send using their email client / Gmail
    window.location.href = mailtoUrl;

    // Reset Form
    setContactName('');
    setContactEmail('');
    setContactMessage('');

    setTimeout(() => {
      setContactSuccess(false);
    }, 10000);
  };

  // Gallery items reference
  const filteredGallery = galleryItems;

  const handlePrevGallery = () => {
    if (filteredGallery.length <= 1) return;
    setSlideDirection('left');
    setGalleryIndex((prev) => (prev === 0 ? filteredGallery.length - 1 : prev - 1));
  };

  const handleNextGallery = () => {
    if (filteredGallery.length <= 1) return;
    setSlideDirection('right');
    setGalleryIndex((prev) => (prev === filteredGallery.length - 1 ? 0 : prev + 1));
  };

  const handlePrevReview = () => {
    if (testimonials.length <= 1) return;
    setReviewsDirection('left');
    setReviewsIndex((prev) => (prev === 0 ? testimonials.length - 1 : prev - 1));
  };

  const handleNextReview = () => {
    if (testimonials.length <= 1) return;
    setReviewsDirection('right');
    setReviewsIndex((prev) => (prev === testimonials.length - 1 ? 0 : prev + 1));
  };

  const hasHeroImage = Boolean(heroBgImage && heroBgImage.trim());
  const hasHeroVideo = Boolean(heroBgVideo && heroBgVideo.trim());
  const heroBgDisplayImage = (heroBgImage && heroBgImage.trim()) || (hasHeroVideo ? heroVideoPoster.trim() : '');
  const hasHeroMedia = Boolean(heroBgDisplayImage) || hasHeroVideo;
  const heroVideoIsYoutube = hasHeroVideo && resolveHeroVideoMedia(heroBgVideo).isYoutube;
  const isHeroMediaVisible = Boolean(heroBgDisplayImage) || (hasHeroVideo && (heroVideoIsYoutube || heroVideoReady));
  const useLightHeader = isScrolled || !isHeroMediaVisible;

  return (
    <div className="min-h-screen bg-warm-white text-teal-dark font-sans selection:bg-brass selection:text-teal-dark antialiased w-full overflow-x-hidden">
      
      {/* FLOATING BOOKING SUCCESS TOAST */}
      <AnimatePresence>
        {showBookingSuccess && (
          <motion.div
            initial={{ opacity: 0, y: -50, x: '-50%' }}
            animate={{ opacity: 1, y: 0, x: '-50%' }}
            exit={{ opacity: 0, y: -20, x: '-50%' }}
            transition={{ type: 'spring', damping: 20, stiffness: 300 }}
            className="fixed top-6 left-1/2 z-50 bg-emerald-950 border border-emerald-800/80 text-emerald-100 py-3 px-6 rounded-full shadow-2xl flex items-center gap-2.5 text-xs font-mono whitespace-nowrap font-medium"
          >
            <span className="text-emerald-400 font-extrabold text-sm">✓</span>
            <span><strong>Booking Reserved</strong></span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* HEADER & NAVIGATION */}
      <header className={`fixed top-0 left-0 right-0 z-40 transition-all duration-300 ${isScrolled ? 'bg-warm-white/95 backdrop-blur-md border-b border-teal-dark/10 shadow-md' : 'bg-transparent border-transparent'}`}>
        <div className={`max-w-7xl mx-auto px-2.5 sm:px-5 lg:px-8 flex items-center justify-between flex-nowrap gap-2 transition-all duration-300 ${isScrolled ? 'py-3' : 'py-5'}`}>
          
          {/* Brand Logo & Name */}
          <a href="#home" className="flex items-center gap-2 sm:gap-3 lg:gap-4 group focus:outline-none focus:ring-1 focus:ring-brass p-1 rounded-md min-w-0 shrink-0">
            <div className={`w-14 h-14 sm:w-20 sm:h-20 lg:w-24 lg:h-24 rounded-full overflow-hidden border transition-all duration-300 bg-white flex-shrink-0 flex items-center justify-center p-0.5 shadow-sm group-hover:border-brass ${useLightHeader ? 'border-teal-dark/25' : 'border-brass/35'}`}>
              <img 
                src={brandLogoImage} 
                className="w-full h-full object-contain rounded-full" 
                alt="Safari Wildlife Logo" 
                loading="eager"
                decoding="async"
                fetchPriority="high"
                referrerPolicy="no-referrer"
              />
            </div>
            <div className="flex flex-col min-w-0">
              <h1 className={`font-serif font-bold text-[20px] sm:text-3xl md:text-[28px] lg:text-4xl leading-tight tracking-wide sm:tracking-wider uppercase whitespace-nowrap transition-colors duration-300 ${useLightHeader ? 'text-teal-dark' : 'text-warm-white'}`}>
                Safari Wildlife
              </h1>
              <p className="text-[9px] sm:text-[10px] md:text-xs text-brass uppercase font-bold font-mono tracking-widest leading-none mt-1 whitespace-nowrap">
                Lodge & Camp • Chitwan
              </p>
            </div>
          </a>

          {/* Nav Links */}
          <nav className={`hidden md:flex items-center md:gap-3 lg:gap-5 xl:gap-7 font-mono md:text-[10px] lg:text-xs uppercase md:tracking-wider lg:tracking-widest font-bold whitespace-nowrap transition-all duration-300 ${useLightHeader ? 'text-teal-dark/95' : 'text-warm-white'}`}>
            <a href="#home" className="hover:text-brass transition-colors py-1">Home</a>
            <a href="#suites" className="hover:text-brass transition-colors py-1">Suites</a>
            <a href="#dining" className="hover:text-brass transition-colors py-1">Dining</a>
            <a href="#amenities" className="hover:text-brass transition-colors py-1">Amenities</a>
            <a href="#gallery" className="hover:text-brass transition-colors py-1">Gallery</a>
            <a href="#contact" className="hover:text-brass transition-colors py-1">Contact</a>
          </nav>

          {/* Call Button Beside Menu */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0 flex-nowrap">
            <div className="hidden xl:block text-right mr-1">
              <span className={`block text-[10px] uppercase font-mono tracking-widest transition-colors duration-300 ${useLightHeader ? 'text-teal-dark/50' : 'text-warm-white/65'}`}>Direct Booking Support</span>
              <span className="text-xs font-mono font-bold text-brass">
                +977 970-0863273
              </span>
            </div>

            <a
              href="tel:+9779700863273"
              id="header-call-btn"
              aria-label="Call Safari Wildlife Lodge"
              className="inline-flex items-center gap-1 px-2 py-1 sm:px-3 sm:py-1.5 bg-brass hover:bg-brass-dark text-teal-dark font-mono text-[10px] sm:text-xs font-bold uppercase tracking-wider rounded-md shadow-sm transition-all cursor-pointer shrink-0 whitespace-nowrap"
            >
              <Phone className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
              <span>Call</span>
            </a>

            {/* Hamburger 3-Line Menu Bar */}
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className={`md:hidden p-1 rounded transition-colors focus:outline-none focus:ring-1 focus:ring-brass ${useLightHeader ? 'text-teal-dark hover:bg-teal-dark/5' : 'text-warm-white hover:bg-white/10'}`}
              id="mobile-menu-toggle"
              aria-label="Toggle Navigation Drawer"
            >
              <Menu className="w-5 h-5 sm:w-6 sm:h-6" />
            </button>
          </div>
        </div>
      </header>

      {/* HERO SECTION */}
      <section id="home" className="relative min-h-screen pt-36 md:pt-40 pb-24 md:pb-36 flex items-center justify-center overflow-hidden group bg-white border-b border-brass/20">
        
        {/* Parallax Background Imagery / Video */}
        {hasHeroMedia && (
          <div className="absolute inset-0">
            {heroBgDisplayImage && (
              <SmoothImage
                src={heroBgDisplayImage}
                alt="Safari Wildlife Lodge Courtyard"
                loading="eager"
                fetchPriority="high"
                placeholderClassName="bg-zinc-900/10"
                className="w-full h-full object-cover"
              />
            )}
            {heroBgVideo && (() => {
              const heroMedia = resolveHeroVideoMedia(heroBgVideo);
              if (heroMedia.isYoutube) {
                return (
                  <iframe
                    key={heroMedia.src}
                    src={heroMedia.src}
                    title="Hero Background Video"
                    allow="autoplay; encrypted-media; picture-in-picture"
                    className="absolute inset-0 w-full h-full pointer-events-none scale-[1.35] border-0"
                  />
                );
              }
              return (
                <video
                  key={heroMedia.src}
                  ref={heroVideoElRef}
                  src={heroMedia.src}
                  poster={heroBgDisplayImage || undefined}
                  autoPlay
                  loop
                  muted
                  playsInline
                  preload="auto"
                  onLoadedMetadata={(e) => {
                    const vid = e.currentTarget;
                    vid.defaultMuted = true;
                    vid.muted = true;
                    if (
                      pendingHeroSeekTimeRef.current > 0 &&
                      Number.isFinite(vid.duration) &&
                      pendingHeroSeekTimeRef.current < vid.duration
                    ) {
                      vid.currentTime = pendingHeroSeekTimeRef.current;
                    }
                    pendingHeroSeekTimeRef.current = 0;
                    vid.play().catch(() => {});
                  }}
                  onLoadedData={() => setHeroVideoReady(true)}
                  onCanPlay={(e) => {
                    setHeroVideoReady(true);
                    if (heroBufferingPauseRef.current) {
                      heroBufferingPauseRef.current = false;
                      e.currentTarget.play().catch(() => {});
                    }
                  }}
                  onCanPlayThrough={() => {
                    setHeroVideoReady(true);
                    setAllowTourPreload(true);
                  }}
                  onPlaying={() => {
                    heroBufferingPauseRef.current = false;
                    setHeroVideoReady(true);
                  }}
                  onWaiting={(e) => {
                    const vid = e.currentTarget;
                    if (heroMedia.src.startsWith('blob:')) return;
                    heroStallCountRef.current += 1;
                    // Build a clean 2s buffer cushion instead of rapid micro-stuttering
                    if (heroStallCountRef.current >= 2 && !heroBufferingPauseRef.current) {
                      heroBufferingPauseRef.current = true;
                      vid.pause();
                      if (heroBufferCushionTimerRef.current !== null) {
                        window.clearTimeout(heroBufferCushionTimerRef.current);
                      }
                      heroBufferCushionTimerRef.current = window.setTimeout(() => {
                        heroBufferCushionTimerRef.current = null;
                        if (heroBufferingPauseRef.current && heroVideoElRef.current) {
                          heroBufferingPauseRef.current = false;
                          heroVideoElRef.current.play().catch(() => {});
                        }
                      }, 1500);
                    }
                  }}
                  onProgress={(e) => {
                    const vid = e.currentTarget;
                    if (!heroBufferingPauseRef.current || vid.buffered.length === 0) return;
                    const now = vid.currentTime;
                    for (let i = 0; i < vid.buffered.length; i++) {
                      if (vid.buffered.start(i) <= now && vid.buffered.end(i) >= now + 2.0) {
                        heroBufferingPauseRef.current = false;
                        if (heroBufferCushionTimerRef.current !== null) {
                          window.clearTimeout(heroBufferCushionTimerRef.current);
                          heroBufferCushionTimerRef.current = null;
                        }
                        vid.play().catch(() => {});
                        break;
                      }
                    }
                  }}
                  onError={() => setHeroVideoReady(false)}
                  className="absolute inset-0 w-full h-full object-cover opacity-100"
                />
              );
            })()}
            {isHeroMediaVisible && (
              <div className="absolute inset-0 bg-black/25 pointer-events-none" />
            )}
          </div>
        )}

        {/* Hero Text Contents */}
        <div className="relative z-10 max-w-6xl mx-auto px-4 text-center space-y-12 w-full">
          
          <div className="max-w-4xl mx-auto space-y-6">
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 1 }}
              className="flex items-center justify-center gap-2 text-brass"
            >
              <Sparkles className="w-4 h-4" />
              <span className="text-xs uppercase tracking-[0.35em] font-mono font-medium">Chitwan Wilderness Resort</span>
              <Sparkles className="w-4 h-4" />
            </motion.div>

            <motion.h2
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 1, delay: 0.3 }}
              className={`font-serif text-5xl md:text-7xl lg:text-8xl font-medium leading-[1.05] tracking-tight ${isHeroMediaVisible ? 'text-warm-white text-shadow' : 'text-teal-dark'}`}
            >
              Safari Wildlife <br className="hidden sm:inline" />
              <span className="text-brass italic">Lodge & Camp</span>
            </motion.h2>

            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 1, delay: 0.6 }}
              className={`max-w-xl mx-auto text-sm md:text-base tracking-wide font-normal ${isHeroMediaVisible ? 'text-warm-white/90' : 'text-teal-dark/75'}`}
            >
              Stay Close to Nature, Closer to Adventure. Experience the pristine beauty of Chitwan National Park with our comfortable rustic rooms and warm, local hospitality.
            </motion.p>

            {/* Glowing Hero Action Buttons */}
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.9 }}
              className="pt-6 flex flex-col sm:flex-row items-center justify-center gap-4 max-w-2xl mx-auto w-full"
            >
              <button
                onClick={() => handleOpenBooking(null)}
                className="w-full sm:flex-1 px-8 py-4 sm:py-5 bg-brass hover:bg-brass-dark text-teal-dark font-serif font-bold text-lg sm:text-xl uppercase tracking-widest rounded-lg shadow-lg hover:shadow-brass/20 transition-all btn-glow cursor-pointer"
                id="hero-book-cta"
              >
                Book Your Stay
              </button>
              <a
                href="#suites"
                className={`w-full sm:flex-1 px-8 py-4 sm:py-5 font-serif font-bold text-lg sm:text-xl uppercase tracking-widest rounded-lg transition-all border ${isHeroMediaVisible ? 'bg-warm-white/15 hover:bg-warm-white text-warm-white hover:text-teal-dark border-warm-white/35' : 'bg-white hover:bg-teal-dark text-teal-dark hover:text-warm-white border-teal-dark/25'}`}
              >
                View Our Rooms
              </a>
            </motion.div>
          </div>

          {/* THREE DOWNWARD HOMEPAGE AMENITIES BUBBLES */}
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 1.1 }}
            className="flex items-center justify-center gap-4 sm:gap-8 pt-10 max-w-4xl mx-auto flex-nowrap overflow-x-auto scrollbar-none px-6"
          >
            {/* Bubble 1: Wifi */}
            <div className={`border border-brass/45 hover:border-brass px-4 py-2 rounded-xl flex items-center gap-2 transition-all duration-300 shadow-sm group shrink-0 ${isHeroMediaVisible ? 'bg-black/40 backdrop-blur-md' : 'bg-white'}`}>
              <Wifi className="w-4 h-4 text-brass group-hover:scale-110 transition-transform duration-300" />
              <span className={`text-[10px] sm:text-xs font-semibold tracking-widest uppercase font-mono ${isHeroMediaVisible ? 'text-warm-white' : 'text-teal-dark'}`}>
                Wifi
              </span>
            </div>

            {/* Bubble 2: Free Parking */}
            <div className={`border border-brass/45 hover:border-brass px-4 py-1.5 rounded-xl flex items-center gap-2.5 transition-all duration-300 shadow-sm group shrink-0 ${isHeroMediaVisible ? 'bg-black/40 backdrop-blur-md' : 'bg-white'}`}>
              <Car className="w-4 h-4 text-brass group-hover:scale-110 transition-transform duration-300" />
              <span className={`text-[10px] sm:text-xs font-semibold tracking-widest uppercase font-mono text-left leading-tight ${isHeroMediaVisible ? 'text-warm-white' : 'text-teal-dark'}`}>
                Free<br />Parking
              </span>
            </div>

            {/* Bubble 3: Breakfast */}
            <div className={`border border-brass/45 hover:border-brass px-4 py-2 rounded-xl flex items-center gap-2 transition-all duration-300 shadow-sm group shrink-0 ${isHeroMediaVisible ? 'bg-black/40 backdrop-blur-md' : 'bg-white'}`}>
              <Utensils className="w-4 h-4 text-brass group-hover:scale-110 transition-transform duration-300" />
              <span className={`text-[10px] sm:text-xs font-semibold tracking-widest uppercase font-mono ${isHeroMediaVisible ? 'text-warm-white' : 'text-teal-dark'}`}>
                Breakfast
              </span>
            </div>
          </motion.div>

        </div>

        {/* Elegant bottom section divider indicator */}
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-10 animate-bounce hidden lg:block">
          <a href="#highlights" className={`hover:text-brass transition-colors ${isHeroMediaVisible ? 'text-warm-white/70' : 'text-teal-dark/50'}`} title="Scroll down">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 14l-7 7m0 0l-7-7m7 7V3" />
            </svg>
          </a>
        </div>
      </section>

      {/* DISCOVER SAURAHA FULL-PAGE SECTION */}
      <section id="highlights" className="scroll-mt-24 py-20 bg-warm-cream relative overflow-hidden">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.7 }}
          className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12"
        >
          {/* Main Section Heading */}
          <div className="space-y-4 text-center max-w-4xl mx-auto">
            <span className="text-xs uppercase tracking-[0.25em] font-mono text-brass-dark font-bold block">
              Sauraha • Chitwan Guide
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight leading-tight text-teal-dark">
              Discover Sauraha –{' '}
              <span className="text-brass-dark">Experience Nature, Wildlife and Culture</span>
            </h2>
            <div className="w-24 h-0.5 bg-brass mx-auto rounded-full" />
          </div>

          {/* Full-Page Editorial Sections (No Boxes or Cards) */}
          <div className="space-y-10 text-left">
            <div className="space-y-3">
              <h3 className="font-serif text-2xl sm:text-3xl font-bold text-[#0f5b39] tracking-tight">
                <span className="text-brass-dark mr-1.5">~</span>
                Chitwan National Park – Explore the Wild
              </h3>
              <p className="text-sm sm:text-base text-teal-dark/85 leading-relaxed sm:leading-loose">
                Sauraha is one of the main gateways to Chitwan National Park, Nepal&apos;s first national park and a UNESCO World Heritage Site. The park is famous for its rich wildlife, green forests, open grasslands and beautiful wetlands. Visitors can explore the jungle through guided jeep safaris, nature walks and canoe rides. The park is home to the endangered one-horned rhinoceros, Royal Bengal tiger, deer, wild elephants, crocodiles and many other animals. Every jungle trip offers a different experience and a chance to discover wildlife in its natural habitat.
              </p>
            </div>

            <div className="space-y-3">
              <h3 className="font-serif text-2xl sm:text-3xl font-bold text-[#0f5b39] tracking-tight">
                <span className="text-brass-dark mr-1.5">~</span>
                Wildlife and Natural Beauty – Enjoy Nature at Its Best
              </h3>
              <p className="text-sm sm:text-base text-teal-dark/85 leading-relaxed sm:leading-loose">
                Beyond jungle safaris, Sauraha offers beautiful natural scenery and peaceful riverside experiences. The Rapti River is one of the area&apos;s main attractions, where visitors can enjoy canoe rides, watch crocodiles and spot different species of birds. Chitwan is also a wonderful destination for birdwatching, with hundreds of resident and migratory bird species. Early mornings bring fresh air and beautiful river views, while evenings offer stunning sunsets. Visitors can also explore nearby forests, wetlands and walking trails to enjoy the peaceful surroundings.
              </p>
            </div>

            <div className="space-y-3">
              <h3 className="font-serif text-2xl sm:text-3xl font-bold text-[#0f5b39] tracking-tight">
                <span className="text-brass-dark mr-1.5">~</span>
                Tharu Culture – Discover Local Traditions
              </h3>
              <p className="text-sm sm:text-base text-teal-dark/85 leading-relaxed sm:leading-loose">
                Sauraha is also known for the rich culture and traditions of the Tharu community, one of the indigenous communities of Nepal&apos;s Terai region. Visitors can explore traditional Tharu villages, see local houses and learn about their lifestyle, food and customs. Traditional Tharu cuisine offers a chance to experience unique local flavours. In the evening, visitors can enjoy cultural programs featuring traditional music and dances, including the famous Tharu stick dance (Lathi Nach). These experiences offer a closer look at the local culture and heritage of Chitwan.
              </p>
            </div>

            <div className="space-y-3">
              <h3 className="font-serif text-2xl sm:text-3xl font-bold text-[#0f5b39] tracking-tight">
                <span className="text-brass-dark mr-1.5">~</span>
                Adventure and Activities – Make Every Moment Special
              </h3>
              <p className="text-sm sm:text-base text-teal-dark/85 leading-relaxed sm:leading-loose">
                Sauraha offers activities for visitors of all ages and interests. Guests can enjoy jeep safaris, canoe rides, guided jungle walks, birdwatching and wildlife photography. Families can explore nature together, while adventure lovers can discover the beauty of the jungle. Visitors can also learn about wildlife conservation at places such as the Gharial Breeding Centre. After a day of exploration, riverside restaurants, local cafés and peaceful surroundings offer the perfect place to relax. Whether you are travelling with family, friends or on your own, Sauraha offers a wonderful mix of adventure, culture and relaxation.
              </p>
            </div>
          </div>
        </motion.div>
      </section>

      {/* ROOMS & SUITES PREVIEW */}
      <section id="suites" className="scroll-mt-24 py-24 bg-warm-white relative overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          <div className="mb-16">
            <div className="space-y-2">
              <span className="text-xs uppercase tracking-widest font-mono text-brass font-bold">Our Accommodations</span>
              <h2 className="font-serif text-4xl md:text-5xl text-teal-dark tracking-tight font-bold">
                Cozy & Comfortable Rooms
              </h2>
              <p className="text-sm text-teal-dark/70 leading-relaxed">
                Choose from our cozy, nature-friendly rooms designed for a peaceful stay.
              </p>
            </div>
          </div>

          {/* Rooms Grid Cards (Double, Triple & Family) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-6xl mx-auto w-full">
            {rooms.map((room, idx) => {
              const roomPhotos = [room.imageUrl, room.secondaryImageUrl].filter((u): u is string => Boolean(u && u.trim()));
              const activePhotoIdx = roomPhotos.length > 0 ? (roomPhotoIndices[room.id] ?? 0) % roomPhotos.length : 0;
              const activePhotoSrc = roomPhotos[activePhotoIdx] || room.imageUrl;

              return (
              <motion.div 
                key={room.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-50px" }}
                transition={{ duration: 0.5, delay: idx * 0.1 }}
                className="bg-[#f4f7f9] rounded-lg border border-brass/25 hover:border-brass/50 overflow-hidden flex flex-col justify-between shadow-sm hover:shadow-md transition-all duration-300 relative group"
              >
                {/* Clean Image Banner (2 Photos per Room) */}
                <div className="relative h-64 sm:h-72 overflow-hidden border-b border-brass/20">
                  {roomPhotos.length > 0 && activePhotoSrc ? (
                    <>
                      <SmoothImage
                        src={activePhotoSrc}
                        alt={`${room.name} - Photo ${activePhotoIdx + 1}`}
                        loading="eager"
                        fetchPriority="high"
                        placeholderClassName="bg-teal-dark/10"
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-102"
                      />
                      <button
                        type="button"
                        onClick={() => setZoomedPhoto({ src: activePhotoSrc, alt: `${room.name} (Photo ${activePhotoIdx + 1}/${roomPhotos.length})` })}
                        aria-label={`View full photo of ${room.name}`}
                        title="View full photo"
                        className="absolute top-3 right-3 z-20 w-8 h-8 rounded-full bg-teal-dark/80 hover:bg-brass text-warm-white hover:text-teal-dark border border-brass/40 backdrop-blur-sm flex items-center justify-center shadow-md transition-all cursor-pointer"
                      >
                        <Eye className="w-4 h-4" />
                      </button>

                      {roomPhotos.length > 1 && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              setRoomPhotoIndices(prev => ({
                                ...prev,
                                [room.id]: (activePhotoIdx - 1 + roomPhotos.length) % roomPhotos.length
                              }))
                            }
                            aria-label={`Previous photo of ${room.name}`}
                            className="absolute left-2.5 top-1/2 -translate-y-1/2 z-20 w-7 h-7 rounded-full bg-black/50 hover:bg-brass text-white hover:text-teal-dark flex items-center justify-center transition-all cursor-pointer"
                          >
                            <ChevronLeft className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setRoomPhotoIndices(prev => ({
                                ...prev,
                                [room.id]: (activePhotoIdx + 1) % roomPhotos.length
                              }))
                            }
                            aria-label={`Next photo of ${room.name}`}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 z-20 w-7 h-7 rounded-full bg-black/50 hover:bg-brass text-white hover:text-teal-dark flex items-center justify-center transition-all cursor-pointer"
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>
                          <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/50 backdrop-blur-sm">
                            {roomPhotos.map((_, pIdx) => (
                              <button
                                key={pIdx}
                                type="button"
                                onClick={() => setRoomPhotoIndices(prev => ({ ...prev, [room.id]: pIdx }))}
                                aria-label={`Show photo ${pIdx + 1} of ${room.name}`}
                                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                                  pIdx === activePhotoIdx ? 'w-4 bg-brass' : 'w-1.5 bg-white/60 hover:bg-white'
                                }`}
                              />
                            ))}
                          </div>
                        </>
                      )}
                    </>
                  ) : null}
                </div>

                {/* Simplified Info Box */}
                <div className="p-6 space-y-4 flex-1 flex flex-col justify-between">
                  <div className="space-y-2">
                    <div className="flex justify-between items-baseline gap-2">
                      <h3 className="font-serif text-xl font-bold text-teal-dark group-hover:text-brass transition-colors">
                        {room.name}
                      </h3>
                      <span className="text-xs font-mono text-teal-dark/65 bg-warm-cream/45 px-2 py-0.5 rounded border border-brass/10 shrink-0">
                        {room.size}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-teal-dark/80 leading-relaxed font-medium">
                      {room.description}
                    </p>
                  </div>

                  {/* Highlights/Amenities list in light tags */}
                  <div className="space-y-1.5 pt-1">
                    <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-brass/90 block">Guaranteed Comforts:</span>
                    <div className="flex flex-wrap gap-2">
                      {room.amenities.map((amen, idx) => (
                        <div key={idx} className="flex items-center gap-1.5 text-xs text-teal-dark/80 bg-warm-cream/20 px-2 py-1 rounded border border-brass/10">
                          <Check className="w-3 h-3 text-brass shrink-0" />
                          <span>{amen}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Booking and Pricing Footer Box */}
                  <div className="pt-3 border-t border-teal-dark/10 flex items-center justify-between">
                    <div>
                      <span className="block text-[9px] font-mono uppercase tracking-widest text-teal-dark/50">Exclusive Rate</span>
                      <div className="flex items-baseline gap-0.5">
                        <span className="text-xl font-serif font-bold text-teal-dark">Rs {room.priceNpr.toLocaleString('en-NP')}</span>
                        <span className="text-[10px] font-mono text-teal-dark/60">/ Night</span>
                      </div>
                    </div>

                    <button
                      onClick={() => handleOpenBooking(room)}
                      className="px-4 py-2 bg-teal-dark hover:bg-brass text-brass hover:text-teal-dark font-serif text-xs uppercase tracking-widest font-bold rounded border border-brass/20 hover:border-teal-dark transition-all duration-300 cursor-pointer"
                      id={`book-${room.id}`}
                    >
                      Book Room
                    </button>
                  </div>
                </div>
              </motion.div>
              );
            })}
          </div>

        </div>
      </section>

      {/* OUR NEW UPDATES VIDEO SECTION */}
      <section ref={tourSectionRef} id="updates" className="scroll-mt-24 py-20 bg-teal-dark text-warm-white border-y border-brass/20 relative overflow-hidden">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <h2 className="font-serif text-3xl sm:text-4xl md:text-5xl text-warm-white tracking-tight font-bold text-center">
            Our Hotel Tour And Updates
          </h2>

          <div className="w-full max-w-4xl mx-auto aspect-video rounded-xl overflow-hidden border border-brass/30">
            {updatesVideoUrl ? (() => {
              const tourMedia = resolveHeroVideoMedia(updatesVideoUrl);
              if (tourMedia.isYoutube) {
                return (
                  <iframe
                    key={tourMedia.src}
                    src={tourMedia.src}
                    title="Our Hotel Tour And Updates"
                    allow="autoplay; encrypted-media; picture-in-picture"
                    allowFullScreen
                    className="w-full h-full border-0"
                  />
                );
              }
              return (
                <video
                  key={tourMedia.src}
                  src={tourMedia.src}
                  controls
                  playsInline
                  preload={allowTourPreload ? 'auto' : 'none'}
                  className="w-full h-full object-cover"
                />
              );
            })() : null}
          </div>
        </div>
      </section>

      {/* DINING SECTION */}
      <section id="dining" className="scroll-mt-24 py-24 bg-warm-cream relative overflow-hidden border-y border-brass/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

          {/* Standalone Section Title */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.6 }}
            className="text-center max-w-2xl mx-auto mb-14 space-y-3"
          >
            <span className="text-xs uppercase tracking-widest font-mono text-brass font-bold">Culinary Experience</span>
            <h2 className="font-serif text-4xl md:text-5xl text-teal-dark tracking-tight font-bold">
              Safari Dining Area
            </h2>
            <p className="text-sm text-teal-dark/70 leading-relaxed">
              Freshly prepared Nepali, Tharu, and homestyle meals served daily in our peaceful safari dining area.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">

            {/* Left Column - Dining Imagery */}
            <motion.div
              initial={{ opacity: 0, x: -25 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, margin: "-80px" }}
              transition={{ duration: 0.7 }}
              className="lg:col-span-6"
            >
              {(() => {
                const activeDiningPhotos = diningPhotos.filter((p): p is string => Boolean(p && p.trim()));
                const activeIdx = activeDiningPhotos.length > 0 ? diningPhotoIndex % activeDiningPhotos.length : 0;
                const activeSrc = activeDiningPhotos[activeIdx];
                return (
                  <div className={`relative h-80 sm:h-[420px] rounded-2xl overflow-hidden border border-brass/30 group ${activeDiningPhotos.length > 0 ? 'shadow-md' : ''}`}>
                    {activeDiningPhotos.length > 0 && activeSrc ? (
                      <>
                        <SmoothImage
                          src={activeSrc}
                          alt={`Safari Dining Area - Photo ${activeIdx + 1}`}
                          loading="eager"
                          fetchPriority="high"
                          placeholderClassName="bg-teal-dark/10"
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setZoomedPhoto({
                              src: activeSrc,
                              alt: `Safari Dining Area (Photo ${activeIdx + 1}/${activeDiningPhotos.length})`
                            })
                          }
                          aria-label="View full photo of Safari Dining Area"
                          title="View full photo"
                          className="absolute top-3 right-3 z-20 w-8 h-8 rounded-full bg-teal-dark/80 hover:bg-brass text-warm-white hover:text-teal-dark border border-brass/40 backdrop-blur-sm flex items-center justify-center shadow-md transition-all cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {activeDiningPhotos.length > 1 && (
                          <>
                            <button
                              type="button"
                              onClick={() => setDiningPhotoIndex(prev => (prev - 1 + activeDiningPhotos.length) % activeDiningPhotos.length)}
                              aria-label="Previous Dining Area photo"
                              className="absolute left-3 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-black/50 hover:bg-brass text-white hover:text-teal-dark flex items-center justify-center transition-all cursor-pointer"
                            >
                              <ChevronLeft className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDiningPhotoIndex(prev => (prev + 1) % activeDiningPhotos.length)}
                              aria-label="Next Dining Area photo"
                              className="absolute right-3 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-black/50 hover:bg-brass text-white hover:text-teal-dark flex items-center justify-center transition-all cursor-pointer"
                            >
                              <ChevronRight className="w-4 h-4" />
                            </button>
                            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 px-3 py-1 rounded-full bg-black/50 backdrop-blur-sm">
                              {activeDiningPhotos.map((_, dIdx) => (
                                <button
                                  key={dIdx}
                                  type="button"
                                  onClick={() => setDiningPhotoIndex(dIdx)}
                                  aria-label={`Show dining photo ${dIdx + 1}`}
                                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                                    dIdx === activeIdx ? 'w-5 bg-brass' : 'w-1.5 bg-white/60 hover:bg-white'
                                  }`}
                                />
                              ))}
                            </div>
                          </>
                        )}
                      </>
                    ) : null}
                  </div>
                );
              })()}
            </motion.div>

            {/* Right Column - Dining Details */}
            <motion.div
              initial={{ opacity: 0, x: 25 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, margin: "-80px" }}
              transition={{ duration: 0.7 }}
              className="lg:col-span-6 space-y-6"
            >
              <div className="space-y-2">
                <span className="text-xs uppercase tracking-widest font-mono text-brass font-bold">Local & Fresh Cuisine</span>
                <h3 className="font-serif text-2xl sm:text-3xl text-teal-dark tracking-tight font-bold">
                  Homestyle Lodge Dining
                </h3>
                <p className="text-sm text-teal-dark/75 leading-relaxed">
                  Enjoy freshly prepared meals made with local Chitwan ingredients, from warm morning breakfasts before your jungle safari to relaxing evening dinners.
                </p>
              </div>

              <div className="space-y-3">
                <div className="flex items-start gap-4 p-4 rounded-xl bg-[#f4f7f9]/90 border border-brass/20 shadow-sm">
                  <div className="w-10 h-10 rounded-lg bg-teal-dark/5 flex items-center justify-center text-brass shrink-0">
                    <Clock className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-serif text-base font-bold text-teal-dark">Fresh Morning Breakfast</h4>
                    <p className="text-xs text-teal-dark/70 leading-relaxed mt-0.5">
                      Start your day with organic tea, coffee, fresh seasonal fruits, eggs, and warm homemade dishes.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-4 p-4 rounded-xl bg-[#f4f7f9]/90 border border-brass/20 shadow-sm">
                  <div className="w-10 h-10 rounded-lg bg-teal-dark/5 flex items-center justify-center text-brass shrink-0">
                    <Utensils className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-serif text-base font-bold text-teal-dark">Nepali, Tharu & Continental Meals</h4>
                    <p className="text-xs text-teal-dark/70 leading-relaxed mt-0.5">
                      Savor authentic Nepali Dal Bhat, local Tharu specialties, vegetarian curries, and familiar continental favorites cooked to order.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-4 p-4 rounded-xl bg-[#f4f7f9]/90 border border-brass/20 shadow-sm">
                  <div className="w-10 h-10 rounded-lg bg-teal-dark/5 flex items-center justify-center text-brass shrink-0">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-serif text-base font-bold text-teal-dark">Outdoor Garden & Campfire Evenings</h4>
                    <p className="text-xs text-teal-dark/70 leading-relaxed mt-0.5">
                      Dine comfortably indoors or unwind in our tranquil garden courtyard with evening tea and snacks.
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>

          </div>
        </div>
      </section>

      {/* AMENITIES SECTION (FREE & COMPREHENSIVE) */}
      <section id="amenities" className="scroll-mt-24 py-24 bg-teal-dark text-warm-white border-y border-brass/20 relative overflow-hidden">
        
        {/* Subtle decorative background graphics */}
        <div className="absolute right-0 top-0 w-96 h-96 bg-brass/5 rounded-full blur-[120px] pointer-events-none" />
        <div className="absolute left-0 bottom-0 w-96 h-96 bg-teal-light/10 rounded-full blur-[120px] pointer-events-none" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          
          <motion.div 
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-100px" }}
            transition={{ duration: 0.8 }}
            className="text-center max-w-2xl mx-auto mb-16 space-y-4"
          >
            <span className="text-xs uppercase tracking-widest font-mono text-brass font-bold">Services Included</span>
            <h2 className="font-serif text-4xl md:text-5xl text-warm-white tracking-tight font-bold">
              Included Amenities & Services
            </h2>
            <p className="text-sm text-warm-white/70">
              We provide essential amenities and simple comforts to make your jungle stay as pleasant and convenient as possible.
            </p>
          </motion.div>

          {/* Long-Width Amenities Boxes */}
          <div className="flex flex-col gap-4 max-w-5xl mx-auto w-full mt-6">
            {amenities.map((amen, idx) => (
              <motion.div 
                key={amen.id}
                initial={{ opacity: 0, y: 15 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: idx * 0.05 }}
                className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 sm:p-6 rounded-xl bg-white/5 hover:bg-white/10 border border-brass/25 hover:border-brass/60 shadow-sm transition-all duration-300 group"
              >
                <div className="flex items-start sm:items-center gap-4 sm:gap-5 flex-1">
                  {/* Amenity Photo Frame (zero white border when photo is added) */}
                  <div className={`relative w-14 h-14 rounded-xl flex items-center justify-center shrink-0 overflow-hidden ${amen.logoUrl ? '' : 'border border-brass/30'}`}>
                    {amen.logoUrl ? (
                      <SmoothImage
                        src={amen.logoUrl}
                        alt={`${amen.name} logo`}
                        loading="eager"
                        fetchPriority="high"
                        placeholderClassName="bg-white/10"
                        className="w-full h-full object-cover"
                      />
                    ) : null}
                  </div>

                  <div className="space-y-1 flex-1">
                    <h4 className="font-serif text-lg sm:text-xl font-bold text-warm-white group-hover:text-brass transition-colors">
                      {amen.name}
                    </h4>
                    <p className="text-xs sm:text-sm text-warm-white/75 leading-relaxed">
                      {amen.description}
                    </p>
                  </div>
                </div>

                <span className={`text-[10px] sm:text-xs font-mono uppercase tracking-wider px-3 py-1 rounded-md shrink-0 self-start sm:self-center border font-bold ${
                  amen.category === 'Free' 
                    ? 'border-emerald-700/50 text-emerald-300 bg-emerald-950/50' 
                    : 'border-amber-700/50 text-amber-300 bg-amber-950/50'
                }`}>
                  {amen.category}
                </span>
              </motion.div>
            ))}
          </div>



        </div>
      </section>

      {/* YOUR STAY, OUR COMMITMENT WELCOME SECTION */}
      <section id="commitment" className="scroll-mt-24 py-20 bg-warm-cream relative overflow-hidden">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.7 }}
          className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10"
        >
          <div className="space-y-4 text-center max-w-4xl mx-auto">
            <h2 className="font-serif text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight leading-tight text-teal-dark">
              Your Stay, Our Commitment –{' '}
              <span className="text-brass-dark">Welcome to Safari Wildlife Lodge &amp; Camp</span>
            </h2>
            <div className="w-24 h-0.5 bg-brass mx-auto rounded-full" />
          </div>

          <div className="space-y-5 text-sm sm:text-base text-teal-dark/85 leading-relaxed sm:leading-loose text-left">
            <p>
              At Safari Wildlife Lodge &amp; Camp, we believe a great journey begins with the right guidance and a comfortable place to stay. We help our guests plan their Sauraha experience by providing useful information, arranging jeep safaris and other local rides, and guiding them towards activities that match their interests and schedules.
            </p>
            <p>
              With over 8 years of experience in hospitality, we have continuously worked to improve our services and understand the expectations of our guests. We value every visitor&apos;s comfort, satisfaction and feedback, and always strive to make their stay more enjoyable.
            </p>
            <p>
              Whether you are visiting Sauraha for an exciting jungle adventure, a peaceful family holiday, a cultural experience or simply a relaxing break, we are here to make your stay comfortable and your journey easier. At Safari Wildlife Lodge &amp; Camp, your experience matters to us.
            </p>
          </div>
        </motion.div>
      </section>

      {/* GALLERY SECTION (SLIDING CAROUSEL) */}
      <section id="gallery" className="scroll-mt-24 py-24 bg-warm-white relative overflow-hidden">
        <motion.div 
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          transition={{ duration: 0.8 }}
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8"
        >
          
          <div className="text-center max-w-2xl mx-auto mb-12 space-y-3">
            <span className="text-xs uppercase tracking-widest font-mono text-brass font-bold">Lodge Views</span>
            <h2 className="font-serif text-4xl font-bold tracking-tight text-teal-dark">
              Explore Our Lodge Grounds
            </h2>
            <p className="text-sm text-teal-dark/70">
              Browse through photos of our peaceful gardens, comfortable rooms, and the beautiful surrounding wildlife of Chitwan.
            </p>
          </div>

          {/* Gallery Items sliding carousel with dynamic layout transitions */}
          {(() => {
            const safeGalleryIndex = filteredGallery.length > 0 ? Math.min(galleryIndex, filteredGallery.length - 1) : 0;
            const currentGalleryItem = filteredGallery[safeGalleryIndex];
            return (
              <div className="relative max-w-7xl mx-auto px-4 md:px-12 mb-10 group">
                {/* Main Interactive Stage */}
                <div className={`relative h-[400px] sm:h-[550px] md:h-[650px] lg:h-[750px] w-full rounded-2xl overflow-hidden border border-brass/30 ${filteredGallery.length > 0 ? 'shadow-md' : ''}`}>
                  {filteredGallery.length > 0 && currentGalleryItem && (
                    <button
                      type="button"
                      onClick={() =>
                        setZoomedPhoto({
                          src: currentGalleryItem.imageUrl,
                          alt: currentGalleryItem.title || 'Safari Wildlife Lodge Gallery'
                        })
                      }
                      aria-label="View full gallery photo"
                      title="View full photo"
                      className="absolute top-3 right-3 z-20 w-9 h-9 rounded-full bg-teal-dark/80 hover:bg-brass text-warm-white hover:text-teal-dark border border-brass/40 backdrop-blur-sm flex items-center justify-center shadow-md transition-all cursor-pointer"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                  )}
                  {filteredGallery.length > 0 && currentGalleryItem ? (
                    <AnimatePresence initial={false} custom={slideDirection} mode="wait">
                      <motion.div
                        key={currentGalleryItem.id || safeGalleryIndex}
                        custom={slideDirection}
                        variants={slideVariants}
                        initial="enter"
                        animate="center"
                        exit="exit"
                        drag="x"
                        dragConstraints={{ left: 0, right: 0 }}
                        dragElastic={0.6}
                        onDragEnd={(_, { offset }) => {
                          const swipe = offset.x;
                          if (swipe < -60) {
                            handleNextGallery();
                          } else if (swipe > 60) {
                            handlePrevGallery();
                          }
                        }}
                        className="absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing select-none flex flex-col justify-end"
                      >
                        <SmoothImage
                          src={currentGalleryItem.imageUrl}
                          alt={currentGalleryItem.title}
                          loading="eager"
                          fetchPriority="high"
                          placeholderClassName="bg-teal-dark/10"
                          className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                        />
                      </motion.div>
                    </AnimatePresence>
                  ) : null}
                </div>

                {/* Slider Navigation Arrows */}
                {filteredGallery.length > 1 && (
                  <>
                    <button
                      onClick={handlePrevGallery}
                      className="absolute left-[-16px] md:left-2 top-1/2 -translate-y-1/2 w-12 h-12 flex items-center justify-center rounded-full bg-teal-dark hover:bg-brass border border-brass/25 hover:border-teal-dark text-brass hover:text-teal-dark transition-all duration-300 shadow-md transform hover:scale-105 cursor-pointer z-10"
                      aria-label="Previous Slide"
                    >
                      <ChevronLeft className="w-6 h-6" />
                    </button>
                    <button
                      onClick={handleNextGallery}
                      className="absolute right-[-16px] md:right-2 top-1/2 -translate-y-1/2 w-12 h-12 flex items-center justify-center rounded-full bg-teal-dark hover:bg-brass border border-brass/25 hover:border-teal-dark text-brass hover:text-teal-dark transition-all duration-300 shadow-md transform hover:scale-105 cursor-pointer z-10"
                      aria-label="Next Slide"
                    >
                      <ChevronRight className="w-6 h-6" />
                    </button>
                  </>
                )}

                {/* Indicator Dots & Slide Counter info */}
                {filteredGallery.length > 1 && (
                  <div className="flex items-center justify-between mt-6 px-2">
                    <span className="text-xs font-mono text-teal-dark/65 font-bold tracking-wide">
                      {(safeGalleryIndex + 1).toString().padStart(2, '0')} <span className="text-brass">/</span> {filteredGallery.length.toString().padStart(2, '0')}
                    </span>
                    <div className="flex gap-2.5">
                      {filteredGallery.map((_, idx) => (
                        <button
                          key={idx}
                          onClick={() => {
                            setSlideDirection(idx > safeGalleryIndex ? 'right' : 'left');
                            setGalleryIndex(idx);
                          }}
                          className={`h-2 rounded-full transition-all duration-300 ${idx === safeGalleryIndex ? 'bg-brass w-8 border border-teal-dark/30' : 'bg-teal-dark/20 w-2 hover:bg-teal-dark/50'}`}
                          aria-label={`Go to slide ${idx + 1}`}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

        </motion.div>
      </section>

      {/* REAL TESTIMONIALS SECTION */}
      <section className="py-24 bg-warm-cream relative overflow-hidden">
        <motion.div 
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          transition={{ duration: 0.8 }}
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8"
        >
          
          <div className="text-center max-w-xl mx-auto mb-16 space-y-3">
            <span className="text-sm uppercase tracking-widest font-mono text-brass font-bold">Guest Reviews</span>
            <h2 className="font-serif text-4xl text-teal-dark font-bold">
              What Our Guests Say
            </h2>
            <p className="text-sm text-teal-dark/70">
              Read real stories left by guests who enjoyed their nature stays and wildlife experiences with us.
            </p>
          </div>

          {/* Testimonial sliding carousel with custom slide direction and touch drag support */}
          <div className="relative max-w-3xl mx-auto px-4 md:px-12 mb-10 group">
            
            {/* Main Interactive Stage */}
            <div className="relative h-[360px] sm:h-[300px] w-full bg-warm-white rounded-2xl overflow-hidden border border-brass/25 shadow-md flex flex-col justify-between">
              {testimonials.length > 0 ? (
                <AnimatePresence initial={false} custom={reviewsDirection} mode="wait">
                  <motion.div
                    key={testimonials[reviewsIndex]?.id || reviewsIndex}
                    custom={reviewsDirection}
                    variants={slideVariants}
                    initial="enter"
                    animate="center"
                    exit="exit"
                    drag="x"
                    dragConstraints={{ left: 0, right: 0 }}
                    dragElastic={0.6}
                    onDragEnd={(e, { offset }) => {
                      const swipe = offset.x;
                      if (swipe < -60) {
                        handleNextReview();
                      } else if (swipe > 60) {
                        handlePrevReview();
                      }
                    }}
                    className="absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing select-none flex flex-col justify-between p-6 sm:p-10"
                  >
                    {/* Decorative quote mark */}
                    <span className="absolute top-4 right-8 text-brass/15 font-serif text-8xl select-none">“</span>

                    <div className="space-y-4">
                      {/* Rating Stars */}
                      <div className="flex gap-1">
                        {Array.from({ length: testimonials[reviewsIndex]?.rating || 5 }).map((_, i) => (
                          <Star key={i} className="w-4.5 h-4.5 text-brass fill-brass" />
                        ))}
                      </div>

                      <p className="text-sm sm:text-base text-teal-dark/90 italic font-serif leading-relaxed">
                        "{testimonials[reviewsIndex]?.comment}"
                      </p>
                    </div>

                    <div className="pt-4 border-t border-teal-dark/10 flex items-center justify-between">
                      <div>
                        <h5 className="text-xs sm:text-sm font-mono uppercase text-teal-dark font-bold tracking-wider">{testimonials[reviewsIndex]?.name}</h5>
                        <span className="text-xs text-teal-dark/50">{testimonials[reviewsIndex]?.origin}</span>
                      </div>
                      <span className="text-xs text-brass uppercase font-mono font-bold">{testimonials[reviewsIndex]?.date}</span>
                    </div>
                  </motion.div>
                </AnimatePresence>
              ) : (
                <div className="w-full h-full flex items-center justify-center text-teal-dark bg-warm-cream">
                  <span className="font-mono text-xs">No reviews left yet</span>
                </div>
              )}
            </div>

            {/* Slider Navigation Arrows */}
            {testimonials.length > 1 && (
              <>
                <button
                  onClick={handlePrevReview}
                  className="absolute left-[-16px] md:left-[-24px] top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center rounded-full bg-teal-dark hover:bg-brass border border-brass/25 hover:border-teal-dark text-brass hover:text-teal-dark transition-all duration-300 shadow-md transform hover:scale-105 cursor-pointer z-10"
                  aria-label="Previous Review"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  onClick={handleNextReview}
                  className="absolute right-[-16px] md:right-[-24px] top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center rounded-full bg-teal-dark hover:bg-brass border border-brass/25 hover:border-teal-dark text-brass hover:text-teal-dark transition-all duration-300 shadow-md transform hover:scale-105 cursor-pointer z-10"
                  aria-label="Next Review"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </>
            )}

            {/* Indicator Dots & Slide Counter info */}
            {testimonials.length > 1 && (
              <div className="flex items-center justify-between mt-6 px-2">
                <span className="text-xs font-mono text-teal-dark/65 font-bold tracking-wide">
                  {(reviewsIndex + 1).toString().padStart(2, '0')} <span className="text-brass">/</span> {testimonials.length.toString().padStart(2, '0')}
                </span>
                <div className="flex gap-2.5">
                  {testimonials.map((_, idx) => (
                    <button
                      key={idx}
                      onClick={() => {
                        setReviewsDirection(idx > reviewsIndex ? 'right' : 'left');
                        setReviewsIndex(idx);
                      }}
                      className={`h-2 rounded-full transition-all duration-300 ${idx === reviewsIndex ? 'bg-brass w-8 border border-teal-dark/30' : 'bg-teal-dark/20 w-2 hover:bg-teal-dark/50'}`}
                      aria-label={`Go to review slide ${idx + 1}`}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>

        </motion.div>
      </section>

      {/* CONTACT & EMBEDDED MAP SECTION */}
      <section id="contact" className="scroll-mt-24 py-24 bg-warm-white border-t border-brass/10 relative overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            
            {/* Left Col - Contact Credentials Desk */}
            <motion.div 
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-100px" }}
              transition={{ duration: 0.7 }}
              className="lg:col-span-5 space-y-8"
            >
              <div className="space-y-4">
                <span className="text-xs uppercase tracking-widest font-mono text-brass font-bold">Get In Touch</span>
                <h2 className="font-serif text-4xl md:text-5xl text-teal-dark tracking-tight font-bold">
                  Reach Our Lodge
                </h2>
                <p className="text-sm text-teal-dark/70 leading-relaxed">
                  Contact us anytime to ask questions or get help with planning your cozy stay in Chitwan.
                </p>
              </div>

              {/* Direct Info List */}
              <div className="space-y-3.5 text-sm font-mono">
                
                {/* Map location link */}
                <div className="flex items-start gap-3.5 p-3 rounded-lg bg-warm-cream/30 border border-brass/10">
                  <div className="w-8 h-8 rounded-full bg-teal-dark/5 flex items-center justify-center text-brass shrink-0">
                    <MapPin className="w-4 h-4" />
                  </div>
                  <div>
                    <h5 className="font-serif font-bold text-teal-dark uppercase tracking-wider text-xs mb-0.5">Lodge Sanctuary Location</h5>
                    <p className="text-teal-dark/70 leading-relaxed text-xs">
                      Museum, bacheuli road, Ratnanagar 00977, Chitwan, Nepal
                    </p>
                  </div>
                </div>

                {/* Telephone hotline link */}
                <div className="flex items-start gap-3.5 p-3 rounded-lg bg-warm-cream/30 border border-brass/10">
                  <div className="w-8 h-8 rounded-full bg-teal-dark/5 flex items-center justify-center text-brass shrink-0">
                    <Phone className="w-4 h-4" />
                  </div>
                  <div>
                    <h5 className="font-serif font-bold text-teal-dark uppercase tracking-wider text-xs mb-0.5">Guaranteed Hotline Desk</h5>
                    <a href="tel:+9779700863273" className="text-xs font-bold text-brass hover:text-brass-dark transition-colors">
                      +977 970-0863273
                    </a>
                  </div>
                </div>

              </div>
            </motion.div>

            {/* Right Col - Contact form and Google Maps */}
            <motion.div 
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-100px" }}
              transition={{ duration: 0.7 }}
              className="lg:col-span-7 space-y-6"
            >
              
              <div className="bg-warm-cream/20 border border-brass/15 rounded-lg p-5 space-y-4">
                <h4 className="font-serif text-xl md:text-2xl text-teal-dark font-bold">Send Direct Wilderness Enquiry</h4>
                <p className="text-sm text-teal-dark/60">
                  Submit your query parameters below. Our dispatch will connect directly to formulate your safari route.
                </p>

                {contactSuccess ? (
                  <div className="bg-emerald-50 border border-emerald-250 text-emerald-800 text-sm p-5 rounded-lg leading-relaxed space-y-3 font-medium">
                    <div>
                      ✨ <strong className="text-emerald-950">Enquiry Dispatched Successfully!</strong> <br />
                      Your credentials have been securely registered. We have also opened your email client to send this message directly to our official mailbox: <strong className="text-emerald-950">{gmailEnquiryTarget}</strong>.
                    </div>
                    <div className="text-[10px] text-emerald-700/80 font-mono border-t border-emerald-200/50 pt-2 flex flex-wrap justify-between items-center gap-2">
                      <span>Destination: {gmailEnquiryTarget}</span>
                      <a 
                        href={`mailto:${gmailEnquiryTarget}`}
                        className="underline font-bold text-emerald-900 hover:text-emerald-950"
                      >
                        Resend Direct Email
                      </a>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleContactSubmit} className="space-y-3.5 text-sm font-mono">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div className="space-y-1">
                        <label className="text-xs uppercase font-bold text-teal-dark/75 block">Guest Name</label>
                        <input
                          type="text"
                          required
                          placeholder="Abhishek Shrestha"
                          value={contactName}
                          onChange={(e) => setContactName(e.target.value)}
                          className="w-full bg-[#f4f7f9] border border-brass/30 px-3 py-1.5 text-sm rounded text-teal-dark focus:outline-none focus:ring-1 focus:ring-brass"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs uppercase font-bold text-teal-dark/75 block">Contact Email</label>
                        <input
                          type="email"
                          required
                          placeholder="recipient@domain.com"
                          value={contactEmail}
                          onChange={(e) => setContactEmail(e.target.value)}
                          className="w-full bg-[#f4f7f9] border border-brass/30 px-3 py-1.5 text-sm rounded text-teal-dark focus:outline-none focus:ring-1 focus:ring-brass"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs uppercase font-bold text-teal-dark/75 block">Message / Inquiry Parameters</label>
                      <textarea
                        rows={3}
                        required
                        placeholder="Detail your requested arrival dates, wildlife packages, airport pickup, or custom family suites requirements..."
                        value={contactMessage}
                        onChange={(e) => setContactMessage(e.target.value)}
                        className="w-full bg-[#f4f7f9] border border-brass/30 px-3 py-1.5 text-sm rounded text-teal-dark focus:outline-none focus:ring-1 focus:ring-brass placeholder:text-teal-dark/40"
                      />
                    </div>

                    <button
                      type="submit"
                      className="w-full py-2.5 bg-teal-dark hover:bg-teal-mid text-brass-light font-serif text-sm uppercase tracking-widest font-bold rounded shadow-md hover:shadow-lg transition-all btn-glow cursor-pointer"
                      id="contact-form-submit"
                    >
                      Dispatch Secure Enquiry
                    </button>
                    <p className="text-[11px] text-teal-dark/40 text-center font-normal">
                      🛡️ All submissions encrypted on secure local environment sandbox
                    </p>
                  </form>
                )}
              </div>

              {/* Social Media Logos Just Above Map Box */}
              <div className="flex flex-wrap items-center justify-between gap-4 bg-warm-cream/30 border border-brass/20 rounded-xl px-5 py-4">
                <div>
                  <span className="text-[10px] uppercase font-mono tracking-widest text-brass font-bold block">Connect With Us</span>
                  <span className="font-serif text-base font-bold text-teal-dark">Follow Us On Social Media</span>
                </div>
                <div className="flex items-center gap-3">
                  <a
                    href={instagramUrl}
                    target="_blank"
                    rel="noreferrer"
                    aria-label="Instagram"
                    title="Instagram"
                    className="w-10 h-10 rounded-full bg-teal-dark hover:bg-brass text-warm-white hover:text-teal-dark flex items-center justify-center border border-brass/30 transition-all shadow-sm"
                  >
                    <Instagram className="w-5 h-5" />
                  </a>
                  <a
                    href={facebookUrl}
                    target="_blank"
                    rel="noreferrer"
                    aria-label="Facebook"
                    title="Facebook"
                    className="w-10 h-10 rounded-full bg-teal-dark hover:bg-brass text-warm-white hover:text-teal-dark flex items-center justify-center border border-brass/30 transition-all shadow-sm"
                  >
                    <Facebook className="w-5 h-5" />
                  </a>
                  <a
                    href={tiktokUrl}
                    target="_blank"
                    rel="noreferrer"
                    aria-label="TikTok"
                    title="TikTok"
                    className="w-10 h-10 rounded-full bg-teal-dark hover:bg-brass text-warm-white hover:text-teal-dark flex items-center justify-center border border-brass/30 transition-all shadow-sm"
                  >
                    <svg viewBox="0 0 24 24" className="w-5 h-5 fill-current" aria-hidden="true">
                      <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 0 0-.79-.05A6.34 6.34 0 0 0 3.15 15a6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.34-6.34V8.87a8.16 8.16 0 0 0 4.76 1.52v-3.4a4.85 4.85 0 0 1-1-.3Z" />
                    </svg>
                  </a>
                </div>
              </div>

              {/* EMBEDDED GOOGLE MAPS LINKED DIRECTLY */}
              <div className="rounded-xl overflow-hidden shadow-md border border-brass/25 bg-warm-cream/20">
                <div className="h-80 sm:h-96 relative w-full">
                  <iframe
                    title="Safari Wildlife Lodge & Camp Location Map"
                    src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d1768.2!2d84.4992284!3d27.5744678!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3994ef03707a2cd3%3A0x89f764f394f149c2!2sSafariwildlife%20lodge%20and%20camp!5e0!3m2!1sen!2snp!4v1700000000000"
                    className="w-full h-full border-0"
                    allowFullScreen={true}
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                  />
                </div>
                <div className="px-4 py-3 bg-[#f4f7f9] border-t border-brass/15 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                  <span className="text-teal-dark/80 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-brass shrink-0" />
                    <span>Museum, Bacheuli Road, Ratnanagar 00977, Chitwan</span>
                  </span>
                  <a
                    href="https://www.google.com/maps/place/Safariwildlife+lodge+and+camp/@27.5744678,84.4992284,17z/data=!4m6!3m5!1s0x3994ef03707a2cd3:0x89f764f394f149c2!8m2!3d27.5744678!4d84.4992284!16s%2Fg%2F11c5sjm13f"
                    target="_blank"
                    rel="noreferrer"
                    className="text-brass hover:text-brass-dark font-bold underline"
                  >
                    Open in Google Maps
                  </a>
                </div>
              </div>

            </motion.div>

          </div>

        </div>
      </section>

      {/* FOOTER */}
      <footer className="bg-[#082d1b] text-warm-white border-t border-brass/35 pt-14 pb-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-10 border-b border-brass/10">
          
          {/* Brand Info */}
          <div className="max-w-xl mx-auto text-center space-y-3">
            <h3 className="font-serif font-bold text-2xl tracking-widest uppercase text-warm-white">
              Safari Wildlife
            </h3>
            <p className="text-xs text-brass italic font-serif">
              "Stay Close to Nature, Closer to Adventure"
            </p>
            <p className="text-xs text-warm-white/65 leading-relaxed">
              Experience comfortable accommodations, warm hospitality, and close encounters with nature in Chitwan National Park's pristine wilderness boundaries.
            </p>
          </div>

        </div>

        {/* Outer credit line */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 text-center text-[10px] font-mono text-warm-white/45 space-y-1.5">
          <p>© 2026 Safari Wildlife Lodge & Camp. Ratnanagar, Chitwan. All Rights Reserved.</p>
        </div>
      </footer>

      {/* PHOTO FULL-VIEW LIGHTBOX MODAL */}
      <AnimatePresence>
        {zoomedPhoto && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setZoomedPhoto(null)}
            className="fixed inset-0 z-[70] bg-black/90 backdrop-blur-sm flex items-center justify-center p-4 sm:p-8"
          >
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-5xl w-full flex flex-col items-center justify-center"
            >
              <button
                type="button"
                onClick={() => setZoomedPhoto(null)}
                aria-label="Close full photo view"
                className="absolute -top-2 right-0 sm:top-2 sm:right-2 z-20 w-10 h-10 rounded-full bg-teal-dark/90 hover:bg-brass text-warm-white hover:text-teal-dark border border-brass/40 flex items-center justify-center shadow-lg transition-all cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
              <img
                src={zoomedPhoto.src}
                alt={zoomedPhoto.alt}
                loading="eager"
                decoding="async"
                fetchPriority="high"
                className="max-w-full max-h-[82vh] w-auto h-auto object-contain rounded-xl shadow-2xl border border-brass/30 bg-black/40"
                referrerPolicy="no-referrer"
              />
              {zoomedPhoto.alt && (
                <p className="mt-3 text-xs sm:text-sm font-serif text-warm-white/85 text-center tracking-wide">
                  {zoomedPhoto.alt}
                </p>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* RENDER DYNAMIC COMPONENTS */}
      <BookingModal
        isOpen={isBookingOpen}
        onClose={() => setIsBookingOpen(false)}
        selectedRoom={selectedRoomForBooking}
        rooms={rooms}
        onBookingSuccess={handleBookingSuccess}
      />

      <WhatsAppFloat phone={whatsappPhone} />

      {/* MOBILE NAV DRAWER */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.5 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsMobileMenuOpen(false)}
              className="fixed inset-0 bg-black z-40 md:hidden"
            />
            
            {/* Drawer */}
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', bounce: 0, duration: 0.4 }}
              className="fixed right-0 top-0 bottom-0 w-4/5 max-w-sm bg-warm-white z-50 p-6 shadow-2xl flex flex-col justify-between md:hidden border-l border-brass/10"
            >
              <div className="space-y-8">
                {/* Header inside drawer */}
                <div className="flex items-center justify-between border-b border-brass/10 pb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-14 h-14 rounded-full overflow-hidden border border-brass/35 bg-white p-0.5 shadow-sm flex-shrink-0">
                      <img 
                        src={brandLogoImage} 
                        className="w-full h-full object-contain rounded-full" 
                        alt="Safari Logo"
                        referrerPolicy="no-referrer"
                      />
                    </div>
                    <div className="flex flex-col">
                      <span className="font-serif font-bold text-lg text-teal-dark uppercase tracking-wider leading-tight">Safari Wildlife</span>
                      <span className="text-[10px] text-brass uppercase font-bold font-mono tracking-widest leading-none mt-0.5">Lodge & Camp</span>
                    </div>
                  </div>
                  <button 
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="p-1.5 rounded-full hover:bg-teal-dark/5 text-teal-dark"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Mobile Links */}
                <nav className="flex flex-col gap-4 font-mono text-xs uppercase tracking-widest font-bold text-teal-dark">
                  <a 
                    href="#home" 
                    onClick={() => setIsMobileMenuOpen(false)} 
                    className="hover:text-brass transition-colors py-2 flex items-center justify-between border-b border-teal-dark/5"
                  >
                    <span>Home</span>
                    <ChevronRight className="w-4 h-4 text-brass" />
                  </a>
                  <a 
                    href="#suites" 
                    onClick={() => setIsMobileMenuOpen(false)} 
                    className="hover:text-brass transition-colors py-2 flex items-center justify-between border-b border-teal-dark/5"
                  >
                    <span>Suites</span>
                    <ChevronRight className="w-4 h-4 text-brass" />
                  </a>
                  <a 
                    href="#dining" 
                    onClick={() => setIsMobileMenuOpen(false)} 
                    className="hover:text-brass transition-colors py-2 flex items-center justify-between border-b border-teal-dark/5"
                  >
                    <span>Dining</span>
                    <ChevronRight className="w-4 h-4 text-brass" />
                  </a>
                  <a 
                    href="#amenities" 
                    onClick={() => setIsMobileMenuOpen(false)} 
                    className="hover:text-brass transition-colors py-2 flex items-center justify-between border-b border-teal-dark/5"
                  >
                    <span>Amenities</span>
                    <ChevronRight className="w-4 h-4 text-brass" />
                  </a>
                  <a 
                    href="#gallery" 
                    onClick={() => setIsMobileMenuOpen(false)} 
                    className="hover:text-brass transition-colors py-2 flex items-center justify-between border-b border-teal-dark/5"
                  >
                    <span>Gallery</span>
                    <ChevronRight className="w-4 h-4 text-brass" />
                  </a>
                  <a 
                    href="#contact" 
                    onClick={() => setIsMobileMenuOpen(false)} 
                    className="hover:text-brass transition-colors py-2 flex items-center justify-between border-b border-teal-dark/5"
                  >
                    <span>Contact</span>
                    <ChevronRight className="w-4 h-4 text-brass" />
                  </a>
                </nav>
              </div>

              {/* Drawer Footer support */}
              <div className="space-y-4 pt-6 border-t border-brass/10">
                <button
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    handleOpenBooking(null);
                  }}
                  className="w-full py-3 bg-teal-dark hover:bg-teal-mid text-brass border border-brass/40 font-serif text-sm uppercase tracking-widest font-bold transition-all rounded shadow-md text-center cursor-pointer"
                >
                  Book Your Room
                </button>
                <div className="text-center font-mono">
                  <span className="block text-[9px] uppercase tracking-widest text-teal-dark/50">Direct Desk Hotline</span>
                  <a href="tel:+9779700863273" className="text-xs font-bold text-brass">
                    📞 +977 970-0863273
                  </a>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* ADMIN LAUNCH BUTTON */}
      {isAdmin && (
        <div className="fixed bottom-6 left-6 z-40 flex flex-col items-end gap-2 pointer-events-auto">
          <button
            onClick={() => {
              setIsAdminPanelOpen(prev => !prev);
            }}
            className="flex items-center gap-2 bg-zinc-950 text-white hover:text-brass hover:bg-zinc-900 px-4 py-2.5 rounded-full border border-brass/45 hover:border-brass/80 shadow-2xl transition-all font-mono text-[10px] uppercase font-bold tracking-widest cursor-pointer group"
          >
            <Settings className="w-3.5 h-3.5 text-brass group-hover:rotate-45 transition-transform" />
            <span>cPanel {!isAdminPanelOpen ? 'Open' : 'Close'}</span>
          </button>
        </div>
      )}

      {/* ADMIN PANEL DRAWER */}
      <AnimatePresence>
        {isAdmin && isAdminPanelOpen && (
          <motion.div
            initial={{ opacity: 0, y: 100 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 100 }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="fixed inset-x-0 bottom-0 top-12 sm:top-24 bg-zinc-950 text-zinc-100 border-t border-brass/50 z-50 flex flex-col shadow-2xl overflow-hidden font-sans rounded-t-2xl max-w-7xl mx-auto"
          >
            {/* cPanel Header */}
            <div className="bg-zinc-900 px-4 sm:px-6 py-3 flex items-center justify-between gap-2 sm:gap-4 border-b border-zinc-800 shrink-0 select-none">
              <div className="flex items-center gap-2.5 min-w-0">
                <Database className="w-5 h-5 text-brass shrink-0" />
                <div className="min-w-0">
                  <h3 className="font-serif text-sm sm:text-base font-bold tracking-wider text-brass truncate">
                    Safari Wildlife cPanel
                  </h3>
                  <p className="text-[9px] font-mono text-zinc-500">
                    Live Status:{' '}
                    {syncStatus === 'synced' ? (
                      <span className="text-emerald-400 font-bold">● LIVE SITE SYNCED</span>
                    ) : syncStatus === 'unsynced' ? (
                      <span className="text-amber-400 font-bold">● UNSYNCED CHANGES (DRAFT)</span>
                    ) : syncStatus === 'syncing' ? (
                      <span className="text-amber-300 font-bold animate-pulse">● SYNCING TO LIVE SITE...</span>
                    ) : syncStatus === 'offline' ? (
                      <span className="text-zinc-400 font-bold">● LOCAL DRAFT (PHP OFFLINE)</span>
                    ) : (
                      <span className="text-zinc-400 font-bold">CONNECTING...</span>
                    )}
                  </p>
                </div>
              </div>

              {/* Status Indicator popup if active */}
              {adminStatusMsg && (
                <div className="bg-brass/10 border border-brass/30 text-brass text-[10px] px-2.5 py-1 rounded font-mono animate-pulse hidden md:block">
                  {adminStatusMsg}
                </div>
              )}

              <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
                <button
                  onClick={() => syncToLiveSite()}
                  disabled={syncStatus === 'syncing'}
                  className={`px-2.5 sm:px-3 py-1 rounded text-[10px] font-mono font-bold uppercase tracking-wider flex items-center gap-1.5 transition cursor-pointer border disabled:opacity-60 disabled:cursor-wait ${
                    syncStatus === 'unsynced'
                      ? 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-400/60 shadow-[0_0_12px_rgba(16,185,129,0.35)]'
                      : 'bg-brass hover:bg-brass-light text-teal-dark border-brass/70'
                  }`}
                  title="Publish current cPanel changes to the live site"
                >
                  <Upload className={`w-3 h-3 ${syncStatus === 'syncing' ? 'animate-bounce' : ''}`} />
                  <span className="hidden sm:inline">{syncStatus === 'syncing' ? 'Syncing...' : 'Sync to Live'}</span>
                  <span className="sm:hidden">{syncStatus === 'syncing' ? 'Syncing...' : 'Sync Live'}</span>
                </button>
                <button
                  onClick={resetToFactoryDefaults}
                  className="px-2.5 py-1 bg-zinc-950 hover:bg-zinc-800 hover:text-brass text-zinc-300 border border-zinc-800/80 rounded text-[10px] font-mono flex items-center gap-1 transition cursor-pointer"
                  title="Wipe modifications and restore default template"
                >
                  <RefreshCw className="w-3 h-3 text-brass/80" />
                  <span className="hidden sm:inline">Reset Console</span>
                  <span className="sm:hidden">Reset</span>
                </button>
                <button
                  onClick={lockConsole}
                  className="px-2.5 py-1 bg-red-950/20 hover:bg-red-900/30 text-red-400 hover:text-red-300 border border-red-900/25 rounded text-[10px] font-mono flex items-center gap-1 transition cursor-pointer"
                  title="Lock Console and Sign Out"
                >
                  <Lock className="w-3 h-3 text-red-400/80" />
                  <span className="hidden sm:inline">Lock Console</span>
                  <span className="sm:hidden">Lock</span>
                </button>
                <button
                  onClick={() => setIsAdminPanelOpen(false)}
                  className="p-1 bg-zinc-950 hover:bg-zinc-800 hover:text-zinc-200 text-zinc-500 border border-zinc-800/80 rounded transition cursor-pointer"
                  title="Close cPanel"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {adminStatusMsg && (
              <div className="md:hidden bg-brass/10 border-b border-brass/30 text-brass text-[11px] px-4 py-1.5 font-mono text-center shrink-0">
                {adminStatusMsg}
              </div>
            )}

            {/* Tab Nav */}
            <div className="bg-zinc-900/60 px-6 py-2 border-b border-zinc-800 flex gap-1 overflow-x-auto whitespace-nowrap scrollbar-none shrink-0">
              {(['home', 'rooms', 'tour', 'dining', 'amenities', 'gallery', 'reviews', 'contact'] as const).map((tab) => {
                const isActive = adminTab === tab;
                const labels = {
                  home: '🏠 Home & Logo',
                  rooms: '🏨 Suites',
                  tour: '🎬 Hotel Tour',
                  dining: '🍽️ Dining',
                  amenities: '✨ Amenities',
                  gallery: '🖼️ Gallery',
                  reviews: '⭐ Reviews',
                  contact: '📞 Contact & Social'
                };
                return (
                  <button
                    key={tab}
                    onClick={() => setAdminTab(tab)}
                    className={`px-4 py-2 rounded font-mono text-xs uppercase tracking-wider font-bold transition cursor-pointer shrink-0 ${
                      isActive 
                        ? 'bg-brass text-teal-dark font-black' 
                        : 'text-zinc-400 hover:text-white hover:bg-zinc-800/40'
                    }`}
                  >
                    {labels[tab]}
                  </button>
                );
              })}
            </div>

            {/* Scrollable Database workspace */}
            <div className="flex-1 p-6 overflow-y-auto bg-zinc-950 text-sm">
              <AnimatePresence mode="wait">
                {adminTab === 'rooms' && (
                  <motion.div
                    key="rooms"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="space-y-6"
                  >
                    <div className="flex justify-between items-center bg-zinc-900/40 p-3 rounded border border-zinc-800">
                      <div>
                        <h4 className="font-serif text-base font-bold text-zinc-100">Handcrafted Suites ({rooms.length})</h4>
                        <p className="text-[11px] text-zinc-400 font-mono">Manage the room cards, prices, and photos shown in the Suites section.</p>
                      </div>
                      <button
                        onClick={startAddRoom}
                        className="px-3.5 py-2 bg-brass text-teal-dark hover:bg-brass-light font-bold text-xs font-mono uppercase tracking-widest rounded flex items-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5 font-bold" />
                        Add New Room
                      </button>
                    </div>

                    {editingRoomId !== null ? (
                      <div className="bg-zinc-900/80 p-6 rounded border border-brass/35 space-y-4 max-w-3xl">
                        <h5 className="font-bold text-brass uppercase tracking-widest font-mono text-xs">
                          {editingRoomId === 'new' ? '✨ CREATE NEW ROOM' : '✏️ EDIT ACTIVE ROOM DETAILS'}
                        </h5>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <label className="block text-[11px] font-mono uppercase tracking-wider text-zinc-400 mb-1">Room ID (Immutable/Auto)</label>
                            <input
                              type="text"
                              value={roomForm.id}
                              disabled={editingRoomId !== 'new'}
                              onChange={(e) => setRoomForm({ ...roomForm, id: e.target.value })}
                              className="w-full bg-zinc-950 border border-zinc-800 rounded px-3 py-1.5 text-zinc-100 placeholder-zinc-600 disabled:opacity-50"
                              placeholder="deluxe-room"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-mono uppercase tracking-wider text-zinc-400 mb-1">Room Name</label>
                            <input
                              type="text"
                              value={roomForm.name}
                              onChange={(e) => setRoomForm({ ...roomForm, name: e.target.value })}
                              className="w-full bg-zinc-950 border border-zinc-800 rounded px-3 py-1.5 text-zinc-100 placeholder-zinc-600 focus:border-brass focus:outline-none"
                              placeholder="e.g. Royal Canopy Forest Suite"
                            />
                          </div>
                          <div className="md:col-span-2">
                            <label className="block text-[11px] font-mono uppercase tracking-wider text-zinc-400 mb-1">Description</label>
                            <textarea
                              value={roomForm.description}
                              onChange={(e) => setRoomForm({ ...roomForm, description: e.target.value })}
                              rows={3}
                              className="w-full bg-zinc-950 border border-zinc-800 rounded px-3 py-1.5 text-zinc-100 placeholder-zinc-500 focus:border-brass focus:outline-none"
                              placeholder="Description details..."
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-mono uppercase tracking-wider text-zinc-400 mb-1">Price (NPR / Night)</label>
                            <input
                              type="number"
                              value={roomForm.priceNpr}
                              onChange={(e) => setRoomForm({ ...roomForm, priceNpr: Number(e.target.value) })}
                              className="w-full bg-zinc-950 border border-zinc-800 rounded px-3 py-1.5 text-zinc-100 focus:border-brass focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-mono uppercase tracking-wider text-zinc-400 mb-1">Featured Highlight Tag</label>
                            <input
                              type="text"
                              value={roomForm.highlight}
                              onChange={(e) => setRoomForm({ ...roomForm, highlight: e.target.value })}
                              className="w-full bg-zinc-950 border border-zinc-800 rounded px-3 py-1.5 text-zinc-100 focus:border-brass focus:outline-none"
                              placeholder="Private balcony overviewing nature"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-mono uppercase tracking-wider text-zinc-400 mb-1">Room Size (m²)</label>
                            <input
                              type="text"
                              value={roomForm.size}
                              onChange={(e) => setRoomForm({ ...roomForm, size: e.target.value })}
                              className="w-full bg-zinc-950 border border-zinc-800 rounded px-3 py-1.5 text-zinc-100 focus:border-brass focus:outline-none"
                              placeholder="e.g. 55 m²"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-mono uppercase tracking-wider text-zinc-400 mb-1">Bed Configuration</label>
                            <input
                              type="text"
                              value={roomForm.bedType}
                              onChange={(e) => setRoomForm({ ...roomForm, bedType: e.target.value })}
                              className="w-full bg-zinc-950 border border-zinc-800 rounded px-3 py-1.5 text-zinc-100 focus:border-brass focus:outline-none"
                              placeholder="1 Extra-Large King Bed"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-mono uppercase tracking-wider text-zinc-400 mb-1">Amenities (comma separated list)</label>
                            <input
                              type="text"
                              value={roomAmenityInput}
                              onChange={(e) => setRoomAmenityInput(e.target.value)}
                              className="w-full bg-zinc-950 border border-zinc-800 rounded px-3 py-1.5 text-zinc-100 focus:border-brass focus:outline-none"
                              placeholder="Air Conditioning, Free Wi-Fi, Forest View, Private Jacuzzi"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-mono uppercase tracking-wider text-zinc-400 mb-1">Capacity (Adults count)</label>
                            <input
                              type="number"
                              value={roomForm.capacity}
                              onChange={(e) => setRoomForm({ ...roomForm, capacity: Number(e.target.value) })}
                              className="w-full bg-zinc-950 border border-zinc-800 rounded px-3 py-1.5 text-zinc-100 focus:border-brass focus:outline-none"
                            />
                          </div>
                          <div className="md:col-span-2 space-y-2">
                            <label className="block text-[11px] font-mono uppercase tracking-wider text-zinc-400">
                              Suite Picture 1 Source
                            </label>
                            
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-zinc-950 p-4 rounded border border-zinc-800">
                              {/* Direct File Upload */}
                              <div className="flex flex-col justify-center items-center border border-dashed border-zinc-700 hover:border-brass/50 rounded-lg p-3 text-center group transition cursor-pointer relative min-h-[120px]">
                                <input
                                  type="file"
                                  accept="image/*"
                                  onChange={(e) => {
                                    const file = e.target.files?.[0];
                                    if (file) {
                                      processAndSetImage(file, (base64) => {
                                        setRoomForm(prev => ({ ...prev, imageUrl: base64 }));
                                      });
                                    }
                                    e.target.value = '';
                                  }}
                                  className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                                  id="suite-upload-input"
                                />
                                <Upload className={`w-6 h-6 mb-2 text-zinc-400 group-hover:text-brass transition-all ${compressingImage ? 'animate-bounce text-brass' : ''}`} />
                                <span className="text-[11px] font-mono uppercase tracking-widest text-zinc-100 block font-bold">
                                  {compressingImage ? 'UPLOADING...' : 'UPLOAD FROM FILE MANAGER'}
                                </span>
                                <span className="text-[9px] text-zinc-400 font-mono mt-1">Directly select JPG/PNG file from Device</span>
                              </div>
                              
                              {/* Raw Image URL */}
                              <div className="flex flex-col justify-between space-y-2">
                                <div className="space-y-1">
                                  <span className="text-[10px] font-mono uppercase text-zinc-400 font-semibold block">Or paste static photo URL:</span>
                                  <input
                                    type="text"
                                    value={roomForm.imageUrl}
                                    onChange={(e) => setRoomForm({ ...roomForm, imageUrl: e.target.value })}
                                    className="w-full bg-zinc-900 border border-zinc-800 rounded px-2.5 py-1.5 text-zinc-100 focus:border-brass focus:outline-none font-mono text-xs"
                                    placeholder="https://..."
                                  />
                                </div>
                                
                                {roomForm.imageUrl && (
                                  <div className="flex items-center justify-between gap-2 bg-zinc-900/60 p-2 rounded border border-zinc-800">
                                    <div className="flex items-center gap-2 overflow-hidden">
                                      <img 
                                        src={roomForm.imageUrl} 
                                        className="w-10 h-10 object-cover rounded border border-zinc-700 bg-zinc-950 shrink-0" 
                                        alt="Preview" 
                                        referrerPolicy="no-referrer"
                                      />
                                      <div className="overflow-hidden">
                                        <span className="text-[9px] text-emerald-400 font-mono font-bold block uppercase tracking-wider">● Image 1 Connected</span>
                                        <span className="text-[9px] text-zinc-400 font-mono block truncate">{roomForm.imageUrl.startsWith('data:') ? 'Original Photo Loaded' : roomForm.imageUrl}</span>
                                      </div>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => setRoomForm(prev => ({ ...prev, imageUrl: '' }))}
                                      className="text-[9px] font-mono uppercase text-red-400 hover:text-red-300 font-bold cursor-pointer shrink-0 px-1.5 py-0.5 rounded border border-red-900/40"
                                    >
                                      Clear
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="md:col-span-2 space-y-2">
                            <label className="block text-[11px] font-mono uppercase tracking-wider text-zinc-400">
                              Suite Picture 2 Source (Second Photo)
                            </label>
                            
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-zinc-950 p-4 rounded border border-zinc-800">
                              <div className="flex flex-col justify-center items-center border border-dashed border-zinc-700 hover:border-brass/50 rounded-lg p-3 text-center group transition cursor-pointer relative min-h-[120px]">
                                <input
                                  type="file"
                                  accept="image/*"
                                  onChange={(e) => {
                                    const file = e.target.files?.[0];
                                    if (file) {
                                      processAndSetImage(file, (base64) => {
                                        setRoomForm(prev => ({ ...prev, secondaryImageUrl: base64 }));
                                      });
                                    }
                                    e.target.value = '';
                                  }}
                                  className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                                  id="suite-upload-input-2"
                                />
                                <Upload className={`w-6 h-6 mb-2 text-zinc-400 group-hover:text-brass transition-all ${compressingImage ? 'animate-bounce text-brass' : ''}`} />
                                <span className="text-[11px] font-mono uppercase tracking-widest text-zinc-100 block font-bold">
                                  {compressingImage ? 'UPLOADING...' : 'UPLOAD SECOND PHOTO'}
                                </span>
                                <span className="text-[9px] text-zinc-400 font-mono mt-1">Select JPG/PNG file from Device</span>
                              </div>
                              
                              <div className="flex flex-col justify-between space-y-2">
                                <div className="space-y-1">
                                  <span className="text-[10px] font-mono uppercase text-zinc-400 font-semibold block">Or paste second photo URL:</span>
                                  <input
                                    type="text"
                                    value={roomForm.secondaryImageUrl || ''}
                                    onChange={(e) => setRoomForm({ ...roomForm, secondaryImageUrl: e.target.value })}
                                    className="w-full bg-zinc-900 border border-zinc-800 rounded px-2.5 py-1.5 text-zinc-100 focus:border-brass focus:outline-none font-mono text-xs"
                                    placeholder="https://..."
                                  />
                                </div>
                                
                                {roomForm.secondaryImageUrl && (
                                  <div className="flex items-center justify-between gap-2 bg-zinc-900/60 p-2 rounded border border-zinc-800">
                                    <div className="flex items-center gap-2 overflow-hidden">
                                      <img 
                                        src={roomForm.secondaryImageUrl} 
                                        className="w-10 h-10 object-cover rounded border border-zinc-700 bg-zinc-950 shrink-0" 
                                        alt="Preview 2" 
                                        referrerPolicy="no-referrer"
                                      />
                                      <div className="overflow-hidden">
                                        <span className="text-[9px] text-emerald-400 font-mono font-bold block uppercase tracking-wider">● Image 2 Connected</span>
                                        <span className="text-[9px] text-zinc-400 font-mono block truncate">{roomForm.secondaryImageUrl.startsWith('data:') ? 'Original Photo Loaded' : roomForm.secondaryImageUrl}</span>
                                      </div>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => setRoomForm(prev => ({ ...prev, secondaryImageUrl: '' }))}
                                      className="text-[9px] font-mono uppercase text-red-400 hover:text-red-300 font-bold cursor-pointer shrink-0 px-1.5 py-0.5 rounded border border-red-900/40"
                                    >
                                      Clear
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                        <div className="flex gap-2 pt-2">
                          <button
                            onClick={saveRoom}
                            className="px-4 py-2 bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-xs uppercase font-mono tracking-wider rounded cursor-pointer"
                          >
                            Save Suite Entry
                          </button>
                          <button
                            onClick={() => setEditingRoomId(null)}
                            className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-bold text-xs uppercase font-mono tracking-wider rounded cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : null}

                    {/* Room Grid Table */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {rooms.map((room) => (
                        <div key={room.id} className="bg-zinc-900/50 rounded p-4 border border-zinc-800 flex gap-4">
                          {room.imageUrl ? (
                            <img
                              src={room.imageUrl}
                              alt={room.name}
                              className="w-24 h-24 object-cover rounded border border-zinc-800 bg-zinc-950 shrink-0"
                              referrerPolicy="no-referrer"
                            />
                          ) : (
                            <div className="w-24 h-24 rounded border border-zinc-800 bg-zinc-950 shrink-0" />
                          )}
                          <div className="flex-1 flex flex-col justify-between">
                            <div>
                              <div className="flex justify-between items-start">
                                <h5 className="font-serif text-sm font-bold text-zinc-100">{room.name}</h5>
                                <span className="font-mono text-[10px] text-brass uppercase leading-none bg-brass/10 border border-brass/20 px-1.5 py-0.5 rounded shrink-0">
                                  Rs {room.priceNpr.toLocaleString('en-NP')}
                                </span>
                              </div>
                              <p className="text-[11px] text-zinc-400 line-clamp-2 mt-1 leading-relaxed">{room.description}</p>
                            </div>
                            <div className="flex gap-3 pt-2">
                              <button
                                onClick={() => startEditRoom(room)}
                                className="text-xs text-brass hover:text-white font-bold flex items-center gap-1 transition-colors cursor-pointer"
                              >
                                <Edit3 className="w-3 h-3" />
                                Edit Suite
                              </button>
                              <button
                                onClick={() => {
                                  if (window.confirm(`Delete ${room.name}?`)) {
                                    deleteRoom(room.id);
                                  }
                                }}
                                className="text-xs text-red-400 hover:text-red-300 font-bold flex items-center gap-1 transition-colors cursor-pointer ml-auto"
                              >
                                <Trash2 className="w-3 h-3" />
                                Delete
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </motion.div>
                )}

                {adminTab === 'gallery' && (
                  <motion.div
                    key="gallery"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="space-y-6"
                  >
                    <div className="flex flex-wrap justify-between items-center gap-2 bg-zinc-900/40 p-3.5 rounded border border-zinc-800">
                      <div>
                        <h4 className="font-serif text-base font-bold text-zinc-100">Gallery – Explore Our Lodge Grounds ({galleryItems.length} Photos)</h4>
                        <p className="text-[11px] text-zinc-400 font-mono font-normal">Manage the photos displayed in the Gallery slider (&quot;Explore Our Lodge Grounds&quot;).</p>
                      </div>
                      <button
                        onClick={startAddGallery}
                        className="px-3.5 py-2 bg-brass text-teal-dark hover:bg-brass-light font-bold text-xs font-mono uppercase tracking-widest rounded flex items-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5 font-bold" />
                        Add Single With Title
                      </button>
                    </div>

                    {/* Direct Multi-Photo Upload & URL Adder for Photo Gallery */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-zinc-900/40 p-4 rounded-lg border border-zinc-800">
                      <div className="flex flex-col justify-center items-center border border-dashed border-brass/40 hover:border-brass rounded-lg p-4 text-center group transition cursor-pointer relative min-h-[115px] bg-zinc-950/60">
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          onChange={(e) => {
                            handleGalleryMultiUpload(e.target.files);
                            e.target.value = '';
                          }}
                          className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                          id="gallery-multi-upload-input"
                        />
                        <Upload className={`w-6 h-6 mb-1.5 text-brass transition-all ${compressingImage ? 'animate-bounce' : ''}`} />
                        <span className="text-[11px] font-mono uppercase tracking-widest text-zinc-100 font-bold block">
                          {compressingImage ? 'UPLOADING PHOTOS...' : 'UPLOAD ONE OR MULTIPLE GALLERY PHOTOS'}
                        </span>
                        <span className="text-[9px] text-zinc-400 font-mono mt-1">Fast HD web optimization (WebP) • Adds directly to Photo Gallery</span>
                      </div>

                      <div className="flex flex-col justify-center space-y-2 bg-zinc-950/60 p-4 rounded-lg border border-zinc-800">
                        <label className="block text-[10px] font-mono uppercase tracking-wider text-zinc-400 font-semibold">Or Add Photo Gallery Image via Web URL</label>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={galleryQuickUrl}
                            onChange={(e) => setGalleryQuickUrl(e.target.value)}
                            className="flex-1 bg-zinc-900 border border-zinc-800 rounded px-2.5 py-1.5 text-zinc-100 placeholder-zinc-600 focus:border-brass focus:outline-none font-mono text-xs"
                            placeholder="https://..."
                          />
                          <button
                            type="button"
                            onClick={handleAddGalleryPhotoUrl}
                            className="px-3 py-1.5 bg-brass hover:bg-brass-light text-teal-dark font-mono text-[10px] uppercase font-bold rounded cursor-pointer shrink-0"
                          >
                            Add Photo
                          </button>
                        </div>
                      </div>
                    </div>

                    {editingGalleryId !== null ? (
                      <div className="bg-zinc-900/80 p-5 rounded border border-brass/35 space-y-4 max-w-xl">
                        <h5 className="font-bold text-brass uppercase tracking-widest font-mono text-xs">
                          {editingGalleryId === 'new' ? '🖼️ ADD IMAGE TO PHOTO GALLERY' : '✏️ EDIT PHOTO GALLERY ITEM'}
                        </h5>
                        <div className="space-y-3">
                          <div>
                            <label className="block text-[11px] font-mono uppercase tracking-wider text-zinc-400 mb-1">Image Title / Description (Optional)</label>
                            <input
                              type="text"
                              value={galleryForm.title}
                              onChange={(e) => setGalleryForm({ ...galleryForm, title: e.target.value })}
                              className="w-full bg-zinc-950 border border-zinc-800 rounded px-3 py-1.5 text-zinc-100 focus:border-brass focus:outline-none"
                              placeholder="e.g. Peaceful lodge garden view"
                            />
                          </div>
                          <div className="space-y-2">
                            <label className="block text-[11px] font-mono uppercase tracking-wider text-zinc-400">
                              Gallery Image Source
                            </label>
                            
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-zinc-950 p-4 rounded border border-zinc-800">
                              {/* Direct File Upload */}
                              <div className="flex flex-col justify-center items-center border border-dashed border-zinc-700 hover:border-brass/50 rounded-lg p-3 text-center group transition cursor-pointer relative min-h-[110px]">
                                <input
                                  type="file"
                                  accept="image/*"
                                  onChange={(e) => {
                                    const file = e.target.files?.[0];
                                    if (file) {
                                      processAndSetImage(file, (base64) => {
                                        setGalleryForm(prev => ({ ...prev, imageUrl: base64 }));
                                      });
                                    }
                                    e.target.value = '';
                                  }}
                                  className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                                  id="gallery-upload-input"
                                />
                                <Upload className={`w-5.5 h-5.5 mb-1.5 text-zinc-400 group-hover:text-brass transition-all ${compressingImage ? 'animate-bounce text-brass' : ''}`} />
                                <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-100 block font-bold">
                                  {compressingImage ? 'UPLOADING...' : 'UPLOAD FROM FILE MANAGER'}
                                </span>
                                <span className="text-[8px] text-zinc-400 font-mono mt-0.5">Select JPG/PNG from Device</span>
                              </div>
                              
                              {/* Raw Image URL */}
                              <div className="flex flex-col justify-between space-y-2">
                                <div className="space-y-1">
                                  <span className="text-[10px] font-mono uppercase text-zinc-400 font-semibold block">Or paste static photo URL:</span>
                                  <input
                                    type="text"
                                    value={galleryForm.imageUrl}
                                    onChange={(e) => setGalleryForm({ ...galleryForm, imageUrl: e.target.value })}
                                    className="w-full bg-zinc-900 border border-zinc-800 rounded px-2.5 py-1.5 text-zinc-100 focus:border-brass focus:outline-none font-mono text-xs"
                                    placeholder="https://..."
                                  />
                                </div>
                                
                                {galleryForm.imageUrl && (
                                  <div className="flex items-center gap-2 bg-zinc-900/60 p-1.5 rounded border border-zinc-800">
                                    <img 
                                      src={galleryForm.imageUrl} 
                                      className="w-8 h-8 object-cover rounded border border-zinc-700 bg-zinc-950" 
                                      alt="Preview" 
                                      referrerPolicy="no-referrer"
                                    />
                                    <div className="overflow-hidden">
                                      <span className="text-[8px] text-emerald-400 font-mono font-bold block uppercase tracking-wider leading-none mb-0.5">● Connected</span>
                                      <span className="text-[8px] text-zinc-400 font-mono block truncate leading-none">{galleryForm.imageUrl.startsWith('data:') ? 'Original Photo Loaded' : galleryForm.imageUrl}</span>
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                        <div className="flex gap-2 pt-2">
                          <button
                            onClick={saveGallery}
                            className="px-4 py-2 bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-xs uppercase font-mono tracking-wider rounded cursor-pointer"
                          >
                            Save Image
                          </button>
                          <button
                            onClick={() => setEditingGalleryId(null)}
                            className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-bold text-xs uppercase font-mono tracking-wider rounded cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : null}

                    {/* Gallery grid visualizer */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                      {galleryItems.map((item) => (
                        <div key={item.id} className="bg-zinc-900/40 rounded border border-zinc-800 p-2 group flex flex-col justify-between">
                          <div className="relative aspect-video rounded overflow-hidden bg-zinc-950 mb-2">
                            {item.imageUrl ? (
                              <img
                                src={item.imageUrl}
                                alt={item.title}
                                className="w-full h-full object-cover transition duration-300 group-hover:scale-105"
                                referrerPolicy="no-referrer"
                              />
                            ) : null}
                          </div>
                          <div className="space-y-2 flex-1 flex flex-col justify-between">
                            <p className="text-[11px] text-zinc-200 line-clamp-1 truncate font-mono" title={item.title}>
                              {item.title}
                            </p>
                            <div className="flex gap-2 pt-1.5 border-t border-zinc-800/60 mt-auto">
                              <button
                                onClick={() => startEditGallery(item)}
                                className="text-[10px] text-brass hover:text-white font-bold flex items-center gap-0.5 cursor-pointer"
                              >
                                <Edit3 className="w-2.5 h-2.5" />
                                Edit
                              </button>
                              <button
                                onClick={() => deleteGalleryItem(item.id)}
                                className="text-[10px] text-red-400 hover:text-red-300 font-bold flex items-center gap-0.5 cursor-pointer ml-auto"
                              >
                                <Trash2 className="w-2.5 h-2.5" />
                                Remove
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </motion.div>
                )}

                {adminTab === 'amenities' && (
                  <motion.div
                    key="amenities"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="space-y-6"
                  >
                    <div className="flex justify-between items-center bg-zinc-900/40 p-3.5 rounded border border-zinc-800">
                      <div>
                        <h4 className="font-serif text-base font-bold text-zinc-100">Included Amenities &amp; Services ({amenities.length})</h4>
                        <p className="text-[11px] text-zinc-400 font-mono font-normal">Manage the free and paid services displayed in the Amenities section.</p>
                      </div>
                      {editingAmenityId === null && (
                        <button
                          onClick={startAddAmenity}
                          className="px-3 py-1.5 bg-brass text-teal-dark hover:bg-brass-light font-mono text-xs uppercase tracking-wider font-bold rounded flex items-center gap-1.5 transition cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                          Add Amenity
                        </button>
                      )}
                    </div>

                    {editingAmenityId !== null ? (
                      <div className="bg-zinc-900/80 p-6 rounded border border-brass/35 space-y-4 max-w-3xl">
                        <h5 className="font-bold text-brass uppercase tracking-widest font-mono text-xs">
                          {editingAmenityId === 'new' ? '✨ CREATE NEW AMENITY' : '✏️ EDIT AMENITY DETAILS'}
                        </h5>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <label className="block text-[11px] font-mono uppercase tracking-wider text-zinc-400 mb-1">Amenity Name</label>
                            <input
                              type="text"
                              value={amenityForm.name || ''}
                              onChange={(e) => setAmenityForm({ ...amenityForm, name: e.target.value })}
                              className="w-full bg-zinc-950 border border-zinc-800 rounded px-3 py-1.5 text-zinc-100 placeholder-zinc-600 focus:border-brass/50 focus:outline-none"
                              placeholder="e.g. Free Wi-Fi"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-mono uppercase tracking-wider text-zinc-400 mb-1">Category</label>
                            <select
                              value={amenityForm.category || 'Free'}
                              onChange={(e) => setAmenityForm({ ...amenityForm, category: e.target.value as 'Free' | 'Paid' })}
                              className="w-full bg-zinc-950 border border-zinc-800 rounded px-3 py-1.5 text-zinc-100 focus:border-brass/50 focus:outline-none"
                            >
                              <option value="Free">Free Service</option>
                              <option value="Paid">Paid/Premium Service</option>
                            </select>
                          </div>
                          <div className="md:col-span-2 space-y-2">
                            <label className="block text-[11px] font-mono uppercase tracking-wider text-zinc-400">
                              Amenity Logo Image (Optional)
                            </label>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-zinc-950 p-4 rounded border border-zinc-800">
                              <div className="flex flex-col justify-center items-center border border-dashed border-zinc-700 hover:border-brass/50 rounded-lg p-3 text-center group transition cursor-pointer relative min-h-[100px]">
                                <input
                                  type="file"
                                  accept="image/*"
                                  onChange={(e) => {
                                    const file = e.target.files?.[0];
                                    if (file) {
                                      processAndSetImage(
                                        file,
                                        (base64) => {
                                          setAmenityForm(prev => ({ ...prev, logoUrl: base64 }));
                                        },
                                        { maxDimension: 512 }
                                      );
                                    }
                                    e.target.value = '';
                                  }}
                                  className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                                  id="amenity-logo-upload-input"
                                />
                                <Upload className={`w-5 h-5 mb-1.5 text-zinc-400 group-hover:text-brass transition-all ${compressingImage ? 'animate-bounce text-brass' : ''}`} />
                                <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-200 block font-bold">
                                  {compressingImage ? 'UPLOADING...' : 'UPLOAD AMENITY PHOTO'}
                                </span>
                                <span className="text-[8px] text-zinc-400 font-mono mt-0.5">Select PNG/JPG/SVG from Device</span>
                              </div>

                              <div className="flex flex-col justify-between space-y-2">
                                <div className="space-y-1">
                                  <span className="text-[10px] font-mono uppercase text-zinc-400 font-semibold block">Or paste logo URL:</span>
                                  <input
                                    type="text"
                                    value={amenityForm.logoUrl || ''}
                                    onChange={(e) => setAmenityForm({ ...amenityForm, logoUrl: e.target.value })}
                                    className="w-full bg-zinc-900 border border-zinc-800 rounded px-2.5 py-1.5 text-zinc-100 focus:border-brass focus:outline-none font-mono text-xs"
                                    placeholder="Leave empty for blank logo box"
                                  />
                                </div>
                                {amenityForm.logoUrl && (
                                  <div className="flex items-center justify-between gap-2 bg-zinc-900/60 p-2 rounded border border-zinc-800">
                                    <div className="flex items-center gap-2 overflow-hidden">
                                      <img
                                        src={amenityForm.logoUrl}
                                        className="w-8 h-8 object-cover rounded shrink-0"
                                        alt="Amenity logo preview"
                                        referrerPolicy="no-referrer"
                                      />
                                      <span className="text-[9px] text-emerald-400 font-mono font-bold uppercase tracking-wider truncate">
                                        Logo Ready
                                      </span>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => setAmenityForm(prev => ({ ...prev, logoUrl: '' }))}
                                      className="text-[9px] font-mono uppercase text-red-400 hover:text-red-300 font-bold cursor-pointer shrink-0"
                                    >
                                      Clear
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                        <div>
                          <label className="block text-[11px] font-mono uppercase tracking-wider text-zinc-400 mb-1">Short Description</label>
                          <textarea
                            value={amenityForm.description || ''}
                            onChange={(e) => setAmenityForm({ ...amenityForm, description: e.target.value })}
                            className="w-full bg-zinc-950 border border-zinc-800 rounded px-3 py-1.5 text-zinc-100 placeholder-zinc-600 focus:border-brass/50 focus:outline-none h-20 resize-none"
                            placeholder="Briefly detail what is included with this service..."
                          />
                        </div>

                        <div className="flex gap-2 pt-2">
                          <button
                            onClick={saveAmenity}
                            className="px-4 py-2 bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-xs uppercase font-mono tracking-wider rounded cursor-pointer transition"
                          >
                            Save Amenity
                          </button>
                          <button
                            onClick={() => setEditingAmenityId(null)}
                            className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-bold text-xs uppercase font-mono tracking-wider rounded cursor-pointer transition"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : null}

                    {/* Amenities list grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {amenities.map((amen) => (
                        <div key={amen.id} className="bg-zinc-900/40 rounded border border-zinc-800 p-4 flex flex-col justify-between hover:border-zinc-700 transition">
                          <div className="space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2.5">
                                <div className={`w-9 h-9 rounded-lg flex items-center justify-center overflow-hidden shrink-0 ${amen.logoUrl ? '' : 'bg-zinc-900 border border-brass/30'}`}>
                                  {amen.logoUrl ? (
                                    <img
                                      src={amen.logoUrl}
                                      alt={`${amen.name} logo`}
                                      className="w-full h-full object-cover"
                                      referrerPolicy="no-referrer"
                                    />
                                  ) : null}
                                </div>
                                <span className="font-serif font-bold text-zinc-100 text-sm">{amen.name}</span>
                              </div>
                              <span className={`text-[9px] uppercase font-mono tracking-wider px-2 py-0.5 rounded shrink-0 ${amen.category === 'Free' ? 'bg-emerald-950/80 text-emerald-400 border border-emerald-900/50' : 'bg-amber-950/80 text-amber-400 border border-amber-900/50'}`}>
                                {amen.category}
                              </span>
                            </div>
                            <p className="text-xs text-zinc-400 leading-relaxed min-h-[36px]">{amen.description}</p>

                            {/* Direct Logo Upload Control on Amenity Card */}
                            <div className="flex items-center gap-2 pt-1">
                              <label className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 hover:text-brass rounded border border-zinc-700 font-mono text-[10px] uppercase font-bold cursor-pointer transition">
                                <Upload className="w-3 h-3" />
                                <span>{amen.logoUrl ? 'Change Logo' : 'Add Logo'}</span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  className="hidden"
                                  onChange={(e) => {
                                    const file = e.target.files?.[0];
                                    if (file) {
                                      processAndSetImage(
                                        file,
                                        (base64) => {
                                          const updated = amenities.map(item =>
                                            item.id === amen.id ? { ...item, logoUrl: base64 } : item
                                          );
                                          setAmenities(updated);
                                          safeSetLocalStorage('safari_dynamic_amenities', JSON.stringify(updated));
                                          markConfigDirty();
                                          triggerAdminStatus(`✅ Photo updated for ${amen.name}!`);
                                        },
                                        { maxDimension: 512 }
                                      );
                                    }
                                    e.target.value = '';
                                  }}
                                />
                              </label>
                              {amen.logoUrl && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const updated = amenities.map(item =>
                                      item.id === amen.id ? { ...item, logoUrl: undefined } : item
                                    );
                                    setAmenities(updated);
                                    safeSetLocalStorage('safari_dynamic_amenities', JSON.stringify(updated));
                                    markConfigDirty();
                                    triggerAdminStatus(`🗑️ Logo cleared for ${amen.name}!`);
                                  }}
                                  className="px-2 py-1 bg-zinc-900 hover:bg-zinc-800 text-red-400 hover:text-red-300 rounded border border-zinc-800 font-mono text-[10px] uppercase font-bold cursor-pointer transition"
                                >
                                  Clear Logo
                                </button>
                              )}
                            </div>
                          </div>
                          
                          <div className="flex gap-4 pt-3 border-t border-zinc-800/60 mt-3">
                            <button
                              onClick={() => startEditAmenity(amen)}
                              className="text-xs text-brass hover:text-white font-bold flex items-center gap-1 cursor-pointer transition"
                            >
                              <Edit3 className="w-3 h-3" />
                              Edit details
                            </button>
                            <button
                              onClick={() => {
                                if (window.confirm(`Delete ${amen.name}?`)) {
                                  deleteAmenity(amen.id);
                                }
                              }}
                              className="text-xs text-red-400 hover:text-red-300 font-bold flex items-center gap-1 cursor-pointer transition ml-auto"
                            >
                              <Trash2 className="w-3 h-3" />
                              Delete
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </motion.div>
                )}

                {adminTab === 'home' && (
                  <motion.div
                    key="home"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="space-y-8 max-w-4xl"
                  >
                    {/* Brand Logo Section */}
                    <div className="space-y-4">
                      <div className="bg-zinc-900/40 p-3.5 rounded border border-zinc-800">
                        <h4 className="font-serif text-base font-bold text-zinc-100">Lodge Brand Logo & Identity</h4>
                        <p className="text-[11px] text-zinc-400 font-mono">Customize the circular brand logo displayed in the website header and navigation bar.</p>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-zinc-900/40 p-6 rounded-lg border border-zinc-800">
                        {/* Current Preview */}
                        <div className="space-y-3">
                          <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-400 font-semibold block">Active Logo Preview</span>
                          <div className="flex items-center justify-center p-4 bg-zinc-950 rounded-lg border border-zinc-800 h-[145px]">
                            <div className="w-24 h-24 rounded-full overflow-hidden border-2 border-brass bg-white flex items-center justify-center p-1 shadow-md">
                              <img 
                                src={brandLogoImage} 
                                alt="Active Brand Logo" 
                                className="w-full h-full object-contain rounded-full"
                                referrerPolicy="no-referrer"
                              />
                            </div>
                          </div>
                          <div>
                            <button
                              onClick={() => {
                                if (window.confirm('Reset the brand logo back to the original circular crest logo?')) {
                                  setBrandLogoImage(SAFARI_LODGE_LOGO);
                                  localStorage.removeItem('safari_dynamic_logo');
                                  markConfigDirty();
                                  triggerAdminStatus('🔄 Brand logo restored to original crest!');
                                }
                              }}
                              className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white font-mono text-[10px] uppercase font-bold rounded tracking-wider transition cursor-pointer"
                            >
                              Reset to Default
                            </button>
                          </div>
                        </div>

                        {/* Customize Logo Source */}
                        <div className="space-y-4">
                          <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-400 font-semibold block">Upload Logo or Change Source</span>
                          
                          {/* Direct File Upload */}
                          <div className="flex flex-col justify-center items-center border border-dashed border-zinc-700 hover:border-brass/50 rounded-lg p-5 text-center group transition cursor-pointer relative min-h-[145px] bg-zinc-950/50">
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) {
                                  processAndSetImage(
                                    file,
                                    (base64) => {
                                      setBrandLogoImage(base64);
                                      safeSetLocalStorage('safari_dynamic_logo', base64);
                                      markConfigDirty();
                                      triggerAdminStatus('🎉 Brand logo successfully updated!');
                                    },
                                    { maxDimension: 512 }
                                  );
                                }
                                e.target.value = '';
                              }}
                              className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                              id="logo-brand-upload-input"
                            />
                            <Upload className={`w-8 h-8 mb-2.5 text-zinc-400 group-hover:text-brass transition-all ${compressingImage ? 'animate-bounce text-brass' : ''}`} />
                            <span className="text-[11.5px] font-mono uppercase tracking-widest text-zinc-100 block font-bold">
                              {compressingImage ? 'UPLOADING...' : 'UPLOAD NEW LOGO BRAND'}
                            </span>
                            <span className="text-[9px] text-zinc-500 font-mono mt-1.5">Supports high-res PNG, JPG, or transparent SVGs</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Separator line */}
                    <hr className="border-zinc-800" />

                    {/* Hero Background Banner Section */}
                    <div className="space-y-4">
                      <div className="bg-zinc-900/40 p-3.5 rounded border border-zinc-800">
                        <h4 className="font-serif text-base font-bold text-zinc-100">Home Hero Background (Image or Video)</h4>
                        <p className="text-[11px] text-zinc-400 font-mono">Upload a looping background video (MP4/WebM/MOV) or background photo for the top Home section.</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-zinc-900/40 p-6 rounded-lg border border-zinc-800">
                      {/* Current Preview */}
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-400 font-semibold block">Active Banner Preview</span>
                          <span className={`px-2 py-0.5 rounded font-mono text-[9px] uppercase font-bold ${heroBgVideo ? 'bg-brass/20 text-brass border border-brass/40' : 'bg-zinc-800 text-zinc-300 border border-zinc-700'}`}>
                            {heroBgVideo ? 'Video Background Active' : 'Image Background Active'}
                          </span>
                        </div>
                        <div className="relative rounded-lg overflow-hidden border border-zinc-800 aspect-video bg-zinc-950 group">
                          {heroBgVideo ? (() => {
                            const heroMedia = resolveHeroVideoMedia(heroBgVideo);
                            if (heroMedia.isYoutube) {
                              return (
                                <iframe
                                  key={heroMedia.src}
                                  src={heroMedia.src}
                                  title="Active Hero Video Preview"
                                  allow="autoplay; encrypted-media"
                                  className="w-full h-full pointer-events-none border-0"
                                />
                              );
                            }
                            return (
                              <video
                                key={heroMedia.src}
                                src={heroMedia.src}
                                poster={heroBgImage || undefined}
                                autoPlay
                                loop
                                muted
                                playsInline
                                preload="metadata"
                                className="w-full h-full object-cover"
                              />
                            );
                          })() : (
                            heroBgImage ? (
                              <img
                                src={heroBgImage}
                                alt="Active Hero Background"
                                className="w-full h-full object-cover"
                                referrerPolicy="no-referrer"
                              />
                            ) : null
                          )}
                          <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent flex items-end p-4 pointer-events-none">
                            <div>
                              <p className="text-warm-white font-serif font-bold text-sm">Safari Wildlife Lodge &amp; Camp</p>
                              <p className="text-zinc-400 font-mono text-[9px] truncate max-w-xs">
                                {heroBgVideo
                                  ? (heroBgVideo.startsWith('blob:') ? 'Uploaded Background Video File' : heroBgVideo)
                                  : heroBgImage
                                    ? (heroBgImage.startsWith('data:') ? 'Custom Uploaded Base64 Image' : heroBgImage)
                                    : 'No image selected'}
                              </p>
                            </div>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {heroBgVideo && (
                            <button
                              type="button"
                              onClick={handleClearHeroVideo}
                              className="px-3 py-1.5 bg-red-950/70 hover:bg-red-900/80 text-red-200 border border-red-800/60 font-mono text-[10px] uppercase font-bold rounded tracking-wider transition cursor-pointer flex items-center gap-1.5"
                            >
                              <Trash2 className="w-3 h-3" />
                              Remove Video (Use Image)
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={async () => {
                              if (window.confirm('Clear the welcome hero banner image and video?')) {
                                await handleClearHeroVideo();
                                setHeroBgImage('');
                                localStorage.removeItem('safari_dynamic_hero_bg');
                                markConfigDirty();
                                triggerAdminStatus('🔄 Hero background cleared!');
                              }
                            }}
                            className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white font-mono text-[10px] uppercase font-bold rounded tracking-wider transition cursor-pointer"
                          >
                            Reset to Default
                          </button>
                        </div>
                      </div>

                      {/* Customize Source */}
                      <div className="space-y-5">
                        {/* Hero Background Video Upload & URL */}
                        <div className="space-y-3 p-4 rounded-lg border border-brass/30 bg-zinc-950/60">
                          <span className="text-[11px] font-mono uppercase tracking-wider text-brass font-bold flex items-center gap-1.5">
                            <Video className="w-3.5 h-3.5" />
                            Upload Hero Background Video
                          </span>

                          <div className="flex flex-col justify-center items-center border border-dashed border-brass/40 hover:border-brass rounded-lg p-4 text-center group transition cursor-pointer relative min-h-[115px] bg-zinc-950/70">
                            <input
                              type="file"
                              accept="video/mp4,video/webm,video/quicktime,video/*"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) {
                                  handleHeroVideoUpload(file);
                                }
                                e.target.value = '';
                              }}
                              className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                              id="hero-video-upload-input"
                            />
                            <Video className={`w-7 h-7 mb-2 text-brass group-hover:scale-110 transition-all ${uploadingHeroVideo ? 'animate-bounce' : ''}`} />
                            <span className="text-[11px] font-mono uppercase tracking-widest text-zinc-100 block font-bold">
                              {uploadingHeroVideo
                                ? `UPLOADING VIDEO${heroVideoProgress !== null ? ` (${heroVideoProgress}%)` : '...'}`
                                : 'UPLOAD BACKGROUND VIDEO'}
                            </span>
                            <span className="text-[9px] text-zinc-400 font-mono mt-1">MP4, WebM, MOV up to 500 MB • Autoplays muted in loop</span>
                          </div>

                          <div className="space-y-1">
                            <label className="block text-[10px] font-mono uppercase tracking-wider text-zinc-400 font-medium">Or paste direct video URL (MP4 / WebM / YouTube):</label>
                            <div className="flex gap-2">
                              <input
                                type="text"
                                value={heroBgVideo.startsWith('blob:') ? '' : heroBgVideo}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  if (heroVideoBlobUrlRef.current) {
                                    URL.revokeObjectURL(heroVideoBlobUrlRef.current);
                                    heroVideoBlobUrlRef.current = null;
                                  }
                                  setHeroBgVideo(val);
                                  setHeroVideoPoster('');
                                  localStorage.removeItem('safari_dynamic_hero_video_poster');
                                  if (val.trim()) {
                                    localStorage.setItem('safari_dynamic_hero_video', val.trim());
                                    localStorage.setItem('safari_dynamic_hero_video_mode', 'url');
                                  } else {
                                    localStorage.removeItem('safari_dynamic_hero_video');
                                    localStorage.removeItem('safari_dynamic_hero_video_mode');
                                  }
                                  markConfigDirty();
                                  clearHeroVideoFromIDB().catch(() => {});
                                }}
                                className="flex-1 bg-zinc-950 border border-zinc-800 rounded px-2.5 py-1.5 text-warm-white placeholder-zinc-600 focus:border-brass focus:outline-none font-mono text-xs"
                                placeholder="https://example.com/safari-hero.mp4"
                              />
                            </div>
                          </div>
                        </div>

                        {/* Hero Background Image Upload & URL */}
                        <div className="space-y-3">
                          <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-400 font-semibold block">Or Upload Hero Background Image (Fallback)</span>
                          
                          {/* Direct File Upload */}
                          <div className="flex flex-col justify-center items-center border border-dashed border-zinc-700 hover:border-brass/50 rounded-lg p-4 text-center group transition cursor-pointer relative min-h-[115px] bg-zinc-950/50">
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) {
                                  processAndSetImage(file, (base64) => {
                                    setHeroBgImage(base64);
                                    safeSetLocalStorage('safari_dynamic_hero_bg', base64);
                                    markConfigDirty();
                                    triggerAdminStatus('🎉 Hero background image updated from computer!');
                                  });
                                }
                                e.target.value = '';
                              }}
                              className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                              id="hero-banner-upload-input"
                            />
                            <Upload className={`w-7 h-7 mb-2 text-zinc-400 group-hover:text-brass transition-all ${compressingImage ? 'animate-bounce text-brass' : ''}`} />
                            <span className="text-[11px] font-mono uppercase tracking-widest text-zinc-100 block font-bold">
                              {compressingImage ? 'UPLOADING...' : 'UPLOAD BACKGROUND IMAGE'}
                            </span>
                            <span className="text-[9px] text-zinc-500 font-mono mt-1">Fast HD web optimization (WebP)</span>
                          </div>

                          {/* Paste Web Address */}
                          <div className="space-y-1.5">
                            <label className="block text-[10px] font-mono uppercase tracking-wider text-zinc-400 font-medium">Or paste any web image url address:</label>
                            <div className="flex gap-2">
                              <input
                                type="text"
                                value={heroBgImage.startsWith('data:') ? '' : heroBgImage}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setHeroBgImage(val);
                                  if (val.trim()) {
                                    localStorage.setItem('safari_dynamic_hero_bg', val);
                                  } else {
                                    localStorage.removeItem('safari_dynamic_hero_bg');
                                  }
                                  markConfigDirty();
                                }}
                                className="flex-1 bg-zinc-950 border border-zinc-800 rounded px-2.5 py-1.5 text-warm-white placeholder-zinc-600 focus:border-brass focus:outline-none font-mono text-xs"
                                placeholder="https://..."
                              />
                              {heroBgImage && !heroBgImage.startsWith('data:') && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setHeroBgImage('');
                                    localStorage.removeItem('safari_dynamic_hero_bg');
                                    markConfigDirty();
                                    triggerAdminStatus('🔄 Image URL cleared!');
                                  }}
                                  className="px-2.5 py-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white rounded text-xs font-mono shrink-0 cursor-pointer"
                                >
                                  Clear
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}

                {adminTab === 'tour' && (
                  <motion.div
                    key="tour"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="space-y-6 max-w-4xl"
                  >
                    <div className="bg-zinc-900/40 p-3.5 rounded border border-zinc-800 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="font-serif text-base font-bold text-zinc-100">Our Hotel Tour And Updates Video</h4>
                        <p className="text-[11px] text-zinc-400 font-mono">Manage the video shown in the &quot;Our Hotel Tour And Updates&quot; section right below Suites.</p>
                      </div>
                      {updatesVideoUrl && (
                        <button
                          type="button"
                          onClick={handleClearUpdatesVideo}
                          className="px-3 py-1.5 bg-red-950/70 hover:bg-red-900/80 text-red-200 border border-red-800/60 font-mono text-[10px] uppercase font-bold rounded tracking-wider transition cursor-pointer flex items-center gap-1.5"
                        >
                          <Trash2 className="w-3 h-3" />
                          Remove Video
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-zinc-900/40 p-6 rounded-lg border border-zinc-800">
                      <div className="space-y-2">
                        <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-400 font-semibold block">Active Video Preview</span>
                        <div className="rounded-lg overflow-hidden border border-zinc-800 aspect-video bg-zinc-950 flex items-center justify-center">
                          {updatesVideoUrl ? (() => {
                            const tourMedia = resolveHeroVideoMedia(updatesVideoUrl);
                            if (tourMedia.isYoutube) {
                              return (
                                <iframe
                                  key={tourMedia.src}
                                  src={tourMedia.src}
                                  title="Tour Video Preview"
                                  allow="autoplay; encrypted-media"
                                  className="w-full h-full border-0"
                                />
                              );
                            }
                            return (
                              <video
                                key={tourMedia.src}
                                src={tourMedia.src}
                                controls
                                playsInline
                                preload="auto"
                                className="w-full h-full object-cover"
                              />
                            );
                          })() : (
                            <span className="text-[11px] font-mono text-zinc-500 px-4 text-center">No video uploaded yet</span>
                          )}
                        </div>
                      </div>

                      <div className="space-y-3">
                        <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-400 font-semibold block">Upload Video from Device</span>
                        <div className="flex flex-col justify-center items-center border border-dashed border-brass/40 hover:border-brass rounded-lg p-5 text-center group transition cursor-pointer relative min-h-[125px] bg-zinc-950/60">
                          <input
                            type="file"
                            accept="video/mp4,video/webm,video/quicktime,video/*"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                handleUpdatesVideoUpload(file);
                              }
                              e.target.value = '';
                            }}
                            className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                            id="updates-video-upload-input"
                          />
                          <Video className={`w-8 h-8 mb-2.5 text-brass group-hover:scale-110 transition-all ${uploadingUpdatesVideo ? 'animate-bounce' : ''}`} />
                          <span className="text-[11.5px] font-mono uppercase tracking-widest text-zinc-100 block font-bold">
                            {uploadingUpdatesVideo
                              ? `UPLOADING VIDEO${updatesVideoProgress !== null ? ` (${updatesVideoProgress}%)` : '...'}`
                              : 'UPLOAD VIDEO FROM DEVICE'}
                          </span>
                          <span className="text-[9px] text-zinc-400 font-mono mt-1.5">MP4, WebM, MOV up to 500 MB • Instant playback</span>
                        </div>
                        <div className="space-y-1">
                          <label className="block text-[10px] font-mono uppercase tracking-wider text-zinc-400 font-medium">Or paste direct video URL (MP4 / WebM / YouTube):</label>
                          <input
                            type="text"
                            value={updatesVideoUrl.startsWith('blob:') ? '' : updatesVideoUrl}
                            onChange={(e) => {
                              const val = e.target.value;
                              if (updatesVideoBlobUrlRef.current) {
                                URL.revokeObjectURL(updatesVideoBlobUrlRef.current);
                                updatesVideoBlobUrlRef.current = null;
                              }
                              setUpdatesVideoUrl(val);
                              if (val.trim()) {
                                localStorage.setItem('safari_dynamic_updates_video', val.trim());
                              } else {
                                localStorage.removeItem('safari_dynamic_updates_video');
                              }
                              markConfigDirty();
                              clearUpdatesVideoFromIDB().catch(() => {});
                            }}
                            className="w-full bg-zinc-950 border border-zinc-800 rounded px-2.5 py-1.5 text-warm-white placeholder-zinc-600 focus:border-brass focus:outline-none font-mono text-xs"
                            placeholder="https://example.com/hotel-tour.mp4 or YouTube link"
                          />
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}

                {adminTab === 'dining' && (
                  <motion.div
                    key="dining"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="space-y-6 max-w-4xl"
                  >
                    <div className="bg-zinc-900/40 p-3.5 rounded border border-zinc-800 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="font-serif text-base font-bold text-zinc-100">Safari Dining Area Photos (6 Photos)</h4>
                        <p className="text-[11px] text-zinc-400 font-mono">Upload or paste URLs for up to 6 photos displayed in the Safari Dining Area section.</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setDiningPhotos(DEFAULT_DINING_PHOTOS);
                          setDiningPhotoIndex(0);
                          localStorage.removeItem('safari_dynamic_dining_photos');
                          markConfigDirty();
                          triggerAdminStatus('🔄 Dining area photos cleared!');
                        }}
                        className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white font-mono text-[10px] uppercase font-bold rounded tracking-wider transition cursor-pointer"
                      >
                        Reset Dining Photos
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 bg-zinc-900/40 p-5 rounded-lg border border-zinc-800">
                      {diningPhotos.map((photo, dIdx) => (
                        <div key={dIdx} className="space-y-2.5 bg-zinc-950 p-3 rounded border border-zinc-800">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] font-mono uppercase tracking-wider text-brass font-bold block">
                              Dining Photo {dIdx + 1}
                            </span>
                            {photo && (
                              <button
                                type="button"
                                onClick={() => {
                                  setDiningPhotos(prev => {
                                    const next = [...prev];
                                    next[dIdx] = '';
                                    safeSetLocalStorage('safari_dynamic_dining_photos', JSON.stringify(next));
                                    return next;
                                  });
                                  markConfigDirty();
                                  triggerAdminStatus(`🗑️ Dining photo ${dIdx + 1} removed!`);
                                }}
                                className="text-[9px] font-mono uppercase text-red-400 hover:text-red-300 font-bold cursor-pointer"
                              >
                                Remove
                              </button>
                            )}
                          </div>
                          <div className="h-28 rounded overflow-hidden border border-zinc-800 bg-zinc-900 flex items-center justify-center">
                            {photo ? (
                              <img
                                src={photo}
                                alt={`Dining Preview ${dIdx + 1}`}
                                className="w-full h-full object-cover"
                                referrerPolicy="no-referrer"
                              />
                            ) : (
                              <span className="text-[10px] font-mono text-zinc-500">Empty slot</span>
                            )}
                          </div>
                          <label className="block w-full text-center py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-mono text-[10px] uppercase font-bold rounded cursor-pointer transition">
                            Upload Photo {dIdx + 1}
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) {
                                  processAndSetImage(file, (base64) => {
                                    setDiningPhotos(prev => {
                                      const next = [...prev];
                                      next[dIdx] = base64;
                                      safeSetLocalStorage('safari_dynamic_dining_photos', JSON.stringify(next));
                                      return next;
                                    });
                                    markConfigDirty();
                                  });
                                }
                                e.target.value = '';
                              }}
                            />
                          </label>
                          <input
                            type="text"
                            value={photo.startsWith('data:') ? '' : photo}
                            onChange={(e) => {
                              const val = e.target.value;
                              setDiningPhotos(prev => {
                                const next = [...prev];
                                next[dIdx] = val;
                                safeSetLocalStorage('safari_dynamic_dining_photos', JSON.stringify(next));
                                return next;
                              });
                              markConfigDirty();
                            }}
                            className="w-full bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-100 placeholder-zinc-600 focus:border-brass focus:outline-none font-mono text-[10px]"
                            placeholder="Or paste photo URL..."
                          />
                        </div>
                      ))}
                    </div>
                  </motion.div>
                )}

                {adminTab === 'contact' && (
                  <motion.div
                    key="contact"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="space-y-8 max-w-4xl"
                  >
                    {/* Social Media & WhatsApp Links */}
                    <div className="space-y-4">
                      <div className="bg-zinc-900/40 p-3.5 rounded border border-zinc-800">
                        <h4 className="font-serif text-base font-bold text-zinc-100">Social Media &amp; WhatsApp Links</h4>
                        <p className="text-[11px] text-zinc-400 font-mono">Manage the Instagram, Facebook, and TikTok links above the map box in the Contact section and the floating WhatsApp button.</p>
                      </div>

                      <div className="bg-zinc-900/40 p-6 rounded-lg border border-zinc-800 space-y-4 max-w-3xl">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <label className="block text-[10px] font-mono uppercase tracking-wider text-zinc-400 mb-1 font-semibold">Instagram URL</label>
                            <input
                              type="text"
                              value={instagramUrl}
                              onChange={(e) => {
                                setInstagramUrl(e.target.value);
                                localStorage.setItem('safari_social_instagram', e.target.value);
                                markConfigDirty();
                              }}
                              className="w-full bg-zinc-950 border border-zinc-800 rounded px-3 py-1.5 text-zinc-100 placeholder-zinc-700 focus:border-brass/50 focus:outline-none font-mono text-xs"
                              placeholder="e.g. https://instagram.com/yourlodgename"
                            />
                          </div>

                          <div>
                            <label className="block text-[10px] font-mono uppercase tracking-wider text-zinc-400 mb-1 font-semibold">Facebook URL</label>
                            <input
                              type="text"
                              value={facebookUrl}
                              onChange={(e) => {
                                setFacebookUrl(e.target.value);
                                localStorage.setItem('safari_social_facebook', e.target.value);
                                markConfigDirty();
                              }}
                              className="w-full bg-zinc-950 border border-zinc-800 rounded px-3 py-1.5 text-zinc-100 placeholder-zinc-700 focus:border-brass/50 focus:outline-none font-mono text-xs"
                              placeholder="e.g. https://facebook.com/yourlodgename"
                            />
                          </div>

                          <div>
                            <label className="block text-[10px] font-mono uppercase tracking-wider text-zinc-400 mb-1 font-semibold">TikTok URL</label>
                            <input
                              type="text"
                              value={tiktokUrl}
                              onChange={(e) => {
                                setTiktokUrl(e.target.value);
                                localStorage.setItem('safari_social_tiktok', e.target.value);
                                markConfigDirty();
                              }}
                              className="w-full bg-zinc-950 border border-zinc-800 rounded px-3 py-1.5 text-zinc-100 placeholder-zinc-700 focus:border-brass/50 focus:outline-none font-mono text-xs"
                              placeholder="e.g. https://tiktok.com/@yourlodgename"
                            />
                          </div>

                          <div>
                            <label className="block text-[10px] font-mono uppercase tracking-wider text-zinc-400 mb-1 font-semibold">WhatsApp Number (Floating Chat Widget)</label>
                            <input
                              type="text"
                              value={whatsappPhone}
                              onChange={(e) => {
                                setWhatsappPhone(e.target.value);
                                localStorage.setItem('safari_social_whatsapp', e.target.value);
                                markConfigDirty();
                              }}
                              className="w-full bg-zinc-950 border border-zinc-800 rounded px-3 py-1.5 text-zinc-100 placeholder-zinc-700 focus:border-brass/50 focus:outline-none font-mono text-xs"
                              placeholder="e.g. 9779700863273"
                            />
                            <span className="text-[10px] text-zinc-500 font-mono block mt-1">Include country code without '+' (e.g. 977XXXXXXXXXX).</span>
                          </div>
                        </div>

                        <div className="pt-2">
                          <button
                            onClick={() => {
                              setInstagramUrl('https://instagram.com');
                              setFacebookUrl('https://facebook.com');
                              setTiktokUrl('https://tiktok.com');
                              setWhatsappPhone('9779700863273');
                              localStorage.removeItem('safari_social_instagram');
                              localStorage.removeItem('safari_social_facebook');
                              localStorage.removeItem('safari_social_tiktok');
                              localStorage.removeItem('safari_social_whatsapp');
                              markConfigDirty();
                              triggerAdminStatus('🔄 Social links reset to defaults!');
                            }}
                            className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white font-mono text-[10px] uppercase font-bold rounded tracking-wider transition cursor-pointer"
                          >
                            Reset Socials to Defaults
                          </button>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}

                {adminTab === 'reviews' && (
                  <motion.div
                    key="reviews"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="space-y-6"
                  >
                    <div className="flex justify-between items-center bg-zinc-900/40 p-3 rounded border border-zinc-800">
                      <div>
                        <h4 className="font-serif text-base font-bold text-zinc-100">Guest Reviews – What Our Guests Say ({testimonials.length})</h4>
                        <p className="text-[11px] text-zinc-400 font-mono">Manage guest reviews shown in the &quot;What Our Guests Say&quot; slider.</p>
                      </div>
                      <button
                        onClick={startAddTestimonial}
                        className="px-3.5 py-2 bg-brass text-teal-dark hover:bg-brass-light font-bold text-xs font-mono uppercase tracking-widest rounded flex items-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5 font-bold" />
                        Add New Review
                      </button>
                    </div>

                    {editingTestimonialId !== null ? (
                      <div className="bg-zinc-900/80 p-6 rounded border border-brass/35 space-y-4 max-w-2xl">
                        <h5 className="font-bold text-brass uppercase tracking-widest font-mono text-xs">
                          {editingTestimonialId === 'new' ? '⭐ ADD GUEST TESTIMONIAL' : '✏️ EDIT GUEST TESTIMONIAL'}
                        </h5>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <label className="block text-[11px] font-mono uppercase tracking-wider text-zinc-400 mb-1">Guest Name</label>
                            <input
                              type="text"
                              value={testimonialForm.name}
                              onChange={(e) => setTestimonialForm({ ...testimonialForm, name: e.target.value })}
                              className="w-full bg-zinc-950 border border-zinc-800 rounded px-3 py-1.5 text-zinc-100 placeholder-zinc-600 focus:border-brass focus:outline-none"
                              placeholder="e.g. Abhishek Shrestha"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-mono uppercase tracking-wider text-zinc-400 mb-1">Origin / Location</label>
                            <input
                              type="text"
                              value={testimonialForm.origin}
                              onChange={(e) => setTestimonialForm({ ...testimonialForm, origin: e.target.value })}
                              className="w-full bg-zinc-950 border border-zinc-800 rounded px-3 py-1.5 text-zinc-100 placeholder-zinc-600 focus:border-brass focus:outline-none"
                              placeholder="e.g. Kathmandu, Nepal"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-mono uppercase tracking-wider text-zinc-400 mb-1">Rating Stars (1 - 5)</label>
                            <select
                              value={testimonialForm.rating}
                              onChange={(e) => setTestimonialForm({ ...testimonialForm, rating: Number(e.target.value) })}
                              className="w-full bg-zinc-950 border border-zinc-800 rounded px-3 py-1.5 text-zinc-100 focus:border-brass focus:outline-none font-mono"
                            >
                              <option value={5}>⭐⭐⭐⭐⭐ (5 Stars)</option>
                              <option value={4}>⭐⭐⭐⭐ (4 Stars)</option>
                              <option value={3}>⭐⭐⭐ (3 Stars)</option>
                              <option value={2}>⭐⭐ (2 Stars)</option>
                              <option value={1}>⭐ (1 Star)</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-[11px] font-mono uppercase tracking-wider text-zinc-400 mb-1">Date Published</label>
                            <input
                              type="text"
                              value={testimonialForm.date}
                              onChange={(e) => setTestimonialForm({ ...testimonialForm, date: e.target.value })}
                              className="w-full bg-zinc-950 border border-zinc-800 rounded px-3 py-1.5 text-zinc-100 focus:border-brass focus:outline-none"
                              placeholder="e.g. May 2026"
                            />
                          </div>
                          <div className="md:col-span-2">
                            <label className="block text-[11px] font-mono uppercase tracking-wider text-zinc-400 mb-1">Testimonial Comment</label>
                            <textarea
                              value={testimonialForm.comment}
                              onChange={(e) => setTestimonialForm({ ...testimonialForm, comment: e.target.value })}
                              rows={3}
                              className="w-full bg-zinc-950 border border-zinc-800 rounded px-3 py-1.5 text-zinc-100 placeholder-zinc-600 focus:border-brass focus:outline-none"
                              placeholder="Write the guest review here..."
                            />
                          </div>
                        </div>
                        <div className="flex gap-2 pt-2">
                          <button
                            onClick={saveTestimonial}
                            className="px-4 py-2 bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-xs uppercase font-mono tracking-wider rounded cursor-pointer"
                          >
                            Save Review
                          </button>
                          <button
                            onClick={() => setEditingTestimonialId(null)}
                            className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-bold text-xs uppercase font-mono tracking-wider rounded cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : null}

                    {/* Testimonials List Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {testimonials.map((test) => (
                        <div key={test.id} className="bg-zinc-900/50 rounded-lg p-4 border border-zinc-800 flex flex-col justify-between space-y-3">
                          <div className="space-y-2 flex-1">
                            <div className="flex justify-between items-start">
                              <div>
                                <h5 className="font-serif text-sm font-bold text-zinc-100">{test.name}</h5>
                                <span className="text-[10px] text-zinc-400 font-mono block">{test.origin}</span>
                              </div>
                              <span className="text-[10px] text-brass font-mono bg-brass/10 border border-brass/20 px-1.5 py-0.5 rounded shrink-0">
                                {test.date}
                              </span>
                            </div>

                            {/* Ratings */}
                            <div className="flex gap-0.5">
                              {Array.from({ length: test.rating || 5 }).map((_, i) => (
                                <Star key={i} className="w-3 h-3 text-brass fill-brass" />
                              ))}
                            </div>

                            <p className="text-[11.5px] text-zinc-300 italic leading-relaxed line-clamp-4">
                              "{test.comment}"
                            </p>
                          </div>

                          <div className="flex gap-3 pt-2.5 border-t border-zinc-804/60 mt-auto">
                            <button
                              onClick={() => startEditTestimonial(test)}
                              className="text-xs text-brass hover:text-white font-bold flex items-center gap-1 transition-colors cursor-pointer"
                            >
                              <Edit3 className="w-3 h-3" />
                              Edit Review
                            </button>
                            <button
                              onClick={() => {
                                if (window.confirm(`Delete review from ${test.name}?`)) {
                                  deleteTestimonial(test.id);
                                }
                              }}
                              className="text-xs text-red-400 hover:text-red-300 font-bold flex items-center gap-1 transition-colors cursor-pointer border-none bg-transparent ml-auto"
                            >
                              <Trash2 className="w-3 h-3" />
                              Delete
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </motion.div>
                )}

              </AnimatePresence>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}
