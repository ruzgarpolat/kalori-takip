// Fotoğraf/ses verisi URL parametresine sığmaz; sonuç ekranına bu değişkenle aktarılır
// (sonuç ekranı sadece `media=1` parametresiyle açılınca okur).
import type { Media } from "./ai";

let pending: Media | null = null;
export const setPendingMedia = (m: Media) => (pending = m);
export const getPendingMedia = () => pending;
