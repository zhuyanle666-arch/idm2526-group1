const OPENAI_IMAGE_API_URL = 'https://api.openai.com/v1/images/edits';
const API_KEY = process.env.EXPO_PUBLIC_OPENAI_API_KEY;
const IMAGE_MODEL = process.env.EXPO_PUBLIC_OPENAI_IMAGE_MODEL || 'gpt-image-2';

const STYLE_PROMPT = [
  'Transform the uploaded souvenir photo into a polished 2D collectible illustration.',
  'Keep the main object recognizable, preserve important shapes and markings, and remove distracting background clutter.',
  'Use a warm travel-museum style: clean editorial lighting, soft paper texture, subtle shadow, tasteful muted colors, and a centered composition.',
  'The result should feel like a premium museum archive card or illustrated keepsake, not a cartoon sticker.',
  'Do not add readable text, logos, watermarks, or invented labels.',
].join(' ');

function getImageFile(uri: string) {
  const filename = uri.split('/').pop() ?? 'souvenir.jpg';
  const ext = filename.split('.').pop()?.toLowerCase() ?? 'jpg';
  const type = ext === 'png' ? 'image/png' : 'image/jpeg';
  return { uri, name: filename, type } as unknown as Blob;
}

async function checkImageResponse(res: Response) {
  const json = await res.json();
  if (!res.ok) {
    const message = json?.error?.message ?? json?.message ?? 'OpenAI image edit failed';
    throw new Error(message);
  }
  const imageBase64 = json?.data?.[0]?.b64_json;
  if (!imageBase64) {
    throw new Error('OpenAI response did not include an edited image.');
  }
  return `data:image/png;base64,${imageBase64}`;
}

export async function generateStyledImageFromPhoto(imageUri: string): Promise<string> {
  if (!API_KEY) {
    throw new Error('Missing EXPO_PUBLIC_OPENAI_API_KEY.');
  }

  const formData = new FormData();
  formData.append('model', IMAGE_MODEL);
  formData.append('image', getImageFile(imageUri));
  formData.append('prompt', STYLE_PROMPT);
  formData.append('size', '1024x1024');
  formData.append('quality', 'medium');
  formData.append('output_format', 'png');

  const res = await fetch(OPENAI_IMAGE_API_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${API_KEY}`,
    },
    body: formData,
  });

  return checkImageResponse(res);
}
