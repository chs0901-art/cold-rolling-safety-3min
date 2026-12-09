/**
 * 브라우저에서 사진 줄이기: 긴 변 1280px 이하, 300KB 이하 JPEG.
 * 화질을 단계적으로 낮추고, 그래도 크면 크기를 더 줄인다.
 */
export const MAX_SIDE = 1280;
export const MAX_BYTES = 300 * 1024;

async function loadBitmap(file: File): Promise<ImageBitmap | HTMLImageElement> {
  try {
    // EXIF 회전 정보를 반영해 읽는다 (세로 사진이 눕지 않게)
    return await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return img;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

function toBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("사진 변환 실패"))), "image/jpeg", quality),
  );
}

export async function compressImage(file: File): Promise<Blob> {
  const src = await loadBitmap(file);
  const w0 = "naturalWidth" in src ? src.naturalWidth : src.width;
  const h0 = "naturalHeight" in src ? src.naturalHeight : src.height;
  let scale = Math.min(1, MAX_SIDE / Math.max(w0, h0));

  for (let round = 0; round < 6; round++) {
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(w0 * scale));
    canvas.height = Math.max(1, Math.round(h0 * scale));
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff"; // 투명 PNG 가 검게 나오지 않게
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(src, 0, 0, canvas.width, canvas.height);
    for (const q of [0.8, 0.7, 0.6, 0.5]) {
      const blob = await toBlob(canvas, q);
      if (blob.size <= MAX_BYTES) {
        if ("close" in src) src.close();
        return blob;
      }
    }
    scale *= 0.8;
  }
  if ("close" in src) src.close();
  throw new Error("사진을 충분히 줄이지 못했습니다. 다른 사진을 골라 주세요.");
}

/** 이 기기 고유 랜덤값 (익명 제보의 "내 제보" 확인용, 서버 계정과 연결하지 않는다) */
export function getDeviceId(): string {
  const KEY = "ns3_device_id";
  let id = localStorage.getItem(KEY);
  if (!id || !/^[A-Za-z0-9-]{16,64}$/.test(id)) {
    id = crypto.randomUUID();
    localStorage.setItem(KEY, id);
  }
  return id;
}
