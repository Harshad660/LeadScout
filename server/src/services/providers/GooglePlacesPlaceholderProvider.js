import { AppError } from '../../utils/AppError.js';
import { BaseProvider } from './BaseProvider.js';

/**
 * Modular placeholder for future authorized Google Places API integration.
 * Kept disabled by default because Google Places API requires a paid billing account
 * and valid API key, which conflicts with the free/open-source constraint in v1.
 */
export class GooglePlacesPlaceholderProvider extends BaseProvider {
  get id() {
    return 'google_places';
  }

  get name() {
    return 'Google Places API (Requires Authorized Key)';
  }

  get attribution() {
    return 'Google Maps Platform (Not Enabled)';
  }

  get capabilities() {
    return {
      ratings: true,
      reviews: true,
      googleMapsUrl: true
    };
  }

  async geocodeLocation() {
    throw new AppError(
      'Google Places provider requires an authorized API key and is not enabled in this deployment.',
      501,
      'PROVIDER_NOT_CONFIGURED'
    );
  }

  async searchBusinesses() {
    throw new AppError(
      'Google Places provider requires an authorized API key and is not enabled in this deployment.',
      501,
      'PROVIDER_NOT_CONFIGURED'
    );
  }
}

