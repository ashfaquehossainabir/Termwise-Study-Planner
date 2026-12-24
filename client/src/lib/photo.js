const SIZE = 256;

// Crops a photo to a centered square and shrinks it, so it is quick to save and load.
export async function shrinkPhoto(file) {
  let image;
  try {
    image = await createImageBitmap(file);
  } catch {
    throw new Error('This file could not be opened as a photo. Try a JPG or PNG.');
  }
  const side = Math.min(image.width, image.height);
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const context = canvas.getContext('2d');
  // JPG has no transparency, so see-through areas become white instead of black.
  context.fillStyle = '#fff';
  context.fillRect(0, 0, SIZE, SIZE);
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, SIZE, SIZE);
  image.close();
  return canvas.toDataURL('image/jpeg', 0.85);
}
