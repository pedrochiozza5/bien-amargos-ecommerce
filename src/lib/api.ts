async function parse<T>(response: Response): Promise<T> {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data?.error || 'Ocurrió un error.');
  return data as T;
}

export async function apiGet<T>(url: string, signal?: AbortSignal): Promise<T> {
  return parse<T>(await fetch(url, { credentials: 'include', signal }));
}

export async function apiSend<T>(url: string, method: string, body?: unknown): Promise<T> {
  // Fastify rechaza una petición con Content-Type: application/json si no
  // tiene cuerpo. Los DELETE (banners, reseñas, FAQ, etc.) no envían body.
  const isFormData = body instanceof FormData;
  const hasBody = body !== undefined;
  return parse<T>(await fetch(url, {
    method,
    credentials: 'include',
    headers: !isFormData && hasBody ? { 'Content-Type': 'application/json' } : undefined,
    body: isFormData ? body : hasBody ? JSON.stringify(body) : undefined,
  }));
}
