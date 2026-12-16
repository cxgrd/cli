export const JSON_SCHEMA_VERSION = 1 as const;

export function serializeJsonOutput(payload: object): string {
  return JSON.stringify({ schemaVersion: JSON_SCHEMA_VERSION, ...payload });
}

export function emitJsonOutput(payload: object): void {
  console.log(serializeJsonOutput(payload));
}

export function emitJsonError(error: string, code: string): void {
  emitJsonOutput({ error, code });
}
