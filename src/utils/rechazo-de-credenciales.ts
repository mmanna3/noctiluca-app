/**
 * Si el servidor contestó que las credenciales no sirven (400, 401, 403). Cualquier
 * otra cosa —sin conexión, servidor caído, un 500— no es "contraseña incorrecta".
 * Los errores del cliente generado (ApiException) traen el status HTTP; los de red no.
 */
export const esRechazoDeCredenciales = (error: unknown): boolean => {
	const status = typeof error === "object" && error !== null ? (error as { status?: unknown }).status : undefined;
	return status === 400 || status === 401 || status === 403;
};
