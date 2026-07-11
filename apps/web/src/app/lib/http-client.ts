import type { ApiError, ApiResponse } from '@prayatn/shared-types';
import { env } from './env';

export class HttpError extends Error {
  constructor(
    public readonly error: ApiError,
    public readonly status: number,
  ) {
    super(error.message);
  }
}

export async function apiFetch<T>(
  path: string,
  init?: RequestInit & { accessToken?: string | null },
): Promise<T> {
  const { accessToken, ...requestInit } = init ?? {};
  const response = await fetch(`${env.apiBaseUrl}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...requestInit.headers,
    },
    ...requestInit,
  });

  const body = (await response.json()) as ApiResponse<T> | ApiError;

  if (!response.ok) {
    throw new HttpError(body as ApiError, response.status);
  }

  return (body as ApiResponse<T>).data;
}
