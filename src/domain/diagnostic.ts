export type Diagnostic = {
  code: string;
  path: string;
  id: string;
  reason: string;
};

export function formatDiagnostic(d: Diagnostic): string {
  return `[${d.code}] ${d.path} (${d.id}) — ${d.reason}`;
}

export class DefinitionError extends Error {
  constructor(readonly diagnostic: Diagnostic) {
    super(formatDiagnostic(diagnostic));
  }
}

export function definitionError(
  code: string,
  id: string,
  reason: string,
  path = "",
): DefinitionError {
  return new DefinitionError({ code, id, reason, path });
}

/** Attach the originating YAML path once the owning definition is known. */
export function atDefinition(
  error: unknown,
  path: string,
  id: string,
): DefinitionError {
  if (error instanceof DefinitionError) {
    if (error.diagnostic.path) return error;
    return new DefinitionError({ ...error.diagnostic, path });
  }
  return definitionError(
    "invalidDefinition",
    id,
    error instanceof Error ? error.message : String(error),
    path,
  );
}
