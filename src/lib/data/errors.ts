export class NotFoundError extends Error {
  constructor(what: string, id: string) {
    super(`${what} "${id}" was not found`);
    this.name = "NotFoundError";
  }
}

/** Thrown for invalid input; `errors` maps field name to a human message. */
export class ValidationError extends Error {
  constructor(public readonly errors: Record<string, string>) {
    super(`Invalid input: ${Object.values(errors).join("; ")}`);
    this.name = "ValidationError";
  }
}
