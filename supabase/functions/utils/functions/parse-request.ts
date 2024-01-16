export async function parseRequest<T>(req: Request): Promise<T> {
	try {
		return (await req.json()) as T
	}
	catch (e) {
		return {} as T
	}
}

