import type Keycloak from 'keycloak-js';

export class ApiError extends Error {
	constructor(
		message: string,
		readonly status: number,
		readonly code?: string
	) {
		super(message);
		this.name = 'ApiError';
	}
}

export async function apiFetch(client: Keycloak, path: string, init: RequestInit = {}): Promise<Response> {
	if (!client.authenticated) throw new ApiError('Your session has ended. Sign in again.', 401);
	try {
		await client.updateToken(30);
	} catch {
		client.clearToken();
		window.location.assign(window.location.href);
		throw new ApiError('Your session has ended. Sign in again.', 401);
	}

	const headers = new Headers(init.headers);
	headers.set('Authorization', `Bearer ${client.token}`);
	if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');

	const response = await fetch(path, { ...init, headers });
	if (!response.ok) {
		const problem = await response.json().catch(() => null);
		throw new ApiError(
			problem?.detail ?? `Request failed (${response.status}).`,
			response.status,
			problem?.code
		);
	}
	return response;
}

export async function apiJson<T>(client: Keycloak, path: string, init?: RequestInit): Promise<T> {
	const response = await apiFetch(client, path, init);
	return (await response.json()) as T;
}
