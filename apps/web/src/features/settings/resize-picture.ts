const SIZE = 128;

/** Cuts the middle out of a picture and makes it small enough to store with the profile. */
export async function resizePicture(file: File): Promise<string> {
  const image = await createImageBitmap(file).catch(() => {
    throw new Error('This file is not a picture that your browser can open.');
  });
  const side = Math.min(image.width, image.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const context = canvas.getContext('2d')!;
  // JPEG has no transparency. Without this, transparent parts turn black.
  context.fillStyle = '#fff';
  context.fillRect(0, 0, SIZE, SIZE);
  context.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, SIZE, SIZE);
  image.close();
  return canvas.toDataURL('image/jpeg', 0.85);
}
