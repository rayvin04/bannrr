import LZString from 'lz-string';

const PNG_SIGNATURE = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
const CHUNK_KEYWORD = 'bannrr-scene';

// Precompute CRC32 table for valid PNG chunks
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function isPng(bytes: Uint8Array): boolean {
  if (bytes.length < 16) return false;
  for (let i = 0; i < 8; i++) {
    if (bytes[i] !== PNG_SIGNATURE[i]) return false;
  }
  return true;
}

/**
 * Excalidraw-style Editable PNG: embeds a compressed Bannrr JSON config
 * into a standard PNG `tEXt` chunk right before `IEND`.
 */
export async function embedSceneInPng(pngBlob: Blob, jsonScene: string): Promise<Blob> {
  const input = new Uint8Array(await pngBlob.arrayBuffer());
  if (!isPng(input)) return pngBlob;

  const compressed = LZString.compressToEncodedURIComponent(jsonScene);
  const enc = new TextEncoder();
  const keyBytes = enc.encode(CHUNK_KEYWORD);
  const valBytes = enc.encode(compressed);

  const dataLen = keyBytes.length + 1 + valBytes.length;
  const chunk = new Uint8Array(4 + 4 + dataLen + 4);
  const view = new DataView(chunk.buffer);

  // Length
  view.setUint32(0, dataLen, false);
  // Type: tEXt
  chunk[4] = 0x74;
  chunk[5] = 0x45;
  chunk[6] = 0x58;
  chunk[7] = 0x74;
  // Keyword + null separator + compressed ASCII payload
  chunk.set(keyBytes, 8);
  chunk[8 + keyBytes.length] = 0;
  chunk.set(valBytes, 8 + keyBytes.length + 1);

  const crc = crc32(chunk.subarray(4, 8 + dataLen));
  view.setUint32(8 + dataLen, crc, false);

  // Locate IEND chunk to insert cleanly right before it
  let offset = 8;
  const viewIn = new DataView(input.buffer, input.byteOffset, input.byteLength);
  while (offset + 12 <= input.length) {
    const len = viewIn.getUint32(offset, false);
    const type = String.fromCharCode(
      input[offset + 4],
      input[offset + 5],
      input[offset + 6],
      input[offset + 7]
    );
    if (type === 'IEND') {
      const out = new Uint8Array(input.length + chunk.length);
      out.set(input.subarray(0, offset), 0);
      out.set(chunk, offset);
      out.set(input.subarray(offset), offset + chunk.length);
      return new Blob([out], { type: 'image/png' });
    }
    offset += 12 + len;
  }

  return pngBlob;
}

/**
 * Reads an embedded `bannrr-scene` chunk from a dropped PNG file, if present.
 */
export async function extractSceneFromPng(file: Blob): Promise<string | null> {
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!isPng(bytes)) return null;

    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const dec = new TextDecoder('latin1');
    let offset = 8;

    while (offset + 12 <= bytes.length) {
      const len = view.getUint32(offset, false);
      const type = String.fromCharCode(
        bytes[offset + 4],
        bytes[offset + 5],
        bytes[offset + 6],
        bytes[offset + 7]
      );

      if (type === 'tEXt' && offset + 8 + len <= bytes.length) {
        const data = bytes.subarray(offset + 8, offset + 8 + len);
        const nullIdx = data.indexOf(0);
        if (nullIdx > 0) {
          const keyword = dec.decode(data.subarray(0, nullIdx));
          if (keyword === CHUNK_KEYWORD) {
            const payload = dec.decode(data.subarray(nullIdx + 1));
            const json = LZString.decompressFromEncodedURIComponent(payload);
            if (json) return json;
          }
        }
      }

      if (type === 'IEND') break;
      offset += 12 + len;
    }
  } catch {
    return null;
  }
  return null;
}
