export const ErrorResponse = (code: string, message: string) => {
  return new Response(
    JSON.stringify({
      error: {
        code,
        message,
      },
    }),
    { headers: { "Content-Type": "application/json" } },
  )
}