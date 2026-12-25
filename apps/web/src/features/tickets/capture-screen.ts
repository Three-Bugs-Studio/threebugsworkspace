const MAX_WIDTH = 1600;

function toCanvas(source: CanvasImageSource, width: number, height: number): HTMLCanvasElement {
  const scale = Math.min(1, MAX_WIDTH / width);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  canvas.getContext('2d')!.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/** Phones cannot do this. */
export const canCapture = () => typeof navigator.mediaDevices?.getDisplayMedia === 'function';

/** The browser asks which tab or window to show. Nothing is recorded after the first picture. */
export async function captureScreen(): Promise<HTMLCanvasElement | null> {
  const stream = await navigator.mediaDevices.getDisplayMedia({ video: true }).catch((error: Error) => {
    // The person closed the question of the browser.
    if (error.name === 'NotAllowedError') return null;
    throw error;
  });
  if (!stream) return null;
  try {
    const video = document.createElement('video');
    video.muted = true;
    video.srcObject = stream;
    await video.play();
    return toCanvas(video, video.videoWidth, video.videoHeight);
  } finally {
    stream.getTracks().forEach((track) => track.stop());
  }
}

export async function readPicture(file: File): Promise<HTMLCanvasElement> {
  const image = await createImageBitmap(file).catch(() => {
    throw new Error('This file is not a picture that your browser can open.');
  });
  return toCanvas(image, image.width, image.height);
}
