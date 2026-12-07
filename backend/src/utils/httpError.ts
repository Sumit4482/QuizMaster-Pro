/** Error carrying an HTTP status so the global handler can answer with 4xx instead of a generic 500. */
export class HttpError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
    public readonly code: string = 'REQUEST_ERROR'
  ) {
    super(message);
    this.name = 'HttpError';
  }
}
