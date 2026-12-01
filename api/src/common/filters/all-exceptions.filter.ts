import { randomUUID } from 'node:crypto';
import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Request, Response } from 'express';
import { toIsoUtcSeconds } from '../utils/date.util';

/** Forma única de todas las respuestas de error de la API. */
export interface ErrorResponseBody {
  statusCode: number;
  error: string;
  message: string | string[];
  /** Errores de validación por campo (solo en 400 de validación). */
  errors?: Record<string, string>;
  /** Identificador para que soporte encuentre el detalle en los logs (D9). */
  errorId: string;
  timestamp: string;
  path: string;
}

/** Mensajes fijos para los 4xx de http-errors (B-02). */
const CLIENT_ERROR_MESSAGES: Record<number, string> = {
  400: 'El cuerpo de la petición no es válido',
  413: 'El cuerpo de la petición es demasiado grande',
  415: 'El tipo de contenido de la petición no está soportado',
};

/** Código 4xx de un error de http-errors (status/statusCode numérico), o null. */
function httpErrorClientStatus(exception: unknown): number | null {
  if (typeof exception !== 'object' || exception === null) return null;
  const { status, statusCode } = exception as {
    status?: unknown;
    statusCode?: unknown;
  };
  const code = typeof status === 'number' ? status : statusCode;
  return typeof code === 'number' && code >= 400 && code < 500 ? code : null;
}

const INTERNAL_ERROR_MESSAGE =
  'Ocurrió un error inesperado. Si persiste, contacte a soporte indicando el errorId.';

/**
 * Filtro global (D9). El cliente recibe un mensaje claro y un `errorId`; el detalle técnico
 * (stack, SQL, códigos de Prisma) va SOLO al log con ese mismo `errorId`. Así soporte puede
 * identificar el error sin exponer el esquema ni la infraestructura.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('ExceptionFilter');

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<Request>();
    const response = ctx.getResponse<Response>();
    const errorId = randomUUID();

    const { status, message, errors } = this.describe(exception);
    const body: ErrorResponseBody = {
      statusCode: status,
      error: this.reasonPhrase(status),
      message,
      ...(errors ? { errors } : {}),
      errorId,
      timestamp: toIsoUtcSeconds(new Date()),
      // Solo la ruta, SIN query string: así nunca se devuelven ni se registran en el log
      // valores enviados en la URL (p. ej. una contraseña en GET /auth/login?password=…, D5).
      path: (request.originalUrl ?? request.url).split('?')[0],
    };

    const logLine = `[${errorId}] ${request.method} ${body.path} → ${status}`;
    if (status >= 500) {
      this.logger.error(
        `${logLine}: ${exception instanceof Error ? exception.message : String(exception)}`,
        exception instanceof Error ? exception.stack : undefined,
      );
    } else {
      this.logger.warn(`${logLine}: ${JSON.stringify(message)}`);
    }

    response.status(status).json(body);
  }

  private describe(exception: unknown): {
    status: number;
    message: string | string[];
    errors?: Record<string, string>;
  } {
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const res = exception.getResponse();
      if (typeof res === 'string') return { status, message: res };
      const { message, errors } = res as {
        message?: string | string[];
        errors?: Record<string, string>;
      };
      return { status, message: message ?? exception.message, errors };
    }

    // Red de seguridad para errores de Prisma no traducidos en los servicios.
    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      switch (exception.code) {
        case 'P2002':
          return {
            status: HttpStatus.CONFLICT,
            message: 'Ya existe un registro con ese valor único',
          };
        case 'P2025':
          return {
            status: HttpStatus.NOT_FOUND,
            message: 'El recurso solicitado no existe',
          };
        case 'P2003':
          return {
            status: HttpStatus.BAD_REQUEST,
            message: 'Una referencia a otro registro no es válida',
          };
      }
    }

    // B-02: errores 4xx de http-errors que no son HttpException (los lanza body-parser antes
    // de llegar a Nest, p. ej. 413 "request entity too large"). Son errores del cliente, no
    // del servidor: se respeta su código con un mensaje fijo (nunca el texto interno).
    const clientStatus = httpErrorClientStatus(exception);
    if (clientStatus !== null) {
      return {
        status: clientStatus,
        message:
          CLIENT_ERROR_MESSAGES[clientStatus] ?? 'La petición no es válida',
      };
    }

    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      message: INTERNAL_ERROR_MESSAGE,
    };
  }

  private reasonPhrase(status: number): string {
    const phrases: Record<number, string> = {
      400: 'Bad Request',
      401: 'Unauthorized',
      403: 'Forbidden',
      404: 'Not Found',
      405: 'Method Not Allowed',
      409: 'Conflict',
      413: 'Payload Too Large',
      415: 'Unsupported Media Type',
      429: 'Too Many Requests',
      500: 'Internal Server Error',
      503: 'Service Unavailable',
    };
    return phrases[status] ?? HttpStatus[status] ?? 'Error';
  }
}
