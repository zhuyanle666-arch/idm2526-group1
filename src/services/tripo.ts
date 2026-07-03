const BASE_URL = 'https://api.tripo3d.ai/v2/openapi';
const API_KEY = process.env.EXPO_PUBLIC_TRIPO_API_KEY || 'tsk_IOJzo4apDVo8a3HRzdsbVcSNUlXjd2GyO_c2IWelD4L';

const headers = () => ({
  Authorization: `Bearer ${API_KEY}`,
});

export interface TripoTask {
  task_id: string;
  type: string;
  status: 'queued' | 'running' | 'success' | 'failed' | 'cancelled' | 'unknown';
  progress: number;
  input: Record<string, unknown>;
  output: {
    model?: string;
    base_model?: string;
    pbr_model?: string;
    rendered_image?: string;
  };
  create_time: number;
}

async function checkResponse(res: Response) {
  const json = await res.json();
  if (json.code !== 0) {
    throw new Error(`Tripo API error ${json.code}: ${json.message}`);
  }
  return json.data;
}

export async function uploadImage(uri: string): Promise<string> {
  const filename = uri.split('/').pop() ?? 'photo.jpg';
  const ext = filename.split('.').pop()?.toLowerCase() ?? 'jpg';
  const mimeType = ext === 'png' ? 'image/png' : 'image/jpeg';

  const formData = new FormData();
  formData.append('file', { uri, name: filename, type: mimeType } as unknown as Blob);

  const res = await fetch(`${BASE_URL}/upload`, {
    method: 'POST',
    headers: headers(),
    body: formData,
  });
  const data = await checkResponse(res);
  return data.image_token as string;
}

export async function createImageToModelTask(imageToken: string): Promise<string> {
  const res = await fetch(`${BASE_URL}/task`, {
    method: 'POST',
    headers: { ...headers(), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      type: 'image_to_model',
      file: { type: 'jpg', file_token: imageToken },
      texture: false,
      pbr: false,
    }),
  });
  const data = await checkResponse(res);
  return data.task_id as string;
}

export async function getTask(taskId: string): Promise<TripoTask> {
  const res = await fetch(`${BASE_URL}/task/${taskId}`, {
    headers: headers(),
  });
  const data = await checkResponse(res);
  return data as TripoTask;
}

export function getModelUrl(task: TripoTask): string | null {
  console.log('[Tripo] task result:', JSON.stringify(task, null, 2));
  const { output, input } = task;
  if (task.status !== 'success') return null;
  return output.base_model ?? output.model ?? output.pbr_model ?? null;
}

export async function pollTaskUntilDone(
  taskId: string,
  onProgress?: (progress: number) => void,
  intervalMs = 3000,
  timeoutMs = 300000,
): Promise<TripoTask> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const task = await getTask(taskId);
    onProgress?.(task.progress);
    if (task.status === 'success' || task.status === 'failed' || task.status === 'cancelled') {
      return task;
    }
    await new Promise(r => setTimeout(r, intervalMs));
  }
  throw new Error('Tripo task timed out');
}

export async function generateModelFromImage(
  imageUri: string,
  onProgress?: (progress: number) => void,
): Promise<string | null> {
  const imageToken = await uploadImage(imageUri);
  const taskId = await createImageToModelTask(imageToken);
  const task = await pollTaskUntilDone(taskId, onProgress);
  return getModelUrl(task);
}
