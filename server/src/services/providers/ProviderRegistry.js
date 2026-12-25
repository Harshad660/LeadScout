import { AppError } from '../../utils/AppError.js';
import { OpenStreetMapProvider } from './OpenStreetMapProvider.js';
import { GooglePlacesPlaceholderProvider } from './GooglePlacesPlaceholderProvider.js';

class ProviderRegistry {
  constructor() {
    this.providers = new Map();
    this.register(new OpenStreetMapProvider(), true);
    this.register(new GooglePlacesPlaceholderProvider(), false);
  }

  register(provider, enabled = true) {
    this.providers.set(provider.id, { provider, enabled });
  }

  getProvider(providerId = 'openstreetmap') {
    const entry = this.providers.get(providerId);
    if (!entry) {
      throw new AppError(`Unknown data provider: ${providerId}`, 400, 'UNKNOWN_PROVIDER');
    }
    if (!entry.enabled) {
      throw new AppError(
        `Provider "${providerId}" is currently disabled`,
        400,
        'PROVIDER_DISABLED'
      );
    }
    return entry.provider;
  }

  listProviders() {
    return Array.from(this.providers.values()).map(({ provider, enabled }) => ({
      id: provider.id,
      name: provider.name,
      attribution: provider.attribution,
      capabilities: provider.capabilities,
      enabled
    }));
  }
}

const providerRegistry = new ProviderRegistry();
export default providerRegistry;

