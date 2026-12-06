import api from "../services/api";

const root = "/household/receipts/";
export const pendingReceipts = () => api.get(root);
export const openReceipt = (id) => api.get(root + id + "/");
export const discardReceipt = (id) => api.delete(root + id + "/");
export const confirmReceipt = (id, body) => api.post(root + id + "/confirm/", body);

/** Reduce la foto antes de subirla: menos datos y, si hace falta IA, menos tokens. */
export async function shrinkImage(file, maxWidth = 1600, maxPixels = 9_000_000) {
  if (!file.type.startsWith("image/") || typeof createImageBitmap !== "function") return file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, maxWidth / bitmap.width, Math.sqrt(maxPixels / (bitmap.width * bitmap.height)));
    if (scale === 1 && file.size < 900_000) return file;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((done) => canvas.toBlob(done, "image/jpeg", 0.85));
    return blob ? new File([blob], "ticket.jpg", { type: "image/jpeg" }) : file;
  } catch {
    return file; // El servidor decide si puede leerla.
  }
}

export async function scanReceipt(file) {
  const form = new FormData();
  form.append("file", await shrinkImage(file));
  return api.post(root, form);
}

export {
  confirmBody,
  draftLines,
  estimatedCost,
  keepAsNew,
  lineCandidates,
  linkCandidate,
  money,
  pickProduct,
  priceChange,
  priceText,
  unlinkCandidate,
} from "./receiptHelpers";
