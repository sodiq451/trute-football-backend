import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiInternalServerErrorResponse,
  ApiNotFoundResponse,
  ApiServiceUnavailableResponse,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { ErrorResponseDto } from '../common/dto/error-response.dto';

export function ApiBadRequestError(description = 'Request validation failed.') {
  return ApiBadRequestResponse({ description, type: ErrorResponseDto });
}

export function ApiUnauthorizedError(
  description = 'Missing, invalid, or expired access token.',
) {
  return ApiUnauthorizedResponse({ description, type: ErrorResponseDto });
}

export function ApiForbiddenError(
  description = 'Authenticated user is not allowed to perform this action.',
) {
  return ApiForbiddenResponse({ description, type: ErrorResponseDto });
}

export function ApiNotFoundError(description = 'Resource was not found.') {
  return ApiNotFoundResponse({ description, type: ErrorResponseDto });
}

export function ApiConflictError(
  description = 'Request conflicts with the current state.',
) {
  return ApiConflictResponse({ description, type: ErrorResponseDto });
}

export function ApiUnprocessableError(
  description = 'Request is well-formed but violates a business rule.',
) {
  return ApiUnprocessableEntityResponse({
    description,
    type: ErrorResponseDto,
  });
}

export function ApiTooManyRequestsError() {
  return ApiTooManyRequestsResponse({
    description:
      'Rate limit exceeded. Inspect Retry-After and X-RateLimit-* headers before retrying.',
    type: ErrorResponseDto,
  });
}

export function ApiInternalError() {
  return ApiInternalServerErrorResponse({
    description: 'Unexpected server error.',
    type: ErrorResponseDto,
  });
}

export function ApiServiceUnavailableError(description: string) {
  return ApiServiceUnavailableResponse({
    description,
    type: ErrorResponseDto,
  });
}
