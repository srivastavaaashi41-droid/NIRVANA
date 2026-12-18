// Throw this anywhere to send a specific status code and safe message.
export class HttpError extends Error {
  // expose: show the message even for 5xx errors (only for messages we wrote ourselves).
  constructor(status, message, { expose = status < 500 } = {}) {
    super(message);
    this.status = status;
    this.expose = expose;
  }
}
