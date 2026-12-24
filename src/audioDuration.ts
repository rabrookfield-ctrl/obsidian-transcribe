export async function getBlobDurationSeconds(blob: Blob): Promise<number | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob);
    const audio = new Audio();
    audio.preload = "metadata";

    const cleanup = () => {
      URL.revokeObjectURL(url);
      audio.src = "";
    };

    audio.onloadedmetadata = () => {
      const d = Number.isFinite(audio.duration) ? audio.duration : NaN;
      cleanup();
      resolve(Number.isFinite(d) ? d : null);
    };

    audio.onerror = () => {
      cleanup();
      resolve(null);
    };

    audio.src = url;
  });
}