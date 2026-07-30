import { Prisma } from "@prisma/client";
import { ZodError } from "zod";

export class AppError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

export function apiError(error: unknown) {
  if (error instanceof ZodError) {
    return Response.json(
      {
        error: "Bitte überprüfe deine Eingaben.",
        details: error.flatten(),
      },
      { status: 400 },
    );
  }
  if (error instanceof AppError) {
    return Response.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      return Response.json(
        { error: "Dieser eindeutige Wert wird bereits verwendet." },
        { status: 409 },
      );
    }
    if (error.code === "P2025") {
      return Response.json({ error: "Datensatz nicht gefunden." }, { status: 404 });
    }
    if (error.code === "P2003") {
      return Response.json(
        { error: "Der Datensatz ist noch mit historischen Daten verknüpft." },
        { status: 409 },
      );
    }
  }
  console.error(error);
  return Response.json(
    { error: "Die Aktion konnte nicht ausgeführt werden." },
    { status: 500 },
  );
}
